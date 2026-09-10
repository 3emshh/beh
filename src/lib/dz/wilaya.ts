/**
 * Wilaya / commune helpers, served from the committed snapshot
 * `src/db/data/dz-geo.json` (69 wilayas, 1541 communes).
 *
 * Scope of this module — read before importing it:
 *
 * 1. DISPLAY and validation only. It is server-side: the snapshot weighs
 *    ~200 KB, so it must never be imported from a client component: no
 *    file carrying the use-client directive may pull it in, directly or
 *    transitively, or the whole snapshot ships to the browser.
 *
 * 2. The DATABASE tables `wilaya` / `commune` are the runtime source of truth
 *    for checkout. This snapshot only bootstraps them (see `src/db/seed.ts`).
 *    The `sync:dz` script refreshing both tables from Yalidine's /wilayas and
 *    /communes endpoints exists as `scripts/sync-dz.ts` (`npm run sync:dz`);
 *    it needs Yalidine credentials in .env.local and has not been run against
 *    the live API yet. The checkout dropdowns query the DB, not this file.
 *
 * 3. `wilaya_code` is always a ZERO-PADDED two-character string, "01".."69"
 *    (69 wilayas since loi n° 26-06 du 4 avril 2026; codes 59-69 fixed by
 *    décret présidentiel n° 26-206 du 25 mai 2026). Every value crossing a
 *    boundary goes through `padWilayaCode()`. The snapshot codes are already
 *    the official ones — there is no remapping left to do here.
 *
 * Known data gap: the communes in the snapshot come from the npm package
 * `algerian-geo`, whose commune -> wilaya mapping still follows the pre-2019
 * 48-wilaya division. Wilayas 49..69 therefore have NO communes, and
 * `listCommunes()` returns [] for them. A wilaya without communes cannot be
 * offered for delivery, so the seed marks those rows `active = false` and they
 * stay inactive until `npm run sync:dz` runs with Yalidine credentials
 * configured — the missing communes arrive with it.
 *
 * Same source, second gap: only the wilaya French names were corrected when
 * the snapshot was generated. Commune `nameFr` — the value this module
 * documents as the one stored in `order.commune` / `customer.commune` — keeps
 * `algerian-geo`'s unaccented spelling ("Bejaia" under the wilaya "Béjaïa").
 * Do not hand-edit the snapshot to fix it: `scripts/build-dz-snapshot.ts
 * --check` compares bytes. The accented names arrive with `npm run sync:dz`,
 * once Yalidine credentials are configured.
 */
import dzGeo from "@/db/data/dz-geo.json";

export type DzLocale = "fr" | "ar";

export interface WilayaOption {
  /** Zero-padded official code, e.g. "16". */
  code: string;
  /** Name in the requested locale. */
  name: string;
}

export interface CommuneOption {
  /**
   * Primary key of the `commune` table: the 5-digit commune code from the
   * snapshot (wilaya code + 3-digit ordinal), e.g. "16024" El Hammamet — not
   * the official postal code.
   */
  code: string;
  /** Zero-padded code of the wilaya this commune belongs to. */
  wilayaCode: string;
  /** Name in the requested locale. */
  name: string;
  /** French name: the canonical value stored in `order.commune` / `customer.commune`. */
  nameFr: string;
}

type GeoNamed = { readonly nameFr: string; readonly nameAr: string };

const WILAYAS: ReadonlyArray<{ readonly code: string } & GeoNamed> = [...dzGeo.wilayas].sort(
  (a, b) => a.code.localeCompare(b.code),
);

const WILAYA_BY_CODE: ReadonlyMap<string, GeoNamed> = new Map(WILAYAS.map((w) => [w.code, w]));

const COMMUNES_BY_WILAYA: ReadonlyMap<
  string,
  ReadonlyArray<{ readonly code: string; readonly wilayaCode: string } & GeoNamed>
> = (() => {
  const map = new Map<string, Array<{ code: string; wilayaCode: string } & GeoNamed>>();
  for (const c of dzGeo.communes) {
    const bucket = map.get(c.wilayaCode);
    if (bucket) bucket.push(c);
    else map.set(c.wilayaCode, [c]);
  }
  return map;
})();

function pickName(row: GeoNamed, locale: DzLocale): string {
  return locale === "ar" && row.nameAr ? row.nameAr : row.nameFr;
}

/**
 * Zero-pad a wilaya code to 2 characters. Accepts "1", 1, "01", " 16 ".
 * Returns `null` for anything that is not an integer between 1 and 69.
 */
export function padWilayaCode(code: string | number): string | null {
  const raw = typeof code === "number" ? String(code) : String(code).trim();
  if (!/^\d{1,2}$/.test(raw)) return null;
  const n = Number.parseInt(raw, 10);
  if (n < 1 || n > 69) return null;
  return String(n).padStart(2, "0");
}

/**
 * True when `code` is a wilaya code that exists in the snapshot, in its
 * zero-padded form ("01".."69"). Validated against the actual data, not a
 * regex range, so it stays right whenever the snapshot changes.
 */
export function isWilayaCode(code: string): boolean {
  return WILAYA_BY_CODE.has(code);
}

/** All 69 wilayas, sorted by code, with localised names. */
export function listWilayas(locale: DzLocale = "fr"): WilayaOption[] {
  return WILAYAS.map((w) => ({ code: w.code, name: pickName(w, locale) }));
}

/**
 * Communes of a wilaya (padded or not), sorted by localised name.
 *
 * Returns an empty array for an unknown code and, see the module header, for
 * wilayas 49..69 — the snapshot has no communes for them. `npm run sync:dz`
 * fills that gap once Yalidine credentials are configured; until then those
 * wilayas are inactive and cannot be offered for delivery.
 */
export function listCommunes(wilayaCode: string | number, locale: DzLocale = "fr"): CommuneOption[] {
  const padded = padWilayaCode(wilayaCode);
  if (!padded) return [];
  const rows = COMMUNES_BY_WILAYA.get(padded);
  if (!rows) return [];
  const collator = new Intl.Collator(locale === "ar" ? "ar" : "fr");
  return rows
    .map((c) => ({
      code: c.code,
      wilayaCode: c.wilayaCode,
      name: pickName(c, locale),
      nameFr: c.nameFr,
    }))
    .sort((a, b) => collator.compare(a.name, b.name));
}

/** Localised wilaya name for a (padded or not) code, or `null` if unknown. */
export function getWilayaName(wilayaCode: string | number, locale: DzLocale = "fr"): string | null {
  const padded = padWilayaCode(wilayaCode);
  if (!padded) return null;
  const w = WILAYA_BY_CODE.get(padded);
  return w ? pickName(w, locale) : null;
}
