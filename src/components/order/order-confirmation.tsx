import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Price } from "@/components/price";
import { Link } from "@/i18n/navigation";
import { formatDzPhone } from "@/lib/dz/phone";
import type { OrderView } from "@/lib/checkout/order-lookup";
import { ShopDetail, ShopPhoneLine } from "@/components/shop-detail";
import { SHOP } from "@/lib/shop-info";

/**
 * The confirmation of one order, rendered on the server.
 *
 * This is the screen a customer screenshots and looks up in her WhatsApp
 * history months later, so everything she may need is on it at once: no
 * accordion, no tab, no "see details" link, no client-side state. The order of
 * the blocks follows what she needs first on a 360 px phone — the number, the
 * pickup deadline (or the delivery address) and the total sit in the first
 * card, above the fold; the detail repeats below in the same screenshot.
 */
export function OrderConfirmation({ order }: { order: OrderView }) {
  const t = useTranslations("confirmation");
  const tOrder = useTranslations("order");
  const tCheckout = useTranslations("checkout");
  const tBoutique = useTranslations("boutique");
  const format = useFormatter();
  const locale = useLocale();

  const isPickup = order.fulfillment === "pickup";

  // Absolute date and time, never "in 2 days": she reads this page again days
  // later and a relative deadline would then be wrong. The time zone comes
  // from the next-intl config (Africa/Algiers), so a date formatted on the
  // server and one formatted in the browser can never disagree.
  const dateTime = (value: Date) =>
    format.dateTime(value, { dateStyle: "full", timeStyle: "short" });

  const wilayaName =
    locale === "ar" && order.wilayaNameAr !== null
      ? order.wilayaNameAr
      : order.wilayaNameFr;

  const deliveryLine = [order.address, order.commune, wilayaName]
    .filter((part): part is string => part !== null && part.length > 0)
    .join(", ");

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 text-start sm:px-6 sm:py-12">
      {/* ---------- The card that has to survive one screenshot ---------- */}
      <section
        aria-labelledby="order-heading"
        className="rounded-card border border-sand bg-cream-deep p-5 sm:p-6"
      >
        <h1
          id="order-heading"
          className="text-2xl font-semibold tracking-tight sm:text-3xl rtl:tracking-normal"
        >
          {t("title")}
        </h1>
        <p className="mt-2 text-charcoal-soft">{t("thanks")}</p>

        {/* The number is the most useful string on the page: biggest type,
            selectable in one tap, and isolated as LTR so the Latin
            "BEH-2026-0001" keeps its order inside an Arabic paragraph. */}
        <p className="mt-5 text-sm font-medium text-muted">{tOrder("number")}</p>
        <p className="mt-1">
          <bdi
            dir="ltr"
            className="select-all text-3xl font-semibold tabular-nums sm:text-4xl"
          >
            {order.orderNumber}
          </bdi>
        </p>
        <p className="mt-2 text-sm text-muted">
          {tOrder("placedOn", { date: dateTime(order.createdAt) })}
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="text-sm font-medium text-muted">
            {tOrder("statusLabel")}
          </span>
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ${
              order.status === "cancelled"
                ? "bg-charcoal text-cream"
                : "bg-accent-soft text-accent-deep"
            }`}
          >
            {tOrder(`status.${order.status}`)}
          </span>
        </div>
        {/* Never a word that could read as "confirmed" or "paid": a pending
            order is confirmed by the owner on the phone and by nothing else,
            and `statusHelp.pending` says exactly that. */}
        <p className="mt-3 leading-relaxed text-charcoal-soft">
          {tOrder(`statusHelp.${order.status}`)}
        </p>

        {/* The two facts she looks for months later, right under the number:
            when (or where) to collect, and how much to pay. */}
        <dl className="mt-5 grid gap-3 border-t border-sand pt-5 sm:grid-cols-2">
          <div>
            <dt className="text-sm font-medium text-muted">
              {isPickup ? t("pickupHeading") : t("deliveryAddressHeading")}
            </dt>
            <dd className="mt-1 font-medium">
              {isPickup
                ? order.pickupDeadline !== null
                  ? t("pickupDeadline", { date: dateTime(order.pickupDeadline) })
                  : tOrder("fulfillmentPickup")
                : deliveryLine}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-muted">
              {t("totals.total")}
            </dt>
            <dd className="mt-1 text-xl font-semibold">
              <Price centimes={order.totalDzd} locale={locale} />
            </dd>
          </div>
        </dl>
      </section>

      {/* ---------- Pickup or delivery, in full ---------- */}
      {isPickup ? (
        <section
          aria-labelledby="order-pickup"
          className="mt-6 rounded-card border border-sand p-5 sm:p-6"
        >
          <h2
            id="order-pickup"
            className="text-xl font-semibold tracking-tight rtl:tracking-normal"
          >
            {t("pickupHeading")}
          </h2>
          {/* The floor is what a customer standing in the mall needs first,
              exactly as on /boutique, and the same keys say it. */}
          <address className="mt-3 not-italic leading-relaxed text-charcoal-soft">
            <span className="block text-lg font-semibold text-charcoal">
              {tBoutique("floor")}
            </span>
            <span className="block">{tBoutique("mall")}</span>
            <span className="block">{tBoutique("city")}</span>
          </address>
          {/* The value comes from src/lib/shop-info.ts; while it is missing
              this prints "à confirmer" rather than a number, because sending
              someone to a wrong door is worse than sending them to the floor. */}
          <ShopDetail
            className="mt-3"
            label={tBoutique("storeNumberLabel")}
            value={SHOP.storeNumber}
          />
          {order.pickupDeadline !== null ? (
            <p className="mt-4 rounded-card bg-cream-deep p-4 font-medium">
              {t("pickupDeadline", { date: dateTime(order.pickupDeadline) })}
            </p>
          ) : null}
          <p className="mt-3 text-sm leading-relaxed text-muted">
            {t("pickupDeadlineNote")}
          </p>
        </section>
      ) : (
        <section
          aria-labelledby="order-delivery"
          className="mt-6 rounded-card border border-sand p-5 sm:p-6"
        >
          <h2
            id="order-delivery"
            className="text-xl font-semibold tracking-tight rtl:tracking-normal"
          >
            {t("deliveryHeading")}
          </h2>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-medium text-muted">
                {tCheckout("wilayaLabel")}
              </dt>
              <dd className="mt-1">{wilayaName}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted">
                {tCheckout("communeLabel")}
              </dt>
              <dd className="mt-1">{order.commune}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-sm font-medium text-muted">
                {t("deliveryAddressHeading")}
              </dt>
              {/* The address is free text the customer typed: her line breaks
                  are part of the directions she gave the courier. */}
              <dd className="mt-1 leading-relaxed whitespace-pre-line">
                {order.address}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted">
                {t("totals.shipping")}
              </dt>
              <dd className="mt-1 font-medium">
                <Price centimes={order.shippingDzd} locale={locale} />
              </dd>
            </div>
          </dl>
        </section>
      )}

      {/* ---------- What was ordered ---------- */}
      <section
        aria-labelledby="order-items"
        className="mt-6 rounded-card border border-sand p-5 sm:p-6"
      >
        <h2
          id="order-items"
          className="text-xl font-semibold tracking-tight rtl:tracking-normal"
        >
          {t("itemsHeading")}
        </h2>
        {/* name_snapshot and unit_price_dzd are frozen at order time, so this
            list keeps showing what was actually sold even after the owner
            renames, reprices or deactivates the product. The Arabic snapshot is
            frozen the same way — never joined back to product.name_ar at render
            time, which would defeat the whole point of a snapshot — and falls
            back to the French one when a row has none. */}
        <ul className="mt-3 divide-y divide-sand">
          {order.items.map((item, index) => {
            const label =
              locale === "ar" && item.nameSnapshotAr !== null && item.nameSnapshotAr.length > 0
                ? item.nameSnapshotAr
                : item.nameSnapshot;
            return (
            <li
              key={`${index}-${label}`}
              className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3"
            >
              <div className="min-w-0">
                <p className="font-medium">{label}</p>
                <p className="text-sm text-muted">
                  {t("itemQuantity", { count: item.qty })}
                  {" · "}
                  <Price centimes={item.unitPriceDzd} locale={locale} />
                </p>
              </div>
              <p className="font-medium">
                <Price centimes={item.unitPriceDzd * item.qty} locale={locale} />
              </p>
            </li>
            );
          })}
        </ul>
      </section>

      {/* ---------- What she pays ---------- */}
      <section
        aria-labelledby="order-totals"
        className="mt-6 rounded-card border border-sand bg-cream-deep p-5 sm:p-6"
      >
        <h2
          id="order-totals"
          className="text-xl font-semibold tracking-tight rtl:tracking-normal"
        >
          {t("totalsHeading")}
        </h2>
        <dl className="mt-3 space-y-2">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-charcoal-soft">{t("totals.subtotal")}</dt>
            <dd>
              <Price centimes={order.subtotalDzd} locale={locale} />
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-charcoal-soft">{t("totals.shipping")}</dt>
            <dd>
              {isPickup ? (
                <span className="text-charcoal-soft">
                  {t("totals.pickupFree")}
                </span>
              ) : (
                <Price centimes={order.shippingDzd} locale={locale} />
              )}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 border-t border-sand pt-3 text-lg font-semibold">
            <dt>{t("totals.total")}</dt>
            <dd>
              <Price centimes={order.totalDzd} locale={locale} />
            </dd>
          </div>
        </dl>
        <p className="mt-4 text-sm leading-relaxed text-muted">
          {t("paymentNote")}
        </p>
      </section>

      {/* ---------- Who we call, and on which number ---------- */}
      <section
        aria-labelledby="order-customer"
        className="mt-6 rounded-card border border-sand p-5 sm:p-6"
      >
        <h2
          id="order-customer"
          className="text-xl font-semibold tracking-tight rtl:tracking-normal"
        >
          {tCheckout("review.contactHeading")}
        </h2>
        {order.status === "pending" ? (
          <p className="mt-3 leading-relaxed text-charcoal-soft">
            {t("nextStep")}
          </p>
        ) : null}
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-sm font-medium text-muted">
              {tCheckout("firstName")}
            </dt>
            <dd className="mt-1">{order.customerFirstName}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-muted">
              {tCheckout("phone")}
            </dt>
            {/* A phone number always reads left to right, /ar included. */}
            <dd className="mt-1">
              <bdi dir="ltr" className="tabular-nums">
                {formatDzPhone(order.customerPhone)}
              </bdi>
            </dd>
          </div>
        </dl>
      </section>

      {/* ---------- Keep this page ---------- */}
      <section
        aria-labelledby="order-contact"
        className="mt-6 rounded-card border border-sand p-5 sm:p-6"
      >
        <h2
          id="order-contact"
          className="text-xl font-semibold tracking-tight rtl:tracking-normal"
        >
          {t("contactHeading")}
        </h2>
        {/* Same rule as /boutique and the footer: no tel: link until the
            owner's number lands in src/lib/shop-info.ts. */}
        <ShopPhoneLine
          className="mt-3"
          label={tBoutique("phoneLabel")}
          value={SHOP.phone}
          kind="tel"
        />
        <p className="mt-4 leading-relaxed">{t("screenshotHint")}</p>
        <p className="mt-2 leading-relaxed text-charcoal-soft">
          {t("lookupHint")}
        </p>
        <Link
          href="/"
          className="tap mt-5 inline-flex items-center rounded-full border border-sand bg-cream px-5 font-medium transition-colors hover:bg-cream-deep"
        >
          {t("backToShop")}
        </Link>
      </section>
    </div>
  );
}
