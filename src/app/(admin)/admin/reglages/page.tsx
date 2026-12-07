import type { Metadata } from "next";
// next/link, NOT @/i18n/navigation: /admin is not locale-prefixed.
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { SignOutButton } from "@/components/admin/sign-out-button";
import { AdminPage } from "@/components/admin/ui";
import { InstallApp } from "@/components/pwa/install-app";
import { PushNotifications } from "@/components/pwa/push-notifications";
import { buttonClass } from "@/components/ui/controls";
import { requireAdmin } from "@/lib/admin/auth";
import { logMissingVapidOnce, readVapidPublicKey } from "@/lib/push/config";

/**
 * Réglages (ronde 6, Comptoir): everything that is not the daily work, behind
 * her initial instead of above the orders. Notifications first, because that
 * is what she comes here for; then installing, the shop, signing out.
 *
 * The VAPID public key is read HERE, at request time, and handed down: a
 * NEXT_PUBLIC_ variable read in the client would have been inlined by
 * `next build`, and adding the keys later would need a rebuild.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.settings");
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function SettingsPage() {
  await requireAdmin();

  const [t, tNav] = await Promise.all([getTranslations("admin.settings"), getTranslations("admin.nav")]);
  const vapidPublicKey = readVapidPublicKey();
  if (!vapidPublicKey) logMissingVapidOnce();

  return (
    <AdminPage title={t("title")}>
      <PushNotifications vapidPublicKey={vapidPublicKey} />

      <InstallApp heading={t("application")} />

      <section aria-labelledby="titre-boutique" className="border-t border-filet py-5">
        <h2 id="titre-boutique" className="text-lg font-semibold text-encre">
          {t("shop")}
        </h2>
        <Link href="/fr" className={`${buttonClass("secondary")} mt-3`}>
          {tNav("backToShop")}
        </Link>
      </section>

      <section aria-labelledby="titre-compte" className="border-t border-filet py-5">
        <h2 id="titre-compte" className="text-lg font-semibold text-encre">
          {t("account")}
        </h2>
        <div className="mt-3">
          <SignOutButton />
        </div>
      </section>
    </AdminPage>
  );
}
