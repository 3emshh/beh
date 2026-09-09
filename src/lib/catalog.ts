/**
 * Catalogue queries (listing pages + product detail).
 *
 * SERVER ONLY: this module imports src/db, which opens TCP connections and
 * reads DATABASE_URL. Never import it from a client component.
 *
 * Every exported function returns PLAIN serialisable objects (no Drizzle row
 * proxies, no Date) so a result can be handed straight to a client component
 * as props.
 *
 * Filtering always happens in SQL: the size filter is an EXISTS subquery on
 * `variant`, never a fetch-everything-then-filter-in-JS pass. Values coming
 * from the URL are passed as Drizzle parameters, never concatenated into SQL.
 */
import { and, asc, desc, eq, exists, inArray, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import type { ProductKind, TargetAudience } from "@/db/enums";
import { product, productImage, variant } from "@/db/schema";

// ---------------------------------------------------------------------------
// Returned shapes
// ---------------------------------------------------------------------------

export interface CatalogImage {
  url: string;
  altFr: string | null;
  altAr: string | null;
}

interface CatalogProductBase {
  id: number;
  slug: string;
  nameFr: string;
  nameAr: string;
  priceDzd: number;
  image: CatalogImage | null;
}

export interface LotListItem extends CatalogProductBase {
  weightKg: number;
  targetAudience: TargetAudience;
}

export interface PieceListItem extends CatalogProductBase {
  brand: string | null;
  category: string | null;
  /** True when at least one variant still has stock. */
  hasStock: boolean;
  /** Distinct sizes offered, already sorted (S, M, L, XL, 36, 38, unique). */
  sizes: string[];
}

export interface PieceFilters {
  category?: string;
  size?: string;
}

export interface PieceFacets {
  categories: string[];
  sizes: string[];
}

export interface CatalogVariant {
  id: number;
  size: string;
  color: string;
  stockQty: number;
}

export interface ProductDetail {
  id: number;
  slug: string;
  kind: ProductKind;
  nameFr: string;
  nameAr: string;
  descriptionFr: string | null;
  descriptionAr: string | null;
  priceDzd: number;
  /** kind = "lot" only. */
  weightKg: number | null;
  targetAudience: TargetAudience | null;
  /** kind = "piece" only. */
  brand: string | null;
  category: string | null;
  images: CatalogImage[];
  variants: CatalogVariant[];
}

// ---------------------------------------------------------------------------
// Sorting helpers
// ---------------------------------------------------------------------------

/**
 * Clothing sizes never sort alphabetically: "L, M, S, XL" reads as nonsense
 * and "10" would come before "8". Rank: letter sizes in wearing order first,
 * then numeric sizes ascending, then anything unknown, with the
 * one-size-fits-all bucket last because it only concerns accessories.
 */
const LETTER_SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"];

function sizeRank(size: string): [group: number, value: number, text: string] {
  const normalised = size.trim().toUpperCase();
  if (normalised === "UNIQUE") return [4, 0, normalised];

  const letterIndex = LETTER_SIZES.indexOf(normalised);
  if (letterIndex !== -1) return [1, letterIndex, normalised];

  const numeric = Number(normalised.replace(",", "."));
  if (normalised !== "" && Number.isFinite(numeric)) return [2, numeric, normalised];

  return [3, 0, normalised];
}

/** Comparator for clothing sizes; see sizeRank. */
export function compareSizes(a: string, b: string): number {
  const [groupA, valueA, textA] = sizeRank(a);
  const [groupB, valueB, textB] = sizeRank(b);
  if (groupA !== groupB) return groupA - groupB;
  if (valueA !== valueB) return valueA - valueB;
  return textA.localeCompare(textB);
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Cover image (lowest position) of each of the given products, in ONE query.
 * `id` breaks ties so two images sharing a position keep a stable order.
 */
async function firstImageByProduct(productIds: number[]): Promise<Map<number, CatalogImage>> {
  const byProduct = new Map<number, CatalogImage>();
  if (productIds.length === 0) return byProduct;

  const rows = await db
    .select({
      productId: productImage.productId,
      url: productImage.url,
      altFr: productImage.altFr,
      altAr: productImage.altAr,
    })
    .from(productImage)
    .where(inArray(productImage.productId, productIds))
    .orderBy(asc(productImage.productId), asc(productImage.position), asc(productImage.id));

  for (const row of rows) {
    if (!byProduct.has(row.productId)) {
      byProduct.set(row.productId, { url: row.url, altFr: row.altFr, altAr: row.altAr });
    }
  }
  return byProduct;
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

/** Active friperie lots, lightest and cheapest first, each with its cover image. */
export async function listLots(): Promise<LotListItem[]> {
  const rows = await db
    .select({
      id: product.id,
      slug: product.slug,
      nameFr: product.nameFr,
      nameAr: product.nameAr,
      priceDzd: product.priceDzd,
      weightKg: product.weightKg,
      targetAudience: product.targetAudience,
    })
    .from(product)
    .where(and(eq(product.kind, "lot"), eq(product.active, true)))
    .orderBy(asc(product.weightKg), asc(product.priceDzd), asc(product.id));

  const images = await firstImageByProduct(rows.map((row) => row.id));

  // weight_kg and target_audience are guaranteed non-null for a lot by
  // product_lot_fields_check, so the fallbacks below are unreachable: they
  // only exist to keep the returned type free of nulls.
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    nameFr: row.nameFr,
    nameAr: row.nameAr,
    priceDzd: row.priceDzd,
    weightKg: row.weightKg ?? 0,
    targetAudience: row.targetAudience ?? "mixte",
    image: images.get(row.id) ?? null,
  }));
}

/**
 * "This product has at least one variant in that size", as an EXISTS subquery
 * correlated on product.id. Shared by listPieces and listPieceFacets so the
 * list and the chips that filter it can never drift apart.
 */
function sizeExists(size: string) {
  return exists(
    db
      .select({ one: sql`1` })
      .from(variant)
      .where(and(eq(variant.productId, product.id), eq(variant.size, size))),
  );
}

/**
 * Active pieces, newest first, optionally filtered by category and/or size.
 *
 * The size filter is an EXISTS subquery so a piece appears once whatever its
 * number of matching variants; an unknown category or size simply matches
 * nothing and the page renders its empty state.
 */
export async function listPieces(filters: PieceFilters = {}): Promise<PieceListItem[]> {
  const conditions = [eq(product.kind, "piece"), eq(product.active, true)];

  if (filters.category) {
    conditions.push(eq(product.category, filters.category));
  }
  if (filters.size) {
    conditions.push(sizeExists(filters.size));
  }

  const rows = await db
    .select({
      id: product.id,
      slug: product.slug,
      nameFr: product.nameFr,
      nameAr: product.nameAr,
      priceDzd: product.priceDzd,
      brand: product.brand,
      category: product.category,
    })
    .from(product)
    .where(and(...conditions))
    .orderBy(desc(product.createdAt), asc(product.id));

  const ids = rows.map((row) => row.id);
  if (ids.length === 0) return [];

  // Two extra queries for the whole result set, never one per product.
  const [images, variantRows] = await Promise.all([
    firstImageByProduct(ids),
    db
      .select({ productId: variant.productId, size: variant.size, stockQty: variant.stockQty })
      .from(variant)
      .where(inArray(variant.productId, ids)),
  ]);

  const sizesByProduct = new Map<number, Set<string>>();
  const inStock = new Set<number>();
  for (const row of variantRows) {
    let sizes = sizesByProduct.get(row.productId);
    if (!sizes) {
      sizes = new Set<string>();
      sizesByProduct.set(row.productId, sizes);
    }
    sizes.add(row.size);
    if (row.stockQty > 0) inStock.add(row.productId);
  }

  return rows.map((row) => ({
    ...row,
    image: images.get(row.id) ?? null,
    hasStock: inStock.has(row.id),
    sizes: [...(sizesByProduct.get(row.id) ?? [])].sort(compareSizes),
  }));
}

/**
 * Values the filter bar may offer: only categories and sizes that exist on an
 * active piece.
 *
 * Each facet is narrowed by the OTHER active filter (categories by the chosen
 * size, sizes by the chosen category) and never by its own, which would
 * collapse the row to the single selected value. That cross-narrowing is what
 * makes the promise hold: no single click can lead to an empty page, because
 * a chip is only offered when at least one piece matches it TOGETHER with what
 * is already selected. The currently selected values are unioned back in, so
 * an active chip stays visible and clickable to remove even when the
 * combination it belongs to returns nothing.
 */
export async function listPieceFacets(filters: PieceFilters = {}): Promise<PieceFacets> {
  const categoryConditions = [
    eq(product.kind, "piece"),
    eq(product.active, true),
    isNotNull(product.category),
  ];
  if (filters.size) categoryConditions.push(sizeExists(filters.size));

  const sizeConditions = [eq(product.kind, "piece"), eq(product.active, true)];
  if (filters.category) sizeConditions.push(eq(product.category, filters.category));

  const [categoryRows, sizeRows] = await Promise.all([
    db
      .selectDistinct({ category: product.category })
      .from(product)
      .where(and(...categoryConditions)),
    db
      .selectDistinct({ size: variant.size })
      .from(variant)
      .innerJoin(product, eq(variant.productId, product.id))
      .where(and(...sizeConditions)),
  ]);

  const categories = categoryRows
    .map((row) => row.category)
    .filter((category): category is string => category !== null);
  if (filters.category && !categories.includes(filters.category)) {
    categories.push(filters.category);
  }

  const sizes = sizeRows.map((row) => row.size);
  if (filters.size && !sizes.includes(filters.size)) {
    sizes.push(filters.size);
  }

  return {
    categories: categories.sort((a, b) => a.localeCompare(b, "fr")),
    sizes: sizes.sort(compareSizes),
  };
}

/**
 * One active product with all its images and, for a piece, all its variants.
 * Returns null when the slug is unknown or the product was deactivated, so
 * the page can call notFound().
 */
export async function getProductBySlug(slug: string): Promise<ProductDetail | null> {
  const row = await db.query.product.findFirst({
    // Callback form: the relational query builder passes its own aliased
    // columns, which is what makes the nested `with` filters correlate.
    where: (fields, { and: andOp, eq: eqOp }) =>
      andOp(eqOp(fields.slug, slug), eqOp(fields.active, true)),
    with: {
      images: {
        columns: { url: true, altFr: true, altAr: true },
        orderBy: (fields, { asc: ascOp }) => [ascOp(fields.position), ascOp(fields.id)],
      },
      variants: {
        columns: { id: true, size: true, color: true, stockQty: true },
      },
    },
  });

  if (!row) return null;

  return {
    id: row.id,
    slug: row.slug,
    kind: row.kind,
    nameFr: row.nameFr,
    nameAr: row.nameAr,
    descriptionFr: row.descriptionFr,
    descriptionAr: row.descriptionAr,
    priceDzd: row.priceDzd,
    weightKg: row.weightKg,
    targetAudience: row.targetAudience,
    brand: row.brand,
    category: row.category,
    images: row.images,
    // Sorted here rather than in SQL: "S, M, L, XL" is a wearing order that
    // no ORDER BY on a varchar can express (see compareSizes).
    variants: [...row.variants].sort(
      (a, b) => compareSizes(a.size, b.size) || a.color.localeCompare(b.color, "fr"),
    ),
  };
}
