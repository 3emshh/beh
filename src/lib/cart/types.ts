/**
 * Cart data shapes.
 *
 * The cart lives in the visitor's browser only (localStorage): no account, no
 * server state, nothing sent anywhere until the order form of phase 3. Names
 * and prices are stored as a SNAPSHOT for display, never as a source of truth —
 * phase 3 re-reads price and stock from the database before creating an order.
 */

/** A lot is sold per kilo and has no variants; a piece has one size × colour variant. */
export type CartKind = "lot" | "piece";

export interface CartItem {
  /** Stable dedupe key: `${productId}:${variantId ?? ""}`. */
  key: string;
  productId: number;
  /** null for a lot. */
  variantId: number | null;
  slug: string;
  kind: CartKind;
  /** Both languages are stored, so switching locale keeps the cart readable. */
  nameFr: string;
  nameAr: string;
  /** Integer DZD centimes, snapshot for display only. */
  unitPriceDzd: number;
  imageUrl: string | null;
  /** Piece only. */
  size?: string;
  /** Piece only. */
  color?: string;
  /** Piece only: stock at the time it was added, caps the stepper. */
  maxStock?: number;
  qty: number;
}

/** What a friperie lot page hands to `<AddToCartLot />`. */
export interface CartLotInput {
  productId: number;
  slug: string;
  nameFr: string;
  nameAr: string;
  unitPriceDzd: number;
  imageUrl: string | null;
}

/** What a prêt-à-porter page hands to `<AddToCartPiece />`. */
export interface CartPieceInput {
  productId: number;
  slug: string;
  nameFr: string;
  nameAr: string;
  unitPriceDzd: number;
  imageUrl: string | null;
}

/** One selectable size × colour combination of a piece. */
export interface VariantOption {
  id: number;
  size: string;
  color: string;
  stockQty: number;
}
