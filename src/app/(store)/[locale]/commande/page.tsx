import type { Metadata } from "next";
import { ShopPhoneLine } from "@/components/shop-detail";
import { SHOP } from "@/lib/shop-info";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Link, redirect } from "@/i18n/navigation";
import { FieldError, HINT_CLASS, LABEL_CLASS, buttonClass, inputClass } from "@/components/ui/controls";
import { routing } from "@/i18n/routing";
import { orderNumberSchema } from "@/lib/checkout/schema";
import { buildAlternates } from "@/lib/seo";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * The way in for a customer holding her order number on paper.
 *
 * The confirmation page promises she can find her order again "with the order
 * number and the phone number", and until this page existed the only way to
 * reach it was to type `/fr/commande/BEH-2026-0001` into the address bar by
 * hand. This screen is nothing more than that first field: it turns a number
 * into the URL, and `/[locale]/commande/[orderNumber]` then asks for the phone.
 *
 * It NEVER touches the database. Only the SHAPE is checked, and the redirect is
 * identical for a real and an invented number, so this page cannot be used to
 * discover whether an order exists — the same rule the page it leads to obeys.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "lookup" });

  return {
    title: t("title"),
    description: t("findIntro"),
    // Same as the order page itself: nothing here belongs in an index.
    robots: { index: false, follow: false },
    ...buildAlternates(locale, "/commande"),
  };
}

/** The one query parameter, whatever the browser sent. */
function firstValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function FindOrderPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations("lookup");
  const tBoutique = await getTranslations("boutique");
  const tConfirmation = await getTranslations("confirmation");

  // A plain GET form, so this works without JavaScript: the browser reloads
  // this same URL with ?n=..., and the answer is a redirect or an error.
  const raw = firstValue((await searchParams).n);
  const submitted = raw.trim().length > 0;
  const parsed = orderNumberSchema.safeParse(raw);

  if (submitted && parsed.success) {
    redirect({
      href: `/commande/${encodeURIComponent(parsed.data)}`,
      locale,
    });
  }

  const invalid = submitted && !parsed.success;

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-10 text-start sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight rtl:tracking-normal">
        {t("title")}
      </h1>
      <p className="mt-4 leading-relaxed text-pierre">{t("findIntro")}</p>

      <form method="get" className="mt-6 rounded-card border border-filet bg-chaux-ombree p-5">
        <label htmlFor="order-number" className={LABEL_CLASS}>
          {t("orderNumberLabel")}
        </label>
        <span id="order-number-hint" className={HINT_CLASS}>
          {t("orderNumberHint")}
        </span>
        {/* Mounted whether or not there is a message, so the error is announced
            when it appears rather than missed as an insertion. Between the hint
            and the input, as every field since ronde 4. */}
        <div role="status" aria-live="polite">
          <FieldError id="order-number-error" message={invalid ? t("error") : null} />
        </div>
        {/* An order number is Latin text with digits: left to right on /ar too. */}
        <input
          id="order-number"
          name="n"
          type="text"
          dir="ltr"
          defaultValue={raw}
          required
          maxLength={20}
          autoComplete="off"
          spellCheck={false}
          placeholder="BEH-2026-0001"
          aria-describedby={
            invalid ? "order-number-hint order-number-error" : "order-number-hint"
          }
          aria-invalid={invalid || undefined}
          className={`${inputClass(invalid)} max-w-[16rem] text-start`}
        />

        <button type="submit" className={`${buttonClass("primary")} mt-6`}>
          {t("findSubmit")}
        </button>
      </form>

      <p className="mt-4 text-sm leading-relaxed text-pierre">{t("privacyNote")}</p>
      <p className="mt-4 leading-relaxed text-pierre">{t("callShop")}</p>
      <ShopPhoneLine
        className="mt-1"
        label={tBoutique("phoneLabel")}
        value={SHOP.phone}
        kind="tel"
      />

      <Link
        href="/"
        className={`${buttonClass("secondary")} mt-6`}
      >
        {tConfirmation("backToShop")}
      </Link>
    </div>
  );
}
