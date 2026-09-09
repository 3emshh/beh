import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import {
  CATEGORY_PARAM,
  CatalogFilters,
  SIZE_PARAM,
  type CatalogSelection,
} from "@/components/catalog-filters";
import { PieceCard } from "@/components/product-card";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { listPieceFacets, listPieces } from "@/lib/catalog";
import { buildAlternates } from "@/lib/seo";

const BASE_PATH = "/pret-a-porter";

type SearchParams = Record<string, string | string[] | undefined>;

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
};

// Reads the database: never prerendered, and no generateStaticParams, so
// `next build` runs without a live PostgreSQL.
export const dynamic = "force-dynamic";

/**
 * One trimmed value out of a search param, or undefined.
 *
 * A repeated param (?taille=M&taille=L) keeps its first value, and the length
 * is capped so a hand-crafted URL cannot push an essay into a query. The
 * value itself is NOT checked against the known facets: an unknown value is
 * simply matched by nothing (Drizzle parameterises it), which is exactly the
 * empty state we want to show.
 */
function readParam(searchParams: SearchParams, name: string): string | undefined {
  const raw = searchParams[name];
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
  return value ? value.slice(0, 60) : undefined;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "pretAPorter" });
  return { title: t("title"), description: t("intro"), ...buildAlternates(locale, BASE_PATH) };
}

export default async function PretAPorterPage({ params, searchParams }: Props) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const selected: CatalogSelection = {
    category: readParam(query, CATEGORY_PARAM),
    size: readParam(query, SIZE_PARAM),
  };
  const hasFilters = Boolean(selected.category || selected.size);

  const [t, tCatalog, facets, pieces] = await Promise.all([
    getTranslations("pretAPorter"),
    getTranslations("catalog"),
    // Same selection as the list below: each chip is narrowed by the other
    // active filter, so clicking one can never land on an empty page.
    listPieceFacets(selected),
    listPieces(selected),
  ]);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl rtl:tracking-normal">
        {t("title")}
      </h1>
      <p className="mt-3 max-w-2xl text-lg text-charcoal-soft">{t("intro")}</p>

      <CatalogFilters facets={facets} selected={selected} basePath={BASE_PATH} />

      <section aria-labelledby="pieces-heading" className="mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2
            id="pieces-heading"
            className="text-2xl font-semibold tracking-tight rtl:tracking-normal"
          >
            {t("listHeading")}
          </h2>
          {/* aria-live: after a filter click the count is the only proof that
              anything happened for someone who does not see the grid. */}
          <p aria-live="polite" className="text-base text-muted">
            {tCatalog("results", { count: pieces.length })}
          </p>
        </div>

        {pieces.length === 0 ? (
          <div className="mt-6 rounded-card border border-sand bg-cream-deep p-5">
            {/* Without a filter there is nothing to remove: the "no match"
                wording would send the visitor looking for a selection that
                does not exist. */}
            <h3 className="text-lg font-semibold">
              {tCatalog(hasFilters ? "empty.title" : "empty.noneYetTitle")}
            </h3>
            <p className="mt-2 text-charcoal-soft">
              {tCatalog(hasFilters ? "empty.description" : "empty.noneYet")}
            </p>
            {hasFilters && (
              <Link
                href={BASE_PATH}
                className="tap mt-4 inline-flex items-center rounded-full bg-charcoal px-5 font-medium text-cream transition-colors hover:bg-charcoal-soft"
              >
                {tCatalog("empty.clearCta")}
              </Link>
            )}
          </div>
        ) : (
          <>
            {!hasFilters && <p className="mt-2 text-sm text-muted">{tCatalog("sortNote")}</p>}
            <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
              {pieces.map((piece, index) => (
                <li key={piece.id}>
                  <PieceCard piece={piece} locale={locale} priority={index === 0} />
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
