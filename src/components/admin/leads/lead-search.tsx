import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  CONSENT_PARAM,
  leadsHref,
  SEARCH_PARAM,
  type LeadsQuery,
} from "@/components/admin/leads/query";

/**
 * The one search box: a name or a phone number, in any format.
 *
 * A plain `<form method="get">`, not a client component with an onChange:
 *   - it works with no JavaScript, on a phone browser that failed to load a
 *     chunk on the shop's connection;
 *   - the query ends up IN the URL, so a reload keeps it, a bookmark keeps it,
 *     and the CSV export link (which is built from the same URL) exports exactly
 *     what she is looking at.
 * The consent filter rides along in a hidden field, so searching does not throw
 * away the filter she just chose.
 *
 * `type="search"` and `inputMode="search"`; NOT `type="tel"`, even though half
 * the searches are phone numbers — a numeric keypad would make the other half
 * impossible.
 */
export function LeadSearch({ query }: { query: LeadsQuery }): React.JSX.Element {
  const t = useTranslations("admin.leads");
  const hasSearch = query.search.trim().length > 0;

  return (
    <form action="/admin/leads" method="get" className="mt-4" role="search">
      {query.consent === "tous" ? null : (
        <input type="hidden" name={CONSENT_PARAM} value={query.consent} />
      )}

      <label htmlFor="leads-search" className="block text-sm font-medium text-charcoal-soft">
        {t("search.label")}
      </label>

      <div className="mt-1.5 flex gap-2">
        <input
          id="leads-search"
          name={SEARCH_PARAM}
          type="search"
          inputMode="search"
          autoComplete="off"
          defaultValue={query.search}
          placeholder={t("search.placeholder")}
          aria-describedby="leads-search-hint"
          className="tap min-w-0 flex-1 rounded-full border border-sand bg-cream px-4 text-base text-charcoal placeholder:text-muted"
        />
        {/* Icon-only, with the label read out by a screen reader: at 320 px a
            button spelling "Rechercher une cliente" would leave the input
            barely wider than the placeholder. Still 44 px square. */}
        <button
          type="submit"
          className="tap flex shrink-0 items-center justify-center rounded-full bg-charcoal px-4 text-cream transition-colors hover:bg-charcoal-soft"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m16.5 16.5 4 4" />
          </svg>
          <span className="sr-only">{t("search.label")}</span>
        </button>
      </div>

      <p id="leads-search-hint" className="mt-1.5 text-xs leading-relaxed text-muted">
        {t("search.hint")}
      </p>

      {hasSearch ? (
        <p className="mt-1">
          {/* Clearing keeps the consent filter: the two are independent choices.
              A link and not a reset button, so it works without JavaScript. */}
          <Link
            href={leadsHref({ search: "", consent: query.consent })}
            className="tap inline-flex items-center text-sm font-medium text-accent-deep underline decoration-accent-soft underline-offset-4"
          >
            {t("search.clear")}
          </Link>
        </p>
      ) : null}
    </form>
  );
}
