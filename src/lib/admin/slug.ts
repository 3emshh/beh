/**
 * Product slugs: the piece of a product the CUSTOMER holds.
 *
 * A slug is generated ONCE, from name_fr, when the product is created, and then
 * frozen. The owner renames a product often ("Robe été" becomes "Robe été
 * fleurie"); the URL she already sent to a customer on WhatsApp must keep
 * working, so `update*` never touches `product.slug`. That rule lives in
 * `product-actions.ts`; this module only builds the string.
 *
 * Pure TypeScript, no database import: safe to import from a client component
 * (the forms preview the address they are about to create).
 */

/** Longest slug we ever store; `product.slug` is varchar(120). */
export const SLUG_MAX_LENGTH = 120;

/**
 * "Robe d'été — Zara (38)" -> "robe-d-ete-zara-38".
 *
 * Accents are stripped through NFD (é -> e + combining acute, then the marks
 * are dropped) so an Arabic keyboard's French text and a French keyboard's
 * produce the same slug. Anything that is not a-z or 0-9 becomes a separator,
 * runs of separators collapse, and the ends are trimmed.
 *
 * Arabic-only names slug to "" — every character is outside a-z0-9. The caller
 * must handle that (the actions fall back to "produit"), because a product
 * named only in Arabic is legitimate and must still get an address.
 */
export function slugify(value: string): string {
  return value
    .normalize("NFD")
    // Combining marks left by NFD ("é" -> "e" + U+0301), as in src/lib/display.ts.
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX_LENGTH)
    // The slice can leave a trailing hyphen behind.
    .replace(/-+$/g, "");
}

/** Fallback base when `slugify` returns nothing (a name written only in Arabic). */
export const SLUG_FALLBACK = "produit";

/** `slugify`, but never empty. */
export function slugBase(nameFr: string): string {
  const base = slugify(nameFr);
  return base.length > 0 ? base : SLUG_FALLBACK;
}

/**
 * First candidate not already in `taken`: `base`, then `base-2`, `base-3`, ...
 *
 * The suffix is appended inside the 120-character budget (the base is trimmed
 * to make room), so a very long name cannot produce a slug the column refuses.
 * `taken` is the set of slugs the database already holds for this base — see
 * `existingSlugsFor()` in `products.ts`. The database still owns the truth: the
 * unique index is what makes two simultaneous creations safe, and the action
 * retries on a unique violation.
 */
export function uniqueSlug(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base;

  for (let n = 2; n < 1000; n += 1) {
    const suffix = `-${n}`;
    const head = base.slice(0, SLUG_MAX_LENGTH - suffix.length).replace(/-+$/g, "");
    const candidate = `${head}${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }

  // 999 products sharing one name: fall back to something unguessable rather
  // than looping for ever. The unique index remains the real guarantee.
  const suffix = `-${Date.now().toString(36)}`;
  return `${base.slice(0, SLUG_MAX_LENGTH - suffix.length).replace(/-+$/g, "")}${suffix}`;
}
