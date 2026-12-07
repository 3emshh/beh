"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { InitialMark, SETTINGS_PATH } from "@/components/admin/initial";
import { ClientsIcon, NumbersIcon, OrdersIcon, ProductsIcon } from "@/components/admin/nav-icons";

/**
 * The navigation of the dashboard (ronde 6, Comptoir): a tab bar at the bottom
 * on a phone, a sidebar from 1024 px. Four sections, the same in both.
 * Réglages is not a tab: it sits behind her initial, at the top of each main
 * screen on a phone and at the foot of the sidebar on a computer.
 *
 * `next/link` and `usePathname` from `next/navigation`, NOT the locale-aware
 * ones from `@/i18n/navigation`: /admin is not locale-prefixed. It is French by
 * decision (one user, one language), so a locale-aware Link would rewrite
 * /admin into /fr/admin and 404.
 */

const ITEMS = [
  { href: "/admin", key: "orders", exact: true, Icon: OrdersIcon },
  { href: "/admin/leads", key: "leads", exact: false, Icon: ClientsIcon },
  { href: "/admin/produits", key: "products", exact: false, Icon: ProductsIcon },
  { href: "/admin/chiffres", key: "numbers", exact: false, Icon: NumbersIcon },
] as const;

function useItems(pending: number) {
  const t = useTranslations("admin.nav");
  const pathname = usePathname();
  return {
    navLabel: t("menuLabel"),
    settingsLabel: t("settings"),
    settingsCurrent: pathname === SETTINGS_PATH,
    items: ITEMS.map((item) => ({
      ...item,
      label: t(item.key),
      current: item.exact
        ? pathname === item.href
        : pathname === item.href || pathname.startsWith(`${item.href}/`),
      // Orders waiting for her call. The number is in the name of the link too.
      count: item.key === "orders" && pending > 0 ? pending : null,
      ariaLabel: item.key === "orders" && pending > 0 ? t("ordersPending", { count: pending }) : undefined,
    })),
  };
}

/** Count badge: Vert sapin, never red (as the cart in the shop, ronde 5). */
function Badge({ count, className = "" }: { count: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex min-w-5 items-center justify-center rounded-full bg-feuille px-1 text-xs font-semibold leading-5 text-chaux tabular-nums ${className}`}
    >
      {count}
    </span>
  );
}

/**
 * The tab bar on a phone, hidden from 1024 px. No tab is chosen on Réglages.
 * Columns as wide as their word, not four equal ones: at 200 % text
 * "Commandes" then keeps to two lines (equal columns gave three, ronde 6).
 */
export function AdminTabBar({ pending }: { pending: number }) {
  const { items, navLabel } = useItems(pending);
  return (
    <nav
      aria-label={navLabel}
      // ScrollInsets and `npm run verify:header` read this: the browser keeps
      // a focused field clear of the bar.
      data-bar="bottom"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-filet bg-chaux pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg">
        {items.map((item) => (
          <li key={item.href} className="min-w-0 flex-auto">
            <Link
              href={item.href}
              aria-current={item.current ? "page" : undefined}
              aria-label={item.ariaLabel}
              className={`flex min-h-16 flex-col items-center justify-center gap-0.5 px-0.5 pb-1 pt-2 text-center text-xs leading-tight hover:bg-chaux-ombree ${
                item.current ? "font-semibold text-encre" : "text-pierre"
              }`}
            >
              <span className="relative">
                <item.Icon filled={item.current} />
                {item.count ? <Badge count={item.count} className="absolute -end-3 -top-1.5" /> : null}
              </span>
              <span className="tab-label">{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Room at the end of each screen for the tab bar; its height follows the bar. */
export function AdminTabBarRoom() {
  return <div aria-hidden="true" className="tabbar-room box-content pt-4 lg:hidden" />;
}

/** From 1024 px: a sidebar of 256 px, as in Linear, with Réglages at the foot. */
export function AdminSidebar({ pending, initial }: { pending: number; initial: string }) {
  const t = useTranslations("admin.nav");
  const { items, navLabel, settingsLabel, settingsCurrent } = useItems(pending);
  const row = (current: boolean, pad = "px-3") =>
    `flex min-h-12 w-full items-center gap-3 rounded-control ${pad} text-start hover:bg-chaux-ombree ${
      current ? "bg-chaux-ombree font-semibold text-encre" : "font-medium text-encre"
    }`;
  return (
    <aside className="hidden shrink-0 border-e border-filet bg-chaux lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:flex-col">
      <p className="px-6 pb-2 pt-6 font-semibold">{t("appName")}</p>
      <nav aria-label={navLabel} className="flex-1 overflow-y-auto px-3">
        <ul className="space-y-1">
          {items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={item.current ? "page" : undefined}
                aria-label={item.ariaLabel}
                className={row(item.current)}
              >
                <item.Icon filled={item.current} />
                {item.label}
                {item.count ? <Badge count={item.count} className="ms-auto" /> : null}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="border-t border-filet p-3">
        <Link
          href={SETTINGS_PATH}
          aria-current={settingsCurrent ? "page" : undefined}
          className={row(settingsCurrent, "px-2")}
        >
          <InitialMark initial={initial} className="size-9" />
          {settingsLabel}
        </Link>
      </div>
    </aside>
  );
}
