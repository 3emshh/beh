/**
 * The five numbers of /admin/chiffres.
 *
 * SERVER ONLY: imports src/db. Never import this from a client component.
 *
 * ---------------------------------------------------------------------------
 * Why so few queries, and why the dates come from JS
 * ---------------------------------------------------------------------------
 * Two aggregate statements, run concurrently, answer all five figures; nothing
 * is pulled into JS and counted there. The period boundaries are computed here
 * from the current instant in Africa/Algiers and passed as parameters, because
 * the database server's own timezone is not ours to trust: embedded PostgreSQL
 * in development, a managed instance in production and a laptop in between can
 * each have a different `TimeZone` setting, and "today" would then quietly move
 * by an hour or two. Africa/Algiers is UTC+1 all year (no DST), but the
 * boundaries are still derived from the IANA zone rather than a hardcoded +1,
 * so the code survives a rule change without anyone remembering this file.
 *
 * Definitions (also printed on screen, from the `admin.numbers.caption.*`
 * messages, so the owner knows what she is reading):
 * - "today" / "this week" are Africa/Algiers days; the week starts MONDAY.
 * - revenue and average basket count orders that are neither `pending` nor
 *   `cancelled`: an unconfirmed order is not money and a cancelled one never
 *   was.
 * - the pickup/delivery split is over the same week, excluding cancelled.
 * - the cancellation rate reads the audit trail: among orders that EVER
 *   reached `shipped` (an `order_event` row with to_status = 'shipped'), the
 *   share whose current status is `cancelled`. All-time on purpose — one week
 *   rarely holds enough shipped orders for a share to mean anything — and
 *   `null`, never 0, when nothing ever shipped.
 */
import { sql } from "drizzle-orm";
import { db } from "@/db";

/** The shop's clock. Everything the owner sees is Algiers local time. */
export const ADMIN_TIME_ZONE = "Africa/Algiers";

// ---------------------------------------------------------------------------
// Period boundaries (pure, exported, unit-tested)
// ---------------------------------------------------------------------------

const zonedFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: ADMIN_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  // h23, not hour12:false: some engines render midnight as hour "24" with
  // hour12:false, which would push the boundary a day forward.
  hourCycle: "h23",
});

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/** Wall-clock fields of `instant` as read in Africa/Algiers. */
function zonedParts(instant: Date): ZonedParts {
  const parts = zonedFormat.formatToParts(instant);
  const field = (type: Intl.DateTimeFormatPartTypes): number => {
    const found = parts.find((part) => part.type === type);
    if (!found) throw new Error(`Intl returned no "${type}" part`);
    return Number(found.value);
  };
  return {
    year: field("year"),
    month: field("month"),
    day: field("day"),
    hour: field("hour"),
    minute: field("minute"),
    second: field("second"),
  };
}

/** Offset of the zone against UTC at `instant`, in milliseconds (+3600000 here). */
function zoneOffsetMs(instant: Date): number {
  const p = zonedParts(instant);
  const asIfUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  // The parts carry no milliseconds, so compare against the whole second.
  return asIfUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/**
 * The instant at which the Algiers calendar day (`year`, `month`, `day`)
 * begins. `day` may be 0 or negative: Date.UTC rolls it back into the previous
 * month, which is how "the Monday of this week" is expressed.
 *
 * The offset is looked up twice — once around the naive midnight, once at the
 * candidate instant. Algiers has no DST so the two always agree, but a zone
 * that shifted its rules overnight would otherwise land an hour off.
 */
function zonedDayStart(year: number, month: number, day: number): Date {
  const naive = Date.UTC(year, month - 1, day);
  const firstGuess = naive - zoneOffsetMs(new Date(naive));
  return new Date(naive - zoneOffsetMs(new Date(firstGuess)));
}

export interface PeriodBoundaries {
  /** First instant of the current Algiers day. */
  dayStart: Date;
  /** First instant of the current Algiers week (Monday 00:00). */
  weekStart: Date;
}

/**
 * Start of today and start of this week (Monday) in Africa/Algiers, as UTC
 * instants ready to be compared against `order.created_at` (timestamptz).
 *
 * Pure: same input, same output, no clock and no database.
 */
export function getPeriodBoundaries(now: Date): PeriodBoundaries {
  const { year, month, day } = zonedParts(now);
  // getUTCDay is 0 = Sunday; the week starts Monday, so Sunday is 6 days back
  // and Monday is 0.
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const daysSinceMonday = (weekday + 6) % 7;
  return {
    dayStart: zonedDayStart(year, month, day),
    weekStart: zonedDayStart(year, month, day - daysSinceMonday),
  };
}

// ---------------------------------------------------------------------------
// The figures
// ---------------------------------------------------------------------------

export interface AdminStats {
  /** The boundaries actually used, so a caller can state the period. */
  dayStart: Date;
  weekStart: Date;
  /** 1. Orders created today / this week, ALL statuses (incoming volume). */
  ordersToday: number;
  ordersWeek: number;
  /** 2. Revenue this week, integer DZD centimes (never pending, never cancelled). */
  revenueWeekDzd: number;
  /** How many orders that revenue is made of (the average basket's divisor). */
  revenueOrderCount: number;
  /** 3. Average basket, integer DZD centimes; null when no order counts yet. */
  averageBasketDzd: number | null;
  /** 4. This week's orders excluding cancelled, split by fulfillment. */
  pickupOrders: number;
  deliveryOrders: number;
  /** 5. Orders that ever reached `shipped`, and how many of those are cancelled. */
  everShippedOrders: number;
  cancelledAfterShipped: number;
  /** 5. The share, 0..1, or null when nothing ever shipped (show a dash). */
  cancellationRate: number | null;
}

// A type alias, not an interface: db.execute constrains its row type to
// Record<string, unknown>, which only an object type literal satisfies.
type WeekRow = {
  orders_today: number;
  orders_week: number;
  revenue_orders: number;
  /** SUM() over an int column is a bigint: read as text, then checked. */
  revenue_dzd: string;
  pickup_orders: number;
  delivery_orders: number;
};

type ShippedRow = {
  ever_shipped: number;
  cancelled_after_shipped: number;
};

/** A bigint arrives as text; refuse a value that Number would round. */
function toSafeInteger(value: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    throw new Error(`Aggregate "${value}" is not a safe integer`);
  }
  return parsed;
}

/**
 * All five figures. `now` is injectable so a test can pin the clock.
 *
 * Two statements, issued together:
 *   1. one pass over this week's orders, with a FILTER clause per population
 *      (today, revenue, pickup/delivery);
 *   2. one pass over the orders that ever reached `shipped`.
 * The status lists are SQL literals rather than parameters because they are
 * compile-time constants of the domain, never user input.
 */
export async function getAdminStats(now: Date = new Date()): Promise<AdminStats> {
  const { dayStart, weekStart } = getPeriodBoundaries(now);
  // ISO 8601 with the offset, cast to timestamptz in the statement: db.execute
  // hands the parameters to postgres-js unprepared, and that path serialises
  // strings, not Date objects. The string carries "Z", so the comparison is an
  // absolute instant and the database server's own TimeZone never enters into
  // it.
  const dayStartIso = dayStart.toISOString();
  const weekStartIso = weekStart.toISOString();

  const [weekRows, shippedRows] = await Promise.all([
    db.execute<WeekRow>(sql`
      SELECT
        count(*) FILTER (WHERE o.created_at >= ${dayStartIso}::timestamptz)::int AS orders_today,
        count(*)::int AS orders_week,
        count(*) FILTER (WHERE o.status NOT IN ('pending', 'cancelled'))::int AS revenue_orders,
        coalesce(
          sum(o.total_dzd) FILTER (WHERE o.status NOT IN ('pending', 'cancelled')),
          0
        )::text AS revenue_dzd,
        count(*) FILTER (WHERE o.status <> 'cancelled' AND o.fulfillment = 'pickup')::int
          AS pickup_orders,
        count(*) FILTER (WHERE o.status <> 'cancelled' AND o.fulfillment = 'delivery')::int
          AS delivery_orders
      FROM "order" o
      WHERE o.created_at >= ${weekStartIso}::timestamptz
    `),
    db.execute<ShippedRow>(sql`
      SELECT
        count(*)::int AS ever_shipped,
        count(*) FILTER (WHERE o.status = 'cancelled')::int AS cancelled_after_shipped
      FROM "order" o
      WHERE EXISTS (
        SELECT 1 FROM order_event e
        WHERE e.order_id = o.id AND e.to_status = 'shipped'
      )
    `),
  ]);

  // An aggregate without GROUP BY always returns exactly one row.
  const week = weekRows[0];
  const shipped = shippedRows[0];

  const revenueWeekDzd = toSafeInteger(week.revenue_dzd);
  const revenueOrderCount = week.revenue_orders;

  return {
    dayStart,
    weekStart,
    ordersToday: week.orders_today,
    ordersWeek: week.orders_week,
    revenueWeekDzd,
    revenueOrderCount,
    // Integer centimes, rounded: a fraction of a centime is not money.
    averageBasketDzd:
      revenueOrderCount > 0 ? Math.round(revenueWeekDzd / revenueOrderCount) : null,
    pickupOrders: week.pickup_orders,
    deliveryOrders: week.delivery_orders,
    everShippedOrders: shipped.ever_shipped,
    cancelledAfterShipped: shipped.cancelled_after_shipped,
    // null, not 0: "nothing ever shipped" is not "a 0 % cancellation rate".
    cancellationRate:
      shipped.ever_shipped > 0 ? shipped.cancelled_after_shipped / shipped.ever_shipped : null,
  };
}
