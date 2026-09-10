import Link from "next/link";
import { useTranslations } from "next-intl";
// next/link, NOT @/i18n/navigation: /admin lives outside [locale], and a
// locale-aware Link would send her to /fr/admin/leads, which does not exist.
import { leadsHref, type LeadsQuery } from "@/components/admin/leads/query";
import { LEAD_CONSENT_FILTERS, type LeadConsentFilter } from "@/lib/admin/leads";

/** Chip label per filter. An explicit map, so renaming a key breaks the build. */
const FILTER_LABEL_KEY = {
  tous: "filter.all",
  oui: "filter.consent",
  non: "filter.noConsent",
} as const satisfies Record<LeadConsentFilter, `filter.${string}`>;

/**
 * The consent filter: three plain links carrying `?consentement=`.
 *
 * Links, so the choice lives in the URL — it survives a reload, it can be
 * bookmarked ("mes clientes avec consentement" on her home screen), it needs no
 * JavaScript, and the CSV export link is built from the same query, which is the
 * whole reason the export cannot disagree with the screen.
 *
 * They wrap instead of scrolling sideways: at 320 px a horizontal strip hides
 * the last chip behind a gesture nobody discovers.
 */
export function ConsentFilters({ query }: { query: LeadsQuery }): React.JSX.Element {
  const t = useTranslations("admin.leads");

  return (
    <nav aria-label={t("filter.heading")} className="mt-4">
      <ul className="flex flex-wrap gap-2">
        {LEAD_CONSENT_FILTERS.map((filter) => {
          const isActive = filter === query.consent;
          return (
            <li key={filter}>
              <Link
                // Changing the filter KEEPS the search box: she is looking for
                // one woman and wondering whether she may write to her.
                href={leadsHref({ search: query.search, consent: filter })}
                aria-current={isActive ? "page" : undefined}
                className={`tap inline-flex items-center rounded-full border px-3 text-sm font-medium transition-colors ${
                  isActive
                    ? "border-accent bg-accent text-cream"
                    : "border-sand bg-cream text-charcoal-soft hover:bg-cream-deep"
                }`}
              >
                {t(FILTER_LABEL_KEY[filter])}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
