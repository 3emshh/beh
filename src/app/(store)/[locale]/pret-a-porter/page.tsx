import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { buildAlternates } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "pretAPorter" });
  return { title: t("title"), description: t("intro"), ...buildAlternates(locale, "/pret-a-porter") };
}

export default async function PretAPorterPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations("pretAPorter");

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl rtl:tracking-normal">
        {t("title")}
      </h1>
      <p className="mt-3 max-w-2xl text-lg text-charcoal-soft">{t("intro")}</p>
      <p className="mt-8 rounded-card border border-sand bg-cream-deep p-5 text-muted">
        {t("comingSoon")}
      </p>
    </div>
  );
}
