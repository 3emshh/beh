/**
 * Dates for display, in the shop's time zone (Africa/Algiers), fr and ar.
 *
 * Same idea as src/lib/money.ts: the words come from the tables below and
 * the spaces are no-break spaces (U+00A0), so a date never breaks over two
 * lines and never depends on the ICU version of the phone. Intl is used for
 * one thing only: turning an instant into the year, month, day, hour and
 * minute in Algiers, as plain numbers, which every ICU gives the same way.
 * The same function runs on the server and in the browser.
 *
 * Deadlines are computed in code (src/lib/checkout/pricing.ts), never here:
 * this file only writes them out.
 *
 * Guarded by `npm run test:money` (tests/money.test.ts).
 */
import type { MoneyLocale } from "@/lib/money";
import { NBSP } from "@/lib/money";

export const SHOP_TIME_ZONE = "Africa/Algiers";

const MONTHS: Record<MoneyLocale, readonly string[]> = {
  fr: [
    "janvier", "février", "mars", "avril", "mai", "juin",
    "juillet", "août", "septembre", "octobre", "novembre", "décembre",
  ],
  // The Algerian month names (CLDR ar-DZ), not the Egyptian ones (يناير ...).
  ar: [
    "جانفي", "فيفري", "مارس", "أفريل", "ماي", "جوان",
    "جويلية", "أوت", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
  ],
};

/** Sunday first, as Date.getUTCDay() counts. */
const WEEKDAYS: Record<MoneyLocale, readonly string[]> = {
  fr: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"],
  ar: ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"],
};

export type AlgiersParts = {
  year: number;
  /** 1 to 12. */
  month: number;
  day: number;
  /** 0 (Sunday) to 6. */
  weekday: number;
  /** 0 to 23. */
  hour: number;
  minute: number;
};

let partsFormat: Intl.DateTimeFormat | null = null;

/** The calendar fields of an instant, in Algiers. */
export function algiersParts(date: Date): AlgiersParts {
  const ms = date.getTime();
  if (!Number.isFinite(ms)) throw new RangeError("algiersParts: invalid date");
  const format = (partsFormat ??= new Intl.DateTimeFormat("en-US", {
    timeZone: SHOP_TIME_ZONE,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }));
  const parts = format.formatToParts(date);
  const field = (type: Intl.DateTimeFormatPartTypes): number =>
    Number.parseInt(parts.find((part) => part.type === type)?.value ?? "", 10);
  const year = field("year");
  const month = field("month");
  const day = field("day");
  return {
    year,
    month,
    day,
    weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay(),
    // Some engines print midnight as "24" even with h23.
    hour: field("hour") % 24,
    minute: field("minute"),
  };
}

function dayNumber(day: number, locale: MoneyLocale): string {
  return locale === "fr" && day === 1 ? "1er" : String(day);
}

function datePart(p: AlgiersParts, locale: MoneyLocale): string {
  return [dayNumber(p.day, locale), MONTHS[locale][p.month - 1], String(p.year)].join(NBSP);
}

/** "6 décembre 2026", "6 ديسمبر 2026". */
export function formatDate(date: Date, locale: MoneyLocale): string {
  return datePart(algiersParts(date), locale);
}

function timePart(p: AlgiersParts): string {
  return `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
}

/** "18:05", 24-hour clock in both languages. */
export function formatTime(date: Date): string {
  return timePart(algiersParts(date));
}

/**
 * Weekday, date and time: "dimanche 6 décembre 2026 à 18:00",
 * "الأحد، 6 ديسمبر 2026 في 18:00". Used for the order date and the pickup
 * deadline, which the customer reads again days later: absolute, never
 * "dans 2 jours".
 */
export function formatDateTime(date: Date, locale: MoneyLocale): string {
  const p = algiersParts(date);
  const weekday = WEEKDAYS[locale][p.weekday];
  const time = timePart(p);
  return locale === "fr"
    ? [weekday, datePart(p, locale), "à", time].join(NBSP)
    : `${weekday}،${NBSP}${datePart(p, locale)}${NBSP}في${NBSP}${time}`;
}
