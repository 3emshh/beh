/**
 * A speed bump on admin password guessing.
 *
 * There is exactly ONE account and its username defaults to the guessable
 * "patronne", so the whole search space is the password. Without a brake the
 * only cost is the scrypt work (~30 ms), which is thousands of guesses an hour
 * against a single human-chosen secret. `src/middleware.ts` deliberately does
 * not see /admin or /api, so nothing upstream counts either.
 *
 * The brake costs TIME, not access. That rule is the whole design of this
 * module, and it replaces the two hard refusals it used to return:
 *
 *   no third party's traffic may ever cause the owner's CORRECT password to be
 *   refused.
 *
 * With one account, no reset and no second way in, a counter that answers "no"
 * before the password is verified IS a lockout, and an unauthenticated attacker
 * can hold it: ~31 POSTs a minute to /api/auth/callback/credentials kept the
 * global counter over its cap, ~10 a minute against the guessable username kept
 * her key at its cap, and the form told her "identifiant ou mot de passe
 * incorrect" — she would conclude she had forgotten her own password while every
 * order sat unmovable. So the counters now buy delay:
 *
 *   `failures` — keyed on the submitted username (hashed, so the value itself is
 *   never held in memory), counts FAILED attempts only; a correct password
 *   clears the key. Past MAX_FAILURES in a window each further attempt waits
 *   before its scrypt work instead of being turned away. This is the
 *   anti-guessing brake: a guesser gets ~10 tries a minute and then seconds per
 *   try, which against the 24-character password `npm run admin:password`
 *   generates is not a threat.
 *
 *   `work` — one global bucket with no key (there is one account, so a global
 *   figure is meaningful), drained CONTINUOUSLY rather than reset on a window
 *   boundary. A fixed window let the attacker's own traffic own the boundary and
 *   keep the owner out of the first N slots of every window; a bucket that leaks
 *   has no boundary to own. Past MAX_WORK it, too, only adds delay.
 *
 *   `withLoginWork` — at most MAX_CONCURRENT scrypt computations at a time (each
 *   wants 16 MiB and a core), with a bounded queue. THIS is what closes the
 *   CPU/memory amplification a username-rotating flood would otherwise get:
 *   bounding concurrency bounds the damage without bounding acceptance, which is
 *   what the volume cap was wrongly asked to do.
 *
 * What an attacker can still do, stated plainly: make her login take up to
 * MAX_DELAY_MS, and — only while more than MAX_CONCURRENT + MAX_QUEUED attempts
 * are in flight at the same instant — get an attempt shed as "busy", a condition
 * that clears in milliseconds and that the login form names as such instead of
 * blaming her password. What he cannot do is hold /admin shut.
 *
 * Deliberate limits:
 *
 *  - Process-local. With N instances behind a load balancer the effective
 *    numbers are N times these. This is a speed bump, not a security control;
 *    the security control is the scrypt cost plus that generated password.
 *  - No IP key, on purpose: loi 18-07 says collect nothing you do not need, and
 *    the same reasoning is already written down in
 *    `src/lib/checkout/order-lookup.ts`. A proxy header is only as trustworthy
 *    as the proxy anyway.
 */
import { createHash } from "node:crypto";

const WINDOW_MS = 60_000;
/** Failed attempts per username per window before the delay starts. */
const MAX_FAILURES = 10;
/** Attempts per window, all usernames together, before the delay starts. */
const MAX_WORK = 30;
/** scrypt computations allowed to run at the same time (16 MiB + a core each). */
const MAX_CONCURRENT = 2;
/** Attempts allowed to wait for a slot before load is shed. */
const MAX_QUEUED = 32;
/** Added delay per attempt over a limit, and its ceiling. */
const STEP_MS = 250;
const MAX_DELAY_MS = 5_000;

interface Window {
  count: number;
  resetAt: number;
}

const failures = new Map<string, Window>();

/** A bucket that leaks MAX_WORK per WINDOW_MS, so no window boundary exists. */
let workLevel = 0;
let workUpdatedAt = 0;

/** Slots held by a running scrypt computation, and who is waiting for one. */
let active = 0;
const waiting: Array<() => void> = [];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Hash the username so the map holds no submitted value, and normalise it the
 * same way the credentials comparison does, so "Patronne " and "patronne" share
 * one counter instead of two.
 */
function keyFor(username: string): string {
  return createHash("sha256").update(username.trim().toLowerCase(), "utf8").digest("base64url");
}

/** Drop expired keys once the map gets big, so a username-rotating attack
 *  cannot grow it without bound. */
function prune(now: number): void {
  if (failures.size < 500) return;
  for (const [key, entry] of failures) {
    if (entry.resetAt <= now) failures.delete(key);
  }
}

/** Add this attempt to the global bucket and report by how much it overflows. */
function bumpWork(now: number): number {
  const elapsed = Math.max(0, now - workUpdatedAt);
  workUpdatedAt = now;
  workLevel = Math.max(0, workLevel - (elapsed / WINDOW_MS) * MAX_WORK) + 1;
  return Math.max(0, Math.ceil(workLevel - MAX_WORK));
}

/**
 * Wait for this attempt's turn, then let it proceed to the password check.
 *
 * Returns false ONLY when too many attempts are in flight at once (a load shed
 * that clears in milliseconds). It never returns false because of a counter, so
 * a correct password is always actually verified.
 */
export async function awaitLoginTurn(username: string): Promise<boolean> {
  const now = Date.now();
  const globalOver = bumpWork(now);

  const entry = failures.get(keyFor(username));
  const userOver =
    entry && entry.resetAt > now ? Math.max(0, entry.count - MAX_FAILURES + 1) : 0;

  const overage = Math.max(globalOver, userOver);
  if (overage === 0) return true;

  // Over a limit: pay for it in seconds. Shed only when the queue behind the
  // scrypt semaphore is genuinely full — waiting there any longer would tie up
  // a request handler for nothing.
  if (active + waiting.length >= MAX_CONCURRENT + MAX_QUEUED) return false;
  await sleep(Math.min(STEP_MS * overage, MAX_DELAY_MS));
  return true;
}

/**
 * Run one password computation with at most MAX_CONCURRENT of them at a time.
 *
 * The slot is handed straight from a finishing computation to the next waiter,
 * so `active` is never briefly free for a racing caller to claim twice.
 */
export async function withLoginWork<T>(fn: () => Promise<T>): Promise<T> {
  if (active < MAX_CONCURRENT) active += 1;
  else await new Promise<void>((resolve) => waiting.push(resolve));

  try {
    return await fn();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else active -= 1;
  }
}

/** One failed attempt for this username. Never called on a success. */
export function recordLoginFailure(username: string): void {
  const now = Date.now();
  prune(now);
  const key = keyFor(username);
  const entry = failures.get(key);
  if (!entry || entry.resetAt <= now) failures.set(key, { count: 1, resetAt: now + WINDOW_MS });
  else entry.count += 1;
}

/** A correct password: forget the failures, so no delay outlives the attack. */
export function clearLoginFailures(username: string): void {
  failures.delete(keyFor(username));
}
