"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/components/cart/cart-provider";
import { QuantityStepper } from "@/components/cart/quantity-stepper";
import { ProductImage } from "@/components/product-image";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { lineMaxQty } from "@/lib/cart/storage";
import type { CartItem } from "@/lib/cart/types";
import { colorLabel, sizeLabel } from "@/lib/display";
import { Price } from "@/components/price";

/** Both names travel with the line, so switching locale never empties the cart. */
function itemName(item: CartItem, locale: AppLocale): string {
  if (locale === "ar" && item.nameAr.length > 0) return item.nameAr;
  return item.nameFr.length > 0 ? item.nameFr : item.nameAr;
}

/** Placeholder rows while localStorage has not been read yet: no empty-state flash. */
function CartSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" className="mt-8">
      <span className="sr-only">{label}</span>
      <ul aria-hidden="true" className="animate-pulse">
        {[0, 1].map((row) => (
          <li key={row} className="flex gap-3 border-b border-filet py-4">
            <div className="size-20 shrink-0 rounded-card bg-chaux-ombree sm:size-24" />
            <div className="flex-1 space-y-2 py-1">
              <div className="h-4 w-2/3 rounded-full bg-chaux-ombree" />
              <div className="h-4 w-1/3 rounded-full bg-chaux-ombree" />
              <div className="h-11 w-32 rounded-full bg-chaux-ombree" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EmptyCart() {
  const t = useTranslations("cart");
  return (
    <div className="rounded-card border border-filet bg-chaux-ombree p-6">
      <h2 className="text-xl font-semibold tracking-tight rtl:tracking-normal">
        {t("empty.title")}
      </h2>
      <p className="mt-2 text-pierre">{t("empty.description")}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link
          href="/friperie"
          className="tap inline-flex items-center justify-center rounded-full bg-feuille px-5 text-base font-medium text-chaux transition-colors hover:bg-feuille-fonce"
        >
          {t("empty.friperie")}
        </Link>
        <Link
          href="/pret-a-porter"
          className="tap inline-flex items-center justify-center rounded-full border border-ligne bg-chaux px-5 text-base font-medium transition-colors hover:bg-chaux-ombree"
        >
          {t("empty.pretAPorter")}
        </Link>
      </div>
    </div>
  );
}

/**
 * Size and colour labels for a line. Same rule as the catalogue pages: a value
 * we have a message for is translated, anything the owner types tomorrow is
 * shown raw, never as a missing-message error.
 */
function useVariantLabels() {
  const tCatalog = useTranslations("catalog");

  return {
    size(value: string): string {
      return sizeLabel(tCatalog, value);
    },
    color(value: string): string {
      return colorLabel(tCatalog, value);
    },
    imagePlaceholder: tCatalog("imagePlaceholder"),
  };
}

function CartLine({
  item,
  onRemoved,
}: {
  item: CartItem;
  onRemoved: () => void;
}) {
  const t = useTranslations("cart");
  const locale = useLocale();
  const { setQty, remove } = useCart();
  const labels = useVariantLabels();

  const name = itemName(item, locale);
  const max = lineMaxQty(item);
  const atStockLimit = item.maxStock !== undefined && item.qty >= max;

  return (
    <li className="flex gap-3 border-b border-filet py-4">
      {/* Not a link: the product name right next to it already is one, and a
          second link to the same page only adds noise for screen readers. */}
      <div className="w-20 shrink-0 sm:w-24">
        <ProductImage
          src={item.imageUrl}
          alt={item.imageUrl === null ? labels.imagePlaceholder : name}
          ratio="square"
          sizes="96px"
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              href={`/p/${item.slug}`}
              className="text-base font-medium underline-offset-4 hover:underline"
            >
              {name}
            </Link>
            {item.kind === "piece" ? (
              <p className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-pierre">
                {item.size === undefined ? null : (
                  <span>{labels.size(item.size)}</span>
                )}
                {item.color === undefined ? null : (
                  <span>{labels.color(item.color)}</span>
                )}
              </p>
            ) : null}
          </div>
          <p className="shrink-0 text-base font-semibold tabular-nums">
            <span className="sr-only">{t("lineTotal")} </span>
            <Price centimes={item.unitPriceDzd * item.qty} locale={locale} />
          </p>
        </div>

        <p className="flex flex-wrap gap-x-2 text-sm text-pierre">
          <span>{t("unitPrice")}</span>
          <span className="tabular-nums">
            <Price centimes={item.unitPriceDzd} locale={locale} />
          </span>
        </p>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {/* The labels carry the product name: with four lines on the page,
              four identical "Augmenter la quantité" buttons are unusable. */}
          <QuantityStepper
            value={item.qty}
            max={max}
            onChange={(next) => setQty(item.key, next)}
            quantityLabel={t("quantity", { name })}
            decreaseLabel={t("decrease", { name })}
            increaseLabel={t("increase", { name })}
          />
          <button
            type="button"
            onClick={() => {
              remove(item.key);
              onRemoved();
            }}
            aria-label={t("removeItem", { name })}
            className="tap inline-flex items-center rounded-full px-3 text-sm font-medium text-pierre underline-offset-4 transition-colors hover:bg-chaux-ombree hover:text-encre"
          >
            {t("remove")}
          </button>
        </div>

        {atStockLimit ? (
          <p className="text-sm text-encre">
            {t("stockLimit", { count: max })}
          </p>
        ) : null}
      </div>
    </li>
  );
}

/** The /panier body: lines, subtotal and the way out to /commander. */
export function CartContents() {
  const t = useTranslations("cart");
  const locale = useLocale();
  const { items, ready, count, subtotal, clear } = useCart();

  // Removing a line unmounts the button that was focused, which would drop the
  // focus on <body>. It is moved to the cart region instead, which survives the
  // removal — including the swap to the empty state on the last line.
  const region = useRef<HTMLDivElement>(null);
  const [refocus, setRefocus] = useState(false);

  useEffect(() => {
    if (!refocus) return;
    region.current?.focus();
    setRefocus(false);
  }, [refocus]);

  if (!ready) return <CartSkeleton label={t("loading")} />;

  return (
    <div ref={region} tabIndex={-1} className="mt-8 outline-none">
      {items.length === 0 ? (
        <EmptyCart />
      ) : (
        <>
          {/* Live: the same line announces the new total after a removal or a
              quantity change, so no second live region is needed. */}
          <p aria-live="polite" className="text-sm text-pierre">
            {t("items", { count })}
          </p>

          <ul className="mt-2 border-t border-filet">
            {items.map((item) => (
              <CartLine
                key={item.key}
                item={item}
                onRemoved={() => setRefocus(true)}
              />
            ))}
          </ul>

          <div className="mt-6 rounded-card border border-filet bg-chaux-ombree p-5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-base font-medium">{t("subtotal")}</span>
              <span className="text-xl font-semibold tabular-nums">
                <Price centimes={subtotal} locale={locale} />
              </span>
            </div>
            <p className="mt-2 text-sm text-pierre">{t("shippingNote")}</p>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/commander"
                className="tap inline-flex items-center justify-center rounded-full bg-feuille px-6 text-base font-medium text-chaux transition-colors hover:bg-feuille-fonce"
              >
                {t("checkout")}
              </Link>
              <Link
                href="/pret-a-porter"
                className="tap inline-flex items-center justify-center rounded-full border border-ligne bg-chaux px-6 text-base font-medium transition-colors hover:bg-chaux-ombree"
              >
                {t("continueShopping")}
              </Link>
            </div>
          </div>

          <div className="mt-4">
            <button
              type="button"
              onClick={clear}
              className="tap inline-flex items-center rounded-full px-3 text-sm font-medium text-pierre underline-offset-4 transition-colors hover:bg-chaux-ombree hover:text-encre"
            >
              {t("clear")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Read-only recap for the /commander stub: no stepper, no remove, no form —
 * the order form itself is phase 3.
 */
export function CartOrderSummary() {
  const t = useTranslations("cart");
  const tCheckout = useTranslations("checkout");
  const locale = useLocale();
  const { items, ready, count, subtotal } = useCart();

  if (!ready) return <CartSkeleton label={t("loading")} />;
  if (items.length === 0) {
    return (
      <div className="mt-8">
        <EmptyCart />
      </div>
    );
  }

  return (
    <section
      aria-labelledby="order-summary"
      className="mt-8 rounded-card border border-filet bg-chaux-ombree p-5"
    >
      <h2
        id="order-summary"
        className="text-lg font-semibold tracking-tight rtl:tracking-normal"
      >
        {tCheckout("summaryHeading")}
      </h2>
      <p className="mt-1 text-sm text-pierre">{t("items", { count })}</p>

      <ul className="mt-4 space-y-3">
        {items.map((item) => (
          <li
            key={item.key}
            className="flex items-baseline justify-between gap-3"
          >
            <span className="min-w-0">
              <span className="tabular-nums">{item.qty}</span>
              {" × "}
              {itemName(item, locale)}
            </span>
            <span className="shrink-0 font-medium tabular-nums">
              <Price centimes={item.unitPriceDzd * item.qty} locale={locale} />
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-filet pt-4">
        <span className="font-medium">{t("subtotal")}</span>
        <span className="text-lg font-semibold tabular-nums">
          <Price centimes={subtotal} locale={locale} />
        </span>
      </div>
      <p className="mt-2 text-sm text-pierre">{t("shippingNote")}</p>
    </section>
  );
}
