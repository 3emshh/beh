/**
 * POST /admin/push/resubscribe — the phone renewed its own subscription.
 *
 * ---------------------------------------------------------------------------
 * Why this exists next to the server action that does the same thing
 * ---------------------------------------------------------------------------
 * `subscribeToOrderNotifications` (src/lib/push/actions.ts) is called by the
 * /admin panel, from a page, on a tap. This endpoint is called by the SERVICE
 * WORKER, from `pushsubscriptionchange`, with no page open at all — the browser
 * rotated the subscription and the worker is taking a fresh one before the next
 * order arrives. A server action cannot be invoked from a worker (it needs the
 * client runtime and the action id the bundle carries), so the same work needs
 * a plain HTTP door.
 *
 * It lives under /admin on purpose: src/middleware.ts skips /admin entirely, so
 * next-intl never rewrites this URL into /fr/admin/... (which would 404).
 *
 * SECURITY. `requireAdmin()` is the first statement, exactly as in the action.
 * A service-worker `fetch` with `credentials: "same-origin"` carries the admin
 * session cookie, so the gate is the same one and this adds no way in: without
 * a session it is a 401 and nothing is written. A stranger who guessed the URL
 * could otherwise register their own phone and receive every order the shop
 * takes.
 *
 * The body is the browser's own `PushSubscription.toJSON()`, which is nested
 * (`{ endpoint, keys: { p256dh, auth } }`); it is flattened and then handed to
 * the SAME `subscriptionInputSchema` the action uses, so both doors enforce one
 * set of rules.
 *
 * Nothing is logged. An endpoint identifies a device and is a capability:
 * whoever holds it can wake that phone. The answer is a bare `{ ok }` — the
 * worker has no UI to show a message in.
 */
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { saveSubscription, subscriptionInputSchema } from "@/lib/push/subscriptions";

/** postgres.js (through the db). Never the edge runtime. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The shape `PushSubscription.toJSON()` produces. Sizes are checked below. */
const browserSubscriptionSchema = z.object({
  endpoint: z.string(),
  keys: z.object({ p256dh: z.string(), auth: z.string() }),
});

function json(body: unknown, status: number): Response {
  return Response.json(body, {
    status,
    headers: {
      "cache-control": "no-store, max-age=0",
      "x-robots-tag": "noindex, nofollow",
    },
  });
}

export async function POST(request: Request): Promise<Response> {
  try {
    await requireAdmin();
  } catch {
    // A STATUS, never a redirect. `fetch` follows redirects by default, so a
    // 302 to /admin/login would come back to the worker as a 200 HTML page and
    // it would record a renewal that never happened — the exact silent failure
    // this endpoint exists to prevent.
    return json({ ok: false }, 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false }, 400);
  }

  const shape = browserSubscriptionSchema.safeParse(body);
  if (!shape.success) return json({ ok: false }, 400);

  const parsed = subscriptionInputSchema.safeParse({
    endpoint: shape.data.endpoint,
    p256dh: shape.data.keys.p256dh,
    auth: shape.data.keys.auth,
    // The worker does not send one; the request header is the same browser and
    // keeps the row's "which device is this" label after a rotation.
    userAgent: (request.headers.get("user-agent") ?? "").slice(0, 300),
  });
  if (!parsed.success) return json({ ok: false }, 400);

  try {
    // Upserts on the endpoint, so a rotation that produced a value we already
    // hold refreshes the row instead of duplicating the device.
    await saveSubscription(parsed.data);
  } catch {
    // The exception is not logged: its message can contain the endpoint.
    return json({ ok: false }, 500);
  }

  return json({ ok: true }, 200);
}
