import { useFormatter, useTranslations } from "next-intl";
import { ConsentToggle } from "@/components/admin/leads/consent-toggle";
import { NoProspectionBadge } from "@/components/admin/leads/no-prospection-badge";
import type { AdminLead } from "@/lib/admin/leads";
import { DZ_MOBILE_REGEX, formatDzPhone, toWhatsAppNumber } from "@/lib/dz/phone";
import { formatDzd } from "@/lib/money";

/**
 * `213XXXXXXXXX` for tel: / wa.me, or null when the stored number is not
 * canonical. A CHECK constraint guarantees the shape, but `toWhatsAppNumber`
 * throws on a bad one and one legacy row must not blank out the whole list.
 * (The orders board does the same thing for the same reason; three lines
 * duplicated beats importing across two screens' component trees.)
 */
function internationalNumber(phone: string): string | null {
  return DZ_MOBILE_REGEX.test(phone) ? toWhatsAppNumber(phone) : null;
}

/**
 * One customer, as she sees her on her phone.
 *
 * Phone-first, in the literal sense: the number is the second line and the two
 * buttons she actually uses — Appeler, WhatsApp — are large, side by side and
 * always visible. The figures (commandes, total dépensé, dernier contact) sit
 * under them as a definition list so the labels stay attached to their values at
 * 320 px instead of relying on a table that would have to scroll sideways.
 *
 * The consent state is never implied by an absence: a customer WITH consent gets
 * a plain "Consentement : oui (donné le ...)" line, one WITHOUT gets the worded
 * badge next to her name. See NoProspectionBadge.
 */
export function LeadCard({ lead }: { lead: AdminLead }): React.JSX.Element {
  const t = useTranslations("admin.leads");
  const tOrders = useTranslations("admin.orders");
  const format = useFormatter();

  const international = internationalNumber(lead.phone);
  const fullName = `${lead.firstName} ${lead.lastName}`;
  // Where she lives, when we know it: context for a delivery, and the wilaya is
  // also what the CSV carries.
  const place = [lead.commune, lead.wilayaName].filter(Boolean).join(", ");

  return (
    <article className="rounded-card bg-cream-deep/60 p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        {/* break-words: a long name typed at checkout must not push the card
            past 320 px. */}
        <h3 className="min-w-0 text-lg font-semibold break-words text-charcoal">{fullName}</h3>
        {lead.marketingConsent ? null : <NoProspectionBadge />}
      </div>

      {place.length > 0 ? <p className="mt-0.5 text-sm text-muted break-words">{place}</p> : null}

      <p className="mt-2 text-base font-medium tabular-nums text-charcoal-soft">
        <span className="sr-only">{t("column.phone")} : </span>
        {formatDzPhone(lead.phone)}
      </p>

      {/* Her two working tools. The visually hidden name gives each link its own
          accessible label, so a screen reader announces "Appeler Amina Bennour"
          rather than the tenth identical "Appeler" of the page. */}
      {international ? (
        <div className="mt-3 flex gap-2">
          <a
            href={`tel:+${international}`}
            className="tap inline-flex flex-1 items-center justify-center rounded-full bg-charcoal px-4 py-3 text-base font-semibold text-cream transition-colors hover:bg-charcoal-soft"
          >
            {tOrders("actions.call")}
            <span className="sr-only"> {fullName}</span>
          </a>
          <a
            href={`https://wa.me/${international}`}
            target="_blank"
            rel="noopener noreferrer"
            className="tap inline-flex flex-1 items-center justify-center rounded-full bg-accent px-4 py-3 text-base font-semibold text-cream transition-colors hover:bg-accent-deep"
          >
            {tOrders("actions.whatsapp")}
            <span className="sr-only"> {fullName}</span>
          </a>
        </div>
      ) : null}

      <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3 text-sm">
        <div>
          <dt className="font-medium text-muted">{t("column.orders")}</dt>
          <dd className="mt-0.5 text-base font-semibold tabular-nums text-charcoal">
            {lead.ordersCount}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-muted">{t("column.spent")}</dt>
          <dd className="mt-0.5 text-base font-semibold tabular-nums text-charcoal">
            {formatDzd(lead.totalSpentDzd, "fr")}
          </dd>
        </div>
        {/* Omitted entirely when she has never ordered: an empty "Dernier
            contact : —" says less than the "Aucune commande" line below it. */}
        {lead.lastOrderAt ? (
          <div>
            <dt className="font-medium text-muted">{t("column.lastContact")}</dt>
            <dd className="mt-0.5 text-base text-charcoal">
              {format.dateTime(lead.lastOrderAt, { dateStyle: "medium" })}
            </dd>
          </div>
        ) : null}
        <div>
          <dt className="font-medium text-muted">{t("column.consent")}</dt>
          <dd className="mt-0.5 text-base text-charcoal">
            {lead.marketingConsent ? t("consent.yes") : t("consent.no")}
            {lead.marketingConsent && lead.marketingConsentAt ? (
              <span className="block text-xs text-muted">
                {t("consent.since", {
                  date: format.dateTime(lead.marketingConsentAt, { dateStyle: "medium" }),
                })}
              </span>
            ) : null}
          </dd>
        </div>
      </dl>

      {/* The only writer of this flag outside checkout. A customer who asks to
          be left alone is entitled to it (loi 18-07), and without this button
          honouring her would take raw SQL while the export kept declaring her
          file safe to prospect. */}
      <ConsentToggle
        customerId={lead.id}
        marketingConsent={lead.marketingConsent}
        customerName={fullName}
      />

      {lead.ordersCount === 0 ? (
        <p className="mt-3 text-sm text-muted">{t("ordersCount", { count: 0 })}</p>
      ) : null}
    </article>
  );
}
