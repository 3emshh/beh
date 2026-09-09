import type { CartItem, CartKind } from "@/lib/cart/types";

/** localStorage key. Bump the suffix (and CART_VERSION) if the shape changes. */
export const CART_STORAGE_KEY = "beh.cart.v1";
export const CART_VERSION = 1;

/** Hard cap per line, so a stray value can never produce an absurd order. */
export const MAX_QTY = 99;

type StoredCart = { version: number; items: unknown };

/** Stable dedupe key for a line: a lot has no variant, a piece has exactly one. */
export function cartKey(productId: number, variantId: number | null): string {
  return `${productId}:${variantId ?? ""}`;
}

/**
 * Upper bound for one line: the stock we knew about when the item was added,
 * never above MAX_QTY and never below 1 (a 0-stock item is not addable in the
 * UI; if one ever reaches the cart it stays at 1 rather than becoming 0/NaN).
 */
function lineLimit(item: Pick<CartItem, "maxStock">): number {
  const stock = item.maxStock;
  if (typeof stock !== "number" || !Number.isFinite(stock)) return MAX_QTY;
  return Math.min(MAX_QTY, Math.max(1, Math.trunc(stock)));
}

/** Clamp a requested quantity to 1..limit, integers only. */
function clampQty(qty: number, limit: number): number {
  if (!Number.isFinite(qty)) return 1;
  return Math.min(limit, Math.max(1, Math.trunc(qty)));
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function asOptionalString(value: unknown): string | undefined {
  return isNonEmptyString(value) ? value : undefined;
}

function asPositiveInt(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? value
    : null;
}

/**
 * Only local paths under /public are ever valid here (see product_image in
 * src/db/schema.ts). next/image throws on an absolute URL with no matching
 * remotePattern and on a path it cannot parse, and that throw would take the
 * whole cart page down instead of falling back to the placeholder.
 * "//host/x" is protocol-relative, i.e. remote, so it is rejected as well.
 */
function asLocalImagePath(value: unknown): string | null {
  if (!isNonEmptyString(value)) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  if (value.includes("\\")) return null;
  return value;
}

/**
 * Rebuild one line from untrusted JSON, or return null to drop it.
 * localStorage is user-editable, so every field is re-checked and the key is
 * recomputed rather than trusted.
 */
function sanitizeItem(raw: unknown): CartItem | null {
  if (typeof raw !== "object" || raw === null) return null;
  const value = raw as Record<string, unknown>;

  const productId = asPositiveInt(value.productId);
  if (productId === null) return null;

  const kind: CartKind | null =
    value.kind === "lot" || value.kind === "piece" ? value.kind : null;
  if (kind === null) return null;

  if (!isNonEmptyString(value.slug)) return null;
  if (typeof value.nameFr !== "string" || typeof value.nameAr !== "string") {
    return null;
  }

  const unitPriceDzd = value.unitPriceDzd;
  if (
    typeof unitPriceDzd !== "number" ||
    !Number.isInteger(unitPriceDzd) ||
    unitPriceDzd < 0
  ) {
    return null;
  }

  // A piece must carry its variant, a lot must not.
  const variantId = kind === "piece" ? asPositiveInt(value.variantId) : null;
  if (kind === "piece" && variantId === null) return null;

  const maxStockRaw = value.maxStock;
  const maxStock =
    kind === "piece" &&
    typeof maxStockRaw === "number" &&
    Number.isInteger(maxStockRaw) &&
    maxStockRaw > 0
      ? Math.min(maxStockRaw, MAX_QTY)
      : undefined;

  const base: CartItem = {
    key: cartKey(productId, variantId),
    productId,
    variantId,
    slug: value.slug,
    kind,
    nameFr: value.nameFr,
    nameAr: value.nameAr,
    unitPriceDzd,
    imageUrl: asLocalImagePath(value.imageUrl),
    qty: 1,
  };

  if (kind === "piece") {
    base.size = asOptionalString(value.size);
    base.color = asOptionalString(value.color);
    if (maxStock !== undefined) base.maxStock = maxStock;
  }

  base.qty = clampQty(
    typeof value.qty === "number" ? value.qty : Number.NaN,
    lineLimit(base),
  );

  return base;
}

/**
 * Read the cart out of a raw localStorage string. Tolerant by design: invalid
 * JSON, another version, a non-array or malformed lines all degrade to an empty
 * (or partial) cart. Never throws — this runs on data a user can hand-edit.
 */
export function parseCart(raw: string | null): CartItem[] {
  if (typeof raw !== "string" || raw.length === 0) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }

  if (typeof parsed !== "object" || parsed === null) return [];
  const stored = parsed as Partial<StoredCart>;
  if (stored.version !== CART_VERSION) return [];
  if (!Array.isArray(stored.items)) return [];

  const items: CartItem[] = [];
  const seen = new Set<string>();
  for (const entry of stored.items) {
    const item = sanitizeItem(entry);
    if (item === null || seen.has(item.key)) continue;
    seen.add(item.key);
    items.push(item);
  }
  return items;
}

/** Serialise for localStorage. */
export function serializeCart(items: CartItem[]): string {
  return JSON.stringify({ version: CART_VERSION, items });
}

/** Add a line, or increment it when the same key is already in the cart. */
export function addItem(
  items: CartItem[],
  item: CartItem,
  qty = 1,
): CartItem[] {
  const key = cartKey(item.productId, item.variantId);
  const incoming: CartItem = { ...item, key };
  const existing = items.find((line) => line.key === key);

  if (existing === undefined) {
    return [...items, { ...incoming, qty: clampQty(qty, lineLimit(incoming)) }];
  }

  // Refresh the snapshot (price, name, stock may have changed since) and add up.
  const merged: CartItem = { ...incoming, qty: existing.qty };
  merged.qty = clampQty(existing.qty + qty, lineLimit(merged));
  return items.map((line) => (line.key === key ? merged : line));
}

/** Set an absolute quantity; 0 (or less) removes the line. */
export function setQty(
  items: CartItem[],
  key: string,
  qty: number,
): CartItem[] {
  const wanted = Number.isFinite(qty) ? Math.trunc(qty) : 1;
  if (wanted <= 0) return removeItem(items, key);
  return items.map((line) =>
    line.key === key
      ? { ...line, qty: clampQty(wanted, lineLimit(line)) }
      : line,
  );
}

/**
 * Refresh the display price of the given lines.
 *
 * Used when the server refuses an order because a price moved since the item
 * was added: writing the current prices back is what lets the recap show the
 * real amount, so the customer confirms the corrected total instead of being
 * refused forever on a stale snapshot. Lines that are not listed are untouched,
 * and a price that is not a non-negative integer is ignored.
 */
export function repriceItems(
  items: CartItem[],
  prices: { productId: number; variantId: number | null; unitPriceDzd: number }[],
): CartItem[] {
  const byKey = new Map<string, number>();
  for (const price of prices) {
    if (!Number.isInteger(price.unitPriceDzd) || price.unitPriceDzd < 0) continue;
    byKey.set(cartKey(price.productId, price.variantId), price.unitPriceDzd);
  }
  if (byKey.size === 0) return items;

  return items.map((line) => {
    const next = byKey.get(line.key);
    return next === undefined || next === line.unitPriceDzd
      ? line
      : { ...line, unitPriceDzd: next };
  });
}

/** Drop one line. */
export function removeItem(items: CartItem[], key: string): CartItem[] {
  return items.filter((line) => line.key !== key);
}

/** Empty the cart. Takes the current items so every reducer has one shape. */
export function clearCart(_items?: CartItem[]): CartItem[] {
  void _items;
  return [];
}

/** Total number of articles (sum of quantities), for the header badge. */
export function cartCount(items: CartItem[]): number {
  return items.reduce((total, line) => total + line.qty, 0);
}

/** Subtotal in integer DZD centimes. */
export function cartSubtotal(items: CartItem[]): number {
  return items.reduce((total, line) => total + line.unitPriceDzd * line.qty, 0);
}

/** Highest quantity this line accepts, for capping a stepper in the UI. */
export function lineMaxQty(item: CartItem): number {
  return lineLimit(item);
}

/**
 * localStorage wrappers. Private mode, a full quota or storage disabled by
 * policy must degrade to "no cart", never to a broken page.
 */
export function readCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    return parseCart(window.localStorage.getItem(CART_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function writeCart(items: CartItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, serializeCart(items));
  } catch {
    // Ignore: the cart still works for this page view, it just is not persisted.
  }
}
