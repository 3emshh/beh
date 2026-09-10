/**
 * The /admin/leads URL, in one place.
 *
 * Pure string building, no database and no React, so the page, the filter links
 * and the export link cannot drift apart: every one of them builds its href from
 * this function, which is why changing a filter never loses the search box's
 * content and exporting always matches what is on screen.
 */
import type { LeadConsentFilter } from "@/lib/admin/leads";

/** `?q=` — the single search box (name or phone). */
export const SEARCH_PARAM = "q";

/** `?consentement=` — tous | oui | non. */
export const CONSENT_PARAM = "consentement";

export interface LeadsQuery {
  search: string;
  consent: LeadConsentFilter;
}

/**
 * `/admin/leads?...` (or the export route) carrying the CURRENT filters.
 *
 * Empty values are left out rather than written as `q=`: the address bar is
 * something she looks at and sometimes bookmarks.
 */
export function leadsHref(
  { search, consent }: LeadsQuery,
  path: "/admin/leads" | "/admin/leads/export" = "/admin/leads",
): string {
  const params = new URLSearchParams();
  if (search.trim().length > 0) params.set(SEARCH_PARAM, search.trim());
  if (consent !== "tous") params.set(CONSENT_PARAM, consent);
  const query = params.toString();
  return query.length > 0 ? `${path}?${query}` : path;
}
