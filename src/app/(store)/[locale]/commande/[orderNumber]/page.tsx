import type { Metadata } from "next";
import { ShopPhoneLine } from "@/components/shop-detail";
import { SHOP } from "@/lib/shop-info";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { OrderConfirmation } from "@/components/order/order-confirmation";
import { OrderLookupForm } from "@/components/order/order-lookup-form";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getOrderForCookie } from "@/lib/checkout/order-lookup";
import { orderNumberSchema } from "@/lib/checkout/schema";
import { buildAlternates } from "@/lib/seo";

type Props = { params: Promise<{ locale: string; orderNumber: string }> };

/**
 * Reads the order and the visitor's cookie, so it can never be prerendered and
 * must never be cached. No `generateStaticParams`, so `next build` still runs
 * without a database.
 */
export const dynamic = "force-dynamic";

/**
 * The shape is checked before anything touches the database: a URL segment
 * that cannot be an order number is answered from memory, and nothing is
 * queried or asked of the visitor for it.
 *
 * `orderNumberSchema` already trims and upper-cases `BEH-YYYY-NNNN` (four
 * digits or more: the yearly counter is zero-padded to four but may grow past
 * 9999 rather than wrap), and it is the single place that shape is written
 * down for the whole checkout.
 */
function normalizeOrderNumber(raw: string): string | null {
  const parsed = orderNumberSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, orderNumber } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "lookup" });
  const number = normalizeOrderNumber(orderNumber);

  return {
    // Deliberately neutral: the same title whether the order exists or not, so
    // even a browser tab or a shared link says nothing about it.
    title:
      number === null
        ? t("notFoundTitle")
        : `${t("orderNumberLabel")} ${number}`,
    // Never indexed and never followed: an order page holds a name, a phone
    // number and an address, and the numbers are guessable.
    robots: { index: false, follow: false },
    ...buildAlternates(locale, `/commande/${encodeURIComponent(number ?? "")}`),
  };
}

export default async function OrderPage({ params }: Props) {
  const { locale, orderNumber } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const number = normalizeOrderNumber(orderNumber);
  if (number === null) return <UnknownOrder />;

  // The cookie the order-creating action set on this browser. A NULL token in
  // the database matches nothing, so an order created before this column
  // existed can only be opened with the phone form below.
  const order = await getOrderForCookie(number);

  // The database is down. Sending her to the phone form would be a lie: it
  // would refuse her too, and then tell her she typed her own number wrong.
  if (order === "unavailable") return <LookupUnavailable orderNumber={number} />;
  if (order !== null) return <OrderConfirmation order={order} />;

  return <LookupGate orderNumber={number} />;
}

/**
 * The read failed. Nothing here depends on whether the order exists — the same
 * panel is shown for a number that does and one that does not — so it stays as
 * mute as every other state of this route.
 */
async function LookupUnavailable({ orderNumber }: { orderNumber: string }) {
  const t = await getTranslations("lookup");
  const tBoutique = await getTranslations("boutique");

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-10 text-start sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight rtl:tracking-normal">
        {t("title")}
      </h1>

      <div className="mt-6 rounded-card border border-sand bg-cream-deep p-5">
        <p className="text-sm font-medium text-muted">{t("orderNumberLabel")}</p>
        <p className="mt-1">
          <bdi dir="ltr" className="text-xl font-semibold tabular-nums">
            {orderNumber}
          </bdi>
        </p>
        <p className="mt-4 leading-relaxed text-charcoal-soft">{t("unavailable")}</p>
      </div>

      <ShopPhoneLine
        className="mt-4"
        label={tBoutique("phoneLabel")}
        value={SHOP.phone}
        kind="tel"
      />
    </div>
  );
}

/**
 * A segment that is not an order number at all. It gets no phone form: no
 * order can ever match it, so asking for a phone number would only collect a
 * personal datum for nothing.
 */
async function UnknownOrder() {
  const t = await getTranslations("lookup");
  const tBoutique = await getTranslations("boutique");
  const tConfirmation = await getTranslations("confirmation");

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-10 text-start sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight rtl:tracking-normal">
        {t("notFoundTitle")}
      </h1>
      <p className="mt-4 leading-relaxed text-charcoal-soft">{t("callShop")}</p>
      <ShopPhoneLine
        className="mt-2"
        label={tBoutique("phoneLabel")}
        value={SHOP.phone}
        kind="tel"
      />
      <Link
        href="/"
        className="tap mt-6 inline-flex items-center rounded-full border border-sand bg-cream px-5 font-medium transition-colors hover:bg-cream-deep"
      >
        {tConfirmation("backToShop")}
      </Link>
    </div>
  );
}

/**
 * A well-formed order number opened from a browser that holds no token for it.
 * The screen is identical whether that order exists or not.
 */
async function LookupGate({ orderNumber }: { orderNumber: string }) {
  const t = await getTranslations("lookup");
  const tBoutique = await getTranslations("boutique");

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-10 text-start sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight rtl:tracking-normal">
        {t("title")}
      </h1>
      <p className="mt-4 leading-relaxed text-charcoal-soft">{t("intro")}</p>

      <div className="mt-6 rounded-card border border-sand bg-cream-deep p-5">
        <p className="text-sm font-medium text-muted">{t("orderNumberLabel")}</p>
        {/* Only what the visitor already typed in the address bar is echoed
            here — that it is displayed proves nothing about it existing. */}
        <p className="mt-1">
          <bdi dir="ltr" className="text-xl font-semibold tabular-nums">
            {orderNumber}
          </bdi>
        </p>

        <OrderLookupForm orderNumber={orderNumber} />
      </div>

      <p className="mt-4 text-sm leading-relaxed text-muted">
        {t("privacyNote")}
      </p>
      <p className="mt-4 leading-relaxed text-charcoal-soft">{t("callShop")}</p>
      <ShopPhoneLine
        className="mt-1"
        label={tBoutique("phoneLabel")}
        value={SHOP.phone}
        kind="tel"
      />
    </div>
  );
}
