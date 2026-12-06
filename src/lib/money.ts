/**
 * Money helpers. All amounts in the system are integer DZD centimes
 * (1 DZD = 100 centimes). Never use floats for storage or arithmetic.
 *
 * Display is whole dinars, "4 500 DA": a narrow no-break space (U+202F)
 * between the thousands and a no-break space (U+00A0) before the currency
 * sign, Western digits in both locales. Built by hand, without
 * Intl.NumberFormat: the browser's ICU decides what Intl prints, and on
 * Chromium 149 `ar-DZ` gives "4.500 د.ج." (measured in ronde 0).
 * The same function runs on the server and in the browser (the cart), so the
 * two can never disagree and React never sees a hydration mismatch.
 *
 * Guarded by `npm run test:money` (tests/money.test.ts).
 */

export type MoneyLocale = "fr" | "ar";

/**
 * The currency sign per language. Not decided yet for /ar (DA or دج), so
 * both say DA for now; changing it is this one line.
 */
export const CURRENCY_SYMBOL: Record<MoneyLocale, string> = {
  fr: "DA",
  ar: "DA",
};

/** What a screen reader says after the number, per language. */
const CURRENCY_SPOKEN: Record<MoneyLocale, { one: string; other: string }> = {
  fr: { one: "dinar", other: "dinars" },
  ar: { one: "دينار جزائري", other: "دينار جزائري" },
};

export const NARROW_NBSP = "\u202F";
export const NBSP = "\u00A0";
const MINUS = "\u2212";
/** FIRST STRONG ISOLATE and POP DIRECTIONAL ISOLATE, for text inside a message. */
const FSI = "\u2068";
const PDI = "\u2069";

function assertFinite(value: number, fn: string): void {
  if (!Number.isFinite(value)) {
    throw new TypeError(`${fn} expects a finite number`);
  }
}

/** 1234567 -> "1 234 567" with U+202F between the groups. Integers >= 0 only. */
export function groupDigits(value: number): string {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError("groupDigits expects a non-negative safe integer");
  }
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, NARROW_NBSP);
}

export type DzdParts = {
  /** The whole string, as formatDzd returns it: "4 500 DA". */
  text: string;
  /** "" or the minus sign (U+2212). */
  sign: string;
  /** The grouped number without sign or currency: "4 500". */
  number: string;
  /** The currency sign: "DA". */
  currency: string;
  /** What a screen reader should say: "4 500 dinars". */
  label: string;
};

/**
 * The amount split in its parts, for a large price where the currency sign
 * is set smaller than the number. Rounds to the nearest whole dinar (half
 * away from zero); amounts are entered in whole dinars, so this only matters
 * for a computed value.
 */
export function formatDzdParts(centimes: number, locale: MoneyLocale): DzdParts {
  assertFinite(centimes, "formatDzd");
  const dinars = Math.round(Math.abs(centimes) / 100);
  const sign = centimes < 0 && dinars !== 0 ? MINUS : "";
  const number = groupDigits(dinars);
  const currency = CURRENCY_SYMBOL[locale];
  const spoken = CURRENCY_SPOKEN[locale];
  const word = dinars === 0 || dinars === 1 ? spoken.one : spoken.other;
  return {
    text: `${sign}${number}${NBSP}${currency}`,
    sign,
    number,
    currency,
    label: `${sign}${number}${NBSP}${word}`,
  };
}

/** Format an integer amount of centimes as a DZD price for display. */
export function formatDzd(centimes: number, locale: MoneyLocale): string {
  return formatDzdParts(centimes, locale).text;
}

/**
 * The same price, wrapped in Unicode isolation marks, for an amount placed
 * inside a translated sentence. In a JSX element use <Price> (a <bdi>); a
 * sentence from next-intl is one string, so the isolation has to travel in
 * the text, or "DA" can jump to the wrong end of the number on /ar.
 */
export function formatDzdInText(centimes: number, locale: MoneyLocale): string {
  return `${FSI}${formatDzd(centimes, locale)}${PDI}`;
}

/** A count for display: 1234 -> "1 234", same grouping as the amounts. */
export function formatCount(value: number): string {
  assertFinite(value, "formatCount");
  const rounded = Math.round(Math.abs(value));
  return `${value < 0 && rounded !== 0 ? MINUS : ""}${groupDigits(rounded)}`;
}

/** A ratio (0.125) as a whole percentage: "13 %", U+202F before the sign. */
export function formatPercent(ratio: number): string {
  assertFinite(ratio, "formatPercent");
  return `${formatCount(ratio * 100)}${NARROW_NBSP}%`;
}

/** Convert a DZD amount (e.g. 2500 or 2500.5) to integer centimes. */
export function toCentimes(dzd: number): number {
  assertFinite(dzd, "toCentimes");
  return Math.round(dzd * 100);
}
