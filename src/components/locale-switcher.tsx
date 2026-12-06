"use client";

import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";

export function LocaleSwitcher() {
  const t = useTranslations("localeSwitcher");
  const locale = useLocale();
  const router = useRouter();
  // Concrete pathname without the locale prefix (dynamic segments already
  // resolved, e.g. /p/robe-midi), so it can be re-prefixed for the target.
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const target: AppLocale = locale === "ar" ? "fr" : "ar";

  function switchLocale() {
    // Read the query string at click time: useSearchParams() would require a
    // Suspense boundary in the statically generated root layout.
    const search = typeof window === "undefined" ? "" : window.location.search;
    startTransition(() => {
      router.replace(pathname + search, { locale: target });
    });
  }

  return (
    <button
      type="button"
      onClick={switchLocale}
      disabled={isPending}
      title={t("label")}
      className="tap inline-flex items-center whitespace-nowrap rounded-full border border-ligne px-3 text-sm font-medium transition-colors hover:bg-chaux-ombree disabled:opacity-60 sm:px-4"
    >
      <span lang={target} dir={target === "ar" ? "rtl" : "ltr"}>
        {t("switchTo")}
      </span>
    </button>
  );
}
