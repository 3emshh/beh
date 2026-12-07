/**
 * The orders board's data layer: the reads, plus the ONE function that moves an
 * order from one status to the next.
 *
 * SERVER ONLY (it imports `@/db`), and deliberately NOT a `"use server"`
 * module: nothing here is callable from a browser. The server actions in
 * `order-actions.ts` are the only entry point a client component can reach, and
 * they authenticate (`requireAdmin()`) and validate before delegating to
 * `applyOrderTransition()` below.
 *
 * That split exists for two reasons:
 *   1. Every export of a `"use server"` module is a public HTTP endpoint.
 *      `applyOrderTransition` does NOT check the session, so it must never be
 *      exported from such a module — here it is an ordinary function, out of
 *      reach of the network.
 *   2. The transition rules (status machine + stock) can then be driven
 *      directly by a script or a test, without faking a session.
 */
import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  canTransition,
  ORDER_STATUSES,
  STATUS_FLOW,
  type Fulfillment,
  type OrderStatus,
} from "@/db/enums";
import { customer, order, orderEvent, orderItem, variant, wilaya } from "@/db/schema";
import frMessages from "../../../messages/fr.json";

// ---------------------------------------------------------------------------
// The status filter (URL <-> code)
// ---------------------------------------------------------------------------

/** `?statut=tous`: every status, newest first. */
export const ALL_ORDERS_FILTER = "tous";

export type OrderStatusFilter = OrderStatus | typeof ALL_ORDERS_FILTER;

/**
 * Chip order on the board. `pending` first because it is the only list with
 * work in it; everything else is a lookup.
 */
export const ORDER_FILTERS = [
  "pending",
  "confirmed",
  "ready_for_pickup",
  "shipped",
  "picked_up",
  "delivered",
  "cancelled",
  ALL_ORDERS_FILTER,
] as const satisfies readonly OrderStatusFilter[];

/**
 * Read `?statut=` from the URL. Anything unknown (a typo, a stale bookmark, a
 * hand-written value) falls back to `pending`, the default view: a filter is
 * not worth a 404.
 */
export function parseStatusFilter(raw: string | undefined | null): OrderStatusFilter {
  if (raw === ALL_ORDERS_FILTER) return ALL_ORDERS_FILTER;
  return (ORDER_STATUSES as readonly string[]).includes(raw ?? "")
    ? (raw as OrderStatus)
    : "pending";
}

// ---------------------------------------------------------------------------
// Read models
// ---------------------------------------------------------------------------

export interface AdminOrderItem {
  id: number;
  /** Product name (+ size / colour) frozen at order time: the canonical label. */
  nameSnapshot: string;
  /** Integer DZD centimes. */
  unitPriceDzd: number;
  qty: number;
  /** NULL for a friperie lot (sold per kilo: no variant, no stock). */
  variantId: number | null;
  /** NULL for a lot AND for a piece whose variant row has since been deleted. */
  size: string | null;
  color: string | null;
}

export interface AdminOrder {
  id: number;
  orderNumber: string;
  status: OrderStatus;
  fulfillment: Fulfillment;
  createdAt: Date;
  /** Pickup only: created_at + 48 h. */
  pickupDeadline: Date | null;
  subtotalDzd: number;
  shippingDzd: number;
  totalDzd: number;
  /** Delivery only. French wilaya name, read from the `wilaya` table. */
  wilayaName: string | null;
  /** Delivery only. Commune NAME as stored at order time. */
  commune: string | null;
  address: string | null;
  cancelReason: string | null;
  customerFirstName: string;
  customerLastName: string;
  /** Canonical `0XXXXXXXXX`; the card builds the tel: / wa.me links from it. */
  customerPhone: string;
  items: AdminOrderItem[];
}

/**
 * Hard cap on one page of the board. She works the `pending` list from a phone;
 * rendering an unbounded history into the initial HTML (every card's detail
 * included, see the page) would eventually make it unusable on a slow
 * connection. The chip counts still show the REAL totals, so a truncated
 * "Toutes" is visible rather than silent.
 */
export const ORDERS_PAGE_LIMIT = 200;

/**
 * One page of orders, newest first, with the customer, the destination and the
 * lines already attached.
 *
 * Exactly TWO queries whatever the number of cards (the orders, then all their
 * items at once): the board renders every card's detail into the initial HTML,
 * so a per-card query would be an N+1 on the owner's phone.
 */
export async function listOrders(
  { status }: { status?: OrderStatusFilter } = {},
): Promise<AdminOrder[]> {
  const filter: OrderStatusFilter = status ?? "pending";

  const rows = await db
    .select({
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      fulfillment: order.fulfillment,
      createdAt: order.createdAt,
      pickupDeadline: order.pickupDeadline,
      subtotalDzd: order.subtotalDzd,
      shippingDzd: order.shippingDzd,
      totalDzd: order.totalDzd,
      wilayaName: wilaya.nameFr,
      commune: order.commune,
      address: order.address,
      cancelReason: order.cancelReason,
      customerFirstName: customer.firstName,
      customerLastName: customer.lastName,
      customerPhone: customer.phone,
    })
    .from(order)
    .innerJoin(customer, eq(customer.id, order.customerId))
    // LEFT: a pickup has no wilaya at all (the CHECK forbids one).
    .leftJoin(wilaya, eq(wilaya.code, order.wilayaCode))
    .where(filter === ALL_ORDERS_FILTER ? undefined : eq(order.status, filter))
    .orderBy(desc(order.createdAt), desc(order.id))
    .limit(ORDERS_PAGE_LIMIT);

  if (rows.length === 0) return [];

  const itemRows = await db
    .select({
      id: orderItem.id,
      orderId: orderItem.orderId,
      nameSnapshot: orderItem.nameSnapshot,
      unitPriceDzd: orderItem.unitPriceDzd,
      qty: orderItem.qty,
      variantId: orderItem.variantId,
      size: variant.size,
      color: variant.color,
    })
    .from(orderItem)
    // LEFT: `variant_id` is NULL for a lot, and a deleted variant leaves the
    // line with its snapshot and no size (ON DELETE SET NULL).
    .leftJoin(variant, eq(variant.id, orderItem.variantId))
    .where(
      inArray(
        orderItem.orderId,
        rows.map((row) => row.id),
      ),
    )
    .orderBy(orderItem.orderId, orderItem.id);

  const itemsByOrder = new Map<number, AdminOrderItem[]>();
  for (const row of itemRows) {
    const item: AdminOrderItem = {
      id: row.id,
      nameSnapshot: row.nameSnapshot,
      unitPriceDzd: row.unitPriceDzd,
      qty: row.qty,
      variantId: row.variantId,
      size: row.size,
      color: row.color,
    };
    const bucket = itemsByOrder.get(row.orderId);
    if (bucket) bucket.push(item);
    else itemsByOrder.set(row.orderId, [item]);
  }

  return rows.map((row) => ({ ...row, items: itemsByOrder.get(row.id) ?? [] }));
}

export type StatusCounts = Record<OrderStatusFilter, number>;

/**
 * How many orders each filter chip would show. One grouped query; a status with
 * no order is 0 rather than missing, so the chips never jump around.
 */
export async function countByStatus(): Promise<StatusCounts> {
  const rows = await db
    .select({ status: order.status, count: sql<number>`count(*)::int` })
    .from(order)
    .groupBy(order.status);

  const counts = Object.fromEntries(ORDER_FILTERS.map((filter) => [filter, 0])) as StatusCounts;

  for (const row of rows) {
    counts[row.status] = row.count;
    counts[ALL_ORDERS_FILTER] += row.count;
  }
  return counts;
}

/**
 * Orders "en attente": the number on Commandes in the navigation of every
 * dashboard screen (ronde 6). One count, not the grouped query above.
 */
export async function countPending(): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(order)
    .where(eq(order.status, "pending"));
  return row?.count ?? 0;
}

/** How much of one variant OTHER pending orders are asking for. */
export interface VariantConflict {
  /** Number of other `pending` orders containing this variant. */
  orders: number;
  /** Units they ask for, summed. */
  units: number;
}

/** variantId -> what other pending orders claim. Absent = no conflict. */
export type ConflictMap = ReadonlyMap<number, VariantConflict>;

/**
 * Heads-up signal, NOT a reservation.
 *
 * Stock only moves when an order is confirmed (see `applyOrderTransition`), so
 * two pending orders can perfectly well ask for the same last piece. When she
 * opens an order this tells her someone else is waiting for the same variant,
 * so she can settle it on the phone. Nothing here blocks anything.
 */
export async function pendingVariantConflicts(orderId: number): Promise<ConflictMap> {
  const lines = await db
    .select({ variantId: orderItem.variantId })
    .from(orderItem)
    .where(eq(orderItem.orderId, orderId));

  const byOrder = await pendingVariantConflictsFor([{ id: orderId, items: lines }]);
  return byOrder.get(orderId) ?? new Map();
}

/**
 * The same signal for a whole page of orders in ONE query.
 *
 * Takes the orders `listOrders` already loaded (their variant ids are all it
 * needs), so the board costs a fixed three queries however many cards it shows.
 */
export async function pendingVariantConflictsFor(
  orders: readonly { id: number; items: readonly { variantId: number | null }[] }[],
): Promise<Map<number, ConflictMap>> {
  const result = new Map<number, ConflictMap>();
  const variantIds = [
    ...new Set(
      orders.flatMap((one) =>
        one.items.map((item) => item.variantId).filter((id): id is number => id !== null),
      ),
    ),
  ];
  if (variantIds.length === 0) return result;

  // Every pending claim on those variants, per (variant, order). The caller's
  // own order is subtracted below — "OTHER pending orders" — which is why the
  // exclusion cannot live in this WHERE clause.
  const claims = await db
    .select({
      variantId: orderItem.variantId,
      orderId: orderItem.orderId,
      units: sql<number>`sum(${orderItem.qty})::int`,
    })
    .from(orderItem)
    .innerJoin(order, eq(order.id, orderItem.orderId))
    .where(and(eq(order.status, "pending"), inArray(orderItem.variantId, variantIds)))
    .groupBy(orderItem.variantId, orderItem.orderId);

  const claimsByVariant = new Map<number, { orderId: number; units: number }[]>();
  for (const claim of claims) {
    if (claim.variantId === null) continue;
    const entry = { orderId: claim.orderId, units: claim.units };
    const bucket = claimsByVariant.get(claim.variantId);
    if (bucket) bucket.push(entry);
    else claimsByVariant.set(claim.variantId, [entry]);
  }

  for (const one of orders) {
    const map = new Map<number, VariantConflict>();
    for (const item of one.items) {
      if (item.variantId === null || map.has(item.variantId)) continue;
      const others = (claimsByVariant.get(item.variantId) ?? []).filter(
        (claim) => claim.orderId !== one.id,
      );
      if (others.length === 0) continue;
      map.set(item.variantId, {
        orders: others.length,
        units: others.reduce((sum, claim) => sum + claim.units, 0),
      });
    }
    if (map.size > 0) result.set(one.id, map);
  }

  return result;
}

// ---------------------------------------------------------------------------
// The transition
// ---------------------------------------------------------------------------

/**
 * Statuses from which cancelling gives the goods back to the shop.
 *
 * Stock left the shelf at `confirmed`, so cancelling anywhere downstream of it
 * puts the pieces back. Cancelling a `pending` order moves nothing, because
 * nothing was ever taken.
 */
const STOCK_TAKEN_STATUSES: readonly OrderStatus[] = ["confirmed", "ready_for_pickup", "shipped"];

export type StockMovement = "none" | "out" | "back";

export type TransitionResult =
  | {
      ok: true;
      from: OrderStatus;
      to: OrderStatus;
      stockMoved: StockMovement;
      /** Units removed from / added back to `variant.stock_qty`. */
      unitsMoved: number;
    }
  | { ok: false; error: string; params?: Record<string, string | number> };

/** A refusal raised inside the transaction: throwing is what rolls it back. */
class TransitionRejection extends Error {
  readonly key: string;
  readonly params?: Record<string, string | number>;
  constructor(key: string, params?: Record<string, string | number>) {
    super(`transition rejected: ${key}`);
    this.name = "TransitionRejection";
    this.key = key;
    this.params = params;
  }
}

/**
 * The French audit-trail notes, read straight from the message file.
 *
 * NOT through next-intl, on purpose: `order_event.note` is a STORED snapshot,
 * written from a server action and from scripts alike, and `getTranslations()`
 * needs a request scope a script does not have. Reading the file keeps the
 * stored sentence identical to the one the admin displays, in the one language
 * the admin speaks.
 */
const STOCK_NOTES = frMessages.admin.stock;

/** "1 unité" / "3 unités" — for the audit note only, never for the UI. */
function unitsFr(units: number): string {
  return units === 1 ? "1 unité" : `${units} unités`;
}

/**
 * Move one order to `to`, with the stock movement that belongs to that edge.
 *
 * NO AUTHENTICATION HERE: the caller authorises. See the module header; the
 * public entry points are the server actions in `order-actions.ts`.
 *
 * ---------------------------------------------------------------------------
 * Why stock moves at `confirmed` and nowhere else — the owner's decision
 * ---------------------------------------------------------------------------
 * The same dress hangs on a rail in the shop in Bab Ezzouar and can be sold
 * over the counter without this system ever hearing about it, so `stock_qty` is
 * never the truth: it is an estimate. Decrementing at `pending` would dress
 * that estimate up as a reservation — a walk-in customer refused a piece that
 * is physically on the rail, and every fake cash-on-delivery order (there are
 * some; nobody pays up front) blocking real stock for hours. At `confirmed` she
 * has phoned the customer AND can look at the rail, which is the only moment
 * the number can be made to mean something.
 *
 * Consequences, all deliberate:
 *   - `pending -> confirmed` is the ONLY decrementing edge.
 *   - Cancelling from confirmed / ready_for_pickup / shipped gives the units
 *     back; cancelling from `pending` moves nothing, because nothing was taken.
 *   - ready_for_pickup, picked_up, shipped and delivered move NOTHING: the
 *     goods left the shelf at `confirmed`.
 *   - Two pending orders may both want the last piece. That is the point, and
 *     `pendingVariantConflicts()` warns her so she can settle it on the phone.
 *
 * Do not "optimise" this into a reservation at checkout. It was asked for.
 */
export async function applyOrderTransition({
  orderNumber,
  to,
  reason,
}: {
  orderNumber: string;
  to: OrderStatus;
  /** Mandatory (non-blank) when `to === "cancelled"`, ignored otherwise. */
  reason?: string | null;
}): Promise<TransitionResult> {
  const cancelReason = typeof reason === "string" ? reason.trim() : "";
  // Checked before anything is read or locked: a blank motive is not an
  // annulment, and the `order_cancel_reason_check` CHECK would refuse the row.
  if (to === "cancelled" && cancelReason.length === 0) {
    return { ok: false, error: "admin.cancel.reasonRequired" };
  }

  try {
    return await db.transaction(async (tx) => {
      // 1. Lock the row. Two taps on the same button (she is on a phone; the
      //    first tap can look unresponsive) serialise here instead of both
      //    passing the checks below and moving the stock twice.
      const [current] = await tx
        .select({ id: order.id, status: order.status, fulfillment: order.fulfillment })
        .from(order)
        .where(eq(order.orderNumber, orderNumber))
        .limit(1)
        .for("update");

      if (!current) throw new TransitionRejection("admin.orders.transition.failed");

      const from = current.status;

      // 2. Re-check the machine server-side, against the status as it is INSIDE
      //    the lock. The buttons only offer legal edges, but a button is a
      //    suggestion, never a permission — and the page she is looking at may
      //    be minutes old.
      if (!canTransition(from, to)) {
        throw new TransitionRejection("admin.orders.transition.notAllowed", { status: from });
      }
      // ... and that the edge belongs to THIS fulfillment: `confirmed ->
      // shipped` is right for a delivery and nonsense for a pickup.
      if (to !== "cancelled" && !STATUS_FLOW[current.fulfillment].includes(to)) {
        throw new TransitionRejection("admin.orders.transition.notAllowed", { status: from });
      }

      // 3. Stock. Exactly two edges move anything; see the header comment.
      // `let`, because an order made only of friperie lots (no variant, no stock
      // tracking) sits on a moving edge and still moves nothing: the classification
      // is corrected to "none" once the lines are known.
      let movement: StockMovement =
        from === "pending" && to === "confirmed"
          ? "out"
          : to === "cancelled" && STOCK_TAKEN_STATUSES.includes(from)
            ? "back"
            : "none";

      let unitsMoved = 0;

      if (movement !== "none") {
        const lines = await tx
          .select({
            variantId: orderItem.variantId,
            nameSnapshot: orderItem.nameSnapshot,
            qty: orderItem.qty,
          })
          .from(orderItem)
          .where(eq(orderItem.orderId, current.id));

        // Summed per variant: the same variant on two lines must be checked
        // against the stock ONCE, as a whole, or two lines of 2 would both pass
        // a `>= 2` guard against a stock of 3.
        const needs = new Map<number, { qty: number; name: string }>();
        for (const line of lines) {
          // A lot has no variant, so no stock to move. A piece whose variant row
          // was deleted (variant_id NULL'ed) has nothing to move either; the
          // line keeps its snapshot and its price.
          if (line.variantId === null) continue;
          const need = needs.get(line.variantId);
          if (need) need.qty += line.qty;
          else needs.set(line.variantId, { qty: line.qty, name: line.nameSnapshot });
        }

        // Always in the same (variant id) order, so two concurrent transitions
        // touching overlapping variants queue up instead of deadlocking on each
        // other's row locks.
        for (const [variantId, need] of [...needs].sort((a, b) => a[0] - b[0])) {
          if (movement === "out") {
            // Computed in SQL, never read-then-written: another transition (or
            // the product editor of phase 4B) may be on the same row. The
            // `stock_qty >= 0` CHECK is the backstop under this guard.
            const updated = await tx
              .update(variant)
              .set({ stockQty: sql`${variant.stockQty} - ${need.qty}` })
              .where(and(eq(variant.id, variantId), gte(variant.stockQty, need.qty)))
              .returning({ id: variant.id });

            if (updated.length !== 1) {
              // Refuse the WHOLE transition — the throw rolls back the lines
              // already decremented, so nothing moves at all — and say what is
              // left, because she is on the phone with the customer right now.
              const [row] = await tx
                .select({ stockQty: variant.stockQty })
                .from(variant)
                .where(eq(variant.id, variantId))
                .limit(1);
              throw new TransitionRejection("admin.stock.insufficient", {
                name: need.name,
                available: row?.stockQty ?? 0,
              });
            }
          } else {
            await tx
              .update(variant)
              .set({ stockQty: sql`${variant.stockQty} + ${need.qty}` })
              .where(eq(variant.id, variantId));
          }
          unitsMoved += need.qty;
        }
      }

      // Nothing was tracked (a lot-only friperie order, or a line whose variant
      // row is gone): the edge was a moving one, but no unit actually moved, so
      // say so rather than reporting a movement of zero.
      if (unitsMoved === 0) movement = "none";

      // 4. The order row. `updated_at` is bumped by drizzle's $onUpdate.
      await tx
        .update(order)
        .set({ status: to, ...(to === "cancelled" ? { cancelReason } : {}) })
        .where(eq(order.id, current.id));

      // 5. The audit trail: exactly one event per accepted change. The note
      //    carries what the two status columns cannot — the motive, and how much
      //    stock this change moved.
      //
      //    Gated on the units that ACTUALLY moved, not on the edge: a friperie
      //    order made of lots has no variant to decrement, and an audit line
      //    reading "Stock retiré à la confirmation. (0 unités)" asserts a
      //    movement that never happened. No note then - the two status columns
      //    already say everything there is to say.
      const noteParts: string[] = [];
      if (to === "cancelled") noteParts.push(`Motif : ${cancelReason}`);
      if (movement === "out" && unitsMoved > 0) {
        noteParts.push(`${STOCK_NOTES.movedOut} (${unitsFr(unitsMoved)})`);
      }
      if (movement === "back" && unitsMoved > 0) {
        noteParts.push(`${STOCK_NOTES.movedBack} (${unitsFr(unitsMoved)})`);
      }

      await tx.insert(orderEvent).values({
        orderId: current.id,
        fromStatus: from,
        toStatus: to,
        note: noteParts.length > 0 ? noteParts.join(" ").slice(0, 1000) : null,
      });

      return { ok: true, from, to, stockMoved: movement, unitsMoved };
    });
  } catch (err) {
    if (err instanceof TransitionRejection) {
      return { ok: false, error: err.key, params: err.params };
    }
    // Never the phone, the name or the address (loi 18-07 minimisation): the
    // order number is enough to find the row again.
    const detail = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    console.error(`[admin] transition ${orderNumber} -> ${to} failed — ${detail}`);
    return { ok: false, error: "admin.orders.transition.failed" };
  }
}
