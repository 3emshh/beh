"use server";

/**
 * The one thing /admin/leads can DO: record that a customer accepts commercial
 * messages, or that she no longer does.
 *
 * ---------------------------------------------------------------------------
 * Why a screen for this at all
 * ---------------------------------------------------------------------------
 * Consent used to be write-once. Checkout sets `marketing_consent` with
 * `existing OR submitted` (src/lib/checkout/actions.ts), which can only ever
 * turn the flag ON — so a customer who telephoned to say "ne m'envoyez plus
 * rien" stayed inside the « Consentement donné » export, the very file the UI
 * declares safe to prospect. Loi 18-07 gives her the right to withdraw, and the
 * screen whose whole purpose is the consent rule had no lever for it. This is
 * that lever.
 *
 * Like every `"use server"` module here: each export is a public HTTP endpoint
 * for anyone holding the action id, so `requireAdmin()` is the FIRST statement,
 * the arguments are zod-parsed after it, and a failure comes back as
 * `{ ok: false, error: "<message key>" }` rather than a thrown Next.js overlay.
 *
 * Nothing in here logs a name, a phone number or an address: the id is the only
 * thing that ever reaches a log line, and only through an exception we do not
 * write ourselves.
 */
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { customer } from "@/db/schema";
import { requireAdmin } from "@/lib/admin/auth";

/** Never a French sentence: always a key the card resolves. */
const GENERIC = "admin.leads.consent.failed";

export type ConsentActionResult =
  | { ok: true; marketingConsent: boolean }
  | { ok: false; error: string };

const inputSchema = z.object({
  customerId: z.number().int(GENERIC).positive(GENERIC),
  consent: z.boolean(),
});

/**
 * Write the consent flag, and the date that goes with it.
 *
 * THE DATE IS PART OF THE DECISION, not bookkeeping:
 *
 *   - On a withdrawal, `marketing_consent_at` is CLEARED. The CSV derives its
 *     « date du consentement » column from that timestamp independently of the
 *     flag, so leaving it behind would produce a line reading
 *     `consentement=non` next to a consent date — the single worst row in a file
 *     whose only job is to prove who may be contacted. If the history is ever
 *     needed it belongs in an append-only log, not in this column.
 *   - On a grant, the date is stamped only when the flag actually flips from
 *     false, so tapping twice does not rewrite an older, genuine consent date.
 */
export async function setMarketingConsent(
  customerId: number,
  consent: boolean,
): Promise<ConsentActionResult> {
  await requireAdmin();

  const parsed = inputSchema.safeParse({ customerId, consent });
  if (!parsed.success) return { ok: false, error: GENERIC };

  const [current] = await db
    .select({ marketingConsent: customer.marketingConsent })
    .from(customer)
    .where(eq(customer.id, parsed.data.customerId))
    .limit(1);

  if (!current) return { ok: false, error: GENERIC };

  const values = parsed.data.consent
    ? // Already true: leave the original date alone.
      current.marketingConsent
      ? { marketingConsent: true }
      : { marketingConsent: true, marketingConsentAt: new Date() }
    : { marketingConsent: false, marketingConsentAt: null };

  const [row] = await db
    .update(customer)
    .set(values)
    .where(eq(customer.id, parsed.data.customerId))
    .returning({ marketingConsent: customer.marketingConsent });

  if (!row) return { ok: false, error: GENERIC };

  revalidatePath("/admin/leads");
  return { ok: true, marketingConsent: row.marketingConsent };
}
