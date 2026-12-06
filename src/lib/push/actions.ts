"use server";

/**
 * The three things the /admin notification panel can DO: register this device,
 * forget this device, and send itself a test.
 *
 * Like every `"use server"` module in this codebase, each export is a public
 * HTTP endpoint for anyone who knows the action id. So:
 *
 *   1. `requireAdmin()` is the FIRST statement of every one of them. Only the
 *      signed-in owner may register a device — otherwise a stranger could
 *      subscribe their own phone and receive every order the shop takes.
 *   2. the arguments are zod-parsed AFTER that, never before.
 *   3. a failure comes back as `{ ok: false, error: "<message key>" }`, never a
 *      French sentence and never a thrown overlay.
 *
 * Nothing here logs an endpoint: it identifies a device and it is a capability
 * (whoever holds it can wake that phone). See `endpointOrigin()`.
 */
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { isPushConfigured } from "./config";
import { sendToOwnerDevices } from "./notify";
import {
  deleteSubscription,
  hasSubscription,
  saveSubscription,
  subscriptionInputSchema,
} from "./subscriptions";

export type PushActionResult = { ok: true } | { ok: false; error: string };

const GENERIC = "admin.push.error";
const NOT_CONFIGURED = "admin.push.notConfigured";

/** Endpoint on its own, for unsubscribing and for the status read. */
const endpointSchema = z
  .string(GENERIC)
  .trim()
  .min(1, GENERIC)
  .max(1000, GENERIC)
  .refine((value) => value.startsWith("https://"), GENERIC);

/**
 * Register (or refresh) THIS browser.
 *
 * The browser has already asked the owner for permission and produced a
 * subscription against our VAPID public key; this stores it. Re-registering an
 * endpoint we already know updates it in place — see `saveSubscription`.
 */
export async function subscribeToOrderNotifications(input: unknown): Promise<PushActionResult> {
  await requireAdmin();

  // Refuse to store a subscription we could never send to: it would leave the
  // owner with a green "notifications activées" and a phone that never rings.
  if (!isPushConfigured()) return { ok: false, error: NOT_CONFIGURED };

  const parsed = subscriptionInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: GENERIC };

  try {
    await saveSubscription(parsed.data);
  } catch {
    // The exception is not logged: its message can contain the endpoint.
    return { ok: false, error: GENERIC };
  }

  return { ok: true };
}

/**
 * Forget THIS browser. Idempotent — the state she asked for is the state she
 * gets, even if another tab (or a 410 from the push service) got there first.
 */
export async function unsubscribeFromOrderNotifications(
  endpoint: unknown,
): Promise<PushActionResult> {
  await requireAdmin();

  const parsed = endpointSchema.safeParse(endpoint);
  if (!parsed.success) return { ok: false, error: GENERIC };

  try {
    await deleteSubscription(parsed.data);
  } catch {
    return { ok: false, error: GENERIC };
  }

  return { ok: true };
}

/**
 * Is this endpoint registered on the server?
 *
 * The browser knows whether IT has a subscription; only the server knows
 * whether the row survived (a database restore, a manual delete, the sender
 * dropping it as dead). The panel shows the truth, not the browser's guess.
 */
export async function isDeviceSubscribed(endpoint: unknown): Promise<boolean> {
  await requireAdmin();

  const parsed = endpointSchema.safeParse(endpoint);
  if (!parsed.success) return false;

  try {
    return await hasSubscription(parsed.data);
  } catch {
    return false;
  }
}

/**
 * "Envoyer une notification de test".
 *
 * The only way for the owner to check that her phone really rings without
 * placing a fake order — and the reason the panel is trustworthy: a silent
 * failure here is exactly what would make her miss a real order.
 *
 * It sends to EVERY registered device, not just this one: two devices that
 * both claim to be subscribed must both be proven.
 */
export async function sendTestNotification(): Promise<PushActionResult> {
  await requireAdmin();

  if (!isPushConfigured()) return { ok: false, error: NOT_CONFIGURED };

  const outcome = await sendToOwnerDevices({
    v: 1,
    title: "Boutique d'Élégance Hollandaise",
    body: "Notification de test\u00A0: tout fonctionne sur cet appareil.",
    // The board, not an order: there is no order behind a test.
    url: "/admin",
    tag: "beh-test",
  });

  // "Sent" means a push service accepted it. Zero means nothing left the
  // server, and saying "envoyée" then would be a lie she only discovers on the
  // day an order is missed.
  return outcome.sent > 0 ? { ok: true } : { ok: false, error: "admin.push.testFailed" };
}
