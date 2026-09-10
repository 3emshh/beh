/**
 * Sending a Web Push notification to the owner's devices.
 *
 * SERVER ONLY (it reads the VAPID private key and opens outbound HTTPS).
 *
 * ---------------------------------------------------------------------------
 * The one rule: an order must never fail because of a notification
 * ---------------------------------------------------------------------------
 * `notifyNewOrder()` NEVER throws and never rejects. Everything is inside a
 * try/catch, the caller in src/lib/checkout/actions.ts fires it after the
 * transaction has COMMITTED and does not await it, and a push service that is
 * down, slow, or has never been configured changes nothing for the customer:
 * she already has her order number. A notification is a convenience for the
 * shop; the order is the contract.
 *
 * ---------------------------------------------------------------------------
 * What travels — and what deliberately does not
 * ---------------------------------------------------------------------------
 * A notification is read on a LOCK SCREEN, possibly in front of a customer at
 * the counter. The payload therefore carries three things only:
 *
 *     "Nouvelle commande BEH-2026-0008"
 *     "4 500 DA · Retrait en boutique"
 *
 * the order number, the total, and pickup-or-delivery. NO name, NO telephone
 * number, NO address — those live one tap away, behind the admin session, on
 * the card the click target opens. The click target is `/admin?ouvert=<number>`
 * so the notification opens THAT order, not the board.
 *
 * The payload is end-to-end encrypted with keys the owner's own browser
 * generated (that is what `p256dh` and `auth` are): Google or Mozilla relay an
 * opaque blob and cannot read the order number either. This is why Web Push is
 * compatible with "no external service receives personal data" while an SMS
 * gateway or an e-mail provider would not be.
 *
 * ---------------------------------------------------------------------------
 * Dead devices are deleted, not retried forever
 * ---------------------------------------------------------------------------
 * 404 / 410 from the push service means the subscription is gone for good (app
 * uninstalled, browser data cleared). That row is DELETED. Any other failure —
 * a timeout, a 500 at Google, a network blip — is logged and the row is kept,
 * because the device is probably fine and the next order will reach it.
 */
import webpush, { WebPushError } from "web-push";
import { createTranslator } from "next-intl";
import { formatDzd } from "@/lib/money";
import frMessages from "../../../messages/fr.json";
import { readVapidConfig } from "./config";
import {
  deleteSubscriptionsById,
  endpointOrigin,
  listSubscriptions,
  markDelivered,
} from "./subscriptions";

/**
 * What the service worker receives (see the PUSH block in public/sw.js).
 * `v` is a version tag: an old service worker still installed on the phone must
 * be able to recognise a payload shape it does not know and fall back.
 */
export interface PushPayload {
  v: 1;
  title: string;
  body: string;
  /** Same-origin path to open on click, e.g. "/admin?ouvert=BEH-2026-0008". */
  url: string;
  /** Coalescing key: two pushes for one order replace each other. */
  tag: string;
}

export interface SendOutcome {
  /** False when the VAPID trio is missing: nothing was attempted. */
  configured: boolean;
  /** Devices that accepted the notification. */
  sent: number;
  /** Rows deleted because the push service said the device is gone. */
  removed: number;
  /** Devices that failed for another reason; their row was kept. */
  failed: number;
}

/** Log without personal data and without the endpoint (a device identifier). */
function log(message: string): void {
  console.error(`[push] ${message}`);
}

/**
 * Send one payload to every registered device.
 *
 * Exported for the "Envoyer une notification de test" button, which is the only
 * way the owner can check her phone actually rings without placing a fake order.
 * It resolves — never rejects — with a count of what happened.
 */
export async function sendToOwnerDevices(payload: PushPayload): Promise<SendOutcome> {
  const empty: SendOutcome = { configured: false, sent: 0, removed: 0, failed: 0 };

  const vapid = readVapidConfig();
  if (!vapid) {
    // LOUD for the developer, silent for the customer. One line, once per
    // attempt, saying exactly which command fixes it.
    log(
      "VAPID keys missing or invalid — notification skipped. Run `npm run push:keys` and set NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT.",
    );
    return empty;
  }

  let devices;
  try {
    devices = await listSubscriptions();
  } catch (err) {
    log(`could not read push_subscription — ${describe(err)}`);
    return { ...empty, configured: true };
  }

  if (devices.length === 0) {
    // Not an error: nobody has tapped "Activer les notifications" yet.
    log("no registered device — notification skipped.");
    return { ...empty, configured: true };
  }

  const body = JSON.stringify(payload);
  const delivered: number[] = [];
  const gone: number[] = [];
  let failed = 0;

  // In parallel: one slow push service must not hold up the others, and the
  // whole thing is fire-and-forget anyway.
  await Promise.all(
    devices.map(async (device) => {
      try {
        await webpush.sendNotification(
          { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
          body,
          {
            vapidDetails: vapid,
            // A new order matters now; four weeks later it does not. One hour
            // covers a phone that is off or out of coverage for a while.
            TTL: 3600,
            // Wake the device rather than wait for the next batch: the whole
            // point is that she answers the customer quickly.
            urgency: "high",
            // 10 s socket timeout, so a hanging push service cannot keep a
            // Node handle alive long after the order is done.
            timeout: 10_000,
          },
        );
        delivered.push(device.id);
      } catch (err) {
        if (err instanceof WebPushError && (err.statusCode === 404 || err.statusCode === 410)) {
          // The device is gone for good — uninstalled, or site data cleared.
          gone.push(device.id);
          return;
        }
        failed += 1;
        const status = err instanceof WebPushError ? ` (HTTP ${err.statusCode})` : "";
        // Only the ORIGIN of the endpoint: the full URL is a device identifier
        // and a capability, and log files get shared.
        log(`send failed for ${endpointOrigin(device.endpoint)}${status} — ${describe(err)}`);
      }
    }),
  );

  try {
    await markDelivered(delivered);
    await deleteSubscriptionsById(gone);
    if (gone.length > 0) {
      log(`${gone.length} dead subscription(s) deleted (404/410).`);
    }
  } catch (err) {
    // Bookkeeping only: the notifications themselves already went out.
    log(`subscription bookkeeping failed — ${describe(err)}`);
  }

  return { configured: true, sent: delivered.length, removed: gone.length, failed };
}

/** Error text with no personal data in it, ever. */
function describe(err: unknown): string {
  return err instanceof Error ? `${err.name}: ${err.message}` : String(err);
}

/**
 * The French strings, read straight from messages/fr.json.
 *
 * NOT through `getTranslations()`, for the same reason the Arabic order-item
 * snapshot in src/lib/checkout/actions.ts is not: this runs AFTER the response
 * has been handed back, outside any request scope, and `getTranslations()`
 * would silently have none. `createTranslator` is next-intl's request-free
 * entry point and gives the identical ICU formatting — including the
 * `{fulfillment, select, ...}` branch — in a request, in a script and in a test.
 *
 * The admin is French-only by decision (one user, one language), so the locale
 * is hard-coded rather than guessed from the customer's.
 */
const t = createTranslator({
  locale: "fr",
  messages: frMessages,
  namespace: "admin.push.newOrder",
});

export interface NewOrderInput {
  orderNumber: string;
  totalDzd: number;
  fulfillment: "pickup" | "delivery";
}

/**
 * The exact bytes the owner's phone receives, or null when the order number has
 * a shape we did not produce.
 *
 * Split out from the sending so it can be asserted on its own: the notification
 * TEXT is the part worth checking, and checking it should not need a push
 * service in the loop.
 */
export function buildNewOrderPayload(input: NewOrderInput): PushPayload | null {
  // Belt and braces: this string ends up in a URL. It comes from our own
  // formatOrderNumber(), but a notification that could be made to open an
  // arbitrary path would be a real hole, so the shape is checked here too.
  if (!/^BEH-\d{4}-\d{4,6}$/.test(input.orderNumber)) return null;

  return {
    v: 1,
    title: t("title", { number: input.orderNumber }),
    body: t("body", {
      total: formatDzd(input.totalDzd, "fr"),
      fulfillment: input.fulfillment,
    }),
    // The deep link the orders board already understands: it pre-opens that
    // one card instead of dropping her on the board.
    url: `/admin?ouvert=${encodeURIComponent(input.orderNumber)}`,
    tag: `beh-order-${input.orderNumber}`,
  };
}

/**
 * The contract with the order code: called once, after the transaction commits.
 *
 * Never throws, never rejects, never delays the order.
 */
export async function notifyNewOrder(input: NewOrderInput): Promise<void> {
  try {
    const payload = buildNewOrderPayload(input);
    if (!payload) {
      log("refused to notify: order number has an unexpected shape.");
      return;
    }

    await sendToOwnerDevices(payload);
  } catch (err) {
    // Nothing above is allowed to reach the caller. Not even a formatting bug.
    log(`notifyNewOrder failed — ${describe(err)}`);
  }
}
