import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { CartOrderSummary } from "@/components/cart/cart-contents";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { buildAlternates } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

// Phase 2 stub: heading, notice and a read-only recap. The order form, its
// validation and the order creation are phase 3 — nothing is submitted here.
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "checkout" });
  return {
    title: t("title"),
    description: t("comingSoon"),
    robots: { index: false, follow: true },
    ...buildAlternates(locale, "/commander"),
  };
}

export default async function CheckoutPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations("checkout");

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl rtl:tracking-normal">
        {t("title")}
      </h1>
      <p className="mt-4 rounded-card border border-sand bg-cream-deep p-5 text-charcoal-soft">
        {t("comingSoon")}
      </p>

      <CartOrderSummary />

      <div className="mt-6">
        <Link
          href="/panier"
          className="tap inline-flex items-center rounded-full border border-sand bg-cream px-5 text-base font-medium transition-colors hover:bg-cream-deep"
        >
          {t("backToCart")}
        </Link>
      </div>
    </div>
  );
}
