import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { BrandName } from "@/components/brand-name";
import { ShopDetail, ShopPhoneLine } from "@/components/shop-detail";
import { routing } from "@/i18n/routing";
import { buildAlternates } from "@/lib/seo";
import { SHOP } from "@/lib/shop-info";

type Props = { params: Promise<{ locale: string }> };

/**
 * Static page: it reads no database, so both locales are prerendered and
 * `next build` never needs a live PostgreSQL.
 */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "boutique" });
  return {
    title: t("title"),
    description: t("intro"),
    ...buildAlternates(locale, "/boutique"),
  };
}

/**
 * The visitor chooses whether to open a map, and nothing is fetched from a
 * foreign host while they read this page: an embedded map (Google iframe,
 * Leaflet tiles, a static map image) would send their IP to a third party on
 * page load, which the project forbids. A search query is used rather than
 * coordinates so we do not publish a pin we have not verified on the ground.
 */
const MAP_URL = `https://www.openstreetmap.org/search?query=${encodeURIComponent(
  "Centre commercial Mohammed Yamoul, Bab Ezzouar, Alger",
)}`;

const DIRECTION_STEPS = ["step1", "step2", "step3"] as const;

function ExternalLinkIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-5 shrink-0 rtl:-scale-x-100"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M14 4h6v6" />
      <path d="M20 4 11 13" />
      <path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
    </svg>
  );
}

type CardProps = {
  id: string;
  heading: string;
  children: ReactNode;
};

function Card({ id, heading, children }: CardProps) {
  return (
    <section
      aria-labelledby={id}
      className="rounded-card border border-sand bg-cream-deep p-5 text-start sm:p-6"
    >
      <h2
        id={id}
        className="text-xl font-semibold tracking-tight rtl:tracking-normal"
      >
        {heading}
      </h2>
      <div className="mt-3 leading-relaxed">{children}</div>
    </section>
  );
}

export default async function BoutiquePage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations("boutique");
  const tSteps = await getTranslations("boutique.directions");

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
      <header className="text-start">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl rtl:tracking-normal">
          {t("title")}
        </h1>
        <p className="mt-3 max-w-2xl text-lg leading-relaxed text-charcoal-soft">
          {t("intro")}
        </p>
      </header>

      <div className="mt-8 grid gap-4 sm:mt-10 sm:grid-cols-2 sm:gap-6">
        <Card id="boutique-address" heading={t("addressHeading")}>
          {/* The floor is the one thing a visitor standing in the mall needs
              first, so it leads the block and stays visually strongest. */}
          <address className="not-italic text-charcoal-soft">
            <span className="block text-lg font-semibold text-charcoal">
              {t("floor")}
            </span>
            <span className="block">{t("mall")}</span>
            <span className="block">{t("city")}</span>
          </address>
          <ShopDetail
            className="mt-3"
            label={t("storeNumberLabel")}
            value={SHOP.storeNumber}
          />
        </Card>

        <Card id="boutique-hours" heading={t("hoursHeading")}>
          <ShopDetail value={SHOP.openingHours} />
        </Card>

        <Card id="boutique-contact" heading={t("contactHeading")}>
          {/* Both lines become real, tappable links the moment a number lands in
              src/lib/shop-info.ts; until then they print "à confirmer" and no
              anchor at all — a dead `tel:` on the page a customer opens in order
              to call the shop is worse than plain text. */}
          <ShopPhoneLine label={t("phoneLabel")} value={SHOP.phone} kind="tel" />
          <ShopPhoneLine
            className="mt-2"
            label={t("whatsappLabel")}
            value={SHOP.whatsapp}
            kind="whatsapp"
          />
          <p className="mt-3 text-muted">{t("phoneNote")}</p>
          <p className="mt-2 text-muted">{t("whatsappNote")}</p>
        </Card>

        <Card id="boutique-pickup" heading={t("pickupHeading")}>
          <p className="text-charcoal-soft">{t("pickupNote")}</p>
        </Card>
      </div>

      <section
        aria-labelledby="boutique-directions"
        className="mt-8 text-start sm:mt-10"
      >
        <h2
          id="boutique-directions"
          className="text-2xl font-semibold tracking-tight rtl:tracking-normal"
        >
          {t("directionsHeading")}
        </h2>
        {/* The <ol> carries the order for assistive technology; the coloured
            badge repeats it visually and is hidden from it. Flex + gap follow
            the writing direction, so the badges sit at the start on /ar too. */}
        <ol className="mt-4 space-y-4">
          {DIRECTION_STEPS.map((step, index) => (
            <li key={step} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft font-semibold text-accent-deep"
              >
                {index + 1}
              </span>
              {/* The Latin brand inside an Arabic sentence must be isolated,
                  otherwise the sentence-final full stop is reordered to the
                  wrong end of the line. Same <brand> tag as footer.copyright. */}
              <span className="text-base leading-relaxed text-charcoal-soft">
                {tSteps.rich(step, {
                  brand: (chunks) => <BrandName>{chunks}</BrandName>,
                })}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-labelledby="boutique-map"
        className="mt-8 rounded-card border border-sand p-5 text-start sm:mt-10 sm:p-6"
      >
        <h2
          id="boutique-map"
          className="text-2xl font-semibold tracking-tight rtl:tracking-normal"
        >
          {t("mapHeading")}
        </h2>
        <p className="mt-3 leading-relaxed text-charcoal-soft">
          {t("mapNote")}
        </p>
        <a
          href={MAP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="tap mt-4 inline-flex max-w-full items-center gap-2 rounded-full bg-charcoal px-5 py-2 font-semibold text-cream transition-colors hover:bg-charcoal-soft"
        >
          {t("mapLink")}
          <ExternalLinkIcon />
        </a>
      </section>
    </div>
  );
}
