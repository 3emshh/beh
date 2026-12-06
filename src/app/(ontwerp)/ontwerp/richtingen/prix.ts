/**
 * Price formatting for the design page only: whole dinars, U+202F between
 * thousands, U+00A0 before "DA", Western digits in both languages.
 *
 * This is the target behaviour for src/lib/money.ts (see design/ronde-0/plan.md,
 * ronde 2). It is written out by hand here, without Intl, because Intl's output
 * depends on the ICU data of the browser: Chromium 149 renders ar-DZ as
 * "4.500 د.ج." with a full stop between the thousands.
 */

const NNBSP = "\u202F";
const NBSP = "\u00A0";

export function groupThousands(dinars: number): string {
  const digits = String(Math.trunc(Math.abs(dinars)));
  const groups: string[] = [];
  for (let end = digits.length; end > 0; end -= 3) {
    groups.unshift(digits.slice(Math.max(0, end - 3), end));
  }
  return (dinars < 0 ? "-" : "") + groups.join(NNBSP);
}

export function prixDa(dinars: number): string {
  return `${groupThousands(dinars)}${NBSP}DA`;
}
