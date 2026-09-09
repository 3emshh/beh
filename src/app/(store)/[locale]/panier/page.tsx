import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { CartContents } from "@/components/cart/cart-contents";
import { routing } from "@/i18n/routing";
import { buildAlternates } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

// The cart lives in the visitor's browser, so this page never touches the
// database and stays statically rendered; only <CartContents /> is client-side.
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "cart" });
  return {
    title: t("title"),
    description: t("shippingNote"),
    // A personal cart has nothing to offer a search engine.
    robots: { index: false, follow: true },
    ...buildAlternates(locale, "/panier"),
  };
}

export default async function CartPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations("cart");

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl rtl:tracking-normal">
        {t("title")}
      </h1>
      <CartContents />
    </div>
  );
}
