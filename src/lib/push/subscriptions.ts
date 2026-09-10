/**
 * `push_subscription` storage — the owner's devices, nothing else.
 *
 * SERVER ONLY. Every caller is already behind `requireAdmin()` (the two server
 * actions) or runs with no request at all (the sender, after an order commits).
 *
 * ---------------------------------------------------------------------------
 * What a row is, and what it is not
 * ---------------------------------------------------------------------------
 * A row is a device identifier plus the two keys that encrypt a payload for it.
 * It is NOT linked to a customer and never will be: only the shop owner ever
 * subscribes. Nothing here reads or writes a name, a phone number or an address,
 * and nothing here is ever logged in full — an endpoint identifies a device, so
 * `endpointOrigin()` exists to keep log lines down to "https://fcm.googleapis.com".
 *
 * ---------------------------------------------------------------------------
 * Upsert on the endpoint, never insert
 * ---------------------------------------------------------------------------
 * A browser hands back the SAME endpoint for the same (device, application
 * server key) pair, so "activer" tapped twice, or a page reloaded after the
 * browser silently refreshed its subscription, must refresh the existing row.
 * Two rows for one device would send the same notification twice, which on a
 * phone reads as a bug in the shop.
 */
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { pushSubscription } from "@/db/schema";

/** Never a French sentence: always a message key the panel resolves. */
const GENERIC = "admin.push.error";

/**
 * The shape `PushSubscription.toJSON()` produces in the browser, validated
 * because it arrives through a server action and a server action is a public
 * endpoint. Sizes are capped so a hostile payload cannot fill the table with
 * megabyte rows: FCM endpoints run to ~200 characters, the two keys are fixed
 * length base64url (87 and 22 characters), and 300 for the user agent matches
 * the column.
 */
export const subscriptionInputSchema = z.object({
  endpoint: z
    .string(GENERIC)
    .trim()
    .min(1, GENERIC)
    .max(1000, GENERIC)
    // https only: a push endpoint is always https, and refusing anything else
    // keeps a made-up "http://192.168.../" out of the sender's request queue.
    .refine((value) => value.startsWith("https://"), GENERIC),
  p256dh: z
    .string(GENERIC)
    .trim()
    .min(1, GENERIC)
    .max(200, GENERIC)
    .regex(/^[A-Za-z0-9_-]+=*$/, GENERIC),
  auth: z
    .string(GENERIC)
    .trim()
    .min(1, GENERIC)
    .max(100, GENERIC)
    .regex(/^[A-Za-z0-9_-]+=*$/, GENERIC),
  userAgent: z.string().trim().max(300).optional(),
});

export type SubscriptionInput = z.infer<typeof subscriptionInputSchema>;

/** One device, as the sender needs it. */
export interface StoredSubscription {
  id: number;
  endpoint: string;
  p256dh: string;
  auth: string;
}

/**
 * The origin of an endpoint ("https://fcm.googleapis.com"), for logs.
 *
 * The full endpoint is a device identifier and a capability: anyone holding it
 * can wake that phone. It never reaches a log line. Returns a constant rather
 * than the raw string when the URL will not parse, so a malformed value cannot
 * leak through the error path either.
 */
export function endpointOrigin(endpoint: string): string {
  try {
    return new URL(endpoint).origin;
  } catch {
    return "endpoint invalide";
  }
}

/**
 * Store (or refresh) one device.
 *
 * `onConflictDoUpdate` on the unique endpoint: the keys are rewritten because a
 * browser may re-issue them, and `created_at` is deliberately left alone so the
 * row keeps the date the owner first said yes.
 */
export async function saveSubscription(input: SubscriptionInput): Promise<void> {
  await db
    .insert(pushSubscription)
    .values({
      endpoint: input.endpoint,
      p256dh: input.p256dh,
      auth: input.auth,
      userAgent: input.userAgent && input.userAgent.length > 0 ? input.userAgent : null,
    })
    .onConflictDoUpdate({
      target: pushSubscription.endpoint,
      set: {
        p256dh: input.p256dh,
        auth: input.auth,
        userAgent: input.userAgent && input.userAgent.length > 0 ? input.userAgent : null,
      },
    });
}

/**
 * Forget one device. Idempotent: unsubscribing a device that is already gone
 * (another tab did it, or the sender dropped it as 410) is a success, because
 * the state the owner asked for is the state she gets.
 */
export async function deleteSubscription(endpoint: string): Promise<void> {
  await db.delete(pushSubscription).where(eq(pushSubscription.endpoint, endpoint));
}

/** Every registered device. The table holds one or two rows, so no paging. */
export async function listSubscriptions(): Promise<StoredSubscription[]> {
  return db
    .select({
      id: pushSubscription.id,
      endpoint: pushSubscription.endpoint,
      p256dh: pushSubscription.p256dh,
      auth: pushSubscription.auth,
    })
    .from(pushSubscription);
}

/** Is THIS device registered? Drives the panel's "activé / désactivé" line. */
export async function hasSubscription(endpoint: string): Promise<boolean> {
  const [row] = await db
    .select({ id: pushSubscription.id })
    .from(pushSubscription)
    .where(eq(pushSubscription.endpoint, endpoint))
    .limit(1);
  return row !== undefined;
}

/** Delete the rows the push service told us are dead (404 / 410). */
export async function deleteSubscriptionsById(ids: number[]): Promise<void> {
  if (ids.length === 0) return;
  await db.delete(pushSubscription).where(inArray(pushSubscription.id, ids));
}

/** Stamp the devices that accepted the last notification. */
export async function markDelivered(ids: number[]): Promise<void> {
  if (ids.length === 0) return;
  await db
    .update(pushSubscription)
    .set({ lastSuccessAt: new Date() })
    .where(inArray(pushSubscription.id, ids));
}
