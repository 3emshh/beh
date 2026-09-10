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
  const t = await getTranslations({ locale, namespace: "confidentialite" });
  return {
    title: t("title"),
    description: t("intro"),
    ...buildAlternates(locale, "/confidentialite"),
  };
}

export default async function ConfidentialitePage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return <ConfidentialiteContent />;
}

function ConfidentialiteContent() {
  const t = useTranslations("confidentialite");

  return (
    <LegalPage
      title={t("title")}
      intro={t("intro")}
      lastUpdatedLabel={t("lastUpdatedLabel")}
    >
      <LegalSection heading={t("collected.heading")}>
        <p>{t("collected.p1")}</p>
        <p>{t("collected.p2")}</p>
        <p>{t("collected.p3")}</p>
      </LegalSection>

      <LegalSection heading={t("why.heading")}>
        <p>{t("why.p1")}</p>
        <p>{t("why.p2")}</p>
      </LegalSection>

      <LegalSection heading={t("where.heading")}>
        <p>{t("where.p1")}</p>
        <p>{t("where.p2")}</p>
        <p>{t("where.p3")}</p>
      </LegalSection>

      {/* The consent promise, highlighted: it is the same commitment the
          checkbox at checkout makes, and the two must not drift apart. */}
      <div className="rounded-card border border-accent-soft bg-accent-soft/40 p-5 sm:p-6">
        <LegalSection heading={t("consent.heading")}>
          <p className="font-medium text-charcoal">{t("consent.p1")}</p>
          <p>{t("consent.p2")}</p>
          <p>{t("consent.p3")}</p>
        </LegalSection>
      </div>

      <LegalSection heading={t("rights.heading")}>
        <p>{t("rights.p1")}</p>
        <p>{t("rights.p2")}</p>
        <p>{t("rights.p3")}</p>
        <p>{t("rights.p4")}</p>
      </LegalSection>

      <LegalSection heading={t("retention.heading")}>
        <p>{t("retention.p1")}</p>
        <p>{t("retention.p2")}</p>
      </LegalSection>

      <LegalSection heading={t("contact.heading")}>
        <p>{t("contact.p1")}</p>
      </LegalSection>
    </LegalPage>
  );
}
