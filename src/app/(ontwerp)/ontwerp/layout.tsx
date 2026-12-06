import type { Metadata, Viewport } from "next";
// Its own small stylesheet, NOT src/app/globals.css: the directions must be
// compared on neutral ground, without the current shop tokens leaking in.
import "./ontwerp.css";

/**
 * Root layout for the design pages (/ontwerp/...), the fourth root layout of
 * the app next to (store), (admin) and (admin-login).
 *
 * These pages exist only while a design round is open (docs/belvi-designdraaiboek.md,
 * section 2): versions side by side, chosen by Amine and the owner, then the page
 * goes away with a permanent redirect. They are never indexed, never linked from
 * the shop, and they load no shop data, no session and no translations.
 *
 * /ontwerp is excluded from the next-intl middleware (src/middleware.ts), so it
 * is not rewritten to /fr/ontwerp.
 */

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "Ontwerp BEH",
  robots: { index: false, follow: false, nocache: true },
  manifest: null,
};

export default function OntwerpLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nl" dir="ltr">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
