/**
 * Type declarations for `algerian-geo` (the package ships no types).
 * Shapes verified against algerian-geo@1.0.10 runtime data.
 *
 * The ONLY importer is `scripts/build-dz-snapshot.ts`, the offline generator
 * of `src/db/data/dz-geo.json`. The package is DEMOTED: never import it from
 * `src/`. Read the committed snapshot (or, from phase 3, the `wilaya` /
 * `commune` tables refreshed by `npm run sync:dz`) instead.
 *
 * Notes on the raw package data — all of it is repaired by the generator,
 * never by the app:
 * - Wilaya `code` and `id` are NON-padded strings ("1".."58"), and wilayas
 *   49..58 use algerian-geo's own numbering, NOT the official law 19-12 one.
 *   The generator zero-pads them (its own `pad2`) and renumbers them through
 *   its `GEO_TO_OFFICIAL` table. Do not re-add a remap in
 *   `src/lib/dz/wilaya.ts`: that module now assumes official, already-padded
 *   codes ("01".."69") and remaps nothing, so feeding it — or the database —
 *   a raw 49..58 code silently yields the wrong wilaya.
 * - French names are mangled (lost accents, "Se9tif"); the generator repairs
 *   them via `FR_NAME_FIXES`.
 * - `longitude` / `latitude` are swapped in the source data; ignore them.
 * - Commune `wilaya_id` follows the pre-2019, 48-wilaya division, so no
 *   commune maps to 49..69 (see the snapshot's known-gap comment).
 */
declare module "algerian-geo" {
  export interface Wilaya {
    id: string;
    code: string;
    name: string;
    ar_name: string;
    longitude: string;
    latitude: string;
  }

  export interface Commune {
    id: string;
    post_code: string;
    name: string;
    wilaya_id: string;
    ar_name: string;
    longitude: string;
    latitude: string;
  }

  /** The package's own 58 wilayas (pre-2026); the snapshot has 69. */
  export function getAllWilayas(): Wilaya[];
  /** All 1541 communes. */
  export function getAllCommunes(): Commune[];

  export function getWilayaById(id: string | number): Wilaya | null;
  export function getWilayaByCode(code: string | number): Wilaya | null;
  export function getCommuneById(id: string | number): Commune | null;

  /** Communes whose `wilaya_id` equals the given wilaya id. */
  export function getCommunesByWilaya(wilayaId: string | number): Commune[];
  /** Communes of the wilaya with the given code ("16" or 16). */
  export function getCommunesByWilayaCode(code: string | number): Commune[];

  /** Case-insensitive substring match on the French name. */
  export function getCommunesByName(name: string): Commune[];
  /** Case-insensitive substring match on the French name. */
  export function getWilayasByName(name: string): Wilaya[];

  export function getCommuneByPostCode(postCode: string | number): Commune | null;
  export function getWilayaByPostCode(postCode: string | number): Wilaya | null;
  /** Communes whose post_code starts with the given prefix. */
  export function getCommunesByPostCodeRange(prefix: string): Commune[];

  export function getWilayaNameByPostCode(postCode: string | number): string | null;
  export function getWilayaNameById(id: string | number): string | null;
  export function getCommuneNameById(id: string | number): string | null;
}
