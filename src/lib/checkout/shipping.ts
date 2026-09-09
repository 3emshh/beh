/**
 * Shipping tariffs for the checkout.
 *
 * SERVER ONLY: imports src/db (TCP connections, DATABASE_URL). The checkout
 * page loads the whole list once, server-side, and hands it to the client
 * form as plain props — so the price appears the instant a wilaya is picked,
 * with no network round trip and nothing for the visitor's browser to call.
 *
 * The `wilaya` and `shipping_rate` TABLES are the source of truth here, not
 * the src/db/data/dz-geo.json snapshot: the owner edits tariffs and toggles
 * wilayas in the admin (phase 4), and the snapshot never changes.
 *
 * Home delivery only. `shipping_rate.stopdesk_price_dzd` exists and is seeded,
 * but stop-desk is NOT offered in this phase: `order` has no delivery_mode
 * column, so an order could not record which of the two prices was charged.
 * Offering it would mean a migration plus an admin change — a later phase.
 */
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { shippingRate, wilaya } from "@/db/schema";

export interface WilayaRate {
  /** Zero-padded official code, "01".."69". */
  code: string;
  nameFr: string;
  nameAr: string;
  /** Home delivery price in DZD centimes. */
  priceDzd: number;
}

/**
 * Every wilaya that can actually be delivered to, sorted by code.
 *
 * A wilaya qualifies when it is `active` (the seed deactivates the ones with
 * no commune, since the customer must pick a commune) AND has an `active`
 * shipping_rate row. The INNER JOIN is what enforces the second half: a wilaya
 * without a tariff simply never appears in the dropdown, so the visitor can
 * never reach a confirmation screen with an unknown delivery price.
 *
 * `placeOrder` re-checks both conditions server-side; this list is only what
 * the form is allowed to offer.
 */
export async function listDeliverableWilayas(): Promise<WilayaRate[]> {
  const rows = await db
    .select({
      code: wilaya.code,
      nameFr: wilaya.nameFr,
      nameAr: wilaya.nameAr,
      priceDzd: shippingRate.priceDzd,
    })
    .from(wilaya)
    .innerJoin(shippingRate, eq(shippingRate.wilayaCode, wilaya.code))
    .where(and(eq(wilaya.active, true), eq(shippingRate.active, true)))
    .orderBy(asc(wilaya.code));

  return rows;
}

/**
 * The home-delivery price for one wilaya, or null when it cannot be delivered
 * to (inactive wilaya, missing or inactive tariff). Used by `placeOrder`, which
 * must never take the client's word for the shipping cost.
 */
export async function getDeliveryPrice(wilayaCode: string): Promise<number | null> {
  const [row] = await db
    .select({ priceDzd: shippingRate.priceDzd })
    .from(wilaya)
    .innerJoin(shippingRate, eq(shippingRate.wilayaCode, wilaya.code))
    .where(and(eq(wilaya.code, wilayaCode), eq(wilaya.active, true), eq(shippingRate.active, true)))
    .limit(1);

  return row?.priceDzd ?? null;
}
