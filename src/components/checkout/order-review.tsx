"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import type { CartItem } from "@/lib/cart/types";
import { colorLabel, sizeLabel } from "@/lib/display";
import { formatDzd } from "@/lib/money";

/** Both names travel with the line, so switching locale never empties the recap. */
function itemName(item: CartItem, locale: AppLocale): string {
  if (locale === "ar" && item.nameAr.length > 0) return item.nameAr;
  return item.nameFr.length > 0 ? item.nameFr : item.nameAr;
}

function AmountRow({
  label,
  children,
  strong,
}: {
  label: string;
  children: React.ReactNode;
  strong?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className={strong ? "text-base font-semibold" : "text-base"}>
        {label}
      </span>
      <span
        className={
          strong
            ? "text-xl font-semibold tabular-nums"
            : "text-base font-medium tabular-nums"
        }
      >
        {children}
      </span>
    </div>
  );
}

interface OrderReviewProps {
  items: CartItem[];
  /** Integer DZD centimes, from the cart snapshot. */
  subtotalDzd: number;
  /**
   * Integer DZD centimes, or null while a delivery has no wilaya yet. Nothing
   * is invented here: the server recomputes every amount and the confirmation
   * page shows what it actually stored.
   */
  shippingDzd: number | null;
  /** null while the customer has not chosen yet: nothing is preselected. */
  fulfillment: "pickup" | "delivery" | null;
}

/** Step 5: what the visitor is about to order, priced with the cart snapshot. */
export function OrderReview({
  items,
  subtotalDzd,
  shippingDzd,
  fulfillment,
}: OrderReviewProps) {
  const t = useTranslations("checkout");
  const tCatalog = useTranslations("catalog");
  const locale = useLocale() as AppLocale;

  const totalDzd = shippingDzd === null ? null : subtotalDzd + shippingDzd;

  return (
    <div className="mt-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-base font-medium text-pierre">
          {t("review.items")}
        </h3>
        <Link
          href="/panier"
          className="inline-flex min-h-12 items-center px-1 text-base font-medium text-feuille underline decoration-2 underline-offset-4 hover:decoration-4"
        >
          {t("review.edit")}
        </Link>
      </div>

      <ul className="mt-3 divide-y divide-filet border-y border-filet">
        {items.map((item) => {
          const name = itemName(item, locale);
          const details = [
            item.size === undefined ? null : sizeLabel(tCatalog, item.size),
            item.color === undefined ? null : colorLabel(tCatalog, item.color),
          ].filter((value): value is string => value !== null);

          return (
            <li key={item.key} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-base font-medium">{name}</p>
                {details.length > 0 ? (
                  <p className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-pierre">
                    {details.map((detail) => (
                      <span key={detail}>{detail}</span>
                    ))}
                  </p>
                ) : null}
                <p className="mt-0.5 text-sm text-pierre">
                  {t("review.itemQuantity", { count: item.qty })}
                </p>
              </div>
              <p className="shrink-0 text-base font-medium tabular-nums">
                <bdi>{formatDzd(item.unitPriceDzd * item.qty, locale)}</bdi>
              </p>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 space-y-2">
        <AmountRow label={t("review.subtotal")}>
          <bdi>{formatDzd(subtotalDzd, locale)}</bdi>
        </AmountRow>

        <AmountRow label={t("review.shipping")}>
          {fulfillment === "pickup" ? (
            <span className="text-base font-medium">{t("fulfillment.pickup.badge")}</span>
          ) : shippingDzd === null ? (
            // The dash is decorative: on its own it announces nothing, and the
            // row would be read as "Livraison" followed by silence. The reason
            // the amount is missing goes to assistive tech instead. No number
            // is invented here — the server has not priced this order yet.
            <>
              <span aria-hidden="true">—</span>
              <span className="sr-only">{t("review.amountPending")}</span>
            </>
          ) : (
            <bdi>{formatDzd(shippingDzd, locale)}</bdi>
          )}
        </AmountRow>

        <div className="border-t border-filet pt-3">
          <AmountRow label={t("review.total")} strong>
            {totalDzd === null ? (
              <>
                <span aria-hidden="true">—</span>
                <span className="sr-only">{t("review.amountPending")}</span>
              </>
            ) : (
              <bdi>{formatDzd(totalDzd, locale)}</bdi>
            )}
          </AmountRow>
        </div>
      </div>

      {fulfillment !== null ? (
        <p className="mt-3 text-sm text-pierre">
          {fulfillment === "pickup" ? t("shippingFree") : t("shippingNote")}
        </p>
      ) : null}
      <p className="mt-2 text-sm text-pierre">{t("review.paymentNote")}</p>
    </div>
  );
}
