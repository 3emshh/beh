/**
 * /admin/leads — every customer, what she has bought, and whether the owner is
 * allowed to write to her.
 *
 * The second half of that sentence is the point of the screen. Loi 18-05
 * requires prior, express consent before any commercial message, so a customer
 * without consent carries a worded badge next to her name (never a grey icon,
 * never colour alone) and the legal reason is stated once on the page, next to
 * the export button — the place where the rule is actually about to be broken.
 *
 * Reads and formats only; the SQL lives in src/lib/admin/leads.ts and the file
 * itself is written by the route handler in ./export/route.ts.
 */
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ConsentFilters } from "@/components/admin/leads/consent-filters";
import { ExportLink } from "@/components/admin/leads/export-link";
import { LeadCard } from "@/components/admin/leads/lead-card";
import { LeadSearch } from "@/components/admin/leads/lead-search";
import { CONSENT_PARAM, SEARCH_PARAM, type LeadsQuery } from "@/components/admin/leads/query";
import { AdminPage } from "@/components/admin/ui";
import { routing } from "@/i18n/routing";
import { requireAdmin } from "@/lib/admin/auth";
import { listCustomers, parseConsentFilter } from "@/lib/admin/leads";

/**
 * Reads the database on every request: never prerendered, never cached — and
 * `force-dynamic` is also what lets `next build` succeed with no PostgreSQL.
 */
export const dynamic = "force-dynamic";

/** The admin is French-only by decision; it is not locale-prefixed. */
const LOCALE = routing.defaultLocale;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: LOCALE, namespace: "admin.leads" });
  return {
    title: t("title"),
    // A page listing names, phone numbers and communes is never indexed.
    robots: { index: false, follow: false },
  };
}

/** First value of a search param: `?q=a&q=b` must not become an array. */
function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Cap on what is accepted from the URL. A 50 000-character `?q=` is not a
 * search, and the query would carry it into six LIKE terms.
 */
const MAX_SEARCH_LENGTH = 80;

export default async function AdminLeadsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // The layout guards too, but a page rendering names and phone numbers must not
  // depend on a layout for that: a layout is a rendering concern, not a security
  // boundary.
  await requireAdmin();
  setRequestLocale(LOCALE);

  const params = await searchParams;
  const query: LeadsQuery = {
    search: (firstParam(params[SEARCH_PARAM]) ?? "").slice(0, MAX_SEARCH_LENGTH),
    consent: parseConsentFilter(firstParam(params[CONSENT_PARAM])),
  };

  const t = await getTranslations({ locale: LOCALE, namespace: "admin.leads" });
  // ONE query, aggregates included. See src/lib/admin/leads.ts.
  const { rows, total, truncated } = await listCustomers(query);

  // Three different reasons for an empty list, three different sentences. Telling
  // her to "effacez la recherche" when the search box is empty and she simply
  // filtered on « Sans consentement » reads as a broken screen.
  // `query.consent !== "tous"` is also how `leadsHref()` decides whether the
  // param goes in the URL at all (src/components/admin/leads/query.ts): the two
  // tests must not drift apart.
  const hasSearch = query.search.trim().length > 0;
  const hasFilter = query.consent !== "tous";
  const emptyTitleKey = hasSearch || hasFilter ? "empty.title" : "empty.noneYetTitle";
  const emptyBodyKey = hasSearch
    ? "empty.description"
    : hasFilter
      ? "empty.noneForFilter"
      : "empty.noneYet";

  return (
    <AdminPage title={t("title")}>
      <p className="text-sm text-muted">{t("intro")}</p>

      <LeadSearch query={query} />
      <ConsentFilters query={query} />
      <ExportLink query={query} />

      {/* The legal limit, once, in words, above the list it explains. Not a
          tooltip and not inside a disclosure: something she can leave closed is
          something she never read. */}
      <p className="mt-4 rounded-card border border-accent-deep bg-accent-soft px-4 py-3 text-sm leading-relaxed text-charcoal">
        {t("noProspectionHelp")}
      </p>

      {/* The REAL total, which can exceed the cards rendered below. Hidden at
          zero: the empty state already says "Aucune cliente", and saying it
          twice reads like a bug. */}
      {total > 0 ? <p className="mt-4 text-sm text-muted">{t("count", { count: total })}</p> : null}

      {/* The count above is the real total; when the page shows fewer cards than
          that, say so and say where the whole list is. A silently short list is
          how someone concludes half her customers vanished. */}
      {truncated ? (
        <p className="mt-1 text-xs leading-relaxed font-medium text-charcoal-soft">
          {t("truncated", { count: rows.length })}
        </p>
      ) : null}

      {/* Which orders the money counts, so this screen and /admin/chiffres can
          never be read as disagreeing. */}
      {total > 0 ? (
        <p className="mt-1 text-xs leading-relaxed text-muted">{t("spentCaption")}</p>
      ) : null}

      {rows.length === 0 ? (
        <div className="mt-4 rounded-card bg-cream-deep/60 p-4">
          <h2 className="text-base font-semibold">{t(emptyTitleKey)}</h2>
          <p className="mt-1 text-sm text-charcoal-soft">{t(emptyBodyKey)}</p>
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-4">
          {rows.map((lead) => (
            <li key={lead.id}>
              <LeadCard lead={lead} />
            </li>
          ))}
        </ul>
      )}
    </AdminPage>
  );
}
