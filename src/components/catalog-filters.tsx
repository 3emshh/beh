import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { PieceFacets } from "@/lib/catalog";
import { categoryLabel, sizeLabel } from "@/lib/display";

/**
 * Filters live in the URL, in French, so a filtered list is shareable and
 * works with JavaScript disabled: /pret-a-porter?categorie=robe&taille=M.
 * The page reads these exact names from its searchParams.
 */
export const CATEGORY_PARAM = "categorie";
export const SIZE_PARAM = "taille";

export interface CatalogSelection {
  category?: string;
  size?: string;
}

type CatalogFiltersProps = {
  facets: PieceFacets;
  selected: CatalogSelection;
  /** Locale-less path of the list the filters belong to, e.g. "/pret-a-porter". */
  basePath: string;
};

/** Locale-less href for a selection; an empty selection is the bare list path. */
function hrefFor(basePath: string, selection: CatalogSelection): string {
  const params = new URLSearchParams();
  if (selection.category) params.set(CATEGORY_PARAM, selection.category);
  if (selection.size) params.set(SIZE_PARAM, selection.size);
  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}

type ChipProps = {
  href: string;
  active: boolean;
  children: React.ReactNode;
};

function Chip({ href, active, children }: ChipProps) {
  const tone = active
    ? "bg-charcoal text-cream"
    : "border border-sand bg-cream text-charcoal hover:bg-cream-deep";
  return (
    <Link
      href={href}
      // aria-current tells a screen reader which chip is on; the filled style
      // says the same thing to everyone else.
      aria-current={active ? "true" : undefined}
      className={`tap inline-flex items-center rounded-full px-4 py-1 text-base font-medium transition-colors ${tone}`}
    >
      {children}
    </Link>
  );
}

/**
 * Category and size chips for the piece list.
 *
 * Every chip is a plain link: clicking the active one removes that filter and
 * keeps the other, so no JavaScript is involved anywhere in filtering.
 */
export async function CatalogFilters({ facets, selected, basePath }: CatalogFiltersProps) {
  const t = await getTranslations("catalog");
  const hasFilters = Boolean(selected.category || selected.size);

  return (
    <section aria-labelledby="catalog-filters-heading" className="mt-6">
      <h2 id="catalog-filters-heading" className="sr-only">
        {t("filters.heading")}
      </h2>

      {facets.categories.length > 0 && (
        <div className="mt-3">
          <h3 id="catalog-filter-category" className="text-sm font-medium text-muted">
            {t("filters.category")}
          </h3>
          <ul
            aria-labelledby="catalog-filter-category"
            className="mt-2 flex flex-wrap items-center gap-2"
          >
            <li>
              <Chip
                href={hrefFor(basePath, { size: selected.size })}
                active={!selected.category}
              >
                {t("filters.all")}
              </Chip>
            </li>
            {facets.categories.map((category) => {
              const active = selected.category === category;
              return (
                <li key={category}>
                  <Chip
                    href={hrefFor(basePath, {
                      category: active ? undefined : category,
                      size: selected.size,
                    })}
                    active={active}
                  >
                    {categoryLabel(t, category)}
                  </Chip>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {facets.sizes.length > 0 && (
        <div className="mt-4">
          <h3 id="catalog-filter-size" className="text-sm font-medium text-muted">
            {t("filters.size")}
          </h3>
          <ul
            aria-labelledby="catalog-filter-size"
            className="mt-2 flex flex-wrap items-center gap-2"
          >
            <li>
              <Chip
                href={hrefFor(basePath, { category: selected.category })}
                active={!selected.size}
              >
                {t("filters.all")}
              </Chip>
            </li>
            {facets.sizes.map((size) => {
              const active = selected.size === size;
              return (
                <li key={size}>
                  <Chip
                    href={hrefFor(basePath, {
                      category: selected.category,
                      size: active ? undefined : size,
                    })}
                    active={active}
                  >
                    {sizeLabel(t, size)}
                  </Chip>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {hasFilters && (
        <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="text-muted">{t("filters.applied")}</span>
          <Link
            href={basePath}
            className="tap inline-flex items-center font-medium text-accent-deep underline underline-offset-4"
          >
            {t("filters.clear")}
          </Link>
        </p>
      )}
    </section>
  );
}
