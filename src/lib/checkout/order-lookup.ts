/**
 * Reading one order back — the confirmation page and the "find my order" form.
 *
 * SERVER ONLY: imports src/db and next/headers. Never import it from a client
 * component; the checkout form calls `lookupOrder` through the re-export in
 * `actions.ts`, which is the "use server" module.
 *
 * ---------------------------------------------------------------------------
 * Why an order number is not enough
 * ---------------------------------------------------------------------------
 * BEH-2026-0007 is guessable by anyone who has ordered once, and an order
 * carries a name, a phone number and a home address. So the order number alone
 * NEVER shows anything. There are exactly two ways in:
 *
 *   1. The browser that placed the order: `placeOrder` stored a random token on
 *      the order row and mirrored it in an httpOnly cookie. Same token, same
 *      device, no question asked.
 *   2. Anyone else: the phone number the order was placed with.
 *
 * Both answer with the SAME generic failure, so nobody can use this page to
 * discover whether an order number exists, or which phone number placed it.
 *
 * This module carries no `"use server"` directive on purpose: such a file may
 * only export async functions, and `ORDER_COOKIE` is a constant the pages need.
 */
import { timingSafeEqual } from "node:crypto";
import { asc, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import type { OrderStatus } from "@/db/enums";
import { db } from "@/db";
import { customer, order, orderItem, wilaya } from "@/db/schema";
import { normalizeDzPhone } from "@/lib/dz/phone";

/** Name of the httpOnly cookie holding `orderNumber:token` pairs. */
export const ORDER_COOKIE = "beh_order_tokens";

/** How long the pass stays valid. Long enough to come back to the page later. */
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 60; // 60 days

/** Newest-first cap, so the cookie cannot grow without bound. */
const MAX_COOKIE_PAIRS = 10;

export interface OrderViewItem {
  nameSnapshot: string;
  /** The Arabic snapshot, or null for a row written before it existed. */
  nameSnapshotAr: string | null;
  /** Integer DZD centimes. */
  unitPriceDzd: number;
  qty: number;
}

export interface OrderView {
  orderNumber: string;
  status: OrderStatus;
  fulfillment: "pickup" | "delivery";
  createdAt: Date;
  /** Pickup only: created_at + 48 h. NULL for a delivery. */
  pickupDeadline: Date | null;
  subtotalDzd: number;
  shippingDzd: number;
  totalDzd: number;
  wilayaNameFr: string | null;
  wilayaNameAr: string | null;
  /** Commune NAME (French) as stored at order time. */
  commune: string | null;
  address: string | null;
  customerFirstName: string;
  customerPhone: string;
  items: OrderViewItem[];
}

// ---------------------------------------------------------------------------
// The cookie
// ---------------------------------------------------------------------------

/** `BEH-2026-0001:abc…|BEH-2026-0009:def…` -> pairs, newest first. */
function parsePairs(raw: string | undefined): { orderNumber: string; token: string }[] {
  if (!raw) return [];
  const pairs: { orderNumber: string; token: string }[] = [];
  for (const chunk of raw.split("|")) {
    const sep = chunk.indexOf(":");
    if (sep <= 0) continue;
    const orderNumber = chunk.slice(0, sep);
    const token = chunk.slice(sep + 1);
    // Shape check only; the token is verified against the database row.
    if (!/^BEH-\d{4}-\d{4,6}$/.test(orderNumber)) continue;
    if (!/^[0-9a-f]{32}$/.test(token)) continue;
    pairs.push({ orderNumber, token });
  }
  return pairs;
}

function serialisePairs(pairs: { orderNumber: string; token: string }[]): string {
  return pairs.slice(0, MAX_COOKIE_PAIRS).map((p) => `${p.orderNumber}:${p.token}`).join("|");
}

/**
 * Add this order's token to the visitor's cookie, newest first, keeping at most
 * `MAX_COOKIE_PAIRS`.
 *
 * Never throws: outside a request scope (a script, a static render) `cookies()`
 * is unavailable, and a missing cookie only means the page will ask for the
 * phone number instead — that is a degraded path, not a failed order.
 */
export async function appendOrderToken(orderNumber: string, token: string): Promise<void> {
  try {
    const jar = await cookies();
    const existing = parsePairs(jar.get(ORDER_COOKIE)?.value).filter(
      (p) => p.orderNumber !== orderNumber,
    );
    jar.set(ORDER_COOKIE, serialisePairs([{ orderNumber, token }, ...existing]), {
      httpOnly: true,
      sameSite: "lax",
      // Plain http on localhost during development would drop a Secure cookie.
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: COOKIE_MAX_AGE_SECONDS,
    });
  } catch {
    // No request scope (script / build): nothing to do.
  }
}

async function readCookieToken(orderNumber: string): Promise<string | null> {
  try {
    const jar = await cookies();
    const pair = parsePairs(jar.get(ORDER_COOKIE)?.value).find(
      (p) => p.orderNumber === orderNumber,
    );
    return pair?.token ?? null;
  } catch {
    return null;
  }
}

/** Constant-time comparison, so a wrong token leaks nothing through timing. */
function tokensMatch(stored: string | null, candidate: string | null): boolean {
  // A NULL token on the order row must never match anything: orders created
  // before this column existed, or repaired by hand, are phone-lookup only.
  if (!stored || !candidate) return false;
  const a = Buffer.from(stored, "utf8");
  const b = Buffer.from(candidate, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

// ---------------------------------------------------------------------------
// Reading the order
// ---------------------------------------------------------------------------

const ORDER_NUMBER_RE = /^BEH-\d{4}-\d{4,6}$/;

interface OrderRow extends Omit<OrderView, "items"> {
  id: number;
  lookupToken: string | null;
}

/** Fetch the row + its customer + its wilaya. No authorisation check here. */
async function loadOrderRow(orderNumber: string): Promise<OrderRow | null> {
  if (!ORDER_NUMBER_RE.test(orderNumber)) return null;

  const [row] = await db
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
      wilayaNameFr: wilaya.nameFr,
      wilayaNameAr: wilaya.nameAr,
      commune: order.commune,
      address: order.address,
      customerFirstName: customer.firstName,
      customerPhone: customer.phone,
      lookupToken: order.lookupToken,
    })
    .from(order)
    .innerJoin(customer, eq(customer.id, order.customerId))
    .leftJoin(wilaya, eq(wilaya.code, order.wilayaCode))
    .where(eq(order.orderNumber, orderNumber))
    .limit(1);

  return row ?? null;
}

async function withItems(row: OrderRow): Promise<OrderView> {
  const items = await db
    .select({
      nameSnapshot: orderItem.nameSnapshot,
      nameSnapshotAr: orderItem.nameSnapshotAr,
      unitPriceDzd: orderItem.unitPriceDzd,
      qty: orderItem.qty,
    })
    .from(orderItem)
    .where(eq(orderItem.orderId, row.id))
    .orderBy(asc(orderItem.id));

  // `id` and `lookupToken` stay server-side: the view is handed to React and
  // must not carry the order's secret.
  const view: OrderView = {
    orderNumber: row.orderNumber,
    status: row.status,
    fulfillment: row.fulfillment,
    createdAt: row.createdAt,
    pickupDeadline: row.pickupDeadline,
    subtotalDzd: row.subtotalDzd,
    shippingDzd: row.shippingDzd,
    totalDzd: row.totalDzd,
    wilayaNameFr: row.wilayaNameFr,
    wilayaNameAr: row.wilayaNameAr,
    commune: row.commune,
    address: row.address,
    customerFirstName: row.customerFirstName,
    customerPhone: row.customerPhone,
    items,
  };
  return view;
}

/**
 * The order, if the visitor's own httpOnly cookie carries its token.
 *
 * Returns null for every ordinary miss — unknown order, no cookie, wrong
 * token, NULL token on the row — so the caller falls back to the phone form
 * without ever learning why.
 *
 * `"unavailable"` is a THIRD answer, raised only when the read itself threw
 * (the database is down). It leaks nothing: a broken connection answers the
 * same way for an order that exists and for one that does not. It lets the
 * page say "try again in a moment" instead of dropping the customer into a
 * phone form that would fail too and then tell her the fault is hers.
 */
export async function getOrderForCookie(
  orderNumber: string,
): Promise<OrderView | "unavailable" | null> {
  // `readCookieToken` never throws; a missing cookie is a miss, not an outage.
  const candidate = await readCookieToken(orderNumber);
  if (!candidate) return null;

  try {
    const row = await loadOrderRow(orderNumber);
    if (!row || !tokensMatch(row.lookupToken, candidate)) return null;
    return await withItems(row);
  } catch (err) {
    console.error(`[order-lookup] getOrderForCookie failed — ${(err as Error).message}`);
    return "unavailable";
  }
}

/**
 * The order, if `phone` is the number it was placed with.
 *
 * The input is normalised first (`+213 6…`, spaces, Arabic-Indic digits all
 * reach the same canonical `0XXXXXXXXX`), then compared to the stored number.
 * One null for both "no such order" and "wrong number": the caller must not be
 * able to tell them apart.
 */
export async function getOrderByPhone(
  orderNumber: string,
  phone: string,
): Promise<OrderView | null> {
  try {
    const normalised = normalizeDzPhone(phone);
    if (!normalised) return null;
    const row = await loadOrderRow(orderNumber);
    if (!row || row.customerPhone !== normalised) return null;
    return await withItems(row);
  } catch (err) {
    console.error(`[order-lookup] getOrderByPhone failed — ${(err as Error).message}`);
    return null;
  }
}

// ---------------------------------------------------------------------------
// The phone form + its throttle
// ---------------------------------------------------------------------------

export type LookupResult =
  | { ok: true }
  | { ok: false; error: "invalid" | "throttled" | "unavailable" };

/**
 * Best-effort brute-force brake on the phone form.
 *
 * PROCESS-LOCAL and in-memory, on purpose: no external rate limiter may be
 * used (no third-party service may see this traffic), and a serverless or
 * multi-instance deployment gives each instance its own Map — so the real
 * limit is `limit × instances`. This is a speed bump, NOT a security control.
 * The security control is that the phone number must match at all: nine digits
 * of Algerian mobile are a space no counter here has to defend.
 *
 * Keyed by order number rather than by IP: it protects the ORDER being probed,
 * and it needs no IP address (loi 18-07: collect nothing you do not need).
 *
 * TWO counters, because one cannot do both jobs:
 *
 *   `attempts` (strict, 5 a minute) counts FAILED lookups only — a successful
 *   one is never counted. Counting every call, as an earlier version did, let
 *   anyone walk the sequential order numbers, burn five tries on BEH-2026-0007
 *   and lock the real customer out of her own order for the rest of the
 *   minute, with no way back in: she is on this form precisely because her
 *   cookie is gone. It now shapes the message only — after five wrong numbers
 *   the form says "slow down" instead of "wrong number" — and a correct phone
 *   always gets through.
 *
 *   `loads` (loose, 60 a minute) is the actual gate, checked before the
 *   database is touched. It keeps a script from turning this form into an
 *   unbounded query generator, and it sits far above anything a woman
 *   retyping her own number can reach.
 */
const MAX_ATTEMPTS = 5;
const MAX_LOADS = 60;
const WINDOW_MS = 60_000;

interface Window {
  count: number;
  resetAt: number;
}

const attempts = new Map<string, Window>();
const loads = new Map<string, Window>();

function prune(map: Map<string, Window>, now: number): void {
  if (map.size < 500) return;
  for (const [key, entry] of map) {
    if (entry.resetAt <= now) map.delete(key);
  }
}

/** Bump a window counter. Returns false once it is over `limit` this minute. */
function bump(map: Map<string, Window>, key: string, limit: number): boolean {
  const now = Date.now();
  prune(map, now);
  const entry = map.get(key);
  if (!entry || entry.resetAt <= now) {
    map.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

/**
 * A failed lookup: count it, and say whether the customer should be told to
 * slow down rather than told her number is wrong. Never called on a success.
 */
function registerFailure(orderNumber: string): LookupResult {
  return bump(attempts, orderNumber, MAX_ATTEMPTS)
    ? { ok: false, error: "invalid" }
    : { ok: false, error: "throttled" };
}

/**
 * The lookup form's action: check the phone, and on success hand this browser
 * the same httpOnly token the ordering browser got, so the page can render.
 *
 * `"invalid"` covers an unknown order number, a malformed one and a wrong
 * phone alike — the caller shows one sentence for all three, so this form can
 * never be used to discover whether an order exists.
 *
 * `"unavailable"` is raised ONLY by a thrown error, never by a comparison, so
 * it reveals nothing either: a database that is down answers the same way for
 * an order number that exists and for one that does not. It exists so an
 * outage is not reported to the customer as "you typed your own phone number
 * wrong".
 */
export async function lookupOrder(orderNumber: string, phone: string): Promise<LookupResult> {
  const trimmed = typeof orderNumber === "string" ? orderNumber.trim().toUpperCase() : "";
  // Answered from memory: a segment that cannot be an order number costs no
  // query, so it is not worth a counter either.
  if (!ORDER_NUMBER_RE.test(trimmed)) return { ok: false, error: "invalid" };

  // The real gate, before anything reaches the database.
  if (!bump(loads, trimmed, MAX_LOADS)) return { ok: false, error: "throttled" };

  try {
    const normalised = typeof phone === "string" ? normalizeDzPhone(phone) : null;
    if (!normalised) return registerFailure(trimmed);

    const row = await loadOrderRow(trimmed);
    if (!row || row.customerPhone !== normalised) return registerFailure(trimmed);

    // A match is NOT counted: a woman who knows her own number must never be
    // locked out by someone else's guesses at her order number.
    if (row.lookupToken) await appendOrderToken(row.orderNumber, row.lookupToken);
    return { ok: true };
  } catch (err) {
    console.error(`[order-lookup] lookupOrder failed — ${(err as Error).message}`);
    // An infrastructure failure is not the customer's mistake, and it must not
    // eat one of her five tries either: `registerFailure` is deliberately not
    // called here.
    return { ok: false, error: "unavailable" };
  }
}
