import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Arabic } from "next/font/google";
import Link from "next/link";
import { redirect } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AdminNav } from "@/components/admin/admin-nav";
import { SignOutButton } from "@/components/admin/sign-out-button";
import { ServiceWorkerRegistration } from "@/components/pwa/service-worker-registration";
import { getAdminSession, isAdminConfigured } from "@/lib/admin/auth";
import { routing } from "@/i18n/routing";
import "@/app/globals.css";

/**
 * The admin shell, and the SECOND root layout of the app: it renders its own
 * <html> and <body> because /admin is not under (store)/[locale]. There is no
 * app/layout.tsx, so each top-level route group brings its own document.
 *
 * French only, by decision. One user, one language: a language switcher in the
 * admin would be a setting she can break, in exchange for nothing. /admin is
 * therefore NOT locale-prefixed - which is why `src/i18n/request.ts` falls back
 * to the default locale for routes outside [locale], and why everything in here
 * uses `next/link`, never `@/i18n/navigation`.
 *
 * Guarding: this layout redirects to /admin/login without a session. That keeps
 * the owner out of a broken screen; it is NOT the security boundary. Server
 * actions are reachable without ever rendering a layout, so each one starts
 * with `requireAdmin()` (see src/lib/admin/auth.ts). /admin/login itself lives
 * in the sibling (admin-login) group precisely so this redirect cannot loop.
 */

// Same two next/font instances as the storefront root layout, so globals.css
// can resolve --font-latin (French) here too. Without them the admin silently
// falls back to the system sans stack and looks like a different product.
const latinSans = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-latin",
});

const arabicSans = Noto_Sans_Arabic({
  subsets: ["arabic", "latin"],
  preload: false,
  variable: "--font-arabic",
});

// Every admin route reads the database or the session cookie. Declared on the
// layout so it covers the whole subtree: `next build` must succeed with no
// database and no admin variables, which means nothing here is prerendered.
export const dynamic = "force-dynamic";

export const viewport: Viewport = {
  themeColor: "#faf6f0",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "Administration BEH",
  // The admin is the owner's back office: never in an index, never followed.
  robots: { index: false, follow: false },
  // The PWA. This is the document she installs from: the manifest link is what
  // makes Chrome offer the install. iOS reads only part of the manifest and
  // takes the home-screen icon and the standalone flag from the link and meta
  // tags below, so both are declared.
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: { capable: true, title: "BEH", statusBarStyle: "default" },
  // `appleWebApp.capable` makes Next emit the standardised
  // <meta name="mobile-web-app-capable">, and nothing else. iOS before 17 only
  // reads the apple-prefixed spelling, and without it "Sur l'écran d'accueil"
  // produces a bookmark that opens inside Safari - no standalone window, and
  // no web push, which is precisely what the install hint promises her.
  other: { "apple-mobile-web-app-capable": "yes" },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  setRequestLocale(routing.defaultLocale);

  const configured = await isAdminConfigured();
  const session = configured ? await getAdminSession() : null;

  if (configured && !session?.user) redirect("/admin/login");

  const t = await getTranslations("admin");

  return (
    <html
      lang="fr"
      dir="ltr"
      className={`${latinSans.variable} ${arabicSans.variable}`}
    >
      <body className="min-h-dvh font-sans">
        {/* Registers /sw.js. Renders nothing; public/sw.js says exactly what is
            allowed on the device (the app shell, and nothing else). */}
        <ServiceWorkerRegistration />
        <NextIntlClientProvider locale="fr">
          {configured ? (
            <>
              <header className="border-b border-sand bg-cream-deep/50">
                <div className="mx-auto flex max-w-screen-sm items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-charcoal">
                      {t("nav.appName")}
                    </p>
                    <Link
                      href="/fr"
                      className="text-xs font-medium text-accent-deep underline decoration-accent-soft underline-offset-4"
                    >
                      {t("nav.backToShop")}
                    </Link>
                  </div>
                  <SignOutButton />
                </div>
              </header>

              {/* pb-24 keeps the last card clear of the fixed bottom nav. */}
              <main className="pb-24">{children}</main>

              <AdminNav />
            </>
          ) : (
            /* No AUTH_SECRET / ADMIN_USERNAME / ADMIN_PASSWORD_HASH: say so in
               French instead of throwing. A storefront-only deployment is a
               legitimate state, and the fix is one command. */
            <main className="mx-auto max-w-screen-sm px-4 py-10">
              <h1 className="text-xl font-semibold text-charcoal">{t("login.title")}</h1>
              <p className="mt-4 rounded-card border border-sand bg-cream-deep/60 px-4 py-4 text-sm leading-relaxed text-charcoal-soft">
                {t("login.notConfigured")}
              </p>
            </main>
          )}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
