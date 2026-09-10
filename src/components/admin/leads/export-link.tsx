import { useTranslations } from "next-intl";
import { leadsHref, type LeadsQuery } from "@/components/admin/leads/query";

/**
 * The CSV download, and the sentence that says what is in it.
 *
 * A plain `<a>`, deliberately NOT a `next/link` and NOT a server action:
 *   - `next/link` would PREFETCH the href, which means generating the whole CSV
 *     on the server every time this page renders on a phone. A download is not
 *     a page and must never be prefetched.
 *   - a server action returning a blob has to be turned into an object URL by
 *     client JavaScript before anything is saved, which on a phone browser is
 *     the flakiest part of the whole screen. The browser's own download of a
 *     `Content-Disposition: attachment` response is the boring, working path.
 *
 * The href carries the SAME query as the page, so the file is always the list
 * she is looking at — and the second line says which set that is, because
 * "exporter" is the one button on this screen with a legal consequence.
 */
export function ExportLink({ query }: { query: LeadsQuery }): React.JSX.Element {
  const t = useTranslations("admin.leads");

  // Which set the file will contain, in her words: each branch NAMES the active
  // filter in one line, because that is what a caption under a download button
  // is for. The loi 18-05 explanation itself stays on the page, once, in the
  // callout below — repeating that whole paragraph here a few hundred pixels
  // from the first copy is how a legal sentence becomes a sentence she skips.
  const scopeNote =
    query.consent === "oui"
      ? t("export.filtered")
      : query.consent === "non"
        ? t("export.noConsent")
        : t("export.all");

  return (
    <div className="mt-4 rounded-card border border-sand bg-cream px-4 py-4">
      <a
        href={leadsHref(query, "/admin/leads/export")}
        className="tap inline-flex w-full items-center justify-center rounded-full bg-accent px-4 py-3 text-base font-semibold text-cream transition-colors hover:bg-accent-deep"
      >
        {t("export.button")}
      </a>
      <p className="mt-2 text-xs leading-relaxed text-muted">{t("export.hint")}</p>
      <p className="mt-1 text-xs leading-relaxed font-medium text-charcoal-soft">{scopeNote}</p>
    </div>
  );
}
