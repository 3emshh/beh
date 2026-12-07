/**
 * The VAPID configuration, read once per call from the environment.
 *
 * SERVER ONLY (`readVapidConfig` returns the PRIVATE key; never import it from
 * a client component). The public key alone travels to the browser, and it does
 * so as a PROP handed down by a server component — see the note below.
 *
 * ---------------------------------------------------------------------------
 * Why the public key is not read as `process.env.NEXT_PUBLIC_...` in the client
 * ---------------------------------------------------------------------------
 * `NEXT_PUBLIC_*` is INLINED INTO THE BUNDLE by `next build`. The build here is
 * required to succeed with no database and no keys at all, so a build made
 * before the owner generated her pair would bake in an empty string and the
 * only fix would be a rebuild — on a phone-run shop, that is a fix nobody makes.
 * `/admin` is `force-dynamic`, so the server reads the variable at REQUEST time
 * and passes it down: adding the three lines to .env.local and restarting is
 * enough. The variable keeps the NEXT_PUBLIC_ prefix because the value really is
 * public (it identifies the server to the push service) and because that is the
 * name every Web Push tutorial and .env.example already uses.
 *
 * ---------------------------------------------------------------------------
 * Absent keys are a legitimate state
 * ---------------------------------------------------------------------------
 * A storefront-only deployment, or a shop that simply has not set them up yet,
 * must keep taking orders. Everything here therefore returns `null` instead of
 * throwing; the sender logs ONE line for the developer and the /admin panel
 * says `admin.push.notConfigured` (a calm sentence in Réglages) to the owner.
 */

export interface VapidConfig {
  /** base64url P-256 public key — safe to hand to the browser. */
  publicKey: string;
  /** base64url private key — NEVER leaves the server. */
  privateKey: string;
  /** "mailto:..." or "https://..." — who to contact about this server. */
  subject: string;
}

function clean(value: string | undefined): string {
  return (value ?? "").trim();
}

/**
 * A subject the VAPID spec accepts. web-push validates this itself and throws;
 * catching it here means a typo degrades to "not configured" (order still
 * placed, one log line) instead of an exception inside the order path.
 */
function validSubject(subject: string): boolean {
  return subject.startsWith("mailto:") || subject.startsWith("https://");
}

/**
 * The full trio, or null when Web Push is not configured.
 *
 * Not memoised on purpose: `next start` reads the environment at process start,
 * but the dev server does not restart on an .env change, and a cached `null`
 * would outlive the fix.
 */
export function readVapidConfig(): VapidConfig | null {
  const publicKey = clean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY);
  const privateKey = clean(process.env.VAPID_PRIVATE_KEY);
  const subject = clean(process.env.VAPID_SUBJECT);

  if (!publicKey || !privateKey || !subject) return null;
  if (!validSubject(subject)) return null;

  return { publicKey, privateKey, subject };
}

/**
 * The public key to hand to `PushManager.subscribe()`, or null.
 *
 * Deliberately requires the WHOLE trio: a browser that subscribed against a
 * public key whose private half is missing would sit there registered and never
 * receive anything, and the owner would believe notifications work.
 */
export function readVapidPublicKey(): string | null {
  return readVapidConfig()?.publicKey ?? null;
}

/** True when a notification can actually be sent. */
export function isPushConfigured(): boolean {
  return readVapidConfig() !== null;
}

let missingLogged = false;

/**
 * One line in the server log when Réglages is opened without the keys, once
 * per process. Her screen says only that the notifications are not ready yet
 * (ronde 6); the command that fixes it belongs here, for whoever runs the site.
 */
export function logMissingVapidOnce(): void {
  if (missingLogged) return;
  missingLogged = true;
  console.error(
    "[push] VAPID keys missing or invalid: Réglages shows notifications as not ready. Run `npm run push:keys` and set NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT.",
  );
}
