/**
 * The shop's own details, in one place.
 *
 * ---------------------------------------------------------------------------
 * TO THE PERSON FILLING THIS IN
 * ---------------------------------------------------------------------------
 * Everything marked `PENDING` below is a value the owner still has to supply.
 * Replace the marker with the real value HERE and nowhere else: the shop page,
 * the site footer, the order confirmation, the terms of sale and the privacy
 * policy all read from this file. Nothing else in the repository is allowed to
 * hold a shop telephone number, an opening-hours string, a shop number or a
 * commercial register number — that rule is what makes filling this in a
 * one-file job instead of a hunt.
 *
 * A pending value is never rendered as itself: the interface prints a
 * localised "à confirmer" instead, and — this is the part that matters — it
 * renders NO `tel:` and NO `https://wa.me/` link at all. A dead link on the one
 * page a customer opens to phone the shop is worse than no link, so the anchors
 * only appear once a real number is here.
 *
 * Telephone numbers go in the canonical Algerian mobile form `0XXXXXXXXX`
 * (see src/lib/dz/phone.ts). `telHref()` and `whatsappHref()` below turn that
 * into `tel:+213…` and `https://wa.me/213…`; do not hand-write those anywhere.
 *
 * The address parts that a customer READS (the floor, the mall, the city) are
 * not here: they are translated text and live in messages/fr.json and
 * messages/ar.json under `boutique.*` and `footer.*`. This file holds only the
 * language-independent facts about the business.
 */
import { DZ_MOBILE_REGEX, toWhatsAppNumber } from "@/lib/dz/phone";

/**
 * The one recognisable marker for "the client has not given us this yet".
 *
 * Deliberately not an empty string: an empty string reads as "no value" and
 * gets rendered as a blank line by accident. This shouts.
 */
export const PENDING = "À_COMPLÉTER" as const;

export type PendingMarker = typeof PENDING;

export interface ShopInfo {
  /** Shop number inside the mall, e.g. "B12". */
  storeNumber: string;
  /** Opening hours as one line, in French, e.g. "Samedi – jeudi, 10 h – 19 h". */
  openingHours: string;
  /** Canonical Algerian mobile, `0XXXXXXXXX`. */
  phone: string;
  /** Canonical Algerian mobile, `0XXXXXXXXX`. May equal `phone`. */
  whatsapp: string;
  /** Registre du commerce number, required on the terms of sale by loi 18-05. */
  commercialRegister: string;
}

/**
 * Every value here is still missing. Replace a marker with the real value and
 * the whole site picks it up — no other file needs touching.
 */
export const SHOP: ShopInfo = {
  storeNumber: PENDING,
  openingHours: PENDING,
  phone: PENDING,
  whatsapp: PENDING,
  commercialRegister: PENDING,
};

/** True while the client still owes us this value. */
export function isPending(value: string): boolean {
  return value === PENDING;
}

/**
 * `tel:` target, or null while the number is pending.
 *
 * Returns null for anything that is not a valid Algerian mobile too: a typo in
 * this file should make the link disappear, not produce an anchor that fails
 * silently on her customer's phone.
 */
export function telHref(value: string = SHOP.phone): string | null {
  if (isPending(value) || !DZ_MOBILE_REGEX.test(value)) return null;
  return `tel:+213${value.slice(1)}`;
}

/** `https://wa.me/213…` target, or null while the number is pending. */
export function whatsappHref(value: string = SHOP.whatsapp): string | null {
  if (isPending(value) || !DZ_MOBILE_REGEX.test(value)) return null;
  return `https://wa.me/${toWhatsAppNumber(value)}`;
}

/** True when at least one shop detail is still missing (used by the README check). */
export function hasPendingShopInfo(): boolean {
  return Object.values(SHOP).some(isPending);
}
