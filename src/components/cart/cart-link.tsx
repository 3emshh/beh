"use client";

import { useTranslations } from "next-intl";
import { useCart } from "@/components/cart/cart-provider";
import { Link } from "@/i18n/navigation";

/**
 * Header link to the cart with a live item count.
 *
 * The count only exists after hydration, so before that the link is a plain
 * "Panier" with no badge: no "0" flash, and the server HTML and the first
 * client render are identical.
 */
export function CartLink() {
  const t = useTranslations("common.nav");
  const { count, ready } = useCart();
  const showCount = ready && count > 0;

  return (
    <Link
      href="/panier"
      aria-label={showCount ? t("cartCount", { count }) : t("cart")}
      className="tap inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-medium transition-colors hover:bg-chaux-ombree"
    >
      {/* Decorative: the accessible name comes from aria-label above. */}
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 24 24"
        className="size-5 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6 8h12l-1.2 10.2A2 2 0 0 1 14.8 20H9.2a2 2 0 0 1-2-1.8L6 8Z" />
        <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
      </svg>
      <span className="hidden sm:inline">{t("cart")}</span>
      {/* The badge repeats what the aria-label already says. */}
      {showCount ? (
        <span
          aria-hidden="true"
          className="inline-flex min-w-6 items-center justify-center rounded-full bg-feuille px-1.5 py-0.5 text-xs font-semibold text-chaux tabular-nums"
        >
          {count}
        </span>
      ) : null}
    </Link>
  );
}
