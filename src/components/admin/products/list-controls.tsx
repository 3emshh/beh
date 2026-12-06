// next/link, NOT @/i18n/navigation: /admin is not locale-prefixed.
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonClass, inputClass } from "@/components/ui/controls";
import { ALL_KINDS_FILTER, PRODUCT_FILTERS, type ProductKindFilter } from "@/lib/admin/products";

/**
 * The two controls above the list: one search box, three kind chips.
 *
 * Both are plain HTML — a GET <form> and three <a> — so the filter survives a
 * reload, can be bookmarked ("mes lots" on her home screen), needs no JavaScript
 * and costs no client bundle. The URL is the state: `?q=robe&type=piece`.
 */

/** Chip label per filter. Explicit map: a renamed key must be a compile error. */
const FILTER_LABEL_KEY = {
  [ALL_KINDS_FILTER]: "filter.all",
  lot: "filter.lots",
  piece: "filter.pieces",
} as const satisfies Record<ProductKindFilter, `filter.${string}`>;

function href(kind: ProductKindFilter, search: string): string {
  const params = new URLSearchParams();
  if (kind !== ALL_KINDS_FILTER) params.set("type", kind);
  if (search) params.set("q", search);
  const query = params.toString();
  return query ? `/admin/produits?${query}` : "/admin/produits";
}

export async function ProductListControls({
  kind,
  search,
}: {
  kind: ProductKindFilter;
  search: string;
}) {
  const t = await getTranslations("admin.products");

  return (
    <div className="mt-3">
      <form action="/admin/produits" method="get" className="flex gap-3">
        {/* The kind filter must survive a search, so it rides along hidden. */}
        {kind === ALL_KINDS_FILTER ? null : <input type="hidden" name="type" value={kind} />}
        <label htmlFor="product-search" className="sr-only">
          {t("search.label")}
        </label>
        <input
          id="product-search"
          type="search"
          name="q"
          defaultValue={search}
          placeholder={t("search.placeholder")}
          autoComplete="off"
          className={`${inputClass(false, { inline: true })} min-w-0 flex-1 placeholder:text-pierre`}
        />
        <button
          type="submit"
          className={`${buttonClass("secondary")} shrink-0`}
        >
          {t("search.label")}
        </button>
      </form>

      <nav aria-label={t("filter.heading")} className="mt-3">
        <ul className="flex flex-wrap gap-3">
          {PRODUCT_FILTERS.map((filter) => {
            const isActive = filter === kind;
            return (
              <li key={filter}>
                <Link
                  href={href(filter, search)}
                  aria-current={isActive ? "page" : undefined}
                  className={`inline-flex min-h-12 min-w-12 items-center justify-center rounded-control border-2 px-3 text-base font-semibold ${
                    isActive
                      ? "border-feuille bg-feuille text-chaux"
                      : "border-ligne bg-chaux text-encre hover:bg-chaux-ombree"
                  }`}
                >
                  {t(FILTER_LABEL_KEY[filter])}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
