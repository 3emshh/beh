import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { latinFont } from "@/fonts";
import "@/app/globals.css";

/**
 * Root layout for the sign-in screen only.
 *
 * A third root layout, and it exists to break a loop rather than to look
 * different: the admin shell in (admin)/admin/layout.tsx redirects any request
 * without a session to /admin/login, and a Next layout cannot know which path
 * it is currently rendering. Putting the login page in its own top-level group
 * keeps it outside that guard - the URL is still /admin/login (route groups do
 * not appear in the URL), it is simply not a descendant of the guarded layout.
 *
 * No nav, no sign-out, no session read: there is nothing to navigate to yet.
 */

export const viewport: Viewport = {
  themeColor: "#f3f8f8", // --color-chaux
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function AdminLoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  setRequestLocale(routing.defaultLocale);

  return (
    <html lang="fr" dir="ltr" className={latinFont.variable}>
      <body className="min-h-dvh font-sans">
        <NextIntlClientProvider locale="fr">{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
