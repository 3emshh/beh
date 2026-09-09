/**
 * Labels for catalogue values that live in the DATABASE, not in the code:
 * category, size and colour. The seed only uses values we have translated,
 * but the owner will add her own in the admin (phase 4), and an untranslated
 * value must still render — as its raw string — never as a missing-message
 * error.
 *
 * Pure TypeScript (no database import), so it is safe from a client component.
 */
import type { useTranslations } from "next-intl";

/**
 * The translator for the `catalog` namespace, in the shape the helpers below
 * need. next-intl v4 types message keys as a union derived from
 * messages/fr.json: a key computed at runtime can never satisfy that union,
 * so the translator is widened ONCE here (`never` parameters accept any
 * narrower signature) and the lookup relies on `t.has`, which v4 exposes on
 * every translator.
 */
export type CatalogTranslator = ReturnType<typeof useTranslations<"catalog">>;

type DynamicTranslator = {
  (key: string): string;
  has(key: string): boolean;
};

function lookup(t: CatalogTranslator, key: string, raw: string): string {
  const dynamic = t as unknown as DynamicTranslator;
  // `has()` resolves the key by plain property access on the parsed messages
  // object, which walks Object.prototype: "categories.constructor" reports
  // true although no such message exists, and t() would then render the key
  // path instead of the raw database value. Reject any leaf that a bare
  // object already answers to ("constructor", "toString", "__proto__", ...).
  const leaf = key.slice(key.lastIndexOf(".") + 1);
  if (leaf in {}) return raw;
  return dynamic.has(key) ? dynamic(key) : raw;
}

/**
 * Database value -> message key fragment: strip diacritics and separators and
 * camel-case what is left, so "bleu foncé" finds `colors.bleuFonce` and
 * "vert émeraude" finds `colors.vertEmeraude`.
 */
export function messageKeySlug(value: string): string {
  const words = value
    .normalize("NFD")
    // Combining marks left by NFD: "é" -> "e" + U+0301.
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

  if (words.length === 0) return "";
  return words
    .map((word, index) => (index === 0 ? word : word[0].toUpperCase() + word.slice(1)))
    .join("");
}

/** Translated category name, or the raw database value when we have no message. */
export function categoryLabel(t: CatalogTranslator, category: string): string {
  const slug = messageKeySlug(category);
  return slug ? lookup(t, `categories.${slug}`, category) : category;
}

/**
 * Translated size, or the raw value. Only "unique" has a message: "M" and
 * "38" are read the same in both languages and stay as they are.
 */
export function sizeLabel(t: CatalogTranslator, size: string): string {
  const slug = messageKeySlug(size);
  return slug ? lookup(t, `sizes.${slug}`, size) : size;
}

/** Translated colour name, or the raw database value. */
export function colorLabel(t: CatalogTranslator, color: string): string {
  const slug = messageKeySlug(color);
  return slug ? lookup(t, `colors.${slug}`, color) : color;
}
