/**
 * Checkout input validation (zod v4).
 *
 * Pure and dependency-free (no database import), so a client component may
 * import it for an optimistic pre-check. The SERVER never trusts that: every
 * server action re-parses its raw input with these schemas before touching
 * anything.
 *
 * ---------------------------------------------------------------------------
 * Message keys, not sentences
 * ---------------------------------------------------------------------------
 * Every `message` here is a KEY inside the `checkout` namespace of
 * messages/fr.json and messages/ar.json (e.g. "errors.invalidPhone"), never a
 * human sentence: the action runs before we know which locale should answer,
 * and duplicating French copy in TypeScript would put it out of reach of the
 * translators. The UI resolves the key with `t(key)`.
 *
 * ---------------------------------------------------------------------------
 * zod v4 notes (this project is on zod 4.5.x, the v3 idioms differ)
 * ---------------------------------------------------------------------------
 * - `z.email()` / `z.uuid()` are top-level in v4; the `z.string().email()`
 *   methods are deprecated. Not used here, but do not "fix" this file back to
 *   the v3 style.
 * - Error customisation takes `{ error }`; `{ message }` still works but is
 *   the v3 spelling. A bare string second argument (used below) is the
 *   shorthand both versions accept.
 * - `error.flatten()` is deprecated in favour of `z.flattenError(error)`; this
 *   module ships `toFieldErrors()` instead, because the checkout needs cart
 *   line issues collapsed onto a single `lines` key.
 * - `.superRefine()` survives in v4 (alongside the new `.check()`), and is
 *   used below for the delivery/pickup exclusivity.
 */
import { z } from "zod";

/**
 * One cart line as it leaves the browser: ids, a quantity, and the price the
 * browser was SHOWING.
 *
 * `expectedUnitPriceDzd` is a COMPARISON value and nothing else. It never
 * reaches `computeTotals`, `order_item.unit_price_dzd` or `order.total_dzd`:
 * the server re-reads the price from the database and prices the order with
 * that, exactly as before. All this field buys is the ability to NOTICE that
 * the customer approved a recap drawn at a price that has since moved, and to
 * say so instead of silently billing another amount. It is optional on
 * purpose: an older or hand-made payload merely forfeits the warning.
 */
export const cartLineSchema = z.object({
  productId: z.number().int("errors.generic").positive("errors.generic"),
  variantId: z.number().int("errors.generic").positive("errors.generic").nullable(),
  qty: z.number().int("errors.invalidQuantity").min(1, "errors.invalidQuantity").max(99, "errors.invalidQuantity"),
  /** Advisory only — see the note above. Never used to price anything. */
  expectedUnitPriceDzd: z.number().int("errors.generic").nonnegative("errors.generic").optional(),
});

export type CartLineInput = z.infer<typeof cartLineSchema>;

/** Upper bound on distinct lines in one order (a sanity cap, not a business rule). */
export const MAX_CART_LINES = 50;

const optionalText = () => z.string().trim().nullable();

export const checkoutInputSchema = z
  .object({
    fulfillment: z.enum(["pickup", "delivery"], "errors.missingFulfillment"),
    firstName: z.string().trim().min(1, "errors.missingFirstName").max(80, "errors.required"),
    lastName: z.string().trim().min(1, "errors.missingLastName").max(80, "errors.required"),
    /** Free-form here; normalised and format-checked inside the action. */
    phone: z.string().trim().min(1, "errors.missingPhone"),
    /** Required when fulfillment === "delivery" (see the superRefine below). */
    wilayaCode: optionalText(),
    /** Commune PRIMARY KEY (5 digits), not its name. */
    communeCode: optionalText(),
    address: z.string().trim().max(500, "errors.missingAddress").nullable(),
    /**
     * Loi 18-05: prospection commerciale needs prior express consent, so this
     * is a separate, never pre-checked box and `false` is a perfectly valid
     * order.
     */
    marketingConsent: z.boolean(),
    /**
     * The total the review screen was showing when the customer pressed
     * "confirm", or null when the browser could not know it. Advisory only,
     * like `expectedUnitPriceDzd`: it is compared to the server's own figure
     * after `computeTotals` and never used as an amount. A per-line check
     * cannot see a SHIPPING tariff that moved, which is why this one is on the
     * whole order. Nullish rather than nullable: a caller that omits the key
     * entirely simply forfeits the warning instead of failing validation.
     */
    expectedTotalDzd: z.number().int("errors.generic").nonnegative("errors.generic").nullish(),
    lines: z.array(cartLineSchema).min(1, "errors.emptyCart").max(MAX_CART_LINES, "errors.tooManyItems"),
  })
  .superRefine((input, ctx) => {
    if (input.fulfillment === "delivery") {
      // Mirrors the `order_delivery_fields_check` CHECK constraint: a delivery
      // order without a destination cannot be stored at all.
      if (!input.wilayaCode) {
        ctx.addIssue({ code: "custom", path: ["wilayaCode"], message: "errors.invalidWilaya" });
      }
      if (!input.communeCode) {
        ctx.addIssue({ code: "custom", path: ["communeCode"], message: "errors.invalidCommune" });
      }
      if (!input.address) {
        ctx.addIssue({ code: "custom", path: ["address"], message: "errors.missingAddress" });
      }
      return;
    }

    // Pickup: the same CHECK constraint forbids the delivery columns, so the
    // form MUST clear wilaya / commune / address when the visitor switches back
    // to pickup. Reaching this branch with values set means the client kept
    // stale state (or is tampering); refuse rather than silently drop data the
    // customer may believe was recorded.
    if (input.wilayaCode || input.communeCode || input.address) {
      ctx.addIssue({ code: "custom", path: ["fulfillment"], message: "errors.generic" });
    }
  });

export type CheckoutInput = z.infer<typeof checkoutInputSchema>;

/** Input of the commune dropdown: a zero-padded wilaya code, "01".."69". */
export const wilayaCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{2}$/, "errors.invalidWilaya");

/** Input of the order-lookup form. */
export const orderNumberSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^BEH-\d{4}-\d{4,6}$/, "errors.generic");

/**
 * Fields the checkout form can attach an error to. `form` is the catch-all for
 * anything not tied to a single input (an unexpected failure, a stale cart).
 */
export type CheckoutField =
  | "fulfillment"
  | "firstName"
  | "lastName"
  | "phone"
  | "wilayaCode"
  | "communeCode"
  | "address"
  | "lines"
  | "form";

export type FieldErrors = Partial<Record<CheckoutField, string[]>>;

const CHECKOUT_FIELDS: ReadonlySet<string> = new Set<CheckoutField>([
  "fulfillment",
  "firstName",
  "lastName",
  "phone",
  "wilayaCode",
  "communeCode",
  "address",
  "lines",
  "form",
]);

/**
 * Collapse a ZodError into the flat `FieldErrors` shape the UI renders.
 *
 * Anything whose path does not name a known checkout field — a cart line, an
 * unexpected key, the root — lands on `lines` when it came from `lines`, and on
 * `form` otherwise, so no message is ever lost silently. Duplicates are
 * removed: three identical "errors.required" on one field would render three
 * identical sentences.
 */
export function toFieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const head = issue.path[0];
    const field: CheckoutField =
      typeof head === "string" && CHECKOUT_FIELDS.has(head) ? (head as CheckoutField) : "form";
    const bucket = (out[field] ??= []);
    if (!bucket.includes(issue.message)) bucket.push(issue.message);
  }
  return out;
}
