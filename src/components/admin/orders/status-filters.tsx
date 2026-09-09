import { useTranslations } from "next-intl";
// next/link, NOT @/i18n/navigation: /admin lives outside [locale] and a
// locale-aware Link would send her to /fr/admin, which does not exist.
import Link from "next/link";
import {
  ALL_ORDERS_FILTER,
  ORDER_FILTERS,
  type OrderStatusFilter,
  type StatusCounts,
} from "@/lib/admin/orders";

/** Chip label per filter. Explicit map, for the same reason as the status badge. */
const FILTER_LABEL_KEY = {
  pending: "filters.pending",
  confirmed: "filters.confirmed",
  ready_for_pickup: "filters.readyForPickup",
  shipped: "filters.shipped",
  picked_up: "filters.pickedUp",
  delivered: "filters.delivered",
  cancelled: "filters.cancelled",
  [ALL_ORDERS_FILTER]: "filters.all",
} as const satisfies Record<OrderStatusFilter, `filters.${string}`>;

/**
 * The status chips.
 *
 * Plain links carrying `?statut=`, so the filter survives a reload, can be
 * bookmarked ("mes commandes en attente" on her home screen) and needs no
 * JavaScript. They wrap instead of scrolling sideways: at 320 px a horizontal
 * strip hides the last chips behind a gesture nobody discovers.
 */
export function StatusFilters({
  active,
  counts,
}: {
  active: OrderStatusFilter;
  counts: StatusCounts;
}) {
  const t = useTranslations("admin.orders");

  return (
    <nav aria-label={t("filters.heading")} className="mt-2">
      <ul className="flex flex-wrap gap-2">
        {ORDER_FILTERS.map((filter) => {
          const isActive = filter === active;
          return (
            <li key={filter}>
              <Link
                href={`/admin?statut=${filter}`}
                aria-current={isActive ? "page" : undefined}
                className={`tap inline-flex items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors ${
                  isActive
                    ? "border-accent bg-accent text-cream"
                    : "border-sand bg-cream text-charcoal-soft hover:bg-cream-deep"
                }`}
              >
                <span>{t(FILTER_LABEL_KEY[filter])}</span>
                <span className={`tabular-nums ${isActive ? "text-cream/80" : "text-muted"}`}>
                  {counts[filter]}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
