/**
 * /admin/chiffres — exactly five numbers, and one line under each saying what
 * the number counts. No chart, no sparkline, no date picker, no sixth figure:
 * the owner reads this on her phone between two customers.
 *
 * The arithmetic and the period boundaries live in src/lib/admin/stats.ts;
 * this file only formats. Money goes through formatDzd (integer centimes),
 * counts and percentages through next-intl's number formatter, so French
 * grouping and the % sign follow the same rules as the storefront.
 */
import type { Metadata } from "next";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { AdminPage, StatCard } from "@/components/admin/ui";
import { routing } from "@/i18n/routing";
import { requireAdmin } from "@/lib/admin/auth";
import { getAdminStats } from "@/lib/admin/stats";
import { formatDzd } from "@/lib/money";

/** Reads the database on every request: never prerendered, never cached. */
export const dynamic = "force-dynamic";

/** The admin is French-only by decision; it is not locale-prefixed. */
const LOCALE = routing.defaultLocale;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: LOCALE, namespace: "admin.numbers" });
  return {
    title: t("title"),
    // Nothing under /admin is ever indexed.
    robots: { index: false, follow: false },
  };
}

export default async function ChiffresPage() {
  // A layout is not a security boundary; every admin entry point re-checks.
  await requireAdmin();
  setRequestLocale(LOCALE);

  const t = await getTranslations({ locale: LOCALE, namespace: "admin.numbers" });
  const format = await getFormatter({ locale: LOCALE });
  const stats = await getAdminStats();

  const count = (value: number) => format.number(value);

  // Figure 1 is one figure with two horizons: today's count is the headline and
  // the week's count rides along in the caption, so the card count stays at
  // five. `caption.orders` covers both and states the week's start (Monday,
  // Africa/Algiers) — the other three weekly figures are read against it.
  const ordersCaption = `${t("ordersWeek")} : ${count(stats.ordersWeek)}. ${t("caption.orders")}`;

  const averageBasket =
    stats.averageBasketDzd === null ? t("noData") : formatDzd(stats.averageBasketDzd, LOCALE);
  const averageBasketCaption =
    stats.averageBasketDzd === null
      ? `${t("caption.averageBasket")} ${t("noDataHint")}`
      : t("caption.averageBasket");

  const hasSplit = stats.pickupOrders + stats.deliveryOrders > 0;
  const ratio = hasSplit
    ? t("ratioValue", { pickup: count(stats.pickupOrders), delivery: count(stats.deliveryOrders) })
    : t("noData");
  const ratioCaption = hasSplit
    ? t("caption.pickupDeliveryRatio")
    : `${t("caption.pickupDeliveryRatio")} ${t("noDataHint")}`;

  // null (nothing ever shipped) shows a dash, never "0 %" and never a division
  // by zero.
  const cancellation =
    stats.cancellationRate === null
      ? t("noData")
      : format.number(stats.cancellationRate, { style: "percent", maximumFractionDigits: 0 });
  // Its own hint, not `noDataHint`: this figure is all-time, so "pas encore de
  // donnée sur cette période" would name a period it does not have.
  const cancellationCaption =
    stats.cancellationRate === null
      ? `${t("caption.cancellationRate")} ${t("noShippedHint")}`
      : t("caption.cancellationRate");

  return (
    <AdminPage title={t("title")}>
      <p className="mb-4 text-sm text-muted">{t("intro")}</p>

      <div className="grid gap-3">
        <StatCard
          label={t("ordersToday")}
          value={count(stats.ordersToday)}
          caption={ordersCaption}
        />
        <StatCard
          label={t("revenueWeek")}
          value={formatDzd(stats.revenueWeekDzd, LOCALE)}
          caption={t("caption.revenueWeek")}
        />
        <StatCard
          label={t("averageBasket")}
          value={averageBasket}
          caption={averageBasketCaption}
        />
        <StatCard
          label={t("pickupDeliveryRatio")}
          value={ratio}
          caption={ratioCaption}
        />
        <StatCard
          label={t("cancellationRate")}
          value={cancellation}
          caption={cancellationCaption}
        />
      </div>
    </AdminPage>
  );
}
