"use server";

/**
 * Everything the products screen can DO: create a lot, create a piece, edit
 * either one, and put a product on or off sale.
 *
 * ---------------------------------------------------------------------------
 * The shape of every function here
 * ---------------------------------------------------------------------------
 * Each export of a `"use server"` module is a public HTTP endpoint with a
 * guessable id: the admin layout's session check does NOT protect it. So every
 * function does the same four things, in this order:
 *
 *   1. `await requireAdmin()` — first statement, before the input is read.
 *   2. zod-parse the raw input — a caller who bypasses the form sends anything.
 *   3. enforce the lot / piece exclusivity IN CODE, so the database CHECK
 *      `product_lot_fields_check` can never be the thing that refuses a save.
 *      A CHECK violation would reach the owner as a 500; her weight field being
 *      empty must reach her as a French sentence next to the field.
 *   4. one transaction, then `revalidatePath`.
 *
 * They never throw at the owner: a failure comes back as
 * `{ ok: false, error: "<message key>", fields?: { … } }`, where every value is
 * a FULL key path in messages/fr.json (e.g. "admin.products.errors.invalidPrice")
 * resolved by `useProductActionErrorText()`. A thrown server action would show
 * her the Next.js error overlay on her phone.
 *
 * ---------------------------------------------------------------------------
 * Two functions per kind, never one with a `kind` argument
 * ---------------------------------------------------------------------------
 * `createLot` writes weight_kg + target_audience and NULLs brand + category;
 * `createPiece` does the exact opposite. Neither reads a `kind` from the client,
 * and the update functions refuse a product of the other kind outright. A lot
 * can therefore never acquire a size, and a piece can never acquire a weight —
 * which is the whole domain rule, held in one place.
 *
 * Deleting is not here, on purpose: a product is deactivated, never deleted.
 * `order_item.product_id` is ON DELETE RESTRICT, so a sold product could not be
 * deleted anyway, and the history of what she sold is not hers to lose.
 */
import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { TARGET_AUDIENCES, type ProductKind } from "@/db/enums";
import { product, productImage, variant } from "@/db/schema";
import { requireAdmin } from "@/lib/admin/auth";
import { existingSlugsFor } from "@/lib/admin/products";
import { slugBase, uniqueSlug } from "@/lib/admin/slug";
import { isStoredMediaUrl } from "@/lib/admin/uploads";
import { toCentimes } from "@/lib/money";

// ---------------------------------------------------------------------------
// What the actions answer
// ---------------------------------------------------------------------------

/** Fields a message can be attached to. `form` is the catch-all. */
export type ProductField =
  | "nameFr"
  | "nameAr"
  | "descriptionFr"
  | "descriptionAr"
  | "price"
  | "weightKg"
  | "targetAudience"
  | "brand"
  | "category"
  | "variants"
  | "images"
  | "form";

export type ProductActionResult =
  | { ok: true; id: number; slug: string }
  | { ok: false; error: string; fields?: Partial<Record<ProductField, string>> };

export type ToggleActionResult = { ok: true; active: boolean } | { ok: false; error: string };

/** Generic refusal, used whenever nothing more precise can be said. */
const GENERIC = "admin.products.errors.generic";

// ---------------------------------------------------------------------------
// Input validation (zod v4; see src/lib/checkout/schema.ts for the v3/v4 notes)
// ---------------------------------------------------------------------------

const requiredText = (max: number) =>
  z
    .string()
    .trim()
    .min(1, "admin.products.errors.required")
    .max(max, "admin.products.errors.required");

/**
 * The price, exactly as she typed it in DA — never a float in the database.
 *
 * A string and not a number on purpose: `<input type="number">` hands back "" or
 * "12,5" depending on the keyboard, and `Number("")` is 0, which would silently
 * save a free product. `toCentimes` then stores the integer centime.
 *
 * WHOLE DINARS, and one rule for the three places that used to disagree: the
 * field renders `inputMode="numeric"` (an iOS keypad with no decimal separator),
 * and `errors.invalidPrice` / `form.priceHint` both say "en chiffres entiers".
 * Accepting "2500,50" put a value in that field she could not retype.
 *
 * A price of 0 DA is refused too (`>= 100` centimes = 1 DA minimum): the column
 * CHECK is `>= 0`, so nothing downstream would have objected to a free product
 * on the storefront.
 */
const priceSchema = z
  .string()
  .trim()
  .regex(/^\d{1,7}$/, "admin.products.errors.invalidPrice")
  .transform((value) => toCentimes(Number(value)))
  .refine((centimes) => Number.isSafeInteger(centimes) && centimes >= 100, {
    error: "admin.products.errors.invalidPrice",
  });

/**
 * The lot's weight in whole kilos. 3, 5 and 10 are the usual lots and the form
 * offers them as chips, but she can type another whole number — the CHECK only
 * demands weight_kg > 0.
 */
const weightSchema = z
  .string()
  .trim()
  .regex(/^\d{1,3}$/, "admin.products.errors.invalidWeight")
  .transform((value) => Number(value))
  .refine((kilos) => kilos >= 1 && kilos <= 200, {
    error: "admin.products.errors.invalidWeight",
  });

const stockSchema = z
  .string()
  .trim()
  .regex(/^\d{1,6}$/, "admin.products.errors.invalidStock")
  .transform((value) => Number(value));

/**
 * A photo URL the form is allowed to attach.
 *
 * Only two shapes exist: one of OUR uploaded files under /media/products/ (the
 * name must be exactly a generated UUID + extension — see uploads.ts), or one of
 * the seeded placeholders under /images/products/. Anything else — an external
 * host, a data: URI, a traversal — is refused here, which is what keeps
 * `product_image.url` a closed set even though it is a plain varchar.
 */
const imageUrlSchema = z
  .string()
  .trim()
  .max(500, GENERIC)
  .refine((url) => isStoredMediaUrl(url) || /^\/images\/products\/[A-Za-z0-9._-]+$/.test(url), {
    error: GENERIC,
  });

/** At most 8 photos: a product page nobody scrolls past 8 pictures of. */
const imagesSchema = z.array(z.object({ url: imageUrlSchema })).max(8, GENERIC);

const variantRowSchema = z.object({
  /**
   * The stored row this line IS, when the editor loaded it from the database.
   * Absent for a line she just added. Carrying it is what turns renaming a size
   * ("M" -> "38") into an UPDATE of that row instead of a delete + insert, which
   * would NULL `order_item.variant_id` and silently unhook the stock of every
   * order already placed on it. See `syncVariants`.
   */
  id: z.number().int(GENERIC).positive(GENERIC).optional(),
  size: requiredText(20),
  color: requiredText(40),
  stockQty: stockSchema,
  /**
   * The stock this line showed when the page was rendered. The baseline: it is
   * what lets the save tell "she did not touch the stock field" from "she
   * recounted", and refuse to write over a value an order confirmation moved in
   * between. Absent for a line she just added.
   */
  stockLoaded: z.number().int(GENERIC).nonnegative(GENERIC).optional(),
});

/** Fields both forms share. */
const commonFields = {
  nameFr: requiredText(200),
  nameAr: requiredText(200),
  // Both descriptions are REQUIRED, in both languages: the storefront is
  // bilingual, and a product saved with an empty Arabic description shows an
  // Arabic customer no copy at all on /ar/p/<slug>.
  descriptionFr: requiredText(4000),
  descriptionAr: requiredText(4000),
  price: priceSchema,
  active: z.boolean(),
  images: imagesSchema,
};

const lotSchema = z.object({
  ...commonFields,
  weightKg: weightSchema,
  targetAudience: z.enum(TARGET_AUDIENCES, "admin.products.errors.required"),
});

const pieceSchema = z.object({
  ...commonFields,
  brand: requiredText(100),
  category: requiredText(60),
  // At least one line: a piece with no size and no colour has no stock, and
  // therefore nothing a customer could ever add to a basket.
  variants: z.array(variantRowSchema).min(1, "admin.products.piece.noVariants").max(60, GENERIC),
});

/** What the lot form sends. Every value is raw text or a boolean. */
export type LotFormInput = z.input<typeof lotSchema>;
/** What the piece form sends. */
export type PieceFormInput = z.input<typeof pieceSchema>;

/**
 * ZodError -> per-field message keys.
 *
 * The head of the path names the field; a variant row's issue (path
 * `["variants", 2, "size"]`) collapses onto `variants`, because the editor shows
 * its message above the rows rather than inside a 3-column line on a phone.
 */
function toFieldErrors(error: z.ZodError): Partial<Record<ProductField, string>> {
  const fields: Partial<Record<ProductField, string>> = {};
  for (const issue of error.issues) {
    const head = issue.path[0];
    const field = (typeof head === "string" ? head : "form") as ProductField;
    fields[field] ??= issue.message;
  }
  return fields;
}

function invalid(error: z.ZodError): ProductActionResult {
  const fields = toFieldErrors(error);
  return { ok: false, error: GENERIC, fields };
}

// ---------------------------------------------------------------------------
// Rows to write
// ---------------------------------------------------------------------------

interface NormalisedVariant {
  /** The stored row this line is, when the editor loaded it. See the schema. */
  id?: number;
  size: string;
  color: string;
  stockQty: number;
  /** The stock this line showed when the page was rendered. See the schema. */
  stockLoaded?: number;
}

/**
 * Thrown by `syncVariants` when a variant's stock moved between the moment the
 * edit page was rendered and the moment she saved — a confirmed or a cancelled
 * order in between. Thrown rather than returned, because a throw is what makes
 * drizzle roll the transaction back: the product row must not keep its new price
 * while the stock write is refused. `updatePiece` turns it into a sentence.
 */
class VariantStockMoved extends Error {
  constructor() {
    super("variant stock moved under the edit form");
    this.name = "VariantStockMoved";
  }
}

/**
 * Refuse a duplicate (size, colour) BEFORE the database sees it.
 *
 * `variant_product_size_color_unique` would raise 23505, which reaches the owner
 * as a 500; "cette taille et cette couleur figurent déjà" reaches her as a
 * sentence. The comparison is case- and accent-insensitive while the stored
 * values keep her capitalisation: "Noir" and "noir" are the same colour to a
 * human, so offering both as two stock lines is a mistake, not a feature.
 */
function duplicateVariant(variants: NormalisedVariant[]): boolean {
  const seen = new Set<string>();
  for (const row of variants) {
    const key = `${fold(row.size)}|${fold(row.color)}`;
    if (seen.has(key)) return true;
    seen.add(key);
  }
  return false;
}

function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/**
 * Photo rows for one product, positions 0..n-1 in the order she arranged them.
 *
 * Duplicates are dropped rather than refused: the same file twice is a
 * double-tap, not an error worth a red sentence. The alt text is derived from
 * the product's own names, so a photo is never announced as "image" by a screen
 * reader and she has one less field to fill on a phone.
 */
function imageRows(
  urls: string[],
  names: { nameFr: string; nameAr: string },
): { url: string; altFr: string; altAr: string; position: number }[] {
  const seen = new Set<string>();
  const rows: { url: string; altFr: string; altAr: string; position: number }[] = [];
  for (const url of urls) {
    if (seen.has(url)) continue;
    seen.add(url);
    rows.push({
      url,
      altFr: names.nameFr.slice(0, 200),
      altAr: names.nameAr.slice(0, 200),
      position: rows.length,
    });
  }
  return rows;
}

/** True for a PostgreSQL unique-violation (23505). */
function isUniqueViolation(error: unknown, constraint?: string): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  if (code !== "23505") return false;
  if (!constraint) return true;
  const name = (error as { constraint_name?: unknown }).constraint_name;
  return typeof name !== "string" || name === constraint;
}

/**
 * Allocate a slug and insert, retrying when someone took the same slug in the
 * microsecond between the SELECT and the INSERT.
 *
 * The prefix SELECT is advisory; `product_slug_unique` is the guarantee. Three
 * attempts is plenty for one owner on one phone, and the loop is bounded so a
 * genuinely broken state fails instead of spinning.
 */
async function insertWithSlug(
  nameFr: string,
  insert: (slug: string) => Promise<{ id: number; slug: string }>,
): Promise<{ id: number; slug: string } | { conflict: true }> {
  const base = slugBase(nameFr);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const taken = await existingSlugsFor(base);
    try {
      return await insert(uniqueSlug(base, taken));
    } catch (error) {
      if (isUniqueViolation(error, "product_slug_unique")) continue;
      throw error;
    }
  }

  return { conflict: true };
}

// ---------------------------------------------------------------------------
// Create
// ---------------------------------------------------------------------------

/**
 * Create one friperie lot: sold by the kilo, so weight_kg and target_audience
 * are written and brand / category are explicitly NULL.
 *
 * No variant is ever created for a lot — not even an empty one. A lot has no
 * stock to track (see `admin.products.lot.noSizes`).
 */
export async function createLot(input: LotFormInput): Promise<ProductActionResult> {
  await requireAdmin();

  const parsed = lotSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const data = parsed.data;

  const created = await insertWithSlug(data.nameFr, async (slug) =>
    db.transaction(async (tx) => {
      const [row] = await tx
        .insert(product)
        .values({
          slug,
          kind: "lot",
          nameFr: data.nameFr,
          nameAr: data.nameAr,
          descriptionFr: data.descriptionFr,
          descriptionAr: data.descriptionAr,
          priceDzd: data.price,
          active: data.active,
          weightKg: data.weightKg,
          targetAudience: data.targetAudience,
          // Written as NULL, not omitted: the exclusivity is stated here, in the
          // code, and not left to a column default.
          brand: null,
          category: null,
        })
        .returning({ id: product.id, slug: product.slug });

      const images = imageRows(
        data.images.map((image) => image.url),
        data,
      );
      if (images.length > 0) {
        await tx.insert(productImage).values(images.map((image) => ({ ...image, productId: row.id })));
      }

      return row;
    }),
  );

  if ("conflict" in created) {
    return { ok: false, error: GENERIC, fields: { nameFr: "admin.products.errors.duplicateSlug" } };
  }

  revalidatePath("/admin/produits");
  return { ok: true, id: created.id, slug: created.slug };
}

/**
 * Create one prêt-à-porter piece: brand + category, NULL weight / audience, and
 * at least one size × colour line carrying its stock.
 */
export async function createPiece(input: PieceFormInput): Promise<ProductActionResult> {
  await requireAdmin();

  const parsed = pieceSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const data = parsed.data;

  if (duplicateVariant(data.variants)) {
    return {
      ok: false,
      error: GENERIC,
      fields: { variants: "admin.products.piece.duplicateVariant" },
    };
  }

  const created = await insertWithSlug(data.nameFr, async (slug) =>
    db.transaction(async (tx) => {
      const [row] = await tx
        .insert(product)
        .values({
          slug,
          kind: "piece",
          nameFr: data.nameFr,
          nameAr: data.nameAr,
          descriptionFr: data.descriptionFr,
          descriptionAr: data.descriptionAr,
          priceDzd: data.price,
          active: data.active,
          brand: data.brand,
          category: data.category,
          // A piece has neither, and the CHECK agrees.
          weightKg: null,
          targetAudience: null,
        })
        .returning({ id: product.id, slug: product.slug });

      // Column by column, never `{ ...line }`: a submitted line also carries the
      // editor's `id` / `stockLoaded` bookkeeping, and `variant.id` is GENERATED
      // ALWAYS — spreading it into an INSERT is an error, not a no-op.
      await tx.insert(variant).values(
        data.variants.map((line) => ({
          productId: row.id,
          size: line.size,
          color: line.color,
          stockQty: line.stockQty,
        })),
      );

      const images = imageRows(
        data.images.map((image) => image.url),
        data,
      );
      if (images.length > 0) {
        await tx.insert(productImage).values(images.map((image) => ({ ...image, productId: row.id })));
      }

      return row;
    }),
  );

  if ("conflict" in created) {
    return { ok: false, error: GENERIC, fields: { nameFr: "admin.products.errors.duplicateSlug" } };
  }

  revalidatePath("/admin/produits");
  return { ok: true, id: created.id, slug: created.slug };
}

// ---------------------------------------------------------------------------
// Update
// ---------------------------------------------------------------------------

const idSchema = z.number().int(GENERIC).positive(GENERIC);

/**
 * Read the row an update is about to touch, and refuse it unless it is of the
 * expected kind.
 *
 * Called inside the transaction, before any write: a piece must never be
 * editable through the lot form (that is how a piece would acquire a weight),
 * and a product that has since been deleted must not be recreated by an UPDATE
 * that silently matches nothing.
 */
async function loadForUpdate(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  id: number,
  kind: ProductKind,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const [row] = await tx
    .select({ kind: product.kind })
    .from(product)
    .where(eq(product.id, id))
    .limit(1);

  if (!row) return { ok: false, error: GENERIC };
  if (row.kind !== kind) return { ok: false, error: GENERIC };
  return { ok: true };
}

/**
 * Bring `product_image` in line with the list the form sent: same photos, same
 * order.
 *
 * A row whose URL is gone from the list is DELETED (that is what "retirer la
 * photo" means). The FILE on disk is deliberately left where it is: an orphan
 * JPEG in ./storage/products costs a few hundred kilobytes, while deleting the
 * wrong file — the same photo attached to another product, a row a concurrent
 * save just re-added — costs a photo she cannot get back. Cleaning orphans is a
 * maintenance job, not something a form does.
 *
 * An existing row keeps its alt text (she may have had it corrected in the
 * database); a new row gets the product's names.
 */
async function syncImages(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  productId: number,
  urls: string[],
  names: { nameFr: string; nameAr: string },
): Promise<void> {
  const desired = imageRows(urls, names);
  const existing = await tx
    .select({ id: productImage.id, url: productImage.url, position: productImage.position })
    .from(productImage)
    .where(eq(productImage.productId, productId));

  const byUrl = new Map(existing.map((row) => [row.url, row]));
  const keptIds = new Set<number>();

  for (const row of desired) {
    const current = byUrl.get(row.url);
    if (current) {
      keptIds.add(current.id);
      if (current.position !== row.position) {
        await tx
          .update(productImage)
          .set({ position: row.position })
          .where(eq(productImage.id, current.id));
      }
    } else {
      await tx.insert(productImage).values({ ...row, productId });
    }
  }

  const removed = existing.filter((row) => !keptIds.has(row.id)).map((row) => row.id);
  if (removed.length > 0) {
    await tx.delete(productImage).where(inArray(productImage.id, removed));
  }
}

/**
 * Bring `variant` in line with the editor: rename and re-stock the lines that
 * stayed, insert the new ones, delete the ones she removed.
 *
 * ---------------------------------------------------------------------------
 * Identity is the ROW ID the editor carried, not the text in the fields
 * ---------------------------------------------------------------------------
 * A stored line keeps its id in the form (`VariantRow.id`), so retyping the size
 * — "M" -> "38", "Nior" -> "Noir" — is an UPDATE of that row. Matched on the
 * text instead, any real edit was a delete + insert, and that is not cosmetic:
 * `order_item.variant_id` is ON DELETE SET NULL, so every past line pointing at
 * the row lost its link. The name snapshot on the order line keeps the HISTORY
 * readable, but the stock path runs through the id — `applyOrderTransition`
 * skips a line whose `variantId` is null (see orders.ts) — so confirming that
 * order moved no stock, cancelling it returned none, and the "also wanted
 * elsewhere" warning lost the line too.
 *
 * The id comes from the browser, so it is only believed when it names a row of
 * THIS product (the rows just selected below). A line carrying no id, or an id
 * from somewhere else, falls back to the FOLDED (size, colour): that keeps a
 * legacy or hand-made submission behaving as before, and still turns "noir" ->
 * "Noir" into an update.
 *
 * Deletions happen FIRST, and every row whose (size, colour) CHANGES is then
 * parked on a value nothing else can hold before its final value is written.
 * `variant_product_size_color_unique` is on the raw columns and is not
 * deferrable, so two rows swapping their keys — or one renamed onto a key its
 * neighbour still holds — would otherwise raise 23505 halfway through, where the
 * old delete + insert could not.
 *
 * The unique index is on the RAW columns, so two stored rows can already fold to
 * the same key (seeded or legacy data; `duplicateVariant` only guards one
 * submission). When that happens the oldest unclaimed row wins — the lowest id,
 * the one with the order links worth keeping — and the others are deleted rather
 * than quietly dropped from the map, where they would linger as ghost stock lines.
 *
 * ---------------------------------------------------------------------------
 * Stock is never written from a snapshot
 * ---------------------------------------------------------------------------
 * `stock_qty` is not static: `applyOrderTransition` decrements it in SQL when she
 * confirms an order and adds it back when she cancels one (orders.ts). The number
 * in this form is whatever the page showed when she opened it, so it is never
 * authoritative about stock. Hence two rules:
 *   - she did not touch the field (`stockQty === stockLoaded`): the column is not
 *     in the SET clause at all, so fixing a price can never move stock;
 *   - she did change it: the number she typed is written (a recount is exactly
 *     that), but guarded on the baseline — if the row no longer holds the value
 *     the page showed her, the whole save is refused with a sentence instead of
 *     silently resurrecting a garment that already left the shop.
 */
async function syncVariants(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  productId: number,
  desired: NormalisedVariant[],
): Promise<void> {
  const existing = await tx
    .select({ id: variant.id, size: variant.size, color: variant.color })
    .from(variant)
    .where(eq(variant.productId, productId));

  const fkey = (row: { size: string; color: string }) => `${fold(row.size)}|${fold(row.color)}`;
  const byId = new Map(existing.map((row) => [row.id, row]));

  type Stored = (typeof existing)[number];
  /** For each submitted line, the stored row it updates (or null: an insert). */
  const matched: (Stored | null)[] = desired.map(() => null);
  /** True when the match came from the id the editor carried, so a baseline exists. */
  const matchedById: boolean[] = desired.map(() => false);
  const claimed = new Set<number>();

  desired.forEach((row, index) => {
    if (row.id === undefined) return;
    const stored = byId.get(row.id);
    // An id of another product's variant is treated as no id at all.
    if (!stored || claimed.has(stored.id)) return;
    matched[index] = stored;
    matchedById[index] = true;
    claimed.add(stored.id);
  });

  const pool = [...existing].sort((a, b) => a.id - b.id);
  desired.forEach((row, index) => {
    if (matched[index]) return;
    const stored = pool.find(
      (candidate) => !claimed.has(candidate.id) && fkey(candidate) === fkey(row),
    );
    if (!stored) return;
    matched[index] = stored;
    claimed.add(stored.id);
  });

  const removed = existing.filter((row) => !claimed.has(row.id)).map((row) => row.id);
  if (removed.length > 0) await tx.delete(variant).where(inArray(variant.id, removed));

  // Park the rows whose key changes, before any final value is written. The
  // parked key carries the row's own id, so two parked rows can never collide;
  // the `~tmp~` prefix is there so it cannot collide with a real size or colour
  // either. Rows whose text does not change are left alone, which keeps the
  // ordinary save at one UPDATE per line.
  for (const [index, row] of desired.entries()) {
    const stored = matched[index];
    if (!stored) continue;
    if (stored.size === row.size && stored.color === row.color) continue;
    const parked = `~tmp~${stored.id}`;
    await tx.update(variant).set({ size: parked, color: parked }).where(eq(variant.id, stored.id));
  }

  for (const [index, row] of desired.entries()) {
    const stored = matched[index];
    if (!stored) {
      await tx
        .insert(variant)
        .values({ productId, size: row.size, color: row.color, stockQty: row.stockQty });
      continue;
    }

    const keyChanged = stored.size !== row.size || stored.color !== row.color;
    const baseline = matchedById[index] ? row.stockLoaded : undefined;

    if (baseline !== undefined && row.stockQty === baseline) {
      // She left the stock field alone. Write the text only — and nothing at all
      // when the text is unchanged too (the parking pass skipped this row).
      if (keyChanged) {
        await tx
          .update(variant)
          .set({ size: row.size, color: row.color })
          .where(eq(variant.id, stored.id));
      }
      continue;
    }

    if (baseline !== undefined) {
      // A recount, guarded on the value the page showed her.
      const written = await tx
        .update(variant)
        .set({ size: row.size, color: row.color, stockQty: row.stockQty })
        .where(and(eq(variant.id, stored.id), eq(variant.stockQty, baseline)))
        .returning({ id: variant.id });
      if (written.length === 0) throw new VariantStockMoved();
      continue;
    }

    // No baseline: a line she typed from scratch that happens to fold onto a
    // stored row (she removed it and added it again), or a submission that did
    // not come from the form. What she typed is the whole statement of stock
    // here, exactly as it would be on an insert, so it is written as it stands.
    await tx
      .update(variant)
      .set({ size: row.size, color: row.color, stockQty: row.stockQty })
      .where(eq(variant.id, stored.id));
  }
}

/**
 * Edit one lot.
 *
 * `product.slug` is NOT in the SET clause, and that is the single most important
 * line of this function: the address was generated from the first name she gave
 * and customers already have it. Renaming a product must not 404 a link sitting
 * in a WhatsApp conversation.
 */
export async function updateLot(id: number, input: LotFormInput): Promise<ProductActionResult> {
  await requireAdmin();

  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: GENERIC };

  const parsed = lotSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const data = parsed.data;

  const result = await db.transaction(async (tx) => {
    const loaded = await loadForUpdate(tx, parsedId.data, "lot");
    if (!loaded.ok) return loaded;

    const [row] = await tx
      .update(product)
      .set({
        // slug: never. See the doc comment.
        nameFr: data.nameFr,
        nameAr: data.nameAr,
        descriptionFr: data.descriptionFr,
        descriptionAr: data.descriptionAr,
        priceDzd: data.price,
        active: data.active,
        weightKg: data.weightKg,
        targetAudience: data.targetAudience,
        brand: null,
        category: null,
      })
      .where(eq(product.id, parsedId.data))
      .returning({ id: product.id, slug: product.slug });

    await syncImages(
      tx,
      parsedId.data,
      data.images.map((image) => image.url),
      data,
    );

    return { ok: true as const, id: row.id, slug: row.slug };
  });

  if (!result.ok) return { ok: false, error: result.error };

  revalidatePath("/admin/produits");
  revalidatePath(`/admin/produits/${parsedId.data}`);
  return { ok: true, id: result.id, slug: result.slug };
}

/** Edit one piece, variants included. The slug is frozen — see `updateLot`. */
export async function updatePiece(id: number, input: PieceFormInput): Promise<ProductActionResult> {
  await requireAdmin();

  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: GENERIC };

  const parsed = pieceSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const data = parsed.data;

  if (duplicateVariant(data.variants)) {
    return {
      ok: false,
      error: GENERIC,
      fields: { variants: "admin.products.piece.duplicateVariant" },
    };
  }

  let result: { ok: true; id: number; slug: string } | { ok: false; error: string };
  try {
    result = await db.transaction(async (tx) => {
      const loaded = await loadForUpdate(tx, parsedId.data, "piece");
      if (!loaded.ok) return loaded;

      const [row] = await tx
        .update(product)
        .set({
          nameFr: data.nameFr,
          nameAr: data.nameAr,
          descriptionFr: data.descriptionFr,
          descriptionAr: data.descriptionAr,
          priceDzd: data.price,
          active: data.active,
          brand: data.brand,
          category: data.category,
          weightKg: null,
          targetAudience: null,
        })
        .where(eq(product.id, parsedId.data))
        .returning({ id: product.id, slug: product.slug });

      await syncVariants(tx, parsedId.data, data.variants);
      await syncImages(
        tx,
        parsedId.data,
        data.images.map((image) => image.url),
        data,
      );

      return { ok: true as const, id: row.id, slug: row.slug };
    });
  } catch (error) {
    // The one refusal that has to travel as an exception, because only a throw
    // rolls the transaction back: the stock of a line moved between the page
    // load and the save. Nothing was written — not the price, not the photos —
    // so she reloads and sees the real numbers.
    if (error instanceof VariantStockMoved) {
      return {
        ok: false,
        error: GENERIC,
        fields: { variants: "admin.products.piece.stockChanged" },
      };
    }
    throw error;
  }

  if (!result.ok) return { ok: false, error: result.error };

  revalidatePath("/admin/produits");
  revalidatePath(`/admin/produits/${parsedId.data}`);
  return { ok: true, id: result.id, slug: result.slug };
}

// ---------------------------------------------------------------------------
// On sale / off sale
// ---------------------------------------------------------------------------

/**
 * Put a product on sale or take it off, from the list, in one tap.
 *
 * This is the ONLY way a product leaves the shop. It is not a soft delete: the
 * row, its photos, its variants and every order line pointing at it stay exactly
 * where they are, so last month's sales still read correctly. The UI says so
 * (`admin.products.deleteNotice`).
 */
export async function setProductActive(id: number, active: boolean): Promise<ToggleActionResult> {
  await requireAdmin();

  const parsed = z.object({ id: idSchema, active: z.boolean() }).safeParse({ id, active });
  if (!parsed.success) return { ok: false, error: GENERIC };

  const [row] = await db
    .update(product)
    .set({ active: parsed.data.active })
    .where(eq(product.id, parsed.data.id))
    .returning({ active: product.active });

  if (!row) return { ok: false, error: GENERIC };

  revalidatePath("/admin/produits");
  return { ok: true, active: row.active };
}
