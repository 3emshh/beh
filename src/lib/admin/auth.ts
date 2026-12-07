/**
 * The admin authorisation gate.
 *
 * SERVER ONLY. Two rules, and they are not interchangeable:
 *
 *  1. `src/app/(admin)/admin/layout.tsx` redirects a visitor without a session
 *     to /admin/login. That is a convenience, not a security boundary.
 *  2. EVERY admin server action starts with `await requireAdmin()`. A server
 *     action is a POST endpoint with a public, guessable id: it is reachable
 *     without ever rendering the layout that "protects" it. The layout check
 *     alone would leave every mutation open.
 *
 * `requireAdmin()` throws. It is not meant to produce a nice message for the
 * owner - it is the last line of defence against a request that should not
 * exist. Actions catch nothing and let it become a 500.
 */
import { auth } from "@/auth";
import { adminIsConfigured, readAdminEnv, usernameMatches } from "@/auth.config";

let missingLogged = false;

/**
 * True when AUTH_SECRET, ADMIN_USERNAME and ADMIN_PASSWORD_HASH are usable.
 *
 * When they are not, her screen says only that the dashboard is not ready yet
 * (ronde 6: no developer text on her screen). The command that fixes it goes
 * to the server log, once per process.
 */
export async function isAdminConfigured(): Promise<boolean> {
  const configured = adminIsConfigured();
  if (!configured && !missingLogged) {
    missingLogged = true;
    console.error(
      "[admin] AUTH_SECRET, ADMIN_USERNAME or ADMIN_PASSWORD_HASH missing: the dashboard shows itself as not ready. Run `npm run admin:password` and set the three variables in .env.local.",
    );
  }
  return configured;
}

/**
 * Read the admin session, or null.
 *
 * Checks the configuration first on purpose: `auth()` throws
 * `MissingSecretError` when AUTH_SECRET is absent, and the whole point is that
 * a storefront-only deployment renders a French "not configured" notice instead
 * of a stack trace.
 */
export async function getAdminSession() {
  const env = readAdminEnv();
  if (!env) return null;

  let session;
  try {
    session = await auth();
  } catch {
    // A malformed cookie or an AUTH_SECRET that changed since it was issued:
    // treat it as "not signed in" rather than crashing the page. Nothing is
    // logged - the value is a credential.
    return null;
  }

  // Rotating ADMIN_USERNAME must really sign the old cookie out. The token
  // carries the name it was minted with; compare it to the name configured NOW,
  // with the same normalisation the Credentials provider used, so a rename
  // cannot leave a live 30-day session behind. (The session callback in
  // src/auth.config.ts does the same for the password hash, via the credential
  // fingerprint; this is the second half of the same lever, at the one gate
  // every caller shares.)
  const name = session?.user?.name;
  if (!name || !usernameMatches(name, env.username)) return null;

  return session;
}

/** True when the current request carries a valid admin session. */
export async function isSignedIn(): Promise<boolean> {
  const session = await getAdminSession();
  return Boolean(session?.user);
}

/**
 * Throw unless the current request carries a valid admin session.
 * First line of every admin server action.
 */
export async function requireAdmin(): Promise<void> {
  if (!(await isSignedIn())) {
    throw new Error("requireAdmin: no admin session for this request");
  }
}
