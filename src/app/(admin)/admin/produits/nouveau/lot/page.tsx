import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LotForm } from "@/components/admin/products/lot-form";
import { AdminPage } from "@/components/admin/ui";
import { routing } from "@/i18n/routing";
import { requireAdmin } from "@/lib/admin/auth";

/**
 * /admin/produits/nouveau/lot — a new friperie lot.
 *
 * Its own ROUTE, not a tab of a shared form: the two kinds of product have
 * nothing in common past a name and a price, and a single "nouveau produit" page
 * with a kind selector is how a lot ends up with a size. The URL she bookmarks
 * says which one she is adding.
 */
export const dynamic = "force-dynamic";

const LOCALE = routing.defaultLocale;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: LOCALE, namespace: "admin.products" });
  return {
    title: t("new.lot"),
    robots: { index: false, follow: false },
  };
}

export default async function NewLotPage() {
  // A layout is not a security boundary; every admin entry point re-checks.
  await requireAdmin();
  setRequestLocale(LOCALE);

  const t = await getTranslations({ locale: LOCALE, namespace: "admin.products" });

  return (
    <AdminPage title={t("new.lot")}>
      <LotForm />
    </AdminPage>
  );
}
