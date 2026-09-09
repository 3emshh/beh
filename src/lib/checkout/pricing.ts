/**
 * Pure checkout arithmetic: no database, no I/O, no locale.
 *
 * Kept separate from `actions.ts` so the risky part of an order — the money —
 * is a set of small deterministic functions that can be reasoned about and
 * unit-tested on their own.
 *
 * Every amount is an INTEGER number of DZD centimes. There is no float
 * anywhere in this file: `+` and `*` on safe integers stay exact, and each
 * result is asserted to still be a safe integer.
 */

/** One cart line after the server has re-read it from the database. */
export interface ResolvedLine {
  productId: number;
  /** null for a friperie lot (no variants). */
  variantId: number | null;
  /** Product name (plus size / colour for a piece) frozen at order time. */
  nameSnapshot: string;
  /** Same snapshot in Arabic, or null when the product has no Arabic name. */
  nameSnapshotAr: string | null;
  /** Price from the DATABASE, never from the client. Integer centimes. */
  unitPriceDzd: number;
  qty: number;
}

export interface OrderTotals {
  subtotalDzd: number;
  shippingDzd: number;
  totalDzd: number;
}

function assertSafeInteger(value: number, what: string): number {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${what} must be a safe integer amount in centimes, got ${value}`);
  }
  return value;
}

/**
 * Sum the lines and add the shipping cost.
 *
 * @param lines Server-resolved lines (DB prices).
 * @param shippingDzd 0 for a pickup, the wilaya's home-delivery price otherwise.
 * @throws RangeError when an input or a result is not a safe non-negative integer.
 */
export function computeTotals(lines: ResolvedLine[], shippingDzd: number): OrderTotals {
  assertSafeInteger(shippingDzd, "shippingDzd");
  if (shippingDzd < 0) throw new RangeError("shippingDzd must be >= 0");

  let subtotalDzd = 0;
  for (const line of lines) {
    assertSafeInteger(line.unitPriceDzd, "unitPriceDzd");
    assertSafeInteger(line.qty, "qty");
    if (line.unitPriceDzd < 0) throw new RangeError("unitPriceDzd must be >= 0");
    if (line.qty <= 0) throw new RangeError("qty must be > 0");
    subtotalDzd = assertSafeInteger(subtotalDzd + line.unitPriceDzd * line.qty, "subtotalDzd");
  }

  const totalDzd = assertSafeInteger(subtotalDzd + shippingDzd, "totalDzd");
  return { subtotalDzd, shippingDzd, totalDzd };
}

/**
 * Human order number: `BEH-2026-0001`.
 *
 * Zero-padded to four digits and deliberately NOT truncated past 9999: the
 * 10000th order of a year becomes `BEH-2026-10000`, which is still unique and
 * still sorts correctly within its year. `order.order_number` is varchar(20),
 * so there is room to spare.
 */
export function formatOrderNumber(year: number, seq: number): string {
  if (!Number.isInteger(year) || year < 2000 || year > 9999) {
    throw new RangeError(`formatOrderNumber: invalid year ${year}`);
  }
  if (!Number.isInteger(seq) || seq < 1) {
    throw new RangeError(`formatOrderNumber: invalid sequence ${seq}`);
  }
  return `BEH-${year}-${String(seq).padStart(4, "0")}`;
}

/** How long a pickup order is held in store before the items go back on sale. */
export const PICKUP_HOLD_HOURS = 48;

const HOUR_MS = 60 * 60 * 1000;

/**
 * Deadline for collecting a pickup order: exactly +48 hours.
 *
 * Computed on the absolute timeline (milliseconds), not on calendar fields, so
 * it cannot be shifted by a time zone. Algeria is UTC+1 all year with no DST,
 * so +48 h is also the same wall-clock time two days later.
 */
export function pickupDeadline(from: Date): Date {
  const ms = from.getTime();
  if (!Number.isFinite(ms)) throw new RangeError("pickupDeadline: invalid date");
  return new Date(ms + PICKUP_HOLD_HOURS * HOUR_MS);
}

/**
 * The calendar year in Africa/Algiers (UTC+1, no DST) for the given instant.
 *
 * The order number sequence resets on the Algerian new year, not on UTC's, and
 * never on a year the browser sent us.
 */
export function algiersYear(now: Date = new Date()): number {
  const year = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Algiers",
    year: "numeric",
  }).format(now);
  return Number.parseInt(year, 10);
}
