import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { isAdminConfigured, isSignedIn } from "@/lib/admin/auth";
import { routing } from "@/i18n/routing";
import { LoginForm } from "./login-form";

/**
 * /admin/login. It lives in the (admin-login) route group rather than under
 * (admin)/admin/ for one reason: the admin shell redirects every session-less
 * request to this URL, and a layout cannot know which path it is rendering. If
 * this page were a child of that layout, the redirect would send it to itself
 * forever. A sibling root group gives it its own document and no guard.
 */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Connexion - Administration BEH",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage() {
  setRequestLocale(routing.defaultLocale);

  const configured = await isAdminConfigured();
  // Already signed in: nothing to do here. Sending her on rather than showing a
  // second login form is the difference between "it works" and "it is broken".
  if (configured && (await isSignedIn())) redirect("/admin");

  const t = await getTranslations("admin.login");

  return (
    <main className="mx-auto w-full max-w-sm px-4 py-12">
      <h1 className="text-2xl font-semibold tracking-tight text-charcoal">{t("title")}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">{t("intro")}</p>

      {configured ? (
        <LoginForm />
      ) : (
        <p className="mt-6 rounded-card border border-sand bg-cream-deep/60 px-4 py-4 text-sm leading-relaxed text-charcoal-soft">
          {t("notConfigured")}
        </p>
      )}
    </main>
  );
}
