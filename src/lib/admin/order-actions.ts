"use server";

/**
 * The two things the orders board can DO: advance an order, or cancel it.
 *
 * ---------------------------------------------------------------------------
 * Why this file is so thin
 * ---------------------------------------------------------------------------
 * Every export of a `"use server"` module is a public HTTP endpoint that anyone
 * who has the action id can call — the admin layout's session check does not
 * protect it, because a server action is not a page. So each function here does
 * three things and nothing else:
 *
 *   1. `await requireAdmin()`  — first statement, before the input is even read.
 *   2. zod-parse the arguments — a caller who bypasses the UI sends whatever.
 *   3. delegate to `applyOrderTransition()`, which owns the transaction, the
 *      status machine and the stock rules (see `orders.ts` for the WHY).
 *
 * They never throw at the owner: a failure comes back as
 * `{ ok: false, error: "<message key>", params }`, where the key is a FULL path
 * in messages/fr.json (e.g. "admin.stock.insufficient") that the card renders
 * with `useAdminActionErrorText()`. A thrown server action would show her the
 * Next.js error overlay on her phone, mid-phone-call, with no idea what failed.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ORDER_STATUSES, type OrderStatus } from "@/db/enums";
import { requireAdmin } from "@/lib/admin/auth";
import { applyOrderTransition } from "@/lib/admin/orders";

/** What both actions answer. Never a French sentence: always a message key. */
export type AdminActionResult =
  | { ok: true }
  | { ok: false; error: string; params?: Record<string, string | number> };

/** Same shape as the generator: BEH-YYYY-NNNN. */
const orderNumberSchema = z
  .string()
  .trim()
  .regex(/^BEH-\d{4}-\d{4,6}$/, "admin.orders.transition.failed");

const statusSchema = z.enum(ORDER_STATUSES, "admin.orders.transition.failed");

/**
 * The cancellation motive. Trimmed then required to be non-empty, so "   " is
 * refused: `order.cancel_reason` is what she reads in three weeks when the
 * customer calls back, and it has to say something.
 */
const reasonSchema = z
  .string()
  .trim()
  .min(1, "admin.cancel.reasonRequired")
  .max(500, "admin.cancel.reasonRequired");

const changeStatusSchema = z.object({
  orderNumber: orderNumberSchema,
  to: statusSchema,
  reason: reasonSchema.optional(),
});

/** First zod message, or the generic failure. Both are already message keys. */
function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "admin.orders.transition.failed";
}

/**
 * Advance one order to `to` (confirm, mark ready, mark picked up, ship,
 * deliver — or cancel, if a reason comes with it).
 *
 * @param orderNumber Human order number, e.g. "BEH-2026-0007".
 * @param to The status asked for. Re-validated against the row's CURRENT status
 *   and its fulfillment inside the transaction: the page she tapped may be
 *   minutes old, and the buttons are only a suggestion.
 * @param opts.reason Mandatory when `to` is "cancelled".
 */
export async function changeStatus(
  orderNumber: string,
  to: OrderStatus,
  opts?: { reason?: string },
): Promise<AdminActionResult> {
  await requireAdmin();

  const parsed = changeStatusSchema.safeParse({
    orderNumber,
    to,
    // An empty string from a form field must fail the "reason required" check,
    // not be dropped as "absent" by `.optional()`.
    reason: opts?.reason === undefined ? undefined : opts.reason,
  });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const result = await applyOrderTransition({
    orderNumber: parsed.data.orderNumber,
    to: parsed.data.to,
    reason: parsed.data.reason ?? null,
  });

  if (!result.ok) return { ok: false, error: result.error, params: result.params };

  // The board is force-dynamic, so this is about the client router cache: after
  // a status change she must not see the stale card when she navigates back.
  // "layout": the count of orders en attente in the navigation (the admin
  // layout) changes with it.
  revalidatePath("/admin", "layout");
  return { ok: true };
}

/**
 * Cancel one order with a mandatory motive.
 *
 * Separate from `changeStatus` because the reason is not optional here and the
 * UI calls it from its own little form. Stock taken at confirmation goes back to
 * the shop; a `pending` order never took any (see `applyOrderTransition`).
 */
export async function cancelOrder(orderNumber: string, reason: string): Promise<AdminActionResult> {
  await requireAdmin();

  const parsed = z
    .object({ orderNumber: orderNumberSchema, reason: reasonSchema })
    .safeParse({ orderNumber, reason });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const result = await applyOrderTransition({
    orderNumber: parsed.data.orderNumber,
    to: "cancelled",
    reason: parsed.data.reason,
  });

  if (!result.ok) return { ok: false, error: result.error, params: result.params };

  revalidatePath("/admin", "layout");
  return { ok: true };
}
