import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import type {
  commune,
  customer,
  order,
  orderCounter,
  orderEvent,
  orderItem,
  product,
  productImage,
  pushSubscription,
  shippingRate,
  variant,
  wilaya,
} from "./schema";

export type Wilaya = InferSelectModel<typeof wilaya>;
export type NewWilaya = InferInsertModel<typeof wilaya>;

export type Commune = InferSelectModel<typeof commune>;
export type NewCommune = InferInsertModel<typeof commune>;

export type Product = InferSelectModel<typeof product>;
export type NewProduct = InferInsertModel<typeof product>;

export type Variant = InferSelectModel<typeof variant>;
export type NewVariant = InferInsertModel<typeof variant>;

export type ProductImage = InferSelectModel<typeof productImage>;
export type NewProductImage = InferInsertModel<typeof productImage>;

export type Customer = InferSelectModel<typeof customer>;
export type NewCustomer = InferInsertModel<typeof customer>;

export type Order = InferSelectModel<typeof order>;
export type NewOrder = InferInsertModel<typeof order>;

export type OrderItem = InferSelectModel<typeof orderItem>;
export type NewOrderItem = InferInsertModel<typeof orderItem>;

export type ShippingRate = InferSelectModel<typeof shippingRate>;
export type NewShippingRate = InferInsertModel<typeof shippingRate>;

export type OrderCounter = InferSelectModel<typeof orderCounter>;
export type NewOrderCounter = InferInsertModel<typeof orderCounter>;

export type OrderEvent = InferSelectModel<typeof orderEvent>;
export type NewOrderEvent = InferInsertModel<typeof orderEvent>;

/** One browser of the OWNER that accepted new-order notifications. */
export type PushSubscriptionRow = InferSelectModel<typeof pushSubscription>;
export type NewPushSubscriptionRow = InferInsertModel<typeof pushSubscription>;
