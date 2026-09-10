/**
 * The products screen's data layer: the reads, and nothing that writes.
 *
 * SERVER ONLY (it imports `@/db`), and deliberately NOT a `"use server"`
 * module — same split as `orders.ts` / `order-actions.ts`: every export of a
 * `"use server"` file is a public HTTP endpoint, so the functions that do not
 * check the session live here, out of reach of the network, and
 * `product-actions.ts` is the only door a browser can knock on.
 *
 * Every function returns PLAIN serialisable objects, so a result can be handed
 * straight to a client component as props (the two forms are client components).
 */
import { and, asc, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { PRODUCT_KINDS, type ProductKind, type TargetAudience } from "@/db/enums";
import { product, productImage, variant } from "@/db/schema";
import { compareSizes } from "@/lib/catalog";

// ---------------------------------------------------------------------------
// The kind filter (URL <-> code)
// ---------------------------------------------------------------------------

/** `?type=tout`: lots and pieces together. */
export const ALL_KINDS_FILTER = "tout";

export type ProductKindFilter = ProductKind | typeof ALL_KINDS_FILTER;

/** Chip order on the list: everything first, because that is the default. */
export const PRODUCT_FILTERS = [
  ALL_KINDS_FILTER,
  "lot",
  "piece",
] as const satisfies readonly ProductKindFilter[];

/** Anything unexpected in `?type=` falls back to "tout". */
export function parseKindFilter(raw: string | undefined | null): ProductKindFilter {
  return (PRODUCT_KINDS as readonly string[]).includes(raw ?? "")
    ? (raw as ProductKind)
    : ALL_KINDS_FILTER;
}

/**
 * The search box. Trimmed, capped, and never turned into SQL by
 * concatenation — it is always a Drizzle parameter.
 */
export function parseSearch(raw: string | undefined | null): string {
  return (raw ?? "").trim().slice(0, 80);
}

// ---------------------------------------------------------------------------
// Read models
// ---------------------------------------------------------------------------

export interface AdminProductListItem {
  id: number;
  slug: string;
  kind: ProductKind;
  nameFr: string;
  priceDzd: number;
  active: boolean;
  /** Cover photo (lowest position), or null when the product has none yet. */
  imageUrl: string | null;
  /** kind = "lot" only. */
  weightKg: number | null;
  targetAudience: TargetAudience | null;
  /** kind = "piece" only. */
  brand: string | null;
  category: string | null;
  /**
   * Sum of every variant's stock. NULL for a lot, and that is the point: a
   * friperie lot is sold by the kilo and has no stock to count, so the list
   * shows nothing rather than a misleading "0".
   */
  totalStock: number | null;
}

export interface AdminProductVariant {
  id: number;
  size: string;
  color: string;
  stockQty: number;
}

export interface AdminProductImage {
  id: number;
  url: string;
  altFr: string | null;
  altAr: string | null;
  position: number;
}

export interface AdminProduct {
  id: number;
  slug: string;
  kind: ProductKind;
  nameFr: string;
  nameAr: string;
  descriptionFr: string | null;
  descriptionAr: string | null;
  priceDzd: number;
  active: boolean;
  weightKg: number | null;
  targetAudience: TargetAudience | null;
  brand: string | null;
  category: string | null;
  variants: AdminProductVariant[];
  images: AdminProductImage[];
}

/**
 * Hard cap on one page of the list. She scrolls this on a phone; an unbounded
 * catalogue would eventually render hundreds of thumbnails into the initial
 * HTML. The count above the list is the REAL total, so a truncated list is
 * visible rather than silent.
 */
export const PRODUCTS_PAGE_LIMIT = 200;

/**
 * LIKE wildcards inside a value the owner typed are escaped, not honoured: a
 * product named "50 % coton" must be searchable, and `_` must match an
 * underscore rather than any character.
 */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

/** `%term%` — contains. */
function likePattern(term: string): string {
  return `%${escapeLike(term)}%`;
}

/** `prefix%` — starts with. */
function prefixPattern(prefix: string): string {
  return `${escapeLike(prefix)}%`;
}

/**
 * The list, newest first, filtered by kind and by name.
 *
 * THREE queries whatever the number of products (rows, cover images, stock
 * sums), never one per card: an N+1 on a phone over a 3G connection is the
 * difference between a screen that opens and one she gives up on.
 *
 * The search matches name_fr OR name_ar, case-insensitively. Accents are folded
 * with `unaccent`-free SQL: `translate()` on the handful of accented letters
 * French actually uses, so "ete" finds "Été" without installing an extension we
 * are not allowed to add.
 */
export async function listAdminProducts({
  kind = ALL_KINDS_FILTER,
  search = "",
}: {
  kind?: ProductKindFilter;
  search?: string;
} = {}): Promise<AdminProductListItem[]> {
  const term = search.trim();

  const conditions = [
    kind === ALL_KINDS_FILTER ? undefined : eq(product.kind, kind),
    term.length === 0
      ? undefined
      : or(
          like(foldAccents(product.nameFr), likePattern(foldAccentsValue(term))),
          like(product.nameAr, likePattern(term)),
        ),
  ].filter((condition) => condition !== undefined);

  const rows = await db
    .select({
      id: product.id,
      slug: product.slug,
      kind: product.kind,
      nameFr: product.nameFr,
      priceDzd: product.priceDzd,
      active: product.active,
      weightKg: product.weightKg,
      targetAudience: product.targetAudience,
      brand: product.brand,
      category: product.category,
    })
    .from(product)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    // Out of stock and inactive products stay in the list (she needs to find
    // them to put them back on sale); only the order is opinionated.
    .orderBy(desc(product.createdAt), desc(product.id))
    .limit(PRODUCTS_PAGE_LIMIT);

  if (rows.length === 0) return [];

  const ids = rows.map((row) => row.id);
  const [covers, stocks] = await Promise.all([coverImages(ids), totalStockByProduct(ids)]);

  return rows.map((row) => ({
    ...row,
    imageUrl: covers.get(row.id) ?? null,
    totalStock: row.kind === "piece" ? (stocks.get(row.id) ?? 0) : null,
  }));
}

/**
 * SQL that folds the accents French uses, so the search box behaves the way a
 * human expects ("ete" finds "Été", "cafe" finds "café").
 *
 * `lower(translate(...))` rather than the `unaccent` extension: installing an
 * extension is a migration and a deployment prerequisite, for one search box.
 */
function foldAccents(column: typeof product.nameFr) {
  return sql<string>`lower(translate(${column}, 'ÀÁÂÃÄÅàáâãäåÈÉÊËèéêëÌÍÎÏìíîïÒÓÔÕÖòóôõöÙÚÛÜùúûüÇçÑñ', 'AAAAAAaaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCcNn'))`;
}

/** The same folding, in TypeScript, for the term we compare against. */
function foldAccentsValue(term: string): string {
  return (
    term
      .normalize("NFD")
      // Combining marks left by NFD ("é" -> "e" + U+0301), as in src/lib/display.ts.
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
  );
}

/** Cover photo (lowest position, then lowest id) of each product, in ONE query. */
async function coverImages(productIds: number[]): Promise<Map<number, string>> {
  const byProduct = new Map<number, string>();
  if (productIds.length === 0) return byProduct;

  const rows = await db
    .select({ productId: productImage.productId, url: productImage.url })
    .from(productImage)
    .where(inArray(productImage.productId, productIds))
    .orderBy(asc(productImage.productId), asc(productImage.position), asc(productImage.id));

  for (const row of rows) {
    if (!byProduct.has(row.productId)) byProduct.set(row.productId, row.url);
  }
  return byProduct;
}

/** Sum of stock per product, in ONE grouped query. */
async function totalStockByProduct(productIds: number[]): Promise<Map<number, number>> {
  const byProduct = new Map<number, number>();
  if (productIds.length === 0) return byProduct;

  const rows = await db
    .select({
      productId: variant.productId,
      total: sql<number>`coalesce(sum(${variant.stockQty}), 0)::int`,
    })
    .from(variant)
    .where(inArray(variant.productId, productIds))
    .groupBy(variant.productId);

  for (const row of rows) byProduct.set(row.productId, Number(row.total));
  return byProduct;
}

/** How many products match a filter, ignoring the page limit. */
export async function countAdminProducts({
  kind = ALL_KINDS_FILTER,
  search = "",
}: {
  kind?: ProductKindFilter;
  search?: string;
} = {}): Promise<number> {
  const term = search.trim();

  const conditions = [
    kind === ALL_KINDS_FILTER ? undefined : eq(product.kind, kind),
    term.length === 0
      ? undefined
      : or(
          like(foldAccents(product.nameFr), likePattern(foldAccentsValue(term))),
          like(product.nameAr, likePattern(term)),
        ),
  ].filter((condition) => condition !== undefined);

  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(product)
    .where(conditions.length > 0 ? and(...conditions) : undefined);

  return Number(row?.count ?? 0);
}

/**
 * One product with its variants and its photos, or null.
 *
 * Sizes are ordered with the storefront's own comparator (`compareSizes`), so
 * the variant editor reads S, M, L, XL — never L, M, S, XL.
 */
export async function getAdminProduct(id: number): Promise<AdminProduct | null> {
  if (!Number.isSafeInteger(id) || id <= 0) return null;

  const [row] = await db
    .select({
      id: product.id,
      slug: product.slug,
      kind: product.kind,
      nameFr: product.nameFr,
      nameAr: product.nameAr,
      descriptionFr: product.descriptionFr,
      descriptionAr: product.descriptionAr,
      priceDzd: product.priceDzd,
      active: product.active,
      weightKg: product.weightKg,
      targetAudience: product.targetAudience,
      brand: product.brand,
      category: product.category,
    })
    .from(product)
    .where(eq(product.id, id))
    .limit(1);

  if (!row) return null;

  const [variantRows, imageRows] = await Promise.all([
    db
      .select({
        id: variant.id,
        size: variant.size,
        color: variant.color,
        stockQty: variant.stockQty,
      })
      .from(variant)
      .where(eq(variant.productId, id)),
    db
      .select({
        id: productImage.id,
        url: productImage.url,
        altFr: productImage.altFr,
        altAr: productImage.altAr,
        position: productImage.position,
      })
      .from(productImage)
      .where(eq(productImage.productId, id))
      .orderBy(asc(productImage.position), asc(productImage.id)),
  ]);

  const variants = [...variantRows].sort(
    (a, b) => compareSizes(a.size, b.size) || a.color.localeCompare(b.color, "fr"),
  );

  return { ...row, variants, images: imageRows };
}

/**
 * Every slug already taken that starts with `base` — the input of
 * `uniqueSlug()`.
 *
 * A prefix query, not the whole table: the only candidates that can collide are
 * `base` itself and `base-2`, `base-3`, ... The result is advisory; the
 * `product_slug_unique` index is what actually prevents a duplicate, and the
 * create action retries when it fires.
 */
export async function existingSlugsFor(base: string): Promise<Set<string>> {
  const rows = await db
    .select({ slug: product.slug })
    .from(product)
    .where(like(product.slug, prefixPattern(base)));

  return new Set(rows.map((row) => row.slug));
}
