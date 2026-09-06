/**
 * Domain constants shared by the database layer, server actions and the UI.
 * Pure TypeScript: no database imports here so this file is safe to import
 * from client components as well.
 */

export const PRODUCT_KINDS = ["lot", "piece"] as const;
export type ProductKind = (typeof PRODUCT_KINDS)[number];

export const TARGET_AUDIENCES = ["femme", "homme", "mixte", "enfant"] as const;
export type TargetAudience = (typeof TARGET_AUDIENCES)[number];

export const FULFILLMENTS = ["pickup", "delivery"] as const;
export type Fulfillment = (typeof FULFILLMENTS)[number];

/**
 * Exactly these statuses, no others.
 *   pickup:   pending -> confirmed -> ready_for_pickup -> picked_up
 *   delivery: pending -> confirmed -> shipped -> delivered
 *   any non-terminal status -> cancelled (cancel_reason is mandatory)
 *
 * pending -> confirmed is ALWAYS a manual action by the owner after a phone
 * call. Never automate it.
 */
export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "ready_for_pickup",
  "picked_up",
  "shipped",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_SOURCES = ["web", "instagram", "tiktok", "walk-in"] as const;
export type OrderSource = (typeof ORDER_SOURCES)[number];

/** Statuses from which no further transition is possible. */
export const TERMINAL_STATUSES = [
  "picked_up",
  "delivered",
  "cancelled",
] as const satisfies readonly OrderStatus[];

/**
 * Status machine. Every non-terminal status may also go to "cancelled";
 * that edge is listed explicitly so this map is the single source of truth.
 */
export const ALLOWED_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["ready_for_pickup", "shipped", "cancelled"],
  ready_for_pickup: ["picked_up", "cancelled"],
  shipped: ["delivered", "cancelled"],
  picked_up: [],
  delivered: [],
  cancelled: [],
};

/** True when `status` is a final state (picked_up, delivered or cancelled). */
export function isTerminalStatus(status: OrderStatus): boolean {
  return (TERMINAL_STATUSES as readonly string[]).includes(status);
}

/** True when the status machine allows `from` -> `to`. */
export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

/**
 * Happy-path statuses per fulfillment mode (used by the UI to offer only the
 * relevant next step; "cancelled" is always available from a non-terminal state).
 */
export const STATUS_FLOW: Readonly<Record<Fulfillment, readonly OrderStatus[]>> = {
  pickup: ["pending", "confirmed", "ready_for_pickup", "picked_up"],
  delivery: ["pending", "confirmed", "shipped", "delivered"],
};
