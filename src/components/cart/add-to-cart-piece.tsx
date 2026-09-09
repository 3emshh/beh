"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCart } from "@/components/cart/cart-provider";
import { QuantityStepper } from "@/components/cart/quantity-stepper";
import { cartKey, MAX_QTY } from "@/lib/cart/storage";
import type { CartPieceInput, VariantOption } from "@/lib/cart/types";
import { colorLabel, sizeLabel } from "@/lib/display";

const CONFIRMATION_MS = 4000;
/** At or below this stock we switch to the urgent "last pieces" wording. */
const LOW_STOCK = 3;

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

/**
 * Variant picker for a prêt-à-porter piece.
 *
 * Size first, colour second: a size that does not fit makes the piece useless,
 * whereas a colour is a preference, and the size list is short enough to sit on
 * one row at 360px. Choosing the size then narrows the colours to those actually
 * in stock in that size, so the second choice is never a dead end.
 */
export function AddToCartPiece({
  product,
  variants,
}: {
  product: CartPieceInput;
  variants: VariantOption[];
}) {
  const t = useTranslations("product");
  const tCart = useTranslations("cart");
  const tCatalog = useTranslations("catalog");
  const { add, items } = useCart();

  const [size, setSize] = useState<string | null>(null);
  const [color, setColor] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, []);

  const sizes = useMemo(
    () => unique(variants.map((variant) => variant.size)),
    [variants],
  );
  const colors = useMemo(
    () => unique(variants.map((variant) => variant.color)),
    [variants],
  );
  /**
   * Every option is disabled when nothing is in stock, so no combination can
   * ever become selected: without this the status line below would keep asking
   * for a size on a piece that is simply sold out.
   */
  const anyStock = useMemo(
    () => variants.some((variant) => variant.stockQty > 0),
    [variants],
  );

  function variantFor(
    forSize: string | null,
    forColor: string | null,
  ): VariantOption | null {
    if (forSize === null || forColor === null) return null;
    return (
      variants.find(
        (variant) => variant.size === forSize && variant.color === forColor,
      ) ?? null
    );
  }

  function sizeInStock(candidate: string): boolean {
    return variants.some(
      (variant) => variant.size === candidate && variant.stockQty > 0,
    );
  }

  function colorInStock(candidate: string): boolean {
    // Before a size is picked, a colour counts as available when any size has it.
    return variants.some(
      (variant) =>
        variant.color === candidate &&
        variant.stockQty > 0 &&
        (size === null || variant.size === size),
    );
  }

  function chooseSize(next: string) {
    setSize(next);
    // The colour picked for the previous size may not exist in this one.
    const kept = variantFor(next, color);
    if (kept === null || kept.stockQty === 0) setColor(null);
    setQty(1);
  }

  function chooseColor(next: string) {
    setColor(next);
    setQty(1);
  }

  const selected = variantFor(size, color);
  const available = selected !== null && selected.stockQty > 0;
  const maxQty = available ? Math.min(selected.stockQty, MAX_QTY) : MAX_QTY;

  // A cart line is capped at the stock snapshot, so anything past what it
  // already holds is dropped by the clamp: count the room left rather than let
  // the visitor "add" nothing and be told that it worked.
  const lineKey =
    selected === null ? null : cartKey(product.productId, selected.id);
  const inCart =
    lineKey === null
      ? 0
      : (items.find((line) => line.key === lineKey)?.qty ?? 0);
  const room = Math.max(0, maxQty - inCart);
  const full = available && room === 0;
  // Clamped on render rather than synced through an effect.
  const stepperMax = Math.max(1, room);
  const effectiveQty = Math.min(qty, stepperMax);

  function handleAdd() {
    if (selected === null || !available || room === 0) return;
    add(
      {
        key: cartKey(product.productId, selected.id),
        productId: product.productId,
        variantId: selected.id,
        slug: product.slug,
        kind: "piece",
        nameFr: product.nameFr,
        nameAr: product.nameAr,
        unitPriceDzd: product.unitPriceDzd,
        imageUrl: product.imageUrl,
        size: selected.size,
        color: selected.color,
        maxStock: selected.stockQty,
        qty: effectiveQty,
      },
      effectiveQty,
    );
    setAdded(true);
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), CONFIRMATION_MS);
  }

  const optionBase =
    "tap inline-flex items-center justify-center rounded-full border px-4 text-sm font-medium transition-colors";
  // Out-of-stock options stay in the list but are truly unusable, not just pale.
  const optionDisabled =
    "disabled:cursor-not-allowed disabled:border-dashed disabled:bg-cream-deep disabled:text-muted disabled:line-through";

  return (
    <div className="mt-6">
      <fieldset className="min-w-0">
        <legend className="text-sm font-medium text-charcoal-soft">
          {t("chooseSize")}
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {sizes.map((value) => {
            const active = size === value;
            return (
              <button
                key={value}
                type="button"
                disabled={!sizeInStock(value)}
                aria-pressed={active}
                onClick={() => chooseSize(value)}
                className={`${optionBase} ${optionDisabled} ${
                  active
                    ? "border-accent bg-accent text-cream"
                    : "border-sand bg-cream hover:bg-cream-deep"
                }`}
              >
                {sizeLabel(tCatalog, value)}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="mt-5 min-w-0">
        <legend className="text-sm font-medium text-charcoal-soft">
          {t("chooseColor")}
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {colors.map((value) => {
            const active = color === value;
            return (
              <button
                key={value}
                type="button"
                disabled={!colorInStock(value)}
                aria-pressed={active}
                onClick={() => chooseColor(value)}
                className={`${optionBase} ${optionDisabled} ${
                  active
                    ? "border-accent bg-accent text-cream"
                    : "border-sand bg-cream hover:bg-cream-deep"
                }`}
              >
                {colorLabel(tCatalog, value)}
              </button>
            );
          })}
        </div>
      </fieldset>

      <p
        id="variant-state"
        className="mt-5 text-sm font-medium text-charcoal-soft"
      >
        {!anyStock
          ? t("stock.out")
          : selected === null
            ? t("selectVariantFirst")
            : selected.stockQty <= LOW_STOCK
              ? t("stock.last", { count: selected.stockQty })
              : t("stock.available", { count: selected.stockQty })}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <QuantityStepper
          value={effectiveQty}
          max={stepperMax}
          onChange={setQty}
          disabled={!available || full}
          quantityLabel={t("quantity")}
          decreaseLabel={t("decrease")}
          increaseLabel={t("increase")}
        />
        <button
          type="button"
          onClick={handleAdd}
          disabled={!available || full}
          aria-describedby={
            !available ? "variant-state" : full ? "variant-limit" : undefined
          }
          className="tap inline-flex flex-1 items-center justify-center rounded-full bg-accent px-6 py-2 text-base font-medium text-cream transition-colors hover:bg-accent-deep disabled:cursor-not-allowed disabled:bg-muted sm:flex-none"
        >
          {t("addToCart")}
        </button>
      </div>

      {/* Same wording as the cart page: the whole stock of this combination is
          already in the basket, which is why the button above is disabled. */}
      {full ? (
        <p id="variant-limit" className="mt-2 text-sm text-accent-deep">
          {tCart("stockLimit", { count: maxQty })}
        </p>
      ) : null}

      {/* Always rendered, so the confirmation is announced when it appears. */}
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
