"use client";

// next/navigation, NOT @/i18n/navigation: /admin lives outside [locale].
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import {
  createPiece,
  updatePiece,
  type PieceFormInput,
  type ProductActionResult,
  type ProductField,
} from "@/lib/admin/product-actions";
import { BusyLabel, ErrorList, buttonClass } from "@/components/ui/controls";
import { useBusyAction } from "@/components/ui/use-busy-action";
import { useProductActionErrorText } from "./error-text";
import { checkPrice } from "./checks";
import { CheckboxField, FormSection, NumberField, TextAreaField, TextField } from "./fields";
import { PhotoUpload } from "./photo-upload";
import { emptyVariantRow, firstDuplicateRow, VariantEditor, type VariantRow } from "./variant-editor";

/**
 * The PIECE form — prêt-à-porter sold by the item.
 *
 * The counterpart of `lot-form.tsx`, and a genuinely different form: brand and
 * category instead of weight and audience, plus the size × colour × stock editor
 * that a lot must never see. It posts to `createPiece` / `updatePiece`, which
 * write brand + category and NULL weight_kg + target_audience.
 *
 * A piece needs at least one variant line: the stock lives on the line, and a
 * piece with no line is a piece no customer can ever put in a basket.
 */

export interface PieceFormValues {
  nameFr: string;
  nameAr: string;
  descriptionFr: string;
  descriptionAr: string;
  /** In DA, as typed. */
  price: string;
  brand: string;
  category: string;
  active: boolean;
  variants: VariantRow[];
  images: string[];
}

/** A brand-new piece: on sale, one blank size / colour line ready to fill. */
export function emptyPieceValues(): PieceFormValues {
  return {
    nameFr: "",
    nameAr: "",
    descriptionFr: "",
    descriptionAr: "",
    price: "",
    brand: "",
    category: "",
    active: true,
    variants: [emptyVariantRow()],
    images: [],
  };
}

export function PieceForm({
  productId,
  initial,
}: {
  /** Absent on the creation route: then the form calls `createPiece`. */
  productId?: number;
  initial?: PieceFormValues;
}) {
  const t = useTranslations("admin.products");
  const tCommon = useTranslations("admin.common");
  const errorText = useProductActionErrorText();
  const router = useRouter();

  const [values, setValues] = useState<PieceFormValues>(initial ?? emptyPieceValues());
  const [fields, setFields] = useState<Partial<Record<ProductField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  // Bumped once per REFUSED save, and the only trigger of the scroll effect
  // below. See the comment there.
  const [refusals, setRefusals] = useState(0);
  // Spinner first, then the save (ronde 4); `busy` covers both.
  const save = useBusyAction();
  const isPending = save.busy;
  // Lifted out of PhotoUpload: saving while a photo is still on its way would
  // post the image list without it and confirm the save anyway.
  const [photoBusy, setPhotoBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const formId = useId();

  // A refusal has to be VISIBLE. The sentence under the button says something
  // went wrong; this puts the thing that went wrong back on the screen. She
  // taps "Enregistrer" at the bottom of a ~2700 px document, so without this
  // the whole answer is several hundred pixels above the fold.
  //
  // Two anchors, in order:
  //  1. `[aria-invalid="true"]` — fields.tsx sets it on every errored input and
  //     variant-editor.tsx on a duplicate row, so it is exactly the offending
  //     set and it is the precise one.
  //  2. a section alert that HAS text — the variant editor's, whose stock and
  //     list-level errors do not land on any single input, so case 1 finds
  //     nothing for them. `:not([data-form-alert])` skips the form-level
  //     paragraph under the button (which is where she already is), and the
  //     text test skips the alerts both forms keep permanently in the DOM,
  //     empty, so that a message appearing later is announced.
  //
  // In an effect rather than inline in submit(), because both paths need React
  // to have re-rendered those attributes first.
  //
  // It is driven by a COUNTER, not by the error state itself. Two reasons:
  // `set()` below now clears `formError` on every keystroke, and with the error
  // state as the dependency the page would jump under her thumb the moment she
  // started fixing the field; and two identical refusals in a row (same
  // message, same field set) left the state unchanged, so the second tap
  // scrolled nowhere. React batches the counter with the state it accompanies,
  // so the effect still runs after the attributes have rendered.
  useEffect(() => {
    if (refusals === 0) return;
    const form = formRef.current;
    if (!form) return;
    const target =
      form.querySelector('[aria-invalid="true"]') ??
      [...form.querySelectorAll('[role="alert"]:not([data-form-alert])')].find((el) =>
        el.textContent?.trim(),
      );
    target?.scrollIntoView({ block: "center" });
  }, [refusals]);

  const set = <K extends keyof PieceFormValues>(key: K, value: PieceFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    // The refusal under the button was about the values as they WERE; she is
    // editing them, so it no longer describes what is on screen. Leaving it
    // there means a corrected form still shows a red sentence right next to
    // "Enregistrer", which reads as "still wrong".
    setFormError(null);
    setFields((current) => {
      if (!(key in current)) return current;
      const next = { ...current };
      delete next[key as ProductField];
      return next;
    });
  };

  function submit() {
    setFormError(null);
    setFields({});

    // Refused before the round trip, so she is told on the line she can see.
    // The action checks the same thing again (it must: it is a public endpoint)
    // and PostgreSQL holds the real unique index.
    //
    // The message is ALSO set here, under the button. On a 390 px screen the
    // variant editor is ~780 px above "Enregistrer": a bare `return` left the
    // tap doing visibly nothing at all, and the warning on the row was off the
    // top of the screen. The effect below then scrolls the offending row into
    // view.
    if (firstDuplicateRow(values.variants) >= 0) {
      setFormError(t("piece.duplicateVariant"));
      setRefusals((count) => count + 1);
      return;
    }

    const input: PieceFormInput = {
      nameFr: values.nameFr,
      nameAr: values.nameAr,
      descriptionFr: values.descriptionFr,
      descriptionAr: values.descriptionAr,
      price: values.price,
      brand: values.brand,
      category: values.category,
      active: values.active,
      variants: values.variants,
      images: values.images.map((url) => ({ url })),
    };

    save.run(async () => {
      let result: ProductActionResult;
      try {
        result =
          productId === undefined ? await createPiece(input) : await updatePiece(productId, input);
      } catch {
        setFormError(errorText("admin.orders.transition.expired"));
        return;
      }

      if (result.ok) {
        router.push(`/admin/produits?enregistre=${result.id}`);
        return;
      }

      const translated: Partial<Record<ProductField, string>> = {};
      for (const [field, key] of Object.entries(result.fields ?? {})) {
        translated[field as ProductField] = errorText(key);
      }
      setFields(translated);
      // Never null: a field refusal used to leave the alert under the button
      // EMPTY, so after the round trip the only visible change was the button
      // going back from "Enregistrement…" to "Enregistrer" — the real sentence
      // was several hundred pixels up, off-screen on a phone.
      setFormError(result.fields ? t("errors.fixFields") : errorText(result.error));
      setRefusals((count) => count + 1);
    });
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (isPending || photoBusy) return;
        submit();
      }}
    >
      <FormSection title={t("piece.heading")}>
        <TextField
          label={t("form.nameFr")}
          value={values.nameFr}
          onChange={(value) => set("nameFr", value)}
          error={fields.nameFr}
          maxLength={200}
        />
        <TextField
          label={t("form.nameAr")}
          value={values.nameAr}
          onChange={(value) => set("nameAr", value)}
          error={fields.nameAr}
          dir="rtl"
          maxLength={200}
        />
        <p className="mt-2 text-xs leading-relaxed text-pierre">{t("form.slugNotice")}</p>
      </FormSection>

      <FormSection title={t("piece.brand")}>
        <TextField
          label={t("piece.brand")}
          value={values.brand}
          onChange={(value) => set("brand", value)}
          error={fields.brand}
          maxLength={100}
        />
        <TextField
          label={t("piece.category")}
          value={values.category}
          onChange={(value) => set("category", value)}
          error={fields.category}
          maxLength={60}
        />
      </FormSection>

      {/* Its own section: the price under a heading reading « Marque » was the
          brand label twice in a row and a mis-filed field. */}
      <FormSection title={t("form.price")}>
        <NumberField
          label={t("form.price")}
          hint={t("form.priceHint")}
          value={values.price}
          onChange={(value) => set("price", value)}
          error={fields.price}
          check={(value) => checkPrice(value, t("errors.invalidPrice"))}
        />
      </FormSection>

      <FormSection title={t("piece.variants")}>
        <VariantEditor
          rows={values.variants}
          onChange={(rows) => set("variants", rows)}
          error={fields.variants}
          disabled={isPending}
        />
      </FormSection>

      <FormSection title={t("form.images")}>
        <PhotoUpload
          urls={values.images}
          onChange={(urls) => set("images", urls)}
          disabled={isPending}
          onBusyChange={setPhotoBusy}
        />
      </FormSection>

      <FormSection title={t("form.active")}>
        <CheckboxField
          label={t("form.active")}
          checked={values.active}
          onChange={(checked) => set("active", checked)}
        />
        <p className="mt-2 text-xs leading-relaxed text-pierre">{t("deleteNotice")}</p>
      </FormSection>

      <TextAreaField
        label={t("form.descriptionFr")}
        value={values.descriptionFr}
        onChange={(value) => set("descriptionFr", value)}
        error={fields.descriptionFr}
      />
      <TextAreaField
        label={t("form.descriptionAr")}
        value={values.descriptionAr}
        onChange={(value) => set("descriptionAr", value)}
        error={fields.descriptionAr}
        dir="rtl"
      />

      <div className="mt-8 flex flex-col gap-3">
        <button
          type="submit"
          // aria-disabled, never disabled: the button keeps the focus while it
          // saves, and the submit handler refuses a second save.
          aria-disabled={isPending || photoBusy ? true : undefined}
          aria-describedby={photoBusy ? `${formId}-photo-wait` : undefined}
          className={buttonClass("primary", { large: true, full: true })}
        >
          <BusyLabel busy={isPending} label={t("form.save")} busyLabel={t("form.saving")} />
        </button>
        {/* A disabled button with no reason reads as broken. */}
        {photoBusy ? (
          <p id={`${formId}-photo-wait`} className="text-base text-pierre">
            {t("upload.waitForPhoto")}
          </p>
        ) : null}
        <Link
          href="/admin/produits"
          className={buttonClass("secondary", { full: true })}
        >
          {tCommon("cancel")}
        </Link>
      </div>

      <div
        role="alert"
        aria-live="assertive"
        /* Marks THIS paragraph as the form-level one, so the scroll effect above
           can skip it: it sits under the button, which is where she already is. */
        data-form-alert=""
        className="mt-3 min-h-6"
      >
        <ErrorList messages={formError ? [formError] : []} className="" />
      </div>
    </form>
  );
}
