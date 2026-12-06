import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LotForm, type LotFormValues } from "@/components/admin/products/lot-form";
import { PieceForm, type PieceFormValues } from "@/components/admin/products/piece-form";
import { AdminPage } from "@/components/admin/ui";
import { routing } from "@/i18n/routing";
import { requireAdmin } from "@/lib/admin/auth";
import { getAdminProduct, type AdminProduct } from "@/lib/admin/products";

/**
 * /admin/produits/<id> — edit one product.
 *
 * ONE route, but never one form: it reads the row, looks at `kind`, and renders
 * the lot form or the piece form. She cannot reach the wrong one, and the server
 * actions refuse a mismatch anyway (`updateLot` on a piece is rejected before any
 * write) — so a hand-made request cannot give a lot a brand either.
 *
 * The slug is shown and never editable. It was generated from the first French
 * name the product ever had and customers hold links built from it; a renamed
 * slug would 404 a conversation on WhatsApp. See `updateLot` in
 * src/lib/admin/product-actions.ts.
 *
 * No `generateStaticParams`: nothing under /admin is prerendered, and
 * `next build` must succeed with no database.
 */
export const dynamic = "force-dynamic";

const LOCALE = routing.defaultLocale;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: LOCALE, namespace: "admin.products" });
  return {
    // "Modifier": the same word as the button she tapped, and no database read
    // for a browser tab — the product's own name is in the <h1>, where she is
    // actually looking.
    title: t("card.edit"),
    robots: { index: false, follow: false },
  };
}

/**
 * Centimes -> what she types in the price field, in DA.
 *
 * Prices are whole dinars: `priceSchema` accepts nothing else and the field
 * offers a numeric keypad with no decimal separator. The rounding therefore only
 * ever matters for a hypothetical legacy half-dinar row, and showing her a number
 * she can edit beats showing her one her keyboard cannot retype.
 */
function centimesToInput(centimes: number): string {
  return String(Math.round(centimes / 100));
}

function toLotValues(row: AdminProduct): LotFormValues {
  return {
    nameFr: row.nameFr,
    nameAr: row.nameAr,
    descriptionFr: row.descriptionFr ?? "",
    descriptionAr: row.descriptionAr ?? "",
    price: centimesToInput(row.priceDzd),
    // A lot row always has both (the CHECK guarantees it); the fallbacks exist
    // only so the types stay honest.
    weightKg: row.weightKg === null ? "" : String(row.weightKg),
    targetAudience: row.targetAudience ?? "femme",
    active: row.active,
    images: row.images.map((image) => image.url),
  };
}

function toPieceValues(row: AdminProduct): PieceFormValues {
  return {
    nameFr: row.nameFr,
    nameAr: row.nameAr,
    descriptionFr: row.descriptionFr ?? "",
    descriptionAr: row.descriptionAr ?? "",
    price: centimesToInput(row.priceDzd),
    brand: row.brand ?? "",
    category: row.category ?? "",
    active: row.active,
    variants: row.variants.map((variant) => ({
      // The id and the stock she is being shown travel with the line: the first
      // keeps a renamed size an UPDATE of the same row, the second lets the save
      // refuse to write a stock an order confirmation moved in the meantime.
      id: variant.id,
      size: variant.size,
      color: variant.color,
      stockQty: String(variant.stockQty),
      stockLoaded: variant.stockQty,
    })),
    images: row.images.map((image) => image.url),
  };
}

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  setRequestLocale(LOCALE);

  const { id } = await params;
  // The segment is data from the URL bar: anything that is not a plain positive
  // integer is a 404, never a database round trip.
  if (!/^\d{1,9}$/.test(id)) notFound();

  const row = await getAdminProduct(Number(id));
  if (!row) notFound();

  const t = await getTranslations({ locale: LOCALE, namespace: "admin.products" });

  return (
    <AdminPage title={row.nameFr}>
      <p className="text-sm text-pierre">
        {t(row.kind === "lot" ? "lot.heading" : "piece.heading")}
        {" · "}
        <span className="font-mono text-xs">/p/{row.slug}</span>
      </p>

      {row.kind === "lot" ? (
        <LotForm productId={row.id} initial={toLotValues(row)} />
      ) : (
        <PieceForm productId={row.id} initial={toPieceValues(row)} />
      )}
    </AdminPage>
  );
}
