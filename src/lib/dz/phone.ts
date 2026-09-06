/**
 * Algerian mobile phone helpers. Pure functions, no I/O.
 *
 * Canonical storage format is `0XXXXXXXXX` (10 digits, mobile prefixes
 * 05 / 06 / 07). Landlines (02x/03x/04x) and short numbers are rejected on
 * purpose: the owner confirms every order by phone / WhatsApp on a mobile.
 */

/** Canonical Algerian mobile number: 05/06/07 followed by 8 digits. */
export const DZ_MOBILE_REGEX = /^0[567]\d{8}$/;

const ARABIC_INDIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/**
 * Normalise user input to `0XXXXXXXXX`.
 *
 * Accepts `+213 5xx...`, `00213 5xx...`, `213 5xx...`, `05xx...`, `5xx...`
 * (9 digits without the leading 0), with any spaces, dots, dashes or
 * parentheses, and Arabic-Indic digits. Returns `null` when the result is not
 * an Algerian mobile number (landline, wrong length, foreign prefix...).
 *
 * @example normalizeDzPhone("+213 (0) 550-12-34-56") // "0550123456"
 * @example normalizeDzPhone("021 12 34 56") // null (landline)
 */
export function normalizeDzPhone(input: string): string | null {
  if (typeof input !== "string") return null;
  let digits = input
    .trim()
    .replace(/[٠-٩]/g, (d) => String(ARABIC_INDIC_DIGITS.indexOf(d)))
    .replace(/[^\d+]/g, "");

  // A "+" is only meaningful as the very first character.
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (digits.includes("+")) return null;

  // International prefixes -> national.
  if (digits.startsWith("00213")) digits = digits.slice(5);
  else if (digits.startsWith("213")) digits = digits.slice(3);

  // "+213 (0) 5..." leaves "05..." (good). "+213 5..." leaves "5..." -> prefix 0.
  if (digits.length === 9 && /^[567]/.test(digits)) digits = "0" + digits;

  return DZ_MOBILE_REGEX.test(digits) ? digits : null;
}

/**
 * Convert a canonical `0XXXXXXXXX` number to the `213XXXXXXXXX` form expected
 * by `https://wa.me/<number>` links. Throws on non-canonical input.
 */
export function toWhatsAppNumber(phone: string): string {
  if (!DZ_MOBILE_REGEX.test(phone)) {
    throw new Error(`toWhatsAppNumber: expected a normalised Algerian mobile number, got "${phone}"`);
  }
  return "213" + phone.slice(1);
}

/** Human display form: `05 50 12 34 56`. Input must be canonical. */
export function formatDzPhone(phone: string): string {
  return phone.replace(/(\d{2})(?=\d)/g, "$1 ").trim();
}
