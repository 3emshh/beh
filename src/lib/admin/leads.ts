/**
 * /admin/leads — the customer list, its search, and the rows the CSV is made of.
 *
 * SERVER ONLY (it imports `@/db`) and deliberately NOT a `"use server"` module:
 * every export of such a module is a public HTTP endpoint, and nothing in here
 * checks a session. The only entry points a browser can reach are the page and
 * the export route handler, and both start with `requireAdmin()`.
 *
 * ---------------------------------------------------------------------------
 * "Total dépensé" is the same money as /admin/chiffres
 * ---------------------------------------------------------------------------
 * It sums `order.total_dzd` over orders that are NEITHER `pending` NOR
 * `cancelled` — the same population `src/lib/admin/stats.ts` uses for the weekly
 * revenue. If the two screens ever disagree the owner stops trusting both, so
 * the filter is written the same way in both files and stated on screen
 * (`admin.leads.spentCaption`).
 *
 * "Nombre de commandes" counts ALL her orders, every status included: it answers
 * "how often has this woman ordered from me", which is a different question from
 * "how much money did she bring". A customer with three pending orders and
 * 0,00 DA is a real and useful thing to see on this screen.
 */
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { ADMIN_TIME_ZONE } from "@/lib/admin/stats";
import { toCsv, type CsvColumn } from "@/lib/admin/csv";
import { DZ_MOBILE_REGEX, formatDzPhone, normalizeDzPhone } from "@/lib/dz/phone";

// ---------------------------------------------------------------------------
// The consent filter (URL <-> code)
// ---------------------------------------------------------------------------

/**
 * `?consentement=` values. French in the URL, like `?statut=` on the orders
 * board: the owner reads and shares these links, and one language belongs in
 * one address bar.
 */
export const LEAD_CONSENT_FILTERS = ["tous", "oui", "non"] as const;

export type LeadConsentFilter = (typeof LEAD_CONSENT_FILTERS)[number];

/** Anything unknown falls back to `tous`: a filter is not worth a 404. */
export function parseConsentFilter(raw: string | undefined | null): LeadConsentFilter {
  return (LEAD_CONSENT_FILTERS as readonly string[]).includes(raw ?? "")
    ? (raw as LeadConsentFilter)
    : "tous";
}

// ---------------------------------------------------------------------------
// Accent folding, shared by SQL and JS
// ---------------------------------------------------------------------------

/**
 * The one accent table, used on BOTH sides of the comparison.
 *
 * The `unaccent` extension may not be installed (embedded PostgreSQL in
 * development, an unknown managed instance in production), so folding is done
 * with `translate()`, which maps character to character. That means its two
 * argument strings must have exactly the same length — so they are DERIVED from
 * this table instead of being typed out twice, and a mismatch is impossible by
 * construction.
 *
 * The same table folds the search term in JS before it is sent as a parameter.
 * `String.prototype.normalize("NFD")` plus a diacritic strip would have been
 * shorter and WRONG: it folds a different set than `translate()` does (ø, for
 * one), and the two sides would then disagree about what "the same name" means.
 *
 * Ligatures (æ, œ) fold to a single letter rather than expanding to two —
 * `translate()` cannot expand — so "sœur" folds to "sour". Irrelevant for
 * Algerian first and last names, and written down here rather than discovered
 * later.
 */
const ACCENT_FOLDING: readonly (readonly [string, string])[] = [
  ["ÀÁÂÃÄÅÆ", "A"],
  ["àáâãäåæ", "a"],
  ["Ç", "C"],
  ["ç", "c"],
  ["ÈÉÊË", "E"],
  ["èéêë", "e"],
  ["ÌÍÎÏ", "I"],
  ["ìíîï", "i"],
  ["Ñ", "N"],
  ["ñ", "n"],
  ["ÒÓÔÕÖØŒ", "O"],
  ["òóôõöøœ", "o"],
  ["ÙÚÛÜ", "U"],
  ["ùúûü", "u"],
  ["ÝŸ", "Y"],
  ["ýÿ", "y"],
];

/** First argument of `translate()`: every accented character, in order. */
const ACCENTS_FROM = ACCENT_FOLDING.map(([accented]) => accented).join("");

/** Second argument: the plain letter, repeated to the matching length. */
const ACCENTS_TO = ACCENT_FOLDING.map(([accented, plain]) =>
  plain.repeat(accented.length),
).join("");

// Cheap insurance: an edit that broke the 1:1 pairing would make translate()
// DELETE characters instead of replacing them, and the search would quietly
// stop matching accented names.
if (ACCENTS_FROM.length !== ACCENTS_TO.length) {
  throw new Error("leads: the accent folding table is not 1:1");
}

/**
 * Fold accents and lowercase, exactly the way the SQL side does.
 *
 * `normalize("NFC")` first: a phone keyboard can hand us a decomposed "é"
 * (e + combining acute), which no character table can match.
 */
export function foldForSearch(input: string): string {
  let out = "";
  for (const char of input.normalize("NFC")) {
    const index = ACCENTS_FROM.indexOf(char);
    out += index === -1 ? char : ACCENTS_TO[index];
  }
  return out.toLowerCase();
}

/** Escape the LIKE wildcards, so a typed `%` searches for a percent sign. */
function escapeLike(value: string): string {
  return value.replace(/([\\%_])/g, "\\$1");
}

// ---------------------------------------------------------------------------
// The read model
// ---------------------------------------------------------------------------

export interface AdminLead {
  id: number;
  firstName: string;
  lastName: string;
  /** Canonical `0XXXXXXXXX`; the card builds the tel: / wa.me links from it. */
  phone: string;
  /** French wilaya name from the `wilaya` table; null for a pickup-only customer. */
  wilayaName: string | null;
  commune: string | null;
  marketingConsent: boolean;
  marketingConsentAt: Date | null;
  /** ALL her orders, every status. */
  ordersCount: number;
  /** Integer DZD centimes, excluding pending and cancelled orders. */
  totalSpentDzd: number;
  /** Her most recent order's created_at, or null when she has none. */
  lastOrderAt: Date | null;
}

export interface LeadListResult {
  rows: AdminLead[];
  /** Customers matching the filters BEFORE the limit: the count shown on screen. */
  total: number;
  /** True when `total` exceeds what `rows` holds, so the page can say so. */
  truncated: boolean;
}

/**
 * Hard cap on one page. She reads this on a phone, and a shop with 4 000
 * customers must not render 4 000 cards into the initial HTML. The count above
 * the list is the REAL total, so a truncated list is visible rather than silent
 * — and the CSV export is NOT capped, because a spreadsheet is where the long
 * list belongs.
 */
export const LEADS_PAGE_LIMIT = 200;

/** A bigint arrives from postgres-js as text; refuse a value Number would round. */
function toSafeInteger(value: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    throw new Error(`Aggregate "${value}" is not a safe integer`);
  }
  return parsed;
}

/**
 * The `to_char` pattern that turns a timestamptz into a strict ISO-8601 UTC
 * string, used for every timestamp this query returns.
 *
 * Not decoration. `db.execute()` runs raw SQL, and drizzle's postgres-js session
 * hands those rows back with the driver's own date parsing turned OFF — a
 * timestamptz arrives as PostgreSQL's text form, `2026-06-04 09:00:00+02`, which
 * is NOT ISO-8601 (a space instead of the T, a two-digit offset) and whose
 * interpretation by `new Date()` therefore falls to each engine's legacy
 * fallback parser. Formatting it in the database makes it unambiguous: always
 * UTC, always with the Z, parsed by the specification rather than by luck.
 *
 * The DISPLAY timezone is a separate matter and lives where it belongs: the page
 * formats with next-intl in Africa/Algiers, and the CSV with
 * `isoDateInAlgiers()`.
 */
const ISO_UTC_PATTERN = 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"';

/** Parse what the pattern above produced, loudly rather than as `Invalid Date`. */
function parseIsoUtc(value: string | null): Date | null {
  if (value === null) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`leads: the database returned an unparsable timestamp ("${value}")`);
  }
  return date;
}

// A type alias, not an interface: db.execute constrains its row type to
// Record<string, unknown>, which only an object type literal satisfies.
type LeadRow = {
  id: number;
  first_name: string;
  last_name: string;
  phone: string;
  wilaya_name: string | null;
  commune: string | null;
  marketing_consent: boolean;
  /** ISO-8601 UTC text (see ISO_UTC_PATTERN), never a Date. */
  marketing_consent_at: string | null;
  orders_count: number;
  /** SUM() over an int column is a bigint: read as text, then checked. */
  total_spent_dzd: string;
  /** ISO-8601 UTC text (see ISO_UTC_PATTERN), never a Date. */
  last_order_at: string | null;
  /** count(*) OVER () — the filtered total, computed before the LIMIT applies. */
  total_count: number;
};

export interface ListCustomersOptions {
  /** Free text: a phone number in any format, or part of a name. */
  search?: string;
  consent?: LeadConsentFilter;
  /** Rows to return. `null` = no limit, which is what the CSV export passes. */
  limit?: number | null;
}

/**
 * The customer list with its aggregates, in ONE statement.
 *
 * A `LEFT JOIN LATERAL` over `"order"` computes the three per-customer figures
 * (orders, money, last contact) in the same pass, so the page costs one query
 * whatever the number of customers — no N+1 on the owner's phone connection.
 * LEFT, because a customer entered by hand who never ordered must still appear.
 *
 * ---------------------------------------------------------------------------
 * How the search matches
 * ---------------------------------------------------------------------------
 * One box, three chances, OR'ed together:
 *
 *  1. A COMPLETE phone number in any format. `normalizeDzPhone` turns
 *     "05 51 23 45 67", "+213551234567" and "0551234567" into the one canonical
 *     `0551234567` that is actually stored, so all three find the same woman.
 *  2. A PARTIAL phone: at least 3 digits, matched as a substring of the stored
 *     number, because she often remembers the last four digits and nothing else.
 *     Below 3 digits this would match half the shop, so it is skipped.
 *  3. The name, accent- and case-insensitively, folded identically on both sides
 *     (see ACCENT_FOLDING) — the SQL side composes the COLUMN to NFC and the JS
 *     side composes the typed term, which is what makes the two folds the same
 *     fold. Whitespace splits the query into words that must ALL
 *     appear somewhere in "prénom nom", in any order — so "ben amina" finds
 *     "Amina Bennour".
 */
export async function listCustomers({
  search = "",
  consent = "tous",
  limit = LEADS_PAGE_LIMIT,
}: ListCustomersOptions = {}): Promise<LeadListResult> {
  const conditions: SQL[] = [];

  if (consent === "oui") conditions.push(sql`c.marketing_consent = true`);
  if (consent === "non") conditions.push(sql`c.marketing_consent = false`);

  const trimmed = search.trim();
  if (trimmed.length > 0) {
    const alternatives: SQL[] = [];

    const canonicalPhone = normalizeDzPhone(trimmed);
    if (canonicalPhone) alternatives.push(sql`c.phone = ${canonicalPhone}`);

    const digits = trimmed.replace(/\D/g, "");
    if (digits.length >= 3) {
      alternatives.push(sql`c.phone LIKE ${`%${escapeLike(digits)}%`} ESCAPE '\\'`);
    }

    // The folded full name, compared against every word of the query.
    //
    // `normalize(..., NFC)` on the COLUMN is what makes the two sides genuinely
    // identical. `translate()` maps character to character, so a stored "Bénali"
    // written decomposed (e + U+0301 — what an iOS paste at checkout produces,
    // and nothing normalises names on write) holds no precomposed "é" for the
    // folding table to find, and that customer became unfindable by name.
    // Composing the column first gives the table the single character it expects.
    // NFC here is a SQL keyword, not a bind parameter, so it stays inline;
    // `normalize()` is built in since PostgreSQL 13 and this project runs 18.
    // No index exists on this expression, so wrapping it costs nothing.
    const foldedName = sql`lower(translate(normalize(c.first_name || ' ' || c.last_name, NFC), ${ACCENTS_FROM}, ${ACCENTS_TO}))`;
    // Capped: a paragraph pasted into the box must not become a 400-term WHERE.
    const words = foldForSearch(trimmed).split(/\s+/).filter(Boolean).slice(0, 6);
    if (words.length > 0) {
      alternatives.push(
        sql.join(
          words.map((word) => sql`${foldedName} LIKE ${`%${escapeLike(word)}%`} ESCAPE '\\'`),
          sql` AND `,
        ),
      );
    }

    // `alternatives` can only be empty for a query made of pure punctuation, and
    // a search for "..." legitimately finds nobody.
    conditions.push(
      alternatives.length > 0 ? sql`(${sql.join(alternatives, sql` OR `)})` : sql`false`,
    );
  }

  const where =
    conditions.length > 0 ? sql`WHERE ${sql.join(conditions, sql` AND `)}` : sql.empty();
  const limitClause = limit === null ? sql.empty() : sql`LIMIT ${limit}`;

  const rows = await db.execute<LeadRow>(sql`
    SELECT
      c.id,
      c.first_name,
      c.last_name,
      c.phone,
      w.name_fr AS wilaya_name,
      c.commune,
      c.marketing_consent,
      to_char(c.marketing_consent_at AT TIME ZONE 'UTC', ${ISO_UTC_PATTERN})
        AS marketing_consent_at,
      agg.orders_count,
      agg.total_spent_dzd::text AS total_spent_dzd,
      to_char(agg.last_order_at AT TIME ZONE 'UTC', ${ISO_UTC_PATTERN}) AS last_order_at,
      (count(*) OVER ())::int AS total_count
    FROM customer c
    -- LEFT: a customer who only ever came to the shop has no wilaya at all.
    LEFT JOIN wilaya w ON w.code = c.wilaya_code
    LEFT JOIN LATERAL (
      SELECT
        count(*)::int AS orders_count,
        -- The SAME population as the revenue on /admin/chiffres. Do not narrow
        -- or widen one of the two without the other.
        coalesce(
          sum(o.total_dzd) FILTER (WHERE o.status NOT IN ('pending', 'cancelled')),
          0
        ) AS total_spent_dzd,
        max(o.created_at) AS last_order_at
      FROM "order" o
      WHERE o.customer_id = c.id
    ) agg ON true
    ${where}
    -- Most recently in touch first: that is the order she thinks in. A customer
    -- with no order at all sinks to the bottom rather than floating to the top.
    ORDER BY agg.last_order_at DESC NULLS LAST, c.id DESC
    ${limitClause}
  `);

  const total = rows.length > 0 ? rows[0].total_count : 0;

  return {
    rows: rows.map((row) => ({
      id: row.id,
      firstName: row.first_name,
      lastName: row.last_name,
      phone: row.phone,
      wilayaName: row.wilaya_name,
      commune: row.commune,
      marketingConsent: row.marketing_consent,
      marketingConsentAt: parseIsoUtc(row.marketing_consent_at),
      ordersCount: row.orders_count,
      totalSpentDzd: toSafeInteger(row.total_spent_dzd),
      lastOrderAt: parseIsoUtc(row.last_order_at),
    })),
    total,
    truncated: total > rows.length,
  };
}

// ---------------------------------------------------------------------------
// The CSV export
// ---------------------------------------------------------------------------

/**
 * One exported line. Every value is already a string or a number ready for the
 * spreadsheet: no Date, no centimes, no boolean, so the writer in
 * `src/lib/admin/csv.ts` stays pure and dumb.
 *
 * Spelled out field by field, and NOT `Record<string, …>`: `CsvColumn<Row>`
 * types its `key` as `keyof Row`, which with a bare index signature collapses to
 * `string` and accepts anything. A renamed field then exported a full, silently
 * blank column of money or consent. A type alias rather than an interface, so it
 * still satisfies `toCsv`'s `Row extends Record<string, …>` constraint.
 */
export type LeadCsvRow = {
  nom: string;
  prenom: string;
  telephone: string;
  wilaya: string;
  commune: string;
  commandes: number;
  totalDepense: string;
  dernierContact: string;
  consentement: string;
  dateConsentement: string;
};

/**
 * The columns, in order, with the units spelled out IN the header.
 *
 * She opens this file weeks later with no one to ask. A header reading
 * "total dépensé" leaves her guessing between dinars and centimes, and between
 * "all her orders" and "the ones that count as money" — so the header says both.
 * The separator is `;` and the decimal mark is a comma (see csv.ts).
 */
export const LEAD_CSV_COLUMNS: readonly CsvColumn<LeadCsvRow>[] = [
  { key: "nom", header: "nom" },
  { key: "prenom", header: "prénom" },
  { key: "telephone", header: "téléphone" },
  { key: "wilaya", header: "wilaya" },
  { key: "commune", header: "commune" },
  { key: "commandes", header: "nombre de commandes (tous statuts)" },
  {
    key: "totalDepense",
    header: "total dépensé (DA, hors commandes en attente et annulées)",
  },
  { key: "dernierContact", header: "dernier contact (AAAA-MM-JJ)" },
  { key: "consentement", header: "consentement (oui/non)" },
  { key: "dateConsentement", header: "date du consentement (AAAA-MM-JJ)" },
];

/** Africa/Algiers calendar date, as YYYY-MM-DD. */
const ISO_DATE_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: ADMIN_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * `2026-09-09` — the Algiers calendar day of `date`.
 *
 * Assembled from `formatToParts` rather than trusting a locale to print ISO
 * order, and in the shop's timezone rather than the server's: an order taken at
 * 00:30 in Bab Ezzouar must not be dated the day before because the host runs
 * in UTC.
 */
export function isoDateInAlgiers(date: Date): string {
  const parts = ISO_DATE_FORMAT.formatToParts(date);
  const field = (type: Intl.DateTimeFormatPartTypes): string => {
    const found = parts.find((part) => part.type === type);
    if (!found) throw new Error(`Intl returned no "${type}" part`);
    return found.value;
  };
  return `${field("year")}-${field("month")}-${field("day")}`;
}

/**
 * Integer centimes -> `1234,50`, the French decimal notation a French Excel
 * reads as a NUMBER (which is only safe because the separator is `;`).
 * `formatDzd` is deliberately not used here: it adds the "DA" suffix and
 * non-breaking spaces, which would turn the column into unusable text.
 */
function centimesToDzdText(centimes: number): string {
  return (centimes / 100).toFixed(2).replace(".", ",");
}

/**
 * The phone, written as `05 51 23 45 67` rather than `0551234567`.
 *
 * Not cosmetic: Excel reads a bare `0551234567` as the number 551 234 567 and
 * eats the leading zero, quoted or not. The spaced form stays text, keeps the
 * zero, and is the form she reads out loud anyway. A stored number that somehow
 * is not canonical is written through untouched instead of throwing — a legacy
 * row must not break the whole export.
 */
function phoneForCsv(phone: string): string {
  return DZ_MOBILE_REGEX.test(phone) ? formatDzPhone(phone) : phone;
}

/** One customer as one CSV line. */
export function leadToCsvRow(lead: AdminLead): LeadCsvRow {
  return {
    nom: lead.lastName,
    prenom: lead.firstName,
    telephone: phoneForCsv(lead.phone),
    wilaya: lead.wilayaName ?? "",
    commune: lead.commune ?? "",
    commandes: lead.ordersCount,
    totalDepense: centimesToDzdText(lead.totalSpentDzd),
    dernierContact: lead.lastOrderAt ? isoDateInAlgiers(lead.lastOrderAt) : "",
    consentement: lead.marketingConsent ? "oui" : "non",
    dateConsentement: lead.marketingConsentAt
      ? isoDateInAlgiers(lead.marketingConsentAt)
      : "",
  };
}

/** `clientes-2026-09-09.csv` — the Algiers date, so two exports never collide. */
export function leadsCsvFilename(now: Date = new Date()): string {
  return `clientes-${isoDateInAlgiers(now)}.csv`;
}

/**
 * The whole file: the SAME filters as the page, no row limit.
 *
 * No limit on purpose. The screen caps at LEADS_PAGE_LIMIT because a phone
 * cannot render more, but a truncated export would be a silently wrong file —
 * and a spreadsheet is exactly where the long list belongs.
 *
 * Exporting with `consent: "oui"` yields the ONLY list that may legally be used
 * for commercial messages (loi 18-05: prior, express consent). The page says so
 * next to the button; this comment says so where the file is actually made.
 */
export async function buildLeadsCsv(
  { search, consent }: { search?: string; consent?: LeadConsentFilter } = {},
  now: Date = new Date(),
): Promise<{ filename: string; body: string; rowCount: number }> {
  const { rows } = await listCustomers({ search, consent, limit: null });
  return {
    filename: leadsCsvFilename(now),
    body: toCsv(rows.map(leadToCsvRow), LEAD_CSV_COLUMNS),
    rowCount: rows.length,
  };
}
