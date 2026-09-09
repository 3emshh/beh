import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { LotCard } from "@/components/product-card";
import { routing } from "@/i18n/routing";
import { listLots } from "@/lib/catalog";
import { buildAlternates } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

// Reads the database, so it must never be prerendered: `next build` runs
// without a live PostgreSQL. For the same reason there is no
// generateStaticParams here.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "friperie" });
  return { title: t("title"), description: t("intro"), ...buildAlternates(locale, "/friperie") };
}

export default async function FriperiePage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [t, lots] = await Promise.all([getTranslations("friperie"), listLots()]);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl rtl:tracking-normal">
        {t("title")}
      </h1>
      <p className="mt-3 max-w-2xl text-lg text-charcoal-soft">{t("intro")}</p>

      {/* A lot is sold as a whole: there is nothing to choose, and saying so
          here saves the customer from hunting for a size selector. */}
      <p className="mt-4 max-w-2xl rounded-card border border-sand bg-cream-deep p-4 text-base text-charcoal-soft">
        {t("noSizes")}
      </p>

      <section aria-labelledby="lots-heading" className="mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2
            id="lots-heading"
            className="text-2xl font-semibold tracking-tight rtl:tracking-normal"
          >
            {t("listHeading")}
          </h2>
          <p className="text-base text-muted">{t("results", { count: lots.length })}</p>
        </div>

        {lots.length === 0 ? (
          <div className="mt-6 rounded-card border border-sand bg-cream-deep p-5">
            {/* Not the catalogue's "no match" copy: this page has no filters,
                so telling the visitor to remove one would be nonsense, and it
                counts in lots rather than in articles. */}
            <h3 className="text-lg font-semibold">{t("emptyTitle")}</h3>
            <p className="mt-2 text-charcoal-soft">{t("emptyDescription")}</p>
          </div>
        ) : (
          <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
            {lots.map((lot, index) => (
              <li key={lot.id}>
                {/* Only the first card preloads its image: it is the one
                    above the fold on a phone. */}
                <LotCard lot={lot} locale={locale} priority={index === 0} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
