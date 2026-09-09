import { useFormatter, useTranslations } from "next-intl";
import { OrderStatusActions } from "@/components/admin/orders/order-status-actions";
import { StockConflictNotice } from "@/components/admin/orders/stock-notice";
import type { OrderStatus } from "@/db/enums";
import { colorLabel, sizeLabel } from "@/lib/display";
import { DZ_MOBILE_REGEX, formatDzPhone, toWhatsAppNumber } from "@/lib/dz/phone";
import type { AdminOrder, ConflictMap } from "@/lib/admin/orders";
import { formatDzd } from "@/lib/money";

/**
 * Status label per status. Explicit map rather than `status.${value}`: the keys
 * are snake_case in the message file and next-intl v4 types them from it, so a
 * rename must break the build, not her screen.
 */
const STATUS_LABEL_KEY = {
  pending: "status.pending",
  confirmed: "status.confirmed",
  ready_for_pickup: "status.ready_for_pickup",
  picked_up: "status.picked_up",
  shipped: "status.shipped",
  delivered: "status.delivered",
  cancelled: "status.cancelled",
} as const satisfies Record<OrderStatus, `status.${string}`>;

/** `213XXXXXXXXX` for wa.me / tel:, or null when the stored number is not canonical. */
function internationalNumber(phone: string): string | null {
  // A CHECK constraint guarantees the shape, but `toWhatsAppNumber` throws on a
  // bad one and a legacy row must not blank out the whole board.
  return DZ_MOBILE_REGEX.test(phone) ? toWhatsAppNumber(phone) : null;
}

/**
 * One order, as she sees it on her phone.
 *
 * Collapsed: the number, the customer, the amount, pickup-or-delivery and how
 * long ago it came in — plus the two buttons she actually uses all day, Appeler
 * and WhatsApp, which stay OUTSIDE the disclosure because they are the point of
 * this screen.
 *
 * The detail is inside a native `<details>`: the markup is in the initial HTML
 * and expanding it fetches NOTHING. She opens these in the shop on a phone
 * connection, and a spinner-on-tap would be worse than a slightly larger page.
 * `?ouvert=<numéro>` pre-opens one card, so a refresh or a shared link comes back
 * to the same place; no JavaScript is involved in the toggle itself.
 */
export function OrderCard({
  order,
  conflicts,
  open,
  now,
}: {
  order: AdminOrder;
  /** Other pending claims on this order's variants; undefined = none. */
  conflicts: ConflictMap | undefined;
  open: boolean;
  /** One timestamp for the whole page, so every "il y a ..." agrees. */
  now: Date;
}) {
  const t = useTranslations("admin.orders");
  const tStock = useTranslations("admin.stock");
  const tCancel = useTranslations("admin.cancel");
  const tCatalog = useTranslations("catalog");
  const format = useFormatter();

  const isPickup = order.fulfillment === "pickup";
  const international = internationalNumber(order.customerPhone);

  return (
    <article
      id={`commande-${order.orderNumber}`}
      className="rounded-card bg-cream-deep/60 p-4 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-muted">
          {t("card.number", { number: order.orderNumber })}
        </h3>
        <span className="rounded-full bg-cream px-3 py-1 text-xs font-semibold text-charcoal-soft">
          {t(STATUS_LABEL_KEY[order.status])}
        </span>
      </div>

      {/* break-words everywhere free text appears: a name, an address or a
          product label typed in the admin must never push the card past 320px. */}
      <p className="mt-1 text-lg font-semibold break-words">
        {order.customerFirstName} {order.customerLastName}
      </p>

      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
        <span className="rounded-full bg-cream px-2 py-0.5 font-medium text-charcoal-soft">
          {isPickup ? t("card.pickup") : t("card.delivery")}
        </span>
        <span>{t("card.ago", { ago: format.relativeTime(order.createdAt, now) })}</span>
      </p>

      <p className="mt-2 text-2xl font-bold tabular-nums">
        <span className="me-2 align-middle text-xs font-medium uppercase tracking-wide text-muted">
          {t("card.total")}
        </span>
        {formatDzd(order.totalDzd, "fr")}
      </p>

      {/* Her two working tools. Big, side by side, reachable with one thumb. */}
      <div className="mt-3 flex gap-2">
        {international ? (
          <>
            <a
              href={`tel:+${international}`}
              className="tap inline-flex flex-1 items-center justify-center rounded-full bg-charcoal px-4 py-3 text-base font-semibold text-cream transition-colors hover:bg-charcoal-soft"
              aria-label={t("actions.callAria", { number: order.orderNumber })}
            >
              {t("actions.call")}
            </a>
            <a
              href={`https://wa.me/${international}`}
              target="_blank"
              rel="noopener noreferrer"
              className="tap inline-flex flex-1 items-center justify-center rounded-full bg-accent px-4 py-3 text-base font-semibold text-cream transition-colors hover:bg-accent-deep"
              aria-label={t("actions.whatsappAria", { number: order.orderNumber })}
            >
              {t("actions.whatsapp")}
            </a>
          </>
        ) : (
          // Not a callable Algerian mobile: show the number as text rather than
          // a link that would open the dialler on nothing.
          <p className="text-base font-semibold tabular-nums">{order.customerPhone}</p>
        )}
      </div>
      {international ? (
        <p className="mt-1 text-sm text-muted tabular-nums">{formatDzPhone(order.customerPhone)}</p>
      ) : null}

      <details open={open} className="group mt-3">
        <summary className="tap flex cursor-pointer items-center text-sm font-semibold text-charcoal-soft">
          <span className="group-open:hidden">{t("card.openDetails")}</span>
          <span className="hidden group-open:inline">{t("card.closeDetails")}</span>
        </summary>

        <section className="mt-3">
          <h4 className="text-sm font-semibold uppercase tracking-wide text-muted">
            {t("items.heading")}
          </h4>
          <ul className="mt-1">
            {order.items.map((item) => {
              const conflict =
                item.variantId === null ? undefined : conflicts?.get(item.variantId);
              return (
                <li key={item.id} className="border-t border-sand py-2 first:border-t-0">
                  <p className="font-medium break-words">{item.nameSnapshot}</p>
                  {item.size !== null && item.color !== null ? (
                    <p className="text-sm text-muted">
                      {sizeLabel(tCatalog, item.size)} · {colorLabel(tCatalog, item.color)}
                    </p>
                  ) : null}
                  <p className="text-sm text-charcoal-soft tabular-nums">
                    {t("items.quantity")} : {item.qty} · {t("items.unitPrice")} :{" "}
                    {formatDzd(item.unitPriceDzd, "fr")}
                  </p>
                  {item.variantId === null ? (
                    <p className="text-sm text-muted">{tStock("noStockTracking")}</p>
                  ) : null}
                  {conflict ? <StockConflictNotice conflict={conflict} /> : null}
                </li>
              );
            })}
          </ul>
        </section>

        <section className="mt-4">
          <h4 className="text-sm font-semibold uppercase tracking-wide text-muted">
            {isPickup ? t("address.pickupHeading") : t("address.heading")}
          </h4>
          {isPickup ? (
            order.pickupDeadline ? (
              <p className="mt-1 text-base">
                {t("address.deadline", {
                  date: format.dateTime(order.pickupDeadline, {
                    dateStyle: "full",
                    timeStyle: "short",
                  }),
                })}
              </p>
            ) : null
          ) : (
            <div className="mt-1 text-base">
              {order.address ? <p className="break-words">{order.address}</p> : null}
              <p className="text-charcoal-soft">
                {t("address.commune")} : {order.commune ?? "—"}
              </p>
              <p className="text-charcoal-soft">
                {t("address.wilaya")} : {order.wilayaName ?? "—"}
              </p>
            </div>
          )}
        </section>

        <section className="mt-4 border-t border-sand pt-3 text-base tabular-nums">
          <p className="flex justify-between">
            <span className="text-charcoal-soft">{t("totals.subtotal")}</span>
            <span>{formatDzd(order.subtotalDzd, "fr")}</span>
          </p>
          <p className="flex justify-between">
            <span className="text-charcoal-soft">{t("totals.shipping")}</span>
            <span>{formatDzd(order.shippingDzd, "fr")}</span>
          </p>
          <p className="mt-1 flex justify-between border-t border-sand pt-1 font-bold">
            <span>{t("totals.total")}</span>
            <span>{formatDzd(order.totalDzd, "fr")}</span>
          </p>
        </section>

        {order.status === "cancelled" && order.cancelReason ? (
          <p className="mt-4 text-sm text-charcoal-soft">
            <span className="font-semibold">{tCancel("reasonLabel")} : </span>
            {order.cancelReason}
          </p>
        ) : null}

        <OrderStatusActions
          orderNumber={order.orderNumber}
          status={order.status}
          fulfillment={order.fulfillment}
        />
      </details>
    </article>
  );
}
