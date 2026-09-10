import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Arabic } from "next/font/google";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { CartProvider } from "@/components/cart/cart-provider";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ServiceWorkerRegistration } from "@/components/pwa/service-worker-registration";
import { getDirection, routing } from "@/i18n/routing";
import "@/app/globals.css";

// Fonts are fetched at build time and self-hosted: no runtime third-party request.
// Both classes go on <html>; globals.css picks the face per lang through
// --font-active (fr: Inter; ar: Noto Sans Arabic, then Inter for Latin bits).
// Every root layout (store now, admin in phase 4) must apply these two classes,
// otherwise globals.css falls back to the system sans stack.
// Inter is preloaded (used on both locales); Noto Sans Arabic is not, see below.
const latinSans = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-latin",
});

const arabicSans = Noto_Sans_Arabic({
  // "latin" too, so "BEH", digits and phone numbers share the Arabic face.
  subsets: ["arabic", "latin"],
  display: "swap",
  // Not preloaded: next/font would otherwise emit <link rel="preload"> for
  // every font file in this layout on every page, and only html[lang="ar"]
  // references --font-arabic, so French pages must not download ~214 KB of
  // Arabic font files. The @font-face rules are still emitted and the browser
  // fetches the files lazily on Arabic pages.
  preload: false,
  variable: "--font-arabic",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: "#faf6f0",
  width: "device-width",
  initialScale: 1,
};

// Canonical / hreflang / og:url are per page: see src/lib/seo.ts.
export async function generateMetadata({
  params,
}: Omit<Props, "children">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const t = await getTranslations({ locale, namespace: "metadata" });

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: t("title"),
      template: t("titleTemplate"),
    },
    description: t("description"),
    // `manifest: null` is not a no-op and not decoration: src/app/manifest.ts
    // is an app-router FILE CONVENTION, so Next injects <link rel="manifest">
    // into every document of the app by itself. Merely dropping the line from
    // this object leaves the tag exactly where it was; `null` is what actually
    // removes it, here and only here.
    //
    // Why remove it. The only manifest in the app describes the OWNER's admin
    // app (start_url "/admin"), and Chrome offers "Installer l'application"
    // from its own menu on any page that links an installable manifest. A
    // customer who accepted got a home-screen icon carrying the shop's name
    // that launched straight onto the admin password screen, standalone, with
    // no browser chrome and no link back to the shop.
    //
    // Nothing else regresses by dropping it. The apple-touch-icon below is
    // where iOS takes a home-screen bookmark's icon from — no manifest
    // involved — so a customer who adds the shop by hand still gets the right
    // icon, and (since this layout never declares appleWebApp.capable) still
    // gets a normal Safari tab, which is what a customer should have. The
    // service worker does not need a linked manifest either, so the storefront
    // keeps caching the app shell for repeat visits on mobile data.
    manifest: null,
    icons: {
      icon: [
        { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
    openGraph: {
      type: "website",
      locale: locale === "ar" ? "ar_DZ" : "fr_DZ",
      title: t("title"),
      description: t("description"),
    },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  setRequestLocale(locale);

  const dir = getDirection(locale);
  const t = await getTranslations({ locale, namespace: "common" });

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${latinSans.variable} ${arabicSans.variable}`}
    >
      <body className="flex min-h-dvh flex-col font-sans">
        {/* Registers /sw.js on the storefront too: the shop is read on
            Algerian mobile data, and caching the build-hashed assets under
            /_next/static/ is most of a repeat visit. Same worker, same
            allow-list - see the rule at the top of public/sw.js. */}
        <ServiceWorkerRegistration />
        <a
          href="#main"
          className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:top-2 focus-visible:start-2 focus-visible:z-50 focus-visible:rounded-md focus-visible:bg-cream focus-visible:px-4 focus-visible:py-2 focus-visible:text-charcoal focus-visible:shadow"
        >
          {t("actions.skipToContent")}
        </a>
        <NextIntlClientProvider>
          {/* Inside the intl provider: the cart UI (header badge, cart page)
              reads its labels from next-intl. The cart itself lives in
              localStorage, so this provider holds no server state. */}
          <CartProvider>
            <SiteHeader />
            <main id="main" tabIndex={-1} className="flex-1 outline-none">
              {children}
            </main>
            <SiteFooter />
          </CartProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
