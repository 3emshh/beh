"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useCart } from "@/components/cart/cart-provider";
import { useCheckoutErrorText } from "@/components/checkout/error-messages";
import {
  FormSection,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/checkout/fields";
import {
  BusyLabel,
  CheckboxRow,
  ErrorList,
  FieldError,
  RadioRow,
  buttonClass,
} from "@/components/ui/controls";
import { afterPaint } from "@/components/ui/use-busy-action";
import { OrderReview } from "@/components/checkout/order-review";
import { Link, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { fetchCommunes, placeOrder } from "@/lib/checkout/actions";
import type { CommuneOptionDto, FieldErrors } from "@/lib/checkout/actions";
import type { WilayaRate } from "@/lib/checkout/shipping";
import { normalizeDzPhone } from "@/lib/dz/phone";
import { formatDzdInText } from "@/lib/money";

type Fulfillment = "pickup" | "delivery";
type StepName = "fulfillment" | "destination" | "contact" | "consent" | "review";
type Phase = "idle" | "submitting" | "done";
type CommuneState = "idle" | "loading" | "ready" | "error";

/**
 * What a commune option reads as. The French name is what the order stores;
 * the Arabic one is display only, and falls back when the snapshot has none.
 *
 * At module scope so the sort key and the rendered text are the same call and
 * cannot drift apart.
 */
function communeLabel(commune: CommuneOptionDto, locale: string): string {
  return locale === "ar" && commune.nameAr.length > 0
    ? commune.nameAr
    : commune.name;
}

/** Order the summary lists the problems in: the order of the form itself. */
const ERROR_ORDER = [
  "form",
  "fulfillment",
  "wilayaCode",
  "communeCode",
  "firstName",
  "lastName",
  "phone",
  "address",
  "lines",
] as const;

function hasAnyError(errors: FieldErrors | null): boolean {
  if (errors === null) return false;
  return Object.values(errors).some(
    (list) => Array.isArray(list) && list.length > 0,
  );
}

/** Placeholder while localStorage has not been read: no empty-state flash. */
function CheckoutSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" className="mt-8">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="animate-pulse space-y-4">
        {[0, 1, 2].map((block) => (
          <div
            key={block}
            className="rounded-card border border-filet bg-chaux p-5"
          >
            <div className="h-4 w-24 rounded-full bg-chaux-ombree" />
            <div className="mt-3 h-6 w-2/3 rounded-full bg-chaux-ombree" />
            <div className="mt-4 h-12 w-full rounded-control bg-chaux-ombree" />
          </div>
        ))}
      </div>
    </div>
  );
}

function EmptyCheckout() {
  const t = useTranslations("checkout");
  const tCart = useTranslations("cart");

  return (
    <div className="mt-8 rounded-card border border-filet bg-chaux-ombree p-6">
      <h2 className="text-xl font-semibold tracking-tight rtl:tracking-normal">
        {tCart("empty.title")}
      </h2>
      <p className="mt-2 text-pierre">{t("emptyCart")}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link href="/friperie" className={buttonClass("primary")}>
          {tCart("empty.friperie")}
        </Link>
        <Link href="/pret-a-porter" className={buttonClass("secondary")}>
          {tCart("empty.pretAPorter")}
        </Link>
      </div>
    </div>
  );
}

/**
 * The checkout form.
 *
 * Sequence imposed by the client, and visible as five sections (four for a
 * pickup) that stay open: pickup or delivery first, nothing preselected (ronde
 * 4, as GOV.UK advises: a preselected answer is easily sent unread), pickup
 * listed first and opening on "Gratuit"; then the destination, whose price shows the
 * instant a wilaya is picked; then the contact details; then a separate,
 * unticked consent box; then the recap and the confirm button.
 *
 * Nothing here is trusted. The order is priced by `placeOrder` alone, from the
 * database: names, prices, stock, shipping and the total are all re-read there.
 * The amounts on this page are the display snapshot kept in the cart, and they
 * travel with the submit ONLY so the server can tell us they have gone stale —
 * it compares them and refuses rather than silently billing another total. When
 * that happens the current prices come back with the refusal, the cart is
 * corrected, the recap redraws, and the customer confirms the real amount.
 */
export function CheckoutForm({ wilayas }: { wilayas: WilayaRate[] }) {
  const t = useTranslations("checkout");
  const tCart = useTranslations("cart");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const errorText = useCheckoutErrorText();
  const { items, ready, subtotal, clear, reprice } = useCart();

  const uid = useId();
  const fieldId = (name: string) => `${uid}-${name}`;

  const [fulfillment, setFulfillment] = useState<Fulfillment | null>(null);
  const [wilayaCode, setWilayaCode] = useState("");
  const [communeCode, setCommuneCode] = useState("");
  const [communes, setCommunes] = useState<CommuneOptionDto[]>([]);
  const [communeState, setCommuneState] = useState<CommuneState>("idle");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [errors, setErrors] = useState<FieldErrors | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  // The tariff the server used, when it disagreed with the one this page was
  // rendered with. Kept per wilaya so switching wilaya drops it.
  const [shippingOverride, setShippingOverride] = useState<{
    code: string;
    priceDzd: number;
  } | null>(null);

  // Bumped on every failed attempt, so a second identical failure still moves
  // the focus back to the summary.
  const [errorSeq, setErrorSeq] = useState(0);
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (errorSeq === 0) return;
    summaryRef.current?.focus();
  }, [errorSeq]);

  const isDelivery = fulfillment === "delivery";

  // Communes load on demand. The delivery PRICE does not: it travels with the
  // props, so it can appear the moment the wilaya changes.
  useEffect(() => {
    if (!isDelivery || wilayaCode === "") {
      setCommunes([]);
      setCommuneState("idle");
      return;
    }

    let cancelled = false;
    setCommunes([]);
    setCommuneState("loading");

    fetchCommunes(wilayaCode).then(
      (list) => {
        // A slower answer for a wilaya the visitor has already left behind must
        // not overwrite the current list.
        if (cancelled) return;
        setCommunes(list);
        setCommuneState("ready");
      },
      () => {
        if (cancelled) return;
        setCommunes([]);
        setCommuneState("error");
      },
    );

    return () => {
      cancelled = true;
    };
  }, [isDelivery, wilayaCode]);

  const steps: StepName[] = isDelivery
    ? ["fulfillment", "destination", "contact", "consent", "review"]
    : ["fulfillment", "contact", "consent", "review"];

  function stepLabel(name: StepName): string {
    return t("stepLabel", {
      current: steps.indexOf(name) + 1,
      total: steps.length,
    });
  }

  const selectedWilaya =
    wilayas.find((wilaya) => wilaya.code === wilayaCode) ?? null;

  function wilayaName(wilaya: WilayaRate): string {
    return locale === "ar" && wilaya.nameAr.length > 0
      ? wilaya.nameAr
      : wilaya.nameFr;
  }

  // The server orders communes by French name — right for /fr, meaningless on
  // /ar, where the labels are Arabic and Alger alone offers 57 of them in an
  // order that has no relation to the alphabet the reader is using. So re-sort
  // on the label actually displayed. Sorting ~60 strings in memory is cheaper
  // than giving a shared reference-data action a locale.
  const sortedCommunes = useMemo(() => {
    const collator = new Intl.Collator(locale);
    return [...communes].sort((a, b) =>
      collator.compare(communeLabel(a, locale), communeLabel(b, locale)),
    );
  }, [communes, locale]);

  const shippingDzd =
    fulfillment === null
      ? null
      : isDelivery
        ? shippingOverride !== null && shippingOverride.code === wilayaCode
          ? shippingOverride.priceDzd
          : (selectedWilaya?.priceDzd ?? null)
        : 0;

  function fieldError(field: keyof FieldErrors): string | null {
    const codes = errors?.[field];
    if (codes === undefined || codes.length === 0) return null;
    return errorText(codes[0]);
  }

  /** Every message of a field, for the places that are not a single input. */
  function fieldErrorList(field: keyof FieldErrors): string[] {
    return (errors?.[field] ?? []).map(errorText);
  }

  function showErrors(next: FieldErrors) {
    setErrors(next);
    setErrorSeq((sequence) => sequence + 1);
  }

  /** Replace the errors of one field, leaving the others as they are. */
  function setFieldErrors(field: keyof FieldErrors, codes: string[] | null) {
    setErrors((previous) => {
      const next: FieldErrors = { ...(previous ?? {}) };
      if (codes === null) delete next[field];
      else next[field] = codes;
      return next;
    });
  }

  /**
   * The phone is checked when it is left: a wrong number is said at once, an
   * empty field only on sending (design/ronde-0/plan.md, ronde 4). Once shown,
   * the error goes as soon as the number is right.
   */
  function checkPhoneOnBlur() {
    if (phone.trim() === "") return;
    setFieldErrors("phone", normalizeDzPhone(phone) === null ? ["errors.invalidPhone"] : null);
  }

  function changePhone(value: string) {
    setPhone(value);
    if (errors?.phone !== undefined && normalizeDzPhone(value) !== null) {
      setFieldErrors("phone", null);
    }
  }

  /**
   * Courtesy checks only. The server validates everything again and has the
   * last word on stock, prices and shipping; this only avoids a round trip for
   * an empty field or an obviously wrong phone number.
   */
  function validateLocally(): FieldErrors | null {
    const next: FieldErrors = {};
    if (fulfillment === null) next.fulfillment = ["errors.missingFulfillment"];
    if (firstName.trim() === "") next.firstName = ["errors.missingFirstName"];
    if (lastName.trim() === "") next.lastName = ["errors.missingLastName"];
    if (phone.trim() === "") next.phone = ["errors.missingPhone"];
    else if (normalizeDzPhone(phone) === null) {
      next.phone = ["errors.invalidPhone"];
    }

    if (isDelivery) {
      if (wilayaCode === "") next.wilayaCode = ["errors.invalidWilaya"];
      if (communeCode === "") next.communeCode = ["errors.invalidCommune"];
      if (address.trim() === "") next.address = ["errors.missingAddress"];
    }

    if (items.length === 0) next.lines = ["errors.emptyCart"];

    return hasAnyError(next) ? next : null;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // A second click, an Enter key or a double tap while the first submit is in
    // flight can never create a second order.
    if (phase !== "idle") return;

    const local = validateLocally();
    if (local !== null || fulfillment === null) {
      showErrors(local ?? { fulfillment: ["errors.missingFulfillment"] });
      return;
    }

    // Spinner first, then the request: the button shows it is working before
    // the network is touched (ronde 4).
    setPhase("submitting");
    await afterPaint();

    let result;
    try {
      result = await placeOrder({
        // The total this page is showing. A comparison value: the server prices
        // the order from the database and only uses this to notice that the
        // recap the customer just approved is out of date.
        expectedTotalDzd: shippingDzd === null ? null : subtotal + shippingDzd,
        fulfillment,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
        wilayaCode: isDelivery ? wilayaCode : null,
        communeCode: isDelivery ? communeCode : null,
        address: isDelivery ? address.trim() : null,
        marketingConsent,
        // Ids and quantities are what is ORDERED; the price is only what this
        // page was displaying, sent to be checked and never to be charged.
        lines: items.map((item) => ({
          productId: item.productId,
          variantId: item.variantId,
          qty: item.qty,
          expectedUnitPriceDzd: item.unitPriceDzd,
        })),
      });
    } catch {
      // A dropped connection or a server crash. The cart is kept as it is and
      // the customer is told to retry or to phone the shop.
      setPhase("idle");
      showErrors({ form: ["errors.generic"] });
      return;
    }

    if (!result.ok) {
      setPhase("idle");
      // A price moved between the page load and this click: adopt the server's
      // figures before showing the message, so the recap right next to it says
      // the new amount and a second, deliberate "Confirmer" goes through.
      // Without this the cart would keep the stale price and every retry would
      // be refused for the same reason.
      if (result.repricedLines !== undefined && result.repricedLines.length > 0) {
        reprice(result.repricedLines);
      }
      if (result.shippingDzd !== undefined && wilayaCode !== "") {
        setShippingOverride({ code: wilayaCode, priceDzd: result.shippingDzd });
      }
      showErrors(result.errors);
      return;
    }

    // "done" first: it keeps the empty-cart state off the screen while the
    // confirmation page loads, so emptying the cart can never strand the
    // customer on "your cart is empty" one second after she ordered.
    setPhase("done");
    router.push(`/commande/${encodeURIComponent(result.orderNumber)}`);
    clear();
  }

  if (!ready) return <CheckoutSkeleton label={tCart("loading")} />;
  if (items.length === 0 && phase === "idle") {
    // As tall as the skeleton above (three blocks of 9.75rem plus 2px, two
    // gaps of 1rem), so the footer does not jump into view when the empty
    // cart is known (CLS, ronde 5: the header got shorter and the footer now
    // stands right below the fold). Ronde 11 redesigns this screen.
    return (
      <div className="min-h-[calc(31.25rem+6px)]">
        <EmptyCheckout />
      </div>
    );
  }

  const summaryMessages = ERROR_ORDER.flatMap((field) =>
    (errors?.[field] ?? []).map((code) => ({ field, code })),
  );

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-8">
      {/* Focused and scrolled to on every failed attempt, so the customer never
          has to hunt for what went wrong. */}
      {summaryMessages.length > 0 ? (
        <div
          ref={summaryRef}
          tabIndex={-1}
          className="rounded-card border border-rouge bg-rouge-pale p-5 outline-none"
        >
          <h2 className="text-lg font-semibold tracking-tight rtl:tracking-normal">
            {t("errors.heading")}
          </h2>
          <ul className="mt-2 list-disc space-y-1 ps-5 text-pierre">
            {/* Keyed by index: two lines of the same product can produce the
                same message, and the list is rebuilt whole on every attempt. */}
            {summaryMessages.map(({ field, code }, index) => (
              <li key={`${field}-${index}`}>{errorText(code)}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Step 1 - pickup or delivery. A real fieldset/legend with two radios:
          arrow keys move between them and the group is announced once. */}
      {/* The card is the wrapper, not the fieldset: a bordered fieldset makes
          the browser punch its legend through the top border, which a two-line
          legend inside a rounded card renders as a broken frame. */}
      <div className="mt-4 rounded-card border border-filet bg-chaux p-5 sm:p-6">
        <fieldset
          className="min-w-0"
          aria-describedby={fieldError("fulfillment") ? fieldId("fulfillment-error") : undefined}
        >
          <legend className="w-full p-0">
            <span className="block text-sm font-medium text-pierre">
              {stepLabel("fulfillment")}
            </span>
            <span className="mt-1 block text-xl font-semibold tracking-tight rtl:tracking-normal">
              {t("fulfillment.legend")}
            </span>
          </legend>

          <FieldError
            id={fieldId("fulfillment-error")}
            message={fieldError("fulfillment")}
            className="mt-3"
          />

          {/* Two rows, each with its conditions written out: the customer sees
              what pickup and delivery cost before she chooses, which a
              segmented control showing only the chosen side would hide. The
              keys are read eagerly: next-intl types them as a union, so a key
              built inside the loop would not type-check. */}
          <div className="mt-3 space-y-2">
            {[
              {
                value: "pickup" as const,
                label: t("fulfillment.pickup.label"),
                description: t("fulfillment.pickup.description"),
              },
              {
                value: "delivery" as const,
                label: t("fulfillment.delivery.label"),
                description: t("fulfillment.delivery.description"),
              },
            ].map((option, index) => (
              <RadioRow
                key={option.value}
                id={index === 0 ? fieldId("fulfillment") : undefined}
                name="fulfillment"
                value={option.value}
                checked={fulfillment === option.value}
                onChange={() => {
                  setFulfillment(option.value);
                  setFieldErrors("fulfillment", null);
                }}
                label={option.label}
                description={option.description}
                descriptionId={fieldId(`fulfillment-${option.value}`)}
                className="py-3"
              />
            ))}
          </div>
        </fieldset>
      </div>

      {/* Step 2 - destination, delivery only. The price is on screen as soon as
          the wilaya is chosen, never a surprise at the confirmation step. */}
      {isDelivery ? (
        <FormSection
          id="checkout-destination"
          stepLabel={stepLabel("destination")}
          title={t("steps.destination")}
        >
          <SelectField
            id={fieldId("wilaya")}
            label={t("wilayaLabel")}
            value={wilayaCode}
            required
            autoComplete="address-level1"
            error={fieldError("wilayaCode")}
            onChange={(value) => {
              setWilayaCode(value);
              // A commune of the previous wilaya cannot survive the change.
              setCommuneCode("");
            }}
          >
            <option value="">{t("wilayaPlaceholder")}</option>
            {wilayas.map((wilaya) => (
              <option key={wilaya.code} value={wilaya.code}>
                {wilaya.code} - {wilayaName(wilaya)}
              </option>
            ))}
          </SelectField>

          {/* Always rendered, so the price is announced when it lands. */}
          <p
            aria-live="polite"
            className="mt-3 rounded-card border border-filet bg-chaux-ombree p-4 text-base font-medium"
          >
            {selectedWilaya !== null ? (
              t("shippingPriceForWilaya", {
                wilaya: wilayaName(selectedWilaya),
                // The override, when the server has corrected us.
                price: formatDzdInText(shippingDzd ?? selectedWilaya.priceDzd, locale),
              })
            ) : wilayas.length === 0 ? (
              t("shippingUnknown")
            ) : (
              <span className="font-normal text-pierre">
                {t("shippingNote")}
              </span>
            )}
          </p>

          <SelectField
            id={fieldId("commune")}
            label={t("communeLabel")}
            value={communeCode}
            required
            autoComplete="address-level2"
            disabled={wilayaCode === "" || communeState === "loading"}
            error={fieldError("communeCode")}
            // The select is disabled while the list loads, so the reason has to
            // be spoken: this hint is the only thing that explains it.
            hintLive
            hint={
              wilayaCode === ""
                ? t("communeSelectWilayaFirst")
                : communeState === "loading"
                  ? t("communeLoading")
                  : communeState === "error"
                    ? t("errors.generic")
                    : communeState === "ready" && communes.length === 0
                      ? t("communeEmpty")
                      : null
            }
            onChange={setCommuneCode}
          >
            <option value="">{t("communePlaceholder")}</option>
            {sortedCommunes.map((commune) => (
              <option key={commune.code} value={commune.code}>
                {communeLabel(commune, locale)}
              </option>
            ))}
          </SelectField>
        </FormSection>
      ) : null}

      {/* Step 3 - contact. No e-mail, no password, no account. */}
      <FormSection
        id="checkout-contact"
        stepLabel={stepLabel("contact")}
        title={t("steps.contact")}
      >
        <TextField
          id={fieldId("firstName")}
          label={t("firstName")}
          value={firstName}
          onChange={setFirstName}
          required
          autoComplete="given-name"
          maxLength={80}
          error={fieldError("firstName")}
        />
        <TextField
          id={fieldId("lastName")}
          label={t("lastName")}
          value={lastName}
          onChange={setLastName}
          required
          autoComplete="family-name"
          maxLength={80}
          error={fieldError("lastName")}
        />
        <TextField
          id={fieldId("phone")}
          label={t("phone")}
          value={phone}
          onChange={changePhone}
          onBlur={checkPhoneOnBlur}
          required
          type="tel"
          // A phone number is typed and read left to right on /ar too: without
          // this, "+213 550 12 34 56" renders with its "+" on the wrong side.
          dir="ltr"
          inputMode="tel"
          autoComplete="tel-national"
          // Wide on purpose: what constrains this field is normalisation, not
          // length. `+213 (0) 550-12-34-56` is 21 characters and `00213 (0)
          // 550-12-34-56` is 22 — both are ordinary ways to write a number
          // here, and both must survive being pasted. `normalizeDzPhone` then
          // keeps only the digits and rejects anything that is not a mobile.
          maxLength={32}
          hint={t("phoneHint")}
          error={fieldError("phone")}
          className="max-w-[16rem] text-start"
        />

        {isDelivery ? (
          <TextAreaField
            id={fieldId("address")}
            label={t("address")}
            value={address}
            onChange={setAddress}
            required
            autoComplete="street-address"
            maxLength={500}
            hint={t("addressHint")}
            error={fieldError("address")}
          />
        ) : null}
      </FormSection>

      {/* Step 4 - consent. Its own section, its own checkbox, never ticked in
          advance and never bundled with the submit button: Loi 18-05 asks for
          prior express consent, and the order goes through without it. */}
      <FormSection
        id="checkout-consent"
        stepLabel={stepLabel("consent")}
        title={t("steps.consent")}
      >
        {/* consent.note already opens on "Facultatif." in both languages. */}
        <CheckboxRow
          name="marketingConsent"
          checked={marketingConsent}
          onChange={(event) => setMarketingConsent(event.target.checked)}
          label={<span className="font-normal">{t("consent.label")}</span>}
          description={t("consent.note")}
          descriptionId={fieldId("consent-note")}
          className="mt-4"
        />
      </FormSection>

      {/* Step 5 - review and confirm. */}
      <FormSection
        id="checkout-review"
        stepLabel={stepLabel("review")}
        title={t("review.heading")}
      >
        {/* A line the server refused — sold out, price changed, unknown piece —
            belongs right next to the lines it is about. */}
        <ErrorList messages={fieldErrorList("lines")} />

        <OrderReview
          items={items}
          subtotalDzd={subtotal}
          shippingDzd={shippingDzd}
          fulfillment={fulfillment}
        />

        <ErrorList id={fieldId("form-error")} messages={fieldErrorList("form")} />

        {/* aria-disabled, never disabled: the button keeps the focus while it
            works, and handleSubmit refuses a second order. */}
        <button
          type="submit"
          aria-disabled={phase !== "idle" ? true : undefined}
          aria-describedby={
            fieldErrorList("form").length > 0 ? fieldId("form-error") : undefined
          }
          className={`${buttonClass("primary", { large: true, full: true })} mt-6`}
        >
          <BusyLabel busy={phase !== "idle"} label={t("submit")} busyLabel={t("submitting")} />
        </button>

        {/* Next to the button, the two things that decide whether she dares to
            press it: we telephone to confirm, and nothing is paid online (the
            recap just above ends on the payment note). */}
        <p className="mt-3 text-sm text-pierre">{t("phoneNote")}</p>
      </FormSection>
    </form>
  );
}
