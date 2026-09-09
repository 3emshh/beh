import { useTranslations } from "next-intl";
import type { VariantConflict } from "@/lib/admin/orders";

/**
 * "This variant is also being asked for by other pending orders."
 *
 * INFORMATION ONLY, and the wording says so: nothing is reserved, because stock
 * only moves when an order is confirmed (see `applyOrderTransition`). It exists
 * so that when she confirms the last piece she knows another customer is waiting
 * for it and can decide, on the phone, who gets it.
 */
export function StockConflictNotice({ conflict }: { conflict: VariantConflict }) {
  const t = useTranslations("admin.stock");

  return (
    <p className="mt-2 rounded-2xl bg-accent-soft px-3 py-2 text-sm text-charcoal-soft">
      <span className="block font-semibold">{t("conflictHeading")}</span>
      {/* Both counts, each pluralising the noun it governs: one other order
          asking for three pieces must not read as three rival customers. */}
      {t("conflict", { orders: conflict.orders, units: conflict.units })}
    </p>
  );
}
