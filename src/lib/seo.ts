import type { Metadata } from "next";
import { getPathname } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";

const OG_LOCALE: Record<AppLocale, string> = { fr: "fr_DZ", ar: "ar_DZ" };

/**
 * Per-page canonical URL, hreflang alternates and og:url.
 *
 * Next merges metadata per top-level key, so a root layout can only be right
 * for the index page; every page calls this from its own `generateMetadata`
 * with its locale-less `href` ("/", "/friperie", later "/p/[slug]").
 * `openGraph` is replaced whole by a page, hence type/locale are repeated
 * here; og:title / og:description inherit from the page title/description.
 */
export function buildAlternates(locale: AppLocale, href: string): Metadata {
  const canonical = getPathname({ locale, href });
  return {
    alternates: {
      canonical,
      languages: {
        fr: getPathname({ locale: "fr", href }),
        ar: getPathname({ locale: "ar", href }),
        "x-default": getPathname({ locale: routing.defaultLocale, href }),
      },
    },
    openGraph: {
      type: "website",
      locale: OG_LOCALE[locale],
      url: canonical,
    },
  };
}
