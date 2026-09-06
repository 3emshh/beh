/**
 * Money helpers. All amounts in the system are integer DZD centimes
 * (1 DZD = 100 centimes). Never use floats for storage or arithmetic.
 */

const INTL_LOCALES = { fr: "fr-DZ", ar: "ar-DZ" } as const;

/** Format an integer amount of centimes as a DZD price for display. */
export function formatDzd(centimes: number, locale: "fr" | "ar"): string {
  if (!Number.isFinite(centimes)) {
    throw new TypeError("formatDzd expects a finite number of centimes");
  }
  return new Intl.NumberFormat(INTL_LOCALES[locale], {
    style: "currency",
    currency: "DZD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(centimes / 100);
}

/** Convert a DZD amount (e.g. 2500 or 2500.5) to integer centimes. */
export function toCentimes(dzd: number): number {
  if (!Number.isFinite(dzd)) {
    throw new TypeError("toCentimes expects a finite number");
  }
  return Math.round(dzd * 100);
}
