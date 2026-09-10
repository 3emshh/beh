import type { Metadata } from "next";
import { hasLocale, useTranslations } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { LegalPage, LegalSection } from "@/components/legal-page";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { buildAlternates } from "@/lib/seo";
import { SHOP, isPending } from "@/lib/shop-info";

type Props = { params: Promise<{ locale: string }> };

/** Static: no database, so both locales are prerendered. */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "cgv" });
  return { title: t("title"), description: t("intro"), ...buildAlternates(locale, "/cgv") };
}

export default async function CgvPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return <CgvContent />;
}

function CgvContent() {
  const t = useTranslations("cgv");
  const tCommon = useTranslations("common");
  const tFooter = useTranslations("footer.legal");

  // The register number is one of the values the owner still owes us; until it
  // arrives the sentence says so rather than carrying an invented number.
  const register = isPending(SHOP.commercialRegister)
    ? tCommon("pending")
    : SHOP.commercialRegister;

  return (
    <LegalPage
      title={t("title")}
      intro={t("intro")}
      lastUpdatedLabel={t("lastUpdatedLabel")}
    >
      <LegalSection heading={t("seller.heading")}>
        <p>{t("seller.p1")}</p>
        <p>{t("seller.p2", { register })}</p>
        <p>{t("seller.p3")}</p>
      </LegalSection>

      <LegalSection heading={t("products.heading")}>
        <p>{t("products.p1")}</p>
        <p>{t("products.p2")}</p>
      </LegalSection>

      <LegalSection heading={t("prices.heading")}>
        <p>{t("prices.p1")}</p>
        <p>{t("prices.p2")}</p>
        <p>{t("prices.p3")}</p>
      </LegalSection>

      <LegalSection heading={t("order.heading")}>
        <p>{t("order.p1")}</p>
        <p>{t("order.p2")}</p>
        <p>{t("order.p3")}</p>
      </LegalSection>

      <LegalSection heading={t("payment.heading")}>
        <p>{t("payment.p1")}</p>
        <p>{t("payment.p2")}</p>
      </LegalSection>

      <LegalSection heading={t("delivery.heading")}>
        <p>{t("delivery.p1")}</p>
        <p>{t("delivery.p2")}</p>
        <p>{t("delivery.p3")}</p>
      </LegalSection>

      <LegalSection heading={t("availability.heading")}>
        <p>{t("availability.p1")}</p>
      </LegalSection>

      <LegalSection heading={t("withdrawal.heading")}>
        <p>
          {t("withdrawal.p1")}{" "}
          <Link
            href="/retours"
            className="underline underline-offset-4 hover:text-accent-deep"
          >
            {tFooter("retours")}
          </Link>
        </p>
      </LegalSection>

      <LegalSection heading={t("data.heading")}>
        <p>
          {t("data.p1")}{" "}
          <Link
            href="/confidentialite"
            className="underline underline-offset-4 hover:text-accent-deep"
          >
            {tFooter("confidentialite")}
          </Link>
        </p>
      </LegalSection>

      <LegalSection heading={t("contact.heading")}>
        <p>{t("contact.p1")}</p>
      </LegalSection>
    </LegalPage>
  );
}
