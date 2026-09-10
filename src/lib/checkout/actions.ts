"use server";

/**
 * Checkout server actions.
 *
 * Everything a visitor's browser can trigger about an order goes through this
 * file, and everything here distrusts its input. The cart posts nothing but
 * `{ productId, variantId, qty }` per line: names, prices, stock, the shipping
 * tariff and the commune name are all re-read from the database, so a tampered
 * payload can change WHAT is ordered but never for how much.
 *
 * ---------------------------------------------------------------------------
 * The error shape (contract with the checkout UI)
 * ---------------------------------------------------------------------------
 * These actions never throw at the visitor and never return a French sentence.
 * They return `{ ok: false, errors }`, where every string is a message KEY of
 * the `checkout` namespace, optionally followed by ICU params:
 *
 *     "errors.invalidPhone"
 *     "errors.lineStock|name=Robe midi|available=2"
 *
 * The key is everything before the first "|"; each remaining "|"-separated
 * chunk is one `key=value` pair. The UI splits it and renders `t(key, params)`.
 * Param VALUES are sanitised below: "|", "=" and newlines are stripped, so a
 * product name can never break the encoding.
 *
 * ---------------------------------------------------------------------------
 * The prices the browser sends are checked, never used
 * ---------------------------------------------------------------------------
 * The cart also posts the amounts it was DISPLAYING (`expectedUnitPriceDzd`
 * per line, `expectedTotalDzd` for the order). They are compared to the
 * database figures and thrown away: nothing is ever priced with them. Without
 * that comparison, a price the owner edits while a cart is open would be
 * applied in silence — the customer confirms 4 500 DA and the confirmation
 * page she screenshots says 5 200 DA. When they disagree the order is refused
 * with `errors.priceChanged`, and the rejection carries the CURRENT prices
 * (`repricedLines` / `shippingDzd`, public catalogue data) so the form can
 * redraw the recap at the real amount and let her confirm it deliberately.
 *
 * ---------------------------------------------------------------------------
 * Stock is NOT decremented here — open business decision
 * ---------------------------------------------------------------------------
 * `placeOrder` VALIDATES availability (a piece cannot be ordered beyond its
 * `variant.stock_qty`) but deliberately leaves `stock_qty` untouched. Whether a
 * *pending* order should reserve stock is the owner's call and she has not made
 * it yet: every order is confirmed by telephone, many pending orders are never
 * confirmed, and reserving on creation would hide sellable stock for hours —
 * while not reserving can oversell a one-off second-hand piece. The decrement
 * belongs to the manual `pending -> confirmed` step in the admin (phase 4),
 * once she decides. Until then, two customers can order the same last piece and
 * she settles it on the phone, exactly as she does today on Instagram.
 */
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  commune as communeTable,
  customer,
  order,
  orderCounter,
  orderEvent,
  orderItem,
  product,
  shippingRate,
  variant,
  wilaya,
} from "@/db/schema";
import { messageKeySlug } from "@/lib/display";
import { normalizeDzPhone } from "@/lib/dz/phone";
import { notifyNewOrder } from "@/lib/push/notify";
import arMessages from "../../../messages/ar.json";
import { appendOrderToken, lookupOrder as lookupOrderImpl } from "./order-lookup";
import type { LookupResult } from "./order-lookup";
import {
  algiersYear,
  computeTotals,
  formatOrderNumber,
  pickupDeadline,
  type ResolvedLine,
} from "./pricing";
import {
  checkoutInputSchema,
  toFieldErrors,
  wilayaCodeSchema,
  type CheckoutInput,
  type FieldErrors,
} from "./schema";

export type { FieldErrors } from "./schema";

/** One line's CURRENT database price, handed back so the cart can catch up. */
export interface RepricedLine {
  productId: number;
  variantId: number | null;
  unitPriceDzd: number;
}

export type PlaceOrderResult =
  | { ok: true; orderNumber: string }
  | {
      ok: false;
      errors: FieldErrors;
      /**
       * Only ever set on an `errors.priceChanged` rejection, and only ever
       * public catalogue prices — no other refusal exposes an amount. The form
       * writes them into the cart so the recap it re-renders shows what the
       * order would really cost.
       */
      repricedLines?: RepricedLine[];
      /** Same rejection: the wilaya's current home-delivery price. */
      shippingDzd?: number;
    };

// ---------------------------------------------------------------------------
// Message key helpers
// ---------------------------------------------------------------------------

/** Strip the characters that carry meaning in the "key|k=v|k=v" encoding. */
function safeParam(value: string | number): string {
  return String(value).replace(/[|=\r\n]+/g, " ").trim().slice(0, 120);
}

/** Build `"errors.lineStock|name=Robe midi|available=2"`. */
function messageKey(key: string, params?: Record<string, string | number>): string {
  if (!params) return key;
  const parts = Object.entries(params).map(([k, v]) => `${k}=${safeParam(v)}`);
  return [key, ...parts].join("|");
}

const fail = (errors: FieldErrors, pricing?: RejectionPricing): PlaceOrderResult => ({
  ok: false,
  errors,
  ...pricing,
});
const genericFailure = (): PlaceOrderResult => fail({ form: [messageKey("errors.generic")] });

/**
 * Log an unexpected failure WITHOUT any personal data: never the phone number,
 * never the address, never the customer's name (loi 18-07 minimisation, and
 * server logs are not a place for a customer file).
 */
function logUnexpected(where: string, err: unknown): void {
  const detail = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  console.error(`[checkout] ${where} failed — ${detail}`);
}

// ---------------------------------------------------------------------------
// fetchCommunes
// ---------------------------------------------------------------------------

export interface CommuneOptionDto {
  /** Commune primary key (5 digits), the value the form posts back. */
  code: string;
  /** French name — this is what gets stored in `order.commune`. */
  name: string;
  /** Arabic name, for display in the ar locale. */
  nameAr: string;
}

/**
 * Active communes of one wilaya, sorted by French name.
 *
 * Called by the checkout form when a wilaya is picked. It is a read of public
 * reference data — no personal data crosses this action — and it returns an
 * empty array for an unknown, inactive or malformed code rather than throwing,
 * because the only sensible UI answer is "no commune available".
 */
export async function fetchCommunes(wilayaCode: string): Promise<CommuneOptionDto[]> {
  const parsed = wilayaCodeSchema.safeParse(wilayaCode);
  if (!parsed.success) return [];

  try {
    return await db
      .select({
        code: communeTable.code,
        name: communeTable.nameFr,
        nameAr: communeTable.nameAr,
      })
      .from(communeTable)
      .where(and(eq(communeTable.wilayaCode, parsed.data), eq(communeTable.active, true)))
      .orderBy(communeTable.nameFr);
  } catch (err) {
    logUnexpected("fetchCommunes", err);
    return [];
  }
}

// ---------------------------------------------------------------------------
// placeOrder
// ---------------------------------------------------------------------------

/** Same (product, variant) posted twice must not slip past the stock check. */
function mergeDuplicateLines(lines: CheckoutInput["lines"]): CheckoutInput["lines"] | null {
  const byKey = new Map<string, CheckoutInput["lines"][number]>();
  for (const line of lines) {
    const key = `${line.productId}:${line.variantId ?? ""}`;
    const existing = byKey.get(key);
    if (existing) {
      existing.qty += line.qty;
      if (existing.qty > 99) return null;
    } else {
      byKey.set(key, { ...line });
    }
  }
  return [...byKey.values()];
}

/** Product name (+ size / colour for a piece), capped to the column width. */
function buildNameSnapshot(nameFr: string, size?: string | null, color?: string | null): string {
  const suffix = size && color ? ` — ${size} / ${color}` : "";
  return `${nameFr}${suffix}`.slice(0, 300);
}

/**
 * The Arabic `catalog` labels, read straight from the message file.
 *
 * NOT through next-intl on purpose. This runs while an order is being written,
 * for a locale that is not necessarily the visitor's, and it must give the same
 * answer in a request, in a seed script and in a test — `getTranslations` needs
 * a server request scope and silently has none in a script. A snapshot that
 * quietly fell back to French would only be discovered months later, on the one
 * screen the customer kept.
 */
const AR_CATALOG = arMessages.catalog as {
  sizes?: Record<string, string>;
  colors?: Record<string, string>;
};

/** Same key derivation as `src/lib/display.ts`; the raw value when we have none. */
function arCatalogLabel(group: "sizes" | "colors", value: string): string {
  const slug = messageKeySlug(value);
  const table = AR_CATALOG[group];
  if (slug.length === 0 || table === undefined) return value;
  // hasOwnProperty, not `in`: "constructor" must not resolve through the
  // prototype and turn a colour into a function.
  if (!Object.prototype.hasOwnProperty.call(table, slug)) return value;
  const label = table[slug];
  return typeof label === "string" && label.length > 0 ? label : value;
}

/**
 * The same snapshot in Arabic, for the confirmation page an Arabic customer
 * screenshots and keeps for months. The size and colour are stored as raw
 * codes ("M", "noir") and are translated HERE, at order time, because the
 * snapshot must survive the product being renamed or deleted.
 *
 * Returns null when we have no Arabic name — the page then falls back to the
 * French snapshot, which stays the canonical record.
 */
function buildNameSnapshotAr(
  nameAr: string,
  size?: string | null,
  color?: string | null,
): string | null {
  if (nameAr.length === 0) return null;
  const suffix =
    size && color
      ? ` — ${arCatalogLabel("sizes", size)} / ${arCatalogLabel("colors", color)}`
      : "";
  return `${nameAr}${suffix}`.slice(0, 300);
}

/**
 * Create an order.
 *
 * Never throws at the visitor: every failure comes back as `{ ok: false }` with
 * message keys. The whole write — counter, customer, order, items, event — is
 * ONE transaction, so a failure halfway leaves no half-order and, above all,
 * never burns an order number that no order carries.
 */
export async function placeOrder(input: unknown): Promise<PlaceOrderResult> {
  const parsed = checkoutInputSchema.safeParse(input);
  if (!parsed.success) return fail(toFieldErrors(parsed.error));
  const data = parsed.data;

  // The phone is the customer's identity here (no accounts): normalise before
  // validating, before looking anything up and before storing.
  const phone = normalizeDzPhone(data.phone);
  if (!phone) return fail({ phone: [messageKey("errors.invalidPhone")] });

  const lines = mergeDuplicateLines(data.lines);
  if (!lines) return fail({ lines: [messageKey("errors.invalidQuantity")] });

  const isDelivery = data.fulfillment === "delivery";

  try {
    const created = await db.transaction(async (tx) => {
      // -- 1. Re-read every line from the database ---------------------------
      const productIds = [...new Set(lines.map((l) => l.productId))];
      const products = await tx
        .select({
          id: product.id,
          kind: product.kind,
          nameFr: product.nameFr,
          nameAr: product.nameAr,
          priceDzd: product.priceDzd,
          active: product.active,
        })
        .from(product)
        .where(inArray(product.id, productIds));
      const productById = new Map(products.map((p) => [p.id, p]));

      const variantIds = lines.map((l) => l.variantId).filter((id): id is number => id !== null);
      const variants = variantIds.length
        ? await tx
            .select({
              id: variant.id,
              productId: variant.productId,
              size: variant.size,
              color: variant.color,
              stockQty: variant.stockQty,
            })
            .from(variant)
            .where(inArray(variant.id, variantIds))
        : [];
      const variantById = new Map(variants.map((v) => [v.id, v]));

      const lineErrors: string[] = [];
      const resolved: ResolvedLine[] = [];
      // Lines whose database price no longer matches what the browser showed.
      const repricedLines: RepricedLine[] = [];

      for (const line of lines) {
        const p = productById.get(line.productId);
        if (!p) {
          // No row at all: we have no name to show, so nothing but the generic
          // message would be honest. A stale cart or a tampered payload.
          lineErrors.push(messageKey("errors.generic"));
          continue;
        }
        if (!p.active) {
          lineErrors.push(messageKey("errors.lineUnavailable", { name: p.nameFr }));
          continue;
        }

        if (p.kind === "lot") {
          // A lot is sold per kilo and has no variants; a variantId on a lot
          // line means the payload did not come from our cart.
          if (line.variantId !== null) {
            lineErrors.push(messageKey("errors.generic"));
            continue;
          }
          if (priceMoved(line.expectedUnitPriceDzd, p.priceDzd)) {
            lineErrors.push(messageKey("errors.linePriceChanged", { name: p.nameFr }));
            repricedLines.push({ productId: p.id, variantId: null, unitPriceDzd: p.priceDzd });
            continue;
          }
          resolved.push({
            productId: p.id,
            variantId: null,
            nameSnapshot: buildNameSnapshot(p.nameFr),
            nameSnapshotAr: buildNameSnapshotAr(p.nameAr),
            unitPriceDzd: p.priceDzd,
            qty: line.qty,
          });
          continue;
        }

        // piece: the size × colour variant carries the stock.
        const v = line.variantId === null ? undefined : variantById.get(line.variantId);
        if (!v || v.productId !== p.id) {
          // No honest size to name here: either there is no variant at all, or
          // it belongs to another product. The bare product name it is.
          lineErrors.push(messageKey("errors.lineVariantUnavailable", { name: p.nameFr }));
          continue;
        }
        if (v.stockQty < line.qty) {
          // Named with the same snapshot the order row would carry: two sizes
          // of one dress must not produce the same sentence twice, and "n'est
          // plus disponible dans cette taille" has to say WHICH size.
          lineErrors.push(
            messageKey("errors.lineStock", {
              name: buildNameSnapshot(p.nameFr, v.size, v.color),
              available: v.stockQty,
            }),
          );
          continue;
        }
        if (priceMoved(line.expectedUnitPriceDzd, p.priceDzd)) {
          lineErrors.push(
            messageKey("errors.linePriceChanged", {
              name: buildNameSnapshot(p.nameFr, v.size, v.color),
            }),
          );
          repricedLines.push({ productId: p.id, variantId: v.id, unitPriceDzd: p.priceDzd });
          continue;
        }
        resolved.push({
          productId: p.id,
          variantId: v.id,
          nameSnapshot: buildNameSnapshot(p.nameFr, v.size, v.color),
          nameSnapshotAr: buildNameSnapshotAr(p.nameAr, v.size, v.color),
          unitPriceDzd: p.priceDzd,
          qty: line.qty,
        });
      }

      // Every list below is deduped exactly as toFieldErrors() does for the
      // zod path: two variants of one deactivated product encode to the same
      // string, and the UI would otherwise print that sentence twice (and
      // render two React children under the same key).
      if (repricedLines.length > 0) {
        // Both the banner and the line: one says a price moved, the other says
        // which article it was.
        throw new CheckoutRejection(
          { lines: [...new Set(lineErrors)], form: [messageKey("errors.priceChanged")] },
          { repricedLines },
        );
      }
      if (lineErrors.length > 0) throw new CheckoutRejection({ lines: [...new Set(lineErrors)] });
      if (resolved.length === 0) throw new CheckoutRejection({ lines: [messageKey("errors.emptyCart")] });

      // -- 2. Destination and shipping cost ---------------------------------
      let shippingDzd = 0;
      let communeName: string | null = null;
      let wilayaCode: string | null = null;
      let address: string | null = null;

      if (isDelivery) {
        wilayaCode = data.wilayaCode;
        // Belt and braces: superRefine already required these for a delivery.
        if (!wilayaCode || !data.communeCode || !data.address) {
          throw new CheckoutRejection({ form: [messageKey("errors.generic")] });
        }

        // Queried on `tx`, not on `db`: a second pool connection taken while
        // this transaction holds one would deadlock the pool under load.
        const [rate] = await tx
          .select({ priceDzd: shippingRate.priceDzd })
          .from(wilaya)
          .innerJoin(shippingRate, eq(shippingRate.wilayaCode, wilaya.code))
          .where(
            and(
              eq(wilaya.code, wilayaCode),
              eq(wilaya.active, true),
              eq(shippingRate.active, true),
            ),
          )
          .limit(1);
        if (!rate) throw new CheckoutRejection({ wilayaCode: [messageKey("errors.invalidWilaya")] });
        shippingDzd = rate.priceDzd;

        // The commune must belong to THAT wilaya, and it is its French NAME
        // that is stored (order.commune is a snapshot, not a FK: a commune
        // renamed or removed later must not rewrite past orders).
        const [c] = await tx
          .select({ nameFr: communeTable.nameFr })
          .from(communeTable)
          .where(
            and(
              eq(communeTable.code, data.communeCode),
              eq(communeTable.wilayaCode, wilayaCode),
              eq(communeTable.active, true),
            ),
          )
          .limit(1);
        if (!c) throw new CheckoutRejection({ communeCode: [messageKey("errors.invalidCommune")] });
        communeName = c.nameFr;
        address = data.address;
      }

      const totals = computeTotals(resolved, shippingDzd);

      // The amount the customer actually agreed to on the review screen. A
      // per-line check cannot see a SHIPPING tariff that moved between the
      // server render of /commander and this submit, so the whole total is
      // compared once here — still only a comparison, never an input to the
      // arithmetic above. Thrown before the counter is touched, so a refused
      // order burns no order number.
      if (data.expectedTotalDzd !== null && data.expectedTotalDzd !== totals.totalDzd) {
        throw new CheckoutRejection(
          { form: [messageKey("errors.priceChanged")] },
          {
            repricedLines: resolved.map((line) => ({
              productId: line.productId,
              variantId: line.variantId,
              unitPriceDzd: line.unitPriceDzd,
            })),
            shippingDzd: totals.shippingDzd,
          },
        );
      }

      // -- 3. Customer: reuse the row, never revoke consent ------------------
      // One atomic upsert on the unique phone: two orders placed at the same
      // second by the same number cannot create two customer rows.
      const [customerRow] = await tx
        .insert(customer)
        .values({
          firstName: data.firstName,
          lastName: data.lastName,
          phone,
          wilayaCode: isDelivery ? wilayaCode : null,
          commune: isDelivery ? communeName : null,
          address: isDelivery ? address : null,
          marketingConsent: data.marketingConsent,
          marketingConsentAt: data.marketingConsent ? new Date() : null,
        })
        .onConflictDoUpdate({
          target: customer.phone,
          set: {
            firstName: data.firstName,
            lastName: data.lastName,
            // A delivery refreshes the address book; a pickup says nothing
            // about where she lives, so it leaves the old address alone.
            ...(isDelivery
              ? { wilayaCode, commune: communeName, address }
              : {}),
            // GRANT ONLY. An unticked box on a later order is not an explicit
            // withdrawal (loi 18-05 asks for express consent to give, and a
            // deliberate act to withdraw): revocation happens on /admin/leads,
            // through `setMarketingConsent` in src/lib/admin/lead-actions.ts,
            // which is also the only place that clears the consent date.
            marketingConsent: sql`${customer.marketingConsent} OR ${data.marketingConsent}`,
            marketingConsentAt: sql`CASE
              WHEN ${customer.marketingConsent} THEN ${customer.marketingConsentAt}
              WHEN ${data.marketingConsent} THEN now()
              ELSE ${customer.marketingConsentAt}
            END`,
          },
        })
        .returning({ id: customer.id });

      if (!customerRow) throw new Error("customer upsert returned no row");

      // -- 4. Order number: one atomic statement ----------------------------
      // The year is the Africa/Algiers year of the SERVER clock, never a value
      // from the client. INSERT ... ON CONFLICT DO UPDATE ... RETURNING takes a
      // row lock, so a second concurrent order waits and gets the next number:
      // two orders can never share one.
      const year = algiersYear();
      const [counterRow] = await tx
        .insert(orderCounter)
        .values({ year, lastNumber: 1 })
        .onConflictDoUpdate({
          target: orderCounter.year,
          set: { lastNumber: sql`${orderCounter.lastNumber} + 1` },
        })
        .returning({ lastNumber: orderCounter.lastNumber });

      if (!counterRow) throw new Error("order_counter upsert returned no row");
      const orderNumber = formatOrderNumber(year, counterRow.lastNumber);

      // -- 5. The order itself ----------------------------------------------
      // createdAt is set explicitly (rather than left to defaultNow()) so the
      // pickup deadline is exactly created_at + 48 h, to the millisecond.
      const now = new Date();
      const token = newLookupToken();

      const [orderRow] = await tx
        .insert(order)
        .values({
          orderNumber,
          customerId: customerRow.id,
          fulfillment: data.fulfillment,
          // ALWAYS pending. There is no auto-confirmation anywhere in this
          // codebase: the owner telephones the customer first, and that manual
          // step is the business model. Never automate it.
          status: "pending",
          subtotalDzd: totals.subtotalDzd,
          shippingDzd: totals.shippingDzd,
          totalDzd: totals.totalDzd,
          wilayaCode: isDelivery ? wilayaCode : null,
          commune: isDelivery ? communeName : null,
          address: isDelivery ? address : null,
          pickupDeadline: isDelivery ? null : pickupDeadline(now),
          source: "web",
          lookupToken: token,
          createdAt: now,
          updatedAt: now,
        })
        .returning({ id: order.id });

      if (!orderRow) throw new Error("order insert returned no row");

      await tx.insert(orderItem).values(
        resolved.map((line) => ({
          orderId: orderRow.id,
          productId: line.productId,
          variantId: line.variantId,
          nameSnapshot: line.nameSnapshot,
          nameSnapshotAr: line.nameSnapshotAr,
          unitPriceDzd: line.unitPriceDzd,
          qty: line.qty,
        })),
      );

      // Creation event: from_status is NULL, exactly once per order.
      await tx.insert(orderEvent).values({
        orderId: orderRow.id,
        fromStatus: null,
        toStatus: "pending",
        note: "Commande créée depuis le site",
        createdAt: now,
      });

      // NOTE: no stock decrement here. See the header comment.

      // totalDzd and fulfillment ride along for the owner's notification,
      // which is fired below, after this transaction has committed.
      return { orderNumber, token, totalDzd: totals.totalDzd, fulfillment: data.fulfillment };
    });

    // Tell the owner's phone. AFTER the commit, and deliberately NOT awaited:
    // the customer must never wait on a push service, and a push service that
    // is down, slow or unconfigured must never turn a placed order into an
    // error. `notifyNewOrder` catches everything itself and resolves — it has no
    // rejection path — so nothing can escape here either. It carries the order
    // number, the total and pickup/delivery, and no personal data at all.
    //
    // BEFORE the cookie, not after: the cookie write is the one step left that
    // can still throw, and an order she is never told about would be the worse
    // half of that failure.
    void notifyNewOrder({
      orderNumber: created.orderNumber,
      totalDzd: created.totalDzd,
      fulfillment: created.fulfillment,
    });

    // The cookie is set AFTER the transaction commits: it is the visitor's
    // pass to the confirmation page, and it must never exist for an order that
    // was rolled back. Failing to set it is not an order failure — the page
    // then simply asks for the phone number instead.
    await appendOrderToken(created.orderNumber, created.token);

    return { ok: true, orderNumber: created.orderNumber };
  } catch (err) {
    if (err instanceof CheckoutRejection) return fail(err.errors, err.pricing);
    logUnexpected("placeOrder", err);
    return genericFailure();
  }
}

/** 32 hex characters (128 bits) of `crypto.randomUUID()` randomness. */
function newLookupToken(): string {
  return crypto.randomUUID().replace(/-/g, "");
}

/**
 * A validation failure raised inside the transaction. Throwing rolls the
 * transaction back (so no order number is consumed) and the catch turns it
 * back into a `{ ok: false }` result — it never reaches the visitor as an
 * exception.
 */
class CheckoutRejection extends Error {
  readonly errors: FieldErrors;
  /** Only a price-changed refusal carries this; see PlaceOrderResult. */
  readonly pricing?: RejectionPricing;
  constructor(errors: FieldErrors, pricing?: RejectionPricing) {
    super("checkout rejected");
    this.name = "CheckoutRejection";
    this.errors = errors;
    this.pricing = pricing;
  }
}

interface RejectionPricing {
  repricedLines?: RepricedLine[];
  shippingDzd?: number;
}

/**
 * True when the browser told us what it was showing AND the database says
 * something else. `undefined` (no snapshot posted) is never a mismatch.
 */
function priceMoved(expected: number | undefined, actual: number): boolean {
  return expected !== undefined && expected !== actual;
}

// ---------------------------------------------------------------------------
// lookupOrder (re-export)
// ---------------------------------------------------------------------------

/**
 * The order-lookup form's action.
 *
 * The implementation lives in `order-lookup.ts` next to the cookie helpers and
 * the throttle; it is re-exported here because a "use server" module may only
 * export async functions — `order-lookup.ts` also exports `ORDER_COOKIE` and
 * the two read helpers, so it cannot carry the directive itself. Import it
 * from HERE in a client component, and from `order-lookup.ts` in a server
 * component.
 */
export async function lookupOrder(orderNumber: string, phone: string): Promise<LookupResult> {
  return lookupOrderImpl(orderNumber, phone);
}
