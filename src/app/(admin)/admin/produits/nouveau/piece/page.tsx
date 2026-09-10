import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PieceForm } from "@/components/admin/products/piece-form";
import { AdminPage } from "@/components/admin/ui";
import { routing } from "@/i18n/routing";
import { requireAdmin } from "@/lib/admin/auth";

/**
 * /admin/produits/nouveau/piece — a new prêt-à-porter piece.
 *
 * The sibling of nouveau/lot, and a different form: brand, category and the
 * size × colour × stock editor. See nouveau/lot/page.tsx for why these are two
 * routes rather than one page with a switch.
 */
export const dynamic = "force-dynamic";

const LOCALE = routing.defaultLocale;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: LOCALE, namespace: "admin.products" });
  return {
    title: t("new.piece"),
    robots: { index: false, follow: false },
  };
}

export default async function NewPiecePage() {
  await requireAdmin();
  setRequestLocale(LOCALE);

  const t = await getTranslations({ locale: LOCALE, namespace: "admin.products" });

  return (
    <AdminPage title={t("new.piece")}>
      <PieceForm />
    </AdminPage>
  );
}
