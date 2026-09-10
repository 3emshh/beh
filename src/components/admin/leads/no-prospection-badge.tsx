import { useTranslations } from "next-intl";

/**
 * "Pas de messages commerciaux" — the badge a customer WITHOUT consent carries.
 *
 * ---------------------------------------------------------------------------
 * Why this is words and not a grey icon
 * ---------------------------------------------------------------------------
 * Loi 18-05 (commerce électronique) forbids electronic prospection without
 * prior, express consent. This screen is where that rule is either respected or
 * broken: the owner will one day scroll this list looking for someone to send a
 * promotion to, and whatever she can skim past is what she will skim past.
 *
 * So the badge:
 *   - says it in FRENCH WORDS, not with a muted icon or a coloured dot. Colour
 *     alone fails a colour-blind reader and, worse, fails a hurried one.
 *   - sits next to the name, inside the same heading block, so it cannot be
 *     separated from the person it is about.
 *   - has a border and a contrasting ground so it survives a bright screen in
 *     the shop.
 *
 * The one-line explanation of WHY (it is a legal limit, not a setting) lives on
 * the page once, near the export button — see `admin.leads.noProspectionHelp`.
 */
export function NoProspectionBadge(): React.JSX.Element {
  const t = useTranslations("admin.leads");

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-deep bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-deep">
      {/* Decorative: the text carries the whole meaning. */}
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l.9-4.4A8 8 0 1 1 21 12Z" />
        <path d="M9 9l6 6" />
      </svg>
      {t("noProspection")}
    </span>
  );
}
