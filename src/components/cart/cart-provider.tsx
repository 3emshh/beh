"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  addItem as addItemTo,
  cartCount,
  cartSubtotal,
  CART_STORAGE_KEY,
  clearCart as clearAll,
  readCart,
  removeItem as removeFrom,
  repriceItems,
  setQty as setQtyOf,
  writeCart,
} from "@/lib/cart/storage";
import type { CartItem } from "@/lib/cart/types";

interface CartContextValue {
  items: CartItem[];
  /** false until localStorage has been read; consumers avoid flashing a wrong state. */
  ready: boolean;
  count: number;
  /** Integer DZD centimes. */
  subtotal: number;
  add: (item: CartItem, qty?: number) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  /**
   * Update the display price of some lines from the server's own figures.
   * Called by the checkout when an order is refused because a price moved, so
   * the recap can be redrawn at the real amount.
   */
  reprice: (
    prices: { productId: number; variantId: number | null; unitPriceDzd: number }[],
  ) => void;
  clear: () => void;
}

const EMPTY: CartItem[] = [];

const CartContext = createContext<CartContextValue | null>(null);

/**
 * Holds the cart for the whole store tree.
 *
 * The server knows nothing about the cart, so the first client render must
 * match the server HTML exactly: state starts empty and localStorage is read in
 * an effect, after hydration. `ready` tells consumers the difference between
 * "empty cart" and "not read yet".
 */
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(EMPTY);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setItems(readCart());
    setReady(true);

    // Two open tabs stay in sync: the event fires in the OTHER tabs only, so
    // this can never loop with our own writes. key === null means "cleared".
    function onStorage(event: StorageEvent) {
      if (event.key !== null && event.key !== CART_STORAGE_KEY) return;
      setItems(readCart());
    }

    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    // Never persist before hydration, or the initial empty state would wipe a
    // stored cart on the very first render.
    if (!ready) return;
    writeCart(items);
  }, [ready, items]);

  const add = useCallback((item: CartItem, qty = 1) => {
    setItems((current) => addItemTo(current, item, qty));
  }, []);

  const setQty = useCallback((key: string, qty: number) => {
    setItems((current) => setQtyOf(current, key, qty));
  }, []);

  const remove = useCallback((key: string) => {
    setItems((current) => removeFrom(current, key));
  }, []);

  const reprice = useCallback(
    (prices: { productId: number; variantId: number | null; unitPriceDzd: number }[]) => {
      setItems((current) => repriceItems(current, prices));
    },
    [],
  );

  const clear = useCallback(() => {
    setItems((current) => clearAll(current));
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      ready,
      count: cartCount(items),
      subtotal: cartSubtotal(items),
      add,
      setQty,
      remove,
      reprice,
      clear,
    }),
    [items, ready, add, setQty, remove, reprice, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (context === null) {
    throw new Error("useCart must be used inside <CartProvider>");
  }
  return context;
}
