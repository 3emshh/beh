import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { listDeliverableWilayas } from "@/lib/checkout/shipping";
import { buildAlternates } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

/**
 * The checkout screen.
 *
 * The page reads the deliverable wilayas and their home-delivery price from the
 * database and hands them to the client form, so the shipping cost can appear
 * the instant a wilaya is picked, with no network round trip. That read makes
 * the page dynamic: no generateStaticParams, so `next build` never needs a
 * database. Communes load on demand through the `fetchCommunes` action.
 *
 * The cart itself lives in the visitor's browser and never reaches this server
 * component: only the form posts it, as ids and quantities.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "checkout" });
  return {
    title: t("title"),
    description: t("intro"),
    // A personal order form has nothing to offer a search engine.
    robots: { index: false, follow: true },
    ...buildAlternates(locale, "/commander"),
  };
}

export default async function CheckoutPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations("checkout");
  const wilayas = await listDeliverableWilayas();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl rtl:tracking-normal">
        {t("title")}
      </h1>
      <p className="mt-4 text-charcoal-soft">{t("intro")}</p>

      <div className="mt-5">
        <Link
          href="/panier"
          className="tap inline-flex items-center rounded-full border border-sand bg-cream px-5 text-base font-medium transition-colors hover:bg-cream-deep"
        >
          {t("backToCart")}
        </Link>
      </div>

      <CheckoutForm wilayas={wilayas} />
    </div>
  );
}
