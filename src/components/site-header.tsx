import { getTranslations } from "next-intl/server";
import { BrandName } from "@/components/brand-name";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { Link } from "@/i18n/navigation";

export async function SiteHeader() {
  const t = await getTranslations("common");

  return (
    <header className="sticky top-0 z-10 border-b border-sand bg-cream/95 backdrop-blur">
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

        <div className="ms-auto flex min-w-0 items-center gap-2 sm:gap-4">
          <nav aria-label={t("nav.menuLabel")}>
            <ul className="flex items-center gap-1 sm:gap-2">
              <li>
                <Link
                  href="/friperie"
                  className="tap inline-flex items-center whitespace-nowrap rounded-full px-3 text-sm font-medium transition-colors hover:bg-cream-deep"
                >
                  {t("nav.friperie")}
                </Link>
              </li>
              <li>
                <Link
                  href="/pret-a-porter"
                  className="tap inline-flex items-center whitespace-nowrap rounded-full px-3 text-sm font-medium transition-colors hover:bg-cream-deep"
                >
                  {t("nav.pretAPorter")}
                </Link>
              </li>
            </ul>
          </nav>
          <div className="shrink-0">
            <LocaleSwitcher />
          </div>
        </div>
      </div>
    </header>
  );
}
