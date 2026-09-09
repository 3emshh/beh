"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/components/cart/cart-provider";
import { QuantityStepper } from "@/components/cart/quantity-stepper";
import { cartKey, MAX_QTY } from "@/lib/cart/storage";
import type { CartLotInput } from "@/lib/cart/types";

const CONFIRMATION_MS = 4000;

/**
 * Friperie lots have no size and no colour: quantity is simply the number of
 * lots, capped at MAX_QTY because stock is tracked per lot in the admin, not
 * here.
 */
export function AddToCartLot({ item }: { item: CartLotInput }) {
  const t = useTranslations("product");
  const { add } = useCart();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, []);

  function handleAdd() {
    add(
      {
        key: cartKey(item.productId, null),
        productId: item.productId,
        variantId: null,
        slug: item.slug,
        kind: "lot",
        nameFr: item.nameFr,
        nameAr: item.nameAr,
        unitPriceDzd: item.unitPriceDzd,
        imageUrl: item.imageUrl,
        qty,
      },
      qty,
    );
    setAdded(true);
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), CONFIRMATION_MS);
  }

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center gap-3">
        <QuantityStepper
          value={qty}
          max={MAX_QTY}
          onChange={setQty}
          quantityLabel={t("quantity")}
          decreaseLabel={t("decrease")}
          increaseLabel={t("increase")}
        />
        <button
          type="button"
          onClick={handleAdd}
          className="tap inline-flex flex-1 items-center justify-center rounded-full bg-accent px-6 py-2 text-base font-medium text-cream transition-colors hover:bg-accent-deep sm:flex-none"
        >
          {t("addToCart")}
        </button>
      </div>
      {/* Always rendered, so the confirmation is announced when it appears
          instead of the whole region being inserted unnoticed. */}
      <p
        role="status"
        aria-live="polite"
        className="mt-2 min-h-6 text-sm font-medium text-accent-deep"
      >
        {added ? t("added") : ""}
      </p>
    </div>
  );
}
