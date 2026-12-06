import { getTranslations } from "next-intl/server";
import { BrandName } from "@/components/brand-name";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { HeaderTabs } from "@/components/nav/tab-bar";
import { Link } from "@/i18n/navigation";

/**
 * Header of the shop (ronde 5, Onglets): the brand, which leads home, and the
 * language switch. Not sticky: on a phone the navigation is the tab bar at the
 * bottom (src/components/nav/tab-bar.tsx), so nothing at the top covers a
 * heading after a jump or a focus move. From 768 px the four tabs stand here.
 * No blur behind it: CLAUDE.md, no blur on content on a phone.
 */
export async function SiteHeader() {
  const t = await getTranslations("common");

  return (
    <header className="border-b border-filet bg-chaux">
      <div className="mx-auto flex min-h-14 w-full min-w-0 max-w-5xl items-center justify-between gap-3 px-3 sm:px-5">
        {/* The brand is never translated: it stays Latin on /ar, isolated by
            BrandName so the apostrophe keeps its place in the RTL line. */}
        <Link
          href="/"
          className="tap inline-flex shrink-0 items-center px-1 text-lg font-semibold tracking-tight rtl:tracking-normal"
        >
          <BrandName className="sm:hidden">{t("brandShort")}</BrandName>
          <BrandName className="hidden sm:inline">{t("brand")}</BrandName>
        </Link>
        <HeaderTabs />
        <LocaleSwitcher />
      </div>
    </header>
  );
}
