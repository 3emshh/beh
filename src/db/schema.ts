/**
 * Drizzle schema for Boutique d'Elegance Hollandaise (phase 1).
 *
 * Conventions:
 * - Table and column names are exactly those of the client spec (singular,
 *   snake_case). The table "order" is a reserved SQL word; Drizzle quotes
 *   every identifier so it is safe, but raw SQL must write "order".
 * - Every amount is an INTEGER in DZD centimes (never float).
 * - wilaya_code is a zero-padded varchar(2): "01".."69" (69 wilayas since
 *   loi n° 26-06 du 4 avril 2026). Its validity is enforced by a FOREIGN KEY
 *   to the `wilaya` table, never by a CHECK constraint: the list of wilayas
 *   is DATA (seeded from src/db/data/dz-geo.json, refreshed from Yalidine by
 *   `npm run sync:dz` — see scripts/sync-dz.ts), so a new administrative
 *   division is one INSERT, not a migration.
 * - phone is the canonical 0XXXXXXXXX form (see src/lib/dz/phone.ts).
 * - Primary keys are integer identity columns; timestamps are timestamptz.
 */
import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import {
  FULFILLMENTS,
  ORDER_SOURCES,
  ORDER_STATUSES,
  PRODUCT_KINDS,
  TARGET_AUDIENCES,
} from "./enums";

// ---------------------------------------------------------------------------
// Enums (values come from src/db/enums.ts, the single source of truth)
// ---------------------------------------------------------------------------

export const productKindEnum = pgEnum("product_kind", PRODUCT_KINDS);
export const targetAudienceEnum = pgEnum("target_audience", TARGET_AUDIENCES);
export const fulfillmentEnum = pgEnum("fulfillment", FULFILLMENTS);
export const orderStatusEnum = pgEnum("order_status", ORDER_STATUSES);
export const orderSourceEnum = pgEnum("order_source", ORDER_SOURCES);

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

// ---------------------------------------------------------------------------
// wilaya (reference data, not schema: 69 rows seeded from
// src/db/data/dz-geo.json, refreshed from Yalidine by `npm run sync:dz` —
// scripts/sync-dz.ts, read-only geography). Every wilaya_code elsewhere is a
// FK to this table.
//
// `active` = this wilaya can be offered for delivery at checkout. A wilaya
// with no commune row cannot be offered (the customer must pick a commune),
// which is why the seed deactivates the wilayas that have none.
// ---------------------------------------------------------------------------

export const wilaya = pgTable(
  "wilaya",
  {
    /** Zero-padded official code, "01".."69". */
    code: varchar("code", { length: 2 }).primaryKey(),
    nameFr: varchar("name_fr", { length: 120 }).notNull(),
    nameAr: varchar("name_ar", { length: 120 }).notNull(),
    active: boolean("active").notNull().default(true),
    /**
     * Yalidine's own wilaya identifier, filled in by `npm run sync:dz`
     * (migration 0002). THE KEY MODEL, settled: this id keys everything
     * shipping-related; `code` above stays the administrative reference and
     * nothing shipping joins on it. NULL until the first sync runs — and the
     * first sync is the only one allowed to match a row by `code`.
     *
     * The unique index tolerates NULL because PostgreSQL treats NULLs as
     * distinct in a UNIQUE index (no NULLS NOT DISTINCT here), so all 69 rows
     * may sit NULL side by side before the first sync.
     */
    yalidineId: integer("yalidine_id"),
  },
  (t) => [uniqueIndex("wilaya_yalidine_id_unique").on(t.yalidineId)],
);

// ---------------------------------------------------------------------------
// commune (reference data; the PK is the 5-digit commune code from the
// snapshot — wilaya code + 3-digit ordinal, e.g. "16024" El Hammamet — and NOT
// the official postal code)
// ---------------------------------------------------------------------------

export const commune = pgTable(
  "commune",
  {
    /**
     * 5-digit commune code from the snapshot (wilaya code + 3-digit ordinal),
     * e.g. "16024" El Hammamet — not the official postal code.
     */
    code: varchar("code", { length: 5 }).primaryKey(),
    wilayaCode: varchar("wilaya_code", { length: 2 })
      .notNull()
      .references(() => wilaya.code, { onDelete: "restrict" }),
    nameFr: varchar("name_fr", { length: 120 }).notNull(),
    nameAr: varchar("name_ar", { length: 120 }).notNull(),
    active: boolean("active").notNull().default(true),
    /**
     * Yalidine's own commune identifier, filled in by `npm run sync:dz`
     * (migration 0002). Same key model as `wilaya.yalidine_id`: this is what
     * parcel creation will read, `code` above is never mapped onto it, and no
     * reconciliation table sits between the two. NULL until the first sync.
     */
    yalidineId: integer("yalidine_id"),
  },
  (t) => [
    index("commune_wilaya_code_idx").on(t.wilayaCode),
    uniqueIndex("commune_yalidine_id_unique").on(t.yalidineId),
  ],
);

// ---------------------------------------------------------------------------
// product
// ---------------------------------------------------------------------------

export const product = pgTable(
  "product",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    slug: varchar("slug", { length: 120 }).notNull(),
    kind: productKindEnum("kind").notNull(),
    nameFr: varchar("name_fr", { length: 200 }).notNull(),
    nameAr: varchar("name_ar", { length: 200 }).notNull(),
    descriptionFr: text("description_fr"),
    descriptionAr: text("description_ar"),
    /** Price in DZD centimes. */
    priceDzd: integer("price_dzd").notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
    // kind = 'lot' only
    weightKg: integer("weight_kg"),
    targetAudience: targetAudienceEnum("target_audience"),
    // kind = 'piece' only
    brand: varchar("brand", { length: 100 }),
    category: varchar("category", { length: 60 }),
  },
  (t) => [
    uniqueIndex("product_slug_unique").on(t.slug),
    index("product_kind_active_idx").on(t.kind, t.active),
    check("product_price_dzd_check", sql`${t.priceDzd} >= 0`),
    check("product_weight_kg_check", sql`${t.weightKg} IS NULL OR ${t.weightKg} > 0`),
    // A lot must carry its weight and audience; a piece must not.
    check(
      "product_lot_fields_check",
      sql`(${t.kind} = 'lot' AND ${t.weightKg} IS NOT NULL AND ${t.targetAudience} IS NOT NULL) OR (${t.kind} = 'piece' AND ${t.weightKg} IS NULL AND ${t.targetAudience} IS NULL)`,
    ),
  ],
);

// ---------------------------------------------------------------------------
// variant (kind = 'piece' only; enforced at the application layer)
// ---------------------------------------------------------------------------

export const variant = pgTable(
  "variant",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    productId: integer("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    size: varchar("size", { length: 20 }).notNull(),
    color: varchar("color", { length: 40 }).notNull(),
    stockQty: integer("stock_qty").notNull().default(0),
  },
  (t) => [
    uniqueIndex("variant_product_size_color_unique").on(t.productId, t.size, t.color),
    check("variant_stock_qty_check", sql`${t.stockQty} >= 0`),
  ],
);

// ---------------------------------------------------------------------------
// product_image (local files under /public only; never external URLs)
// ---------------------------------------------------------------------------

export const productImage = pgTable(
  "product_image",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    productId: integer("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    url: varchar("url", { length: 500 }).notNull(),
    altFr: varchar("alt_fr", { length: 200 }),
    altAr: varchar("alt_ar", { length: 200 }),
    position: integer("position").notNull().default(0),
  },
  (t) => [
    index("product_image_product_position_idx").on(t.productId, t.position),
    check("product_image_position_check", sql`${t.position} >= 0`),
  ],
);

// ---------------------------------------------------------------------------
// customer
// ---------------------------------------------------------------------------

export const customer = pgTable(
  "customer",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    firstName: varchar("first_name", { length: 80 }).notNull(),
    lastName: varchar("last_name", { length: 80 }).notNull(),
    /** Canonical 0XXXXXXXXX (Algerian mobile). */
    phone: varchar("phone", { length: 10 }).notNull(),
    wilayaCode: varchar("wilaya_code", { length: 2 }).references(() => wilaya.code, {
      onDelete: "restrict",
    }),
    /** Commune NAME as chosen by the customer (snapshot, not a FK). */
    commune: varchar("commune", { length: 120 }),
    address: text("address"),
    /** Opt-in only: defaults to FALSE (Algerian law 18-07). */
    marketingConsent: boolean("marketing_consent").notNull().default(false),
    marketingConsentAt: timestamp("marketing_consent_at", { withTimezone: true }),
    createdAt: createdAt(),
    notes: text("notes"),
  },
  (t) => [
    uniqueIndex("customer_phone_unique").on(t.phone),
    check("customer_phone_check", sql`${t.phone} ~ '^0[567][0-9]{8}$'`),
  ],
);

// ---------------------------------------------------------------------------
// order  ("order" is a reserved word: Drizzle quotes it as "order")
// ---------------------------------------------------------------------------

export const order = pgTable(
  "order",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    /** Human readable, e.g. BEH-2026-0001. */
    orderNumber: varchar("order_number", { length: 20 }).notNull(),
    customerId: integer("customer_id")
      .notNull()
      .references(() => customer.id, { onDelete: "restrict" }),
    fulfillment: fulfillmentEnum("fulfillment").notNull(),
    status: orderStatusEnum("status").notNull().default("pending"),
    subtotalDzd: integer("subtotal_dzd").notNull(),
    shippingDzd: integer("shipping_dzd").notNull().default(0),
    totalDzd: integer("total_dzd").notNull(),
    // delivery only
    wilayaCode: varchar("wilaya_code", { length: 2 }).references(() => wilaya.code, {
      onDelete: "restrict",
    }),
    /** Commune NAME at order time (snapshot, not a FK). */
    commune: varchar("commune", { length: 120 }),
    address: text("address"),
    // pickup only (+48h)
    pickupDeadline: timestamp("pickup_deadline", { withTimezone: true }),
    yalidineTracking: varchar("yalidine_tracking", { length: 60 }),
    /**
     * Random per-order secret (phase 3). The order-creating action stores it
     * here and mirrors it in an httpOnly cookie, so the confirmation page can
     * show the order right after checkout without asking for anything.
     * Nullable so the migration is safe on existing rows; a NULL token must
     * NEVER match a cookie value (see src/lib/checkout/order-lookup.ts).
     */
    lookupToken: varchar("lookup_token", { length: 32 }),
    cancelReason: text("cancel_reason"),
    source: orderSourceEnum("source").notNull().default("web"),
    createdAt: createdAt(),
    /**
     * Bumped automatically by drizzle on every db.update(order); raw `sql`
     * updates must set updated_at themselves.
     */
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    uniqueIndex("order_order_number_unique").on(t.orderNumber),
    index("order_status_idx").on(t.status),
    index("order_created_at_idx").on(t.createdAt),
    index("order_customer_id_idx").on(t.customerId),
    check("order_subtotal_dzd_check", sql`${t.subtotalDzd} >= 0`),
    check("order_shipping_dzd_check", sql`${t.shippingDzd} >= 0`),
    check("order_total_dzd_check", sql`${t.totalDzd} >= 0`),
    check("order_cancel_reason_check", sql`${t.status} <> 'cancelled' OR ${t.cancelReason} IS NOT NULL`),
    // Delivery fields are required for delivery and forbidden for pickup.
    check(
      "order_delivery_fields_check",
      sql`(${t.fulfillment} = 'delivery' AND ${t.wilayaCode} IS NOT NULL AND ${t.commune} IS NOT NULL AND ${t.address} IS NOT NULL) OR (${t.fulfillment} = 'pickup' AND ${t.wilayaCode} IS NULL AND ${t.commune} IS NULL AND ${t.address} IS NULL)`,
    ),
    // pickup_deadline is required for pickup and forbidden for delivery.
    check(
      "order_pickup_deadline_check",
      sql`(${t.fulfillment} = 'pickup' AND ${t.pickupDeadline} IS NOT NULL) OR (${t.fulfillment} = 'delivery' AND ${t.pickupDeadline} IS NULL)`,
    ),
  ],
);

// ---------------------------------------------------------------------------
// order_item
// ---------------------------------------------------------------------------

export const orderItem = pgTable(
  "order_item",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    orderId: integer("order_id")
      .notNull()
      .references(() => order.id, { onDelete: "cascade" }),
    productId: integer("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "restrict" }),
    variantId: integer("variant_id").references(() => variant.id, { onDelete: "set null" }),
    /** Product (+ variant) name at order time, so history survives edits. */
    nameSnapshot: varchar("name_snapshot", { length: 300 }).notNull(),
    /**
     * The same snapshot in Arabic (product name + translated size / colour),
     * so the confirmation page an Arabic customer screenshots reads in her own
     * language. Nullable and display-only: a row without it falls back to
     * `name_snapshot`, which stays the canonical record for the admin and for
     * any dispute.
     */
    nameSnapshotAr: varchar("name_snapshot_ar", { length: 300 }),
    unitPriceDzd: integer("unit_price_dzd").notNull(),
    qty: integer("qty").notNull(),
  },
  (t) => [
    index("order_item_order_id_idx").on(t.orderId),
    check("order_item_unit_price_dzd_check", sql`${t.unitPriceDzd} >= 0`),
    check("order_item_qty_check", sql`${t.qty} > 0`),
  ],
);

// ---------------------------------------------------------------------------
// shipping_rate (one row per wilaya)
// ---------------------------------------------------------------------------

export const shippingRate = pgTable(
  "shipping_rate",
  {
    wilayaCode: varchar("wilaya_code", { length: 2 })
      .primaryKey()
      .references(() => wilaya.code, { onDelete: "restrict" }),
    /** Home delivery price, DZD centimes. */
    priceDzd: integer("price_dzd").notNull(),
    /** Stop-desk (pickup point) price, DZD centimes. */
    stopdeskPriceDzd: integer("stopdesk_price_dzd").notNull(),
    active: boolean("active").notNull().default(true),
  },
  (t) => [
    check("shipping_rate_price_dzd_check", sql`${t.priceDzd} >= 0`),
    check("shipping_rate_stopdesk_price_dzd_check", sql`${t.stopdeskPriceDzd} >= 0`),
  ],
);

// ---------------------------------------------------------------------------
// order_counter (phase 3): the BEH-YYYY-NNNN sequence, one row per year.
//
// Not a PostgreSQL SEQUENCE, because the numbering RESTARTS every year and a
// sequence cannot be reset transactionally. One row per year, and the number
// is allocated with a single atomic statement inside the order transaction:
//
//   INSERT INTO order_counter (year, last_number) VALUES ($1, 1)
//   ON CONFLICT (year) DO UPDATE SET last_number = order_counter.last_number + 1
//   RETURNING last_number
//
// so two simultaneous orders can never take the same number (the second waits
// on the row lock taken by the first). The year is the Africa/Algiers year of
// the server clock, never a value from the client.
// ---------------------------------------------------------------------------

export const orderCounter = pgTable(
  "order_counter",
  {
    /** Calendar year in Africa/Algiers, e.g. 2026. */
    year: integer("year").primaryKey(),
    /** Highest sequence number handed out for that year. */
    lastNumber: integer("last_number").notNull().default(0),
  },
  (t) => [check("order_counter_last_number_check", sql`${t.lastNumber} >= 0`)],
);

// ---------------------------------------------------------------------------
// order_event (audit trail: one row per status change)
// ---------------------------------------------------------------------------

export const orderEvent = pgTable(
  "order_event",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    orderId: integer("order_id")
      .notNull()
      .references(() => order.id, { onDelete: "cascade" }),
    /** NULL for the creation event. */
    fromStatus: orderStatusEnum("from_status"),
    toStatus: orderStatusEnum("to_status").notNull(),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [index("order_event_order_id_idx").on(t.orderId)],
);

// ---------------------------------------------------------------------------
// push_subscription (phase 5): the OWNER's devices, not the customers'.
//
// One row per browser that accepted "Activer les notifications" in /admin. It
// is deliberately NOT linked to `customer`: nobody but the shop owner ever
// subscribes (the endpoints live behind `requireAdmin()`), and a foreign key to
// a customer would invite the opposite reading later.
//
// What a row holds is a device identifier plus two encryption keys — no name,
// no phone, no address. `endpoint` is UNIQUE because the browser hands back the
// same endpoint for the same device+key pair: re-subscribing must refresh the
// row, never create a second one that would double every notification.
//
// `last_success_at` is the only bookkeeping: it says the device was still
// reachable at that moment. A subscription the push service rejects with 404 or
// 410 (device gone, app uninstalled) is DELETED by the sender, so this table
// cannot silently grow into a list of dead phones.
// ---------------------------------------------------------------------------

export const pushSubscription = pgTable(
  "push_subscription",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    /** The push service URL for this device. Text: FCM endpoints are long. */
    endpoint: text("endpoint").notNull(),
    /** The device's public key (P-256, base64url) — payload encryption. */
    p256dh: text("p256dh").notNull(),
    /** The device's auth secret (base64url) — payload encryption. */
    auth: text("auth").notNull(),
    /**
     * Truncated User-Agent, so the owner can tell "mon téléphone" from "le PC
     * de la boutique" if a second device is ever registered. Nullable, capped,
     * and never parsed for anything.
     */
    userAgent: varchar("user_agent", { length: 300 }),
    createdAt: createdAt(),
    /** Last time this device accepted a notification. NULL until the first. */
    lastSuccessAt: timestamp("last_success_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("push_subscription_endpoint_unique").on(t.endpoint)],
);

// ---------------------------------------------------------------------------
// Relations (for db.query.* relational API)
// ---------------------------------------------------------------------------

export const wilayaRelations = relations(wilaya, ({ one, many }) => ({
  communes: many(commune),
  shippingRate: one(shippingRate, {
    fields: [wilaya.code],
    references: [shippingRate.wilayaCode],
  }),
  orders: many(order),
  customers: many(customer),
}));

export const communeRelations = relations(commune, ({ one }) => ({
  wilaya: one(wilaya, { fields: [commune.wilayaCode], references: [wilaya.code] }),
}));

export const productRelations = relations(product, ({ many }) => ({
  variants: many(variant),
  images: many(productImage),
  orderItems: many(orderItem),
}));

export const variantRelations = relations(variant, ({ one, many }) => ({
  product: one(product, { fields: [variant.productId], references: [product.id] }),
  orderItems: many(orderItem),
}));

export const productImageRelations = relations(productImage, ({ one }) => ({
  product: one(product, { fields: [productImage.productId], references: [product.id] }),
}));

export const customerRelations = relations(customer, ({ one, many }) => ({
  orders: many(order),
  wilaya: one(wilaya, { fields: [customer.wilayaCode], references: [wilaya.code] }),
}));

export const orderRelations = relations(order, ({ one, many }) => ({
  customer: one(customer, { fields: [order.customerId], references: [customer.id] }),
  wilaya: one(wilaya, { fields: [order.wilayaCode], references: [wilaya.code] }),
  items: many(orderItem),
  events: many(orderEvent),
}));

export const shippingRateRelations = relations(shippingRate, ({ one }) => ({
  wilaya: one(wilaya, { fields: [shippingRate.wilayaCode], references: [wilaya.code] }),
}));

export const orderItemRelations = relations(orderItem, ({ one }) => ({
  order: one(order, { fields: [orderItem.orderId], references: [order.id] }),
  product: one(product, { fields: [orderItem.productId], references: [product.id] }),
  variant: one(variant, { fields: [orderItem.variantId], references: [variant.id] }),
}));

export const orderEventRelations = relations(orderEvent, ({ one }) => ({
  order: one(order, { fields: [orderEvent.orderId], references: [order.id] }),
}));
