"use client";

import { useTranslations } from "next-intl";
import { useCart } from "@/components/cart/cart-provider";
import { Link, usePathname } from "@/i18n/navigation";
import { BagIcon, HangerIcon, ShirtIcon, ShopIcon } from "./icons";
import { useNavSection, type Section } from "./nav-section";

/**
 * Navigation of the shop (ronde 5, Onglets; DESIGN.md, Components).
 *
 * On a phone a tab bar at the bottom with four tabs, each an icon and a short
 * label that is always visible; the chosen tab has a filled icon and a bold
 * label. From 768 px the same four links stand in the header and the bar is
 * gone (Material 3: no navigation bar on a desktop layout).
 *
 * The tab labels are shorter than the page titles ("Neuf", "Boutique"), so
 * that at 200 % text a label takes at most two lines and nothing is cut off.
 *
 * Not on /commander: no fixed bar in a form (ronde 4), it could cover a field
 * while the keyboard is open. On the home page no tab is chosen; BEH in the
 * header leads there.
 */

type Tab = { key: Section; href: string; Icon: typeof HangerIcon };

const TABS: Tab[] = [
  { key: "friperie", href: "/friperie", Icon: HangerIcon },
  { key: "pretAPorter", href: "/pret-a-porter", Icon: ShirtIcon },
  { key: "cart", href: "/panier", Icon: BagIcon },
  { key: "boutique", href: "/boutique", Icon: ShopIcon },
];

/** Paths without the tab bar. */
const NO_BAR = ["/commander"];

function useTabs() {
  const t = useTranslations("common.nav");
  const pathname = usePathname();
  const section = useNavSection();
  const { count, ready } = useCart();
  const showCount = ready && count > 0;

  const label: Record<Section, string> = {
    friperie: t("friperie"),
    pretAPorter: t("tabNeuf"),
    cart: t("cart"),
    boutique: t("tabBoutique"),
  };

  const tabs = TABS.map((tab) => {
    const current = pathname === tab.href || pathname.startsWith(`${tab.href}/`) || section === tab.key;
    const isCart = tab.key === "cart";
    return {
      ...tab,
      label: label[tab.key],
      current,
      // The count is in the name of the link; the badge only repeats it.
      ariaLabel: isCart ? (showCount ? t("cartCount", { count }) : undefined) : undefined,
      count: isCart && showCount ? count : 0,
    };
  });

  return { tabs, navLabel: t("menuLabel"), hidden: NO_BAR.includes(pathname) };
}

/** Count badge: Vert sapin, never red (plan, ronde 5). */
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

/** The four links in the header, from 768 px. */
export function HeaderTabs() {
  const { tabs, navLabel } = useTabs();
  return (
    <nav aria-label={navLabel} className="hidden md:block">
      <ul className="flex items-center gap-1">
        {tabs.map((tab) => (
          <li key={tab.key}>
            <Link
              href={tab.href}
              aria-current={tab.current ? "page" : undefined}
              aria-label={tab.ariaLabel}
              className={`tap inline-flex items-center gap-2 whitespace-nowrap rounded-control px-3 text-sm hover:bg-chaux-ombree ${
                tab.current ? "font-semibold text-encre" : "font-medium text-pierre hover:text-encre"
              }`}
            >
              <tab.Icon filled={tab.current} className="size-5 shrink-0" />
              {tab.label}
              {tab.count ? <Badge count={tab.count} /> : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * The tab bar on a phone. Rendered before <main> in the document, so the tab
 * order and a screen reader meet it right after the header, although it sits
 * at the bottom of the screen. The empty block after the page keeps the
 * footer clear of it; its height follows the bar (--bar-bottom, ScrollInsets).
 */
export function TabBar() {
  const { tabs, navLabel, hidden } = useTabs();
  if (hidden) return null;
  return (
    <nav
      aria-label={navLabel}
      data-bar="bottom"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-filet bg-chaux pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {tabs.map((tab) => (
          <li key={tab.key} className="min-w-0">
            <Link
              href={tab.href}
              aria-current={tab.current ? "page" : undefined}
              aria-label={tab.ariaLabel}
              className={`flex min-h-16 flex-col items-center justify-center gap-0.5 px-0.5 pb-1 pt-2 text-center text-xs leading-tight hover:bg-chaux-ombree ${
                tab.current ? "font-semibold text-encre" : "text-pierre"
              }`}
            >
              <span className="relative">
                <tab.Icon filled={tab.current} />
                {tab.count ? <Badge count={tab.count} className="absolute -end-3 -top-1.5" /> : null}
              </span>
              <span className="tab-label">{tab.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Room at the end of the page for the tab bar. Placed after the footer. */
export function TabBarRoom() {
  const { hidden } = useTabs();
  if (hidden) return null;
  return <div aria-hidden="true" className="tabbar-room md:hidden" />;
}
