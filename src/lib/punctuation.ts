/**
 * The colon after a label that the code puts next to a value ("Commune : Bab
 * Ezzouar"), for the places where label and value are not one message.
 *
 * French sets a no-break space (U+00A0) before the colon, so the colon never
 * wraps to the start of a line on its own. Arabic sets no space before it
 * (audit ronde 0, RTL). The messages follow the same rule; `npm run test:copy`
 * guards them there.
 */
import { NBSP } from "./money";

export function colon(locale: string): string {
  return locale === "ar" ? ":" : `${NBSP}:`;
}

/** "Label : " in French, "Label: " in Arabic, ready to sit before a value. */
export function labelled(label: string, locale: string): string {
  return `${label}${colon(locale)} `;
}
