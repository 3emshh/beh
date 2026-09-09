"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

/**
 * The admin's only navigation: a fixed bottom bar, four sections, thumb-sized.
 *
 * Bottom and not top because the owner runs the whole shop from her phone with
 * one hand - the bottom edge is where her thumb already is, and the top of the
 * screen is where the browser chrome lives.
 *
 * `next/link` and `usePathname` from `next/navigation`, NOT the locale-aware
 * ones from `@/i18n/navigation`: /admin is not locale-prefixed. It is French by
 * decision (one user, one language), so a locale-aware Link would rewrite
 * /admin into /fr/admin and 404.
 *
 * /admin/leads (Clientes) and /admin/produits (Produits) are built in phase 4B.
 * They are listed anyway: hiding them would make the admin look finished when
 * it is not, and the owner already knows those two screens are coming.
 */

const ITEMS = [
  { href: "/admin", key: "orders", exact: true },
  { href: "/admin/leads", key: "leads", exact: false },
  { href: "/admin/produits", key: "products", exact: false },
  { href: "/admin/chiffres", key: "numbers", exact: false },
] as const;

function Icon({ name }: { name: (typeof ITEMS)[number]["key"] }) {
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (name) {
    case "orders":
      return (
        <svg {...common}>
          <path d="M4 7h16v13H4z" />
          <path d="M9 7V4h6v3" />
          <path d="M8 12h8" />
        </svg>
      );
    case "leads":
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 20c0-3.6 3.1-5.5 7-5.5s7 1.9 7 5.5" />
        </svg>
      );
    case "products":
      return (
        <svg {...common}>
          <path d="M9 4 5 6l1.5 4L9 9v11h6V9l2.5 1L19 6l-4-2" />
        </svg>
      );
    case "numbers":
      return (
        <svg {...common}>
          <path d="M5 19V11" />
          <path d="M12 19V5" />
          <path d="M19 19v-6" />
        </svg>
      );
  }
}

export function AdminNav() {
  const t = useTranslations("admin.nav");
  const pathname = usePathname();

  return (
    <nav
      aria-label={t("menuLabel")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-sand bg-cream/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className="mx-auto flex max-w-screen-sm">
        {ITEMS.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`tap flex flex-col items-center justify-center gap-1 px-1 py-2 text-[0.7rem] font-medium leading-tight ${
                  active ? "text-accent-deep" : "text-muted"
                }`}
              >
                <Icon name={item.key} />
                <span>{t(item.key)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
