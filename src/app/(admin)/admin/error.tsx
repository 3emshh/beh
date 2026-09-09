"use client";

/**
 * The admin error boundary.
 *
 * Two things really can throw on this side of the app, and both are ordinary:
 *
 *  - `requireAdmin()`, when the 30-day session has expired, AUTH_SECRET was
 *    rotated or the cookie was cleared. Every page starts with it, on purpose.
 *  - the database being unreachable while the board or the figures are rendered.
 *
 * Without a boundary either one shows her Next.js's "Application error" on her
 * phone, mid-phone-call. So: one French screen, a retry, and a way back to the
 * login page — the two things that actually fix it.
 *
 * Nothing from the thrown error is rendered: it can carry a query, a column
 * name or a customer's data, and she can do nothing with any of it. It is
 * already in the server log.
 *
 * It lives NEXT TO `layout.tsx`, not one segment up in the `(admin)` group. A
 * boundary wraps its own segment's children, so from the group it would have
 * replaced the admin root layout itself: no <html>, no <body>, no globals.css
 * and - fatally - no NextIntlClientProvider, so the `useTranslations` call below
 * threw while handling the error and Next fell back to its own blank 500. Here it
 * renders as the layout's children, with the header, the nav and French intact.
 *
 * The trade: a throw in the layout itself is caught by nothing, at either
 * location - that is Next's model. Add `src/app/global-error.tsx` (own <html>,
 * hardcoded French, no next-intl) if that case ever needs a screen.
 */
import Link from "next/link";
import { useTranslations } from "next-intl";

export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("admin");

  return (
    <div className="mx-auto w-full max-w-screen-sm px-4 py-10">
      <h1 className="text-xl font-semibold text-charcoal">{t("error.title")}</h1>
      <p className="mt-3 text-sm leading-relaxed text-charcoal-soft">{t("error.description")}</p>

      <div className="mt-6 flex flex-col gap-2">
        <button
          type="button"
          onClick={reset}
          className="tap inline-flex w-full items-center justify-center rounded-full bg-accent px-5 py-3 text-base font-semibold text-cream transition-colors hover:bg-accent-deep"
        >
          {t("common.retry")}
        </button>
        <Link
          href="/admin/login"
          className="tap inline-flex w-full items-center justify-center rounded-full border border-sand bg-cream px-5 py-3 text-base font-medium text-charcoal-soft transition-colors hover:bg-cream-deep"
        >
          {t("error.signIn")}
        </Link>
      </div>
    </div>
  );
}
