import type { Metadata } from "next";
// next/link, NOT @/i18n/navigation: /admin is not locale-prefixed.
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { OrderCard } from "@/components/admin/orders/order-card";
import { StatusFilters } from "@/components/admin/orders/status-filters";
import { AdminPage } from "@/components/admin/ui";
import { InstallHint } from "@/components/pwa/install-hint";
import { PushNotifications } from "@/components/pwa/push-notifications";
import { ORDER_STATUSES, type OrderStatus } from "@/db/enums";
import { requireAdmin } from "@/lib/admin/auth";
import {
  countByStatus,
  listOrders,
  parseStatusFilter,
  pendingVariantConflictsFor,
} from "@/lib/admin/orders";
import { readVapidPublicKey } from "@/lib/push/config";

/**
 * The orders board — the screen the owner lives on.
 *
 * Dynamic on every request: it reads the database, and a cached board would show
 * her a "pending" order she confirmed two minutes ago. `force-dynamic` is also
 * what keeps `next build` working with no PostgreSQL running.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.orders");
  return {
    title: t("title"),
    // Nothing under /admin may ever be indexed. The login page says the same.
    robots: { index: false, follow: false },
  };
}

/** First value of a search param: `?statut=a&statut=b` must not become an array. */
function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Same shape as the generator. A param is whatever someone typed in the bar. */
function orderNumberParam(value: string | undefined): string | null {
  return value !== undefined && /^BEH-\d{4}-\d{4,6}$/.test(value) ? value : null;
}

function statusParam(value: string | undefined): OrderStatus | null {
  return value !== undefined && (ORDER_STATUSES as readonly string[]).includes(value)
    ? (value as OrderStatus)
    : null;
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // The layout guards too, but a page that renders names, phone numbers and home
  // addresses must not depend on a layout for that: a layout is a rendering
  // concern, not a security boundary.
  await requireAdmin();

  const params = await searchParams;
  const filter = parseStatusFilter(firstParam(params.statut));
  // `?ouvert=BEH-2026-0007` pre-opens one card, so a reload (or a link she sends
  // herself) comes back to the order she was working on.
  const openOrderNumber = firstParam(params.ouvert) ?? null;
  // `?fait=BEH-2026-0007&faitStatut=confirmed` is the confirmation of a status
  // change she just made. It has to live HERE and not in the card: the card
  // leaves the filter the moment its status changes (the board defaults to
  // "en attente"), and a message rendered inside it would unmount before she
  // could read it. On the page it also survives a reload.
  const doneOrderNumber = orderNumberParam(firstParam(params.fait));
  const doneStatus = statusParam(firstParam(params.faitStatut));

  const t = await getTranslations("admin.orders");

  // Two queries, then one more for the conflicts: constant, whatever the number
  // of cards. See src/lib/admin/orders.ts.
  const [orders, counts] = await Promise.all([listOrders({ status: filter }), countByStatus()]);
  const conflicts = await pendingVariantConflictsFor(orders);

  // ONE clock for the whole page, so two cards received in the same minute never
  // disagree about how long ago that was. Formatted in Africa/Algiers by the
  // next-intl request config.
  const now = new Date();

  return (
    <>
      {/* Both PWA cards live HERE, on the board, and not in the admin layout:
          in the layout they pushed the form below the fold on "Nouvelle
          pièce", a screen that is not about installing anything. Install
          first, then push — on iPhone the notification permission does not
          exist until the app is on the home screen, which is exactly what the
          install card says.

          The VAPID public key is read HERE, at request time, and handed down:
          a NEXT_PUBLIC_ variable read in the client would have been inlined by
          `next build` and adding the keys later would need a rebuild. */}
      <InstallHint />
      <PushNotifications vapidPublicKey={readVapidPublicKey()} />

      <AdminPage title={t("title")}>
        {doneOrderNumber ? (
          <p
            role="status"
            aria-live="polite"
            className="rounded-2xl bg-accent-soft px-3 py-2 text-sm font-medium text-charcoal-soft"
          >
            {t("transition.success", { number: doneOrderNumber })}
            {doneStatus ? (
              <>
                {" "}
                {/* Follow the order into its new filter, if she wants to. Never
                    automatic: the filter is hers, and bookmarkable. */}
                <Link
                  href={`/admin?statut=${doneStatus}&ouvert=${doneOrderNumber}`}
                  className="underline decoration-accent-deep underline-offset-4"
                >
                  {t("transition.follow")}
                </Link>
              </>
            ) : null}
          </p>
        ) : null}

        <StatusFilters active={filter} counts={counts} />

        {/* The count is the REAL total for this filter, which can exceed the 200
            cards the page renders. Hidden at zero: the empty state below already
            says "Aucune commande" and saying it twice reads like a bug. */}
        {counts[filter] > 0 ? (
          <p className="mt-3 text-sm text-muted">{t("count", { count: counts[filter] })}</p>
        ) : null}

        {orders.length === 0 ? (
          <div className="mt-4 rounded-card bg-cream-deep/60 p-4">
            <h2 className="text-base font-semibold">{t("empty.title")}</h2>
            <p className="mt-1 text-sm text-charcoal-soft">{t("empty.description")}</p>
          </div>
        ) : (
          <ul className="mt-4 flex flex-col gap-4">
            {orders.map((order) => (
              <li key={order.id}>
                <OrderCard
                  order={order}
                  conflicts={conflicts.get(order.id)}
                  open={order.orderNumber === openOrderNumber}
                  now={now}
                />
              </li>
            ))}
          </ul>
        )}
      </AdminPage>
    </>
  );
}
