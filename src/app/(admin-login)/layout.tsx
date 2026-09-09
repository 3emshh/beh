import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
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

const latinSans = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-latin",
});

export const viewport: Viewport = {
  themeColor: "#faf6f0",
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
    <html lang="fr" dir="ltr" className={latinSans.variable}>
      <body className="min-h-dvh font-sans">
        <NextIntlClientProvider locale="fr">{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
