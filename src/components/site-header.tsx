import { getTranslations } from "next-intl/server";
import { BrandName } from "@/components/brand-name";
import { CartLink } from "@/components/cart/cart-link";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { Link } from "@/i18n/navigation";

export async function SiteHeader() {
  const t = await getTranslations("common");

  return (
    <header className="sticky top-0 z-10 border-b border-filet bg-chaux/95 backdrop-blur">
      {/* flex-wrap: on very narrow phones (< ~346px) or large font settings the
          nav + switcher group drops to a second line instead of overflowing. */}
      <div className="mx-auto flex w-full min-w-0 max-w-5xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3 sm:px-6">
        {/* The brand is never translated: it stays Latin on /ar, isolated by
            BrandName so the apostrophe keeps its place in the RTL line. */}
        <Link
          href="/"
          className="tap inline-flex shrink-0 items-center font-semibold tracking-tight rtl:tracking-normal"
        >
          <BrandName className="sm:hidden">{t("brandShort")}</BrandName>
          <BrandName className="hidden sm:inline">{t("brand")}</BrandName>
        </Link>

        <div className="ms-auto flex min-w-0 flex-wrap items-center justify-end gap-2 sm:gap-4">
          <nav aria-label={t("nav.menuLabel")}>
            <ul className="flex flex-wrap items-center justify-end gap-1 sm:gap-2">
              <li>
                <Link
                  href="/friperie"
                  className="tap inline-flex items-center whitespace-nowrap rounded-full px-3 text-sm font-medium transition-colors hover:bg-chaux-ombree"
                >
                  {t("nav.friperie")}
                </Link>
              </li>
              <li>
                <Link
                  href="/pret-a-porter"
                  className="tap inline-flex items-center whitespace-nowrap rounded-full px-3 text-sm font-medium transition-colors hover:bg-chaux-ombree"
                >
                  {t("nav.pretAPorter")}
                </Link>
              </li>
              <li>
                <Link
                  href="/boutique"
                  className="tap inline-flex items-center whitespace-nowrap rounded-full px-3 text-sm font-medium transition-colors hover:bg-chaux-ombree"
                >
                  {t("nav.boutique")}
                </Link>
              </li>
            </ul>
          </nav>
          {/* Locale switcher first, cart last: the cart is the action the
              visitor comes back to, so it sits at the inline end of the row in
              both directions. At 360px the cart shows its icon and badge only
              (the "Panier" label appears from sm). Three nav links plus the
              switcher and the cart do not fit one line on a narrow phone, so
              nothing here is shrink-0: the group wraps below the nav instead of
              pushing the document into a horizontal scroll. */}
          <div className="flex items-center gap-1 sm:gap-2">
            <LocaleSwitcher />
            <CartLink />
          </div>
        </div>
      </div>
    </header>
  );
}
