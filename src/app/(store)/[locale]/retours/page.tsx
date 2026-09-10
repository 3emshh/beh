import type { Metadata } from "next";
import { hasLocale, useTranslations } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { LegalPage, LegalSection } from "@/components/legal-page";
import { routing } from "@/i18n/routing";
import { buildAlternates } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "retours" });
  return { title: t("title"), description: t("intro"), ...buildAlternates(locale, "/retours") };
}

export default async function RetoursPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return <RetoursContent />;
}

function RetoursContent() {
  const t = useTranslations("retours");

  return (
    <LegalPage
      title={t("title")}
      intro={t("intro")}
      lastUpdatedLabel={t("lastUpdatedLabel")}
    >
      {/* The legal right first, and visually stronger than the commercial
          gesture below it: the two are constantly confused, and only one of
          them gives the customer her money back. */}
      <div className="rounded-card border border-accent-soft bg-accent-soft/40 p-5 sm:p-6">
        <LegalSection heading={t("legal.heading")}>
          <p>{t("legal.p1")}</p>
          <p>{t("legal.p2")}</p>
          <p>{t("legal.p3")}</p>
          <p className="font-medium text-charcoal">{t("legal.p4")}</p>
        </LegalSection>
      </div>

      <div className="rounded-card border border-sand bg-cream-deep p-5 sm:p-6">
        <LegalSection heading={t("exchange.heading")}>
          <p>{t("exchange.p1")}</p>
          <p className="font-medium text-charcoal">{t("exchange.p2")}</p>
          <p>{t("exchange.p3")}</p>
        </LegalSection>
      </div>

      <LegalSection heading={t("limits.heading")}>
        <p>{t("limits.p1")}</p>
        <p>{t("limits.p2")}</p>
      </LegalSection>

      <LegalSection heading={t("how.heading")}>
        <p>{t("how.p1")}</p>
        <p>{t("how.p2")}</p>
      </LegalSection>
    </LegalPage>
  );
}
