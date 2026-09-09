/**
 * Auth.js v5 configuration for the single admin account.
 *
 * One account, no registration, no password reset, no sign-up route: the shop
 * has exactly one owner and customers never get an account (hard constraint).
 * Credentials live in three environment variables and are read HERE, inside
 * functions - never at import time - so that importing this module can never
 * crash a storefront that has no admin configured.
 *
 *   AUTH_SECRET          signs the JWT session cookie
 *   ADMIN_USERNAME       the owner's login
 *   ADMIN_PASSWORD_HASH  `scrypt.<N>.<r>.<p>.<salt>.<hash>` from `npm run admin:password`
 *
 * Session strategy is "jwt": no adapter, no session table. There is one user;
 * a database session would buy nothing and add a query to every admin request
 * on a phone connection.
 */
import { createHash, timingSafeEqual } from "node:crypto";
import { CredentialsSignin, type NextAuthConfig, type Session } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import {
  awaitLoginTurn,
  clearLoginFailures,
  recordLoginFailure,
  withLoginWork,
} from "@/lib/admin/login-throttle";
import { burnPasswordWork, isValidPasswordHash, verifyPassword } from "@/lib/admin/password";

/** The one user id in the system. The owner is the only account. */
export const ADMIN_USER_ID = "owner";

/**
 * The code the login form uses to say "too many attempts at once" instead of
 * "wrong password". Auth.js v5 propagates only `code` out of a CredentialsSignin,
 * not a message, so the string has to be the whole channel.
 */
export const LOGIN_THROTTLED_CODE = "throttled";

/**
 * Thrown when the login brake shed this attempt (see
 * `src/lib/admin/login-throttle.ts`). A distinct error, not a `return null`,
 * because the owner must never be told her password is wrong when it was never
 * checked.
 */
class LoginThrottled extends CredentialsSignin {
  code = LOGIN_THROTTLED_CODE;
}

export type AdminEnv = {
  username: string;
  passwordHash: string;
};

/**
 * Read and validate the admin environment. Returns null when the admin has not
 * been configured yet (fresh clone, storefront-only deployment) or when a value
 * is unusable - a truncated hash, an empty username, a placeholder secret.
 *
 * Never throws and never logs the values.
 */
export function readAdminEnv(): AdminEnv | null {
  const username = process.env.ADMIN_USERNAME?.trim();
  const passwordHash = process.env.ADMIN_PASSWORD_HASH?.trim();
  const secret = process.env.AUTH_SECRET?.trim();

  if (!username || !passwordHash || !secret) return null;
  // A short secret is not a secret; Auth.js would accept it silently.
  if (secret.length < 16) return null;
  if (!isValidPasswordHash(passwordHash)) return null;

  return { username, passwordHash };
}

/** True when AUTH_SECRET, ADMIN_USERNAME and ADMIN_PASSWORD_HASH are all usable. */
export function adminIsConfigured(): boolean {
  return readAdminEnv() !== null;
}

/**
 * Compare two usernames without leaking their length or their common prefix
 * through timing. Hashing first makes both buffers 32 bytes, which is what
 * timingSafeEqual needs; the username is not a secret, but the comparison is
 * on the same code path as the password check and cheap to get right.
 */
export function usernameMatches(submitted: string, expected: string): boolean {
  const a = createHash("sha256").update(submitted.trim().toLowerCase(), "utf8").digest();
  const b = createHash("sha256").update(expected.trim().toLowerCase(), "utf8").digest();
  return timingSafeEqual(a, b);
}

/**
 * A fingerprint of the credentials a session was minted with.
 *
 * The cookie is signed with AUTH_SECRET, so changing the username or the
 * password hash alone would otherwise leave every issued cookie valid for the
 * rest of its 30-day life - which is exactly the wrong answer to "I think my
 * password leaked". Carrying this digest in the token and re-checking it on
 * every request makes `npm run admin:password` a real revocation lever, without
 * an adapter, a session table or a database round trip.
 *
 * It is a sha256 of two values that never leave the server, and it is never put
 * on the session object handed to the client.
 */
export function credentialFingerprint(env: AdminEnv): string {
  // NUL between the two fields: neither can contain it, so no two different
  // credential pairs can ever produce the same input string.
  return createHash("sha256")
    .update(`${env.username}\u0000${env.passwordHash}`, "utf8")
    .digest("base64url");
}

/** True when `value` is the fingerprint of the credentials configured NOW. */
export function credentialFingerprintMatches(value: unknown): boolean {
  const env = readAdminEnv();
  if (!env || typeof value !== "string" || value.length === 0) return false;
  const submitted = Buffer.from(value, "utf8");
  const expected = Buffer.from(credentialFingerprint(env), "utf8");
  if (submitted.length !== expected.length) return false;
  return timingSafeEqual(submitted, expected);
}

const credentialsSchema = z.object({
  // Generous bounds only: the real check is the hash comparison. The upper
  // bound stops a megabyte-long "password" from being handed to scrypt.
  username: z.string().min(1).max(200),
  password: z.string().min(1).max(1024),
});

export const authConfig: NextAuthConfig = {
  // Self-hosted behind a reverse proxy: there is no Vercel header to trust, so
  // the host from the request is what we have. Setting the optional AUTH_URL in
  // production (see .env.example) pins Auth.js's same-origin redirect allowlist
  // to the real domain instead of deriving it from the Host header.
  trustHost: true,
  // Do not let a proxy header decide whether the admin session cookie is Secure.
  // Auth.js otherwise derives that flag (and the `__Secure-` name prefix) from
  // x-forwarded-proto: a proxy that terminates TLS but forgets to forward that
  // header would hand out a 30-day admin cookie over plain http.
  //
  // Decided here, and decided CLOSED: only an origin that is explicitly plain
  // http turns the flag off - which is the one case where a browser would drop a
  // Secure cookie, i.e. a `next start` smoke test over http://localhost:3210.
  // An unset or unrecognised value in production stays Secure; a missing
  // variable must never be the reason a 30-day admin cookie travels in clear.
  //
  // AUTH_URL first, because it is read at RUNTIME. NEXT_PUBLIC_SITE_URL is
  // inlined into the bundle by `next build`, so on a build-once/deploy-many
  // setup it is frozen at whatever the build machine had - it can only be a
  // fallback here, never the deciding value in production.
  useSecureCookies: (() => {
    const origin = (process.env.AUTH_URL ?? process.env.NEXT_PUBLIC_SITE_URL)?.trim();
    if (origin?.startsWith("http://")) return false;
    if (origin?.startsWith("https://")) return true;
    return process.env.NODE_ENV === "production";
  })(),
  session: {
    strategy: "jwt",
    // The owner works from her phone all day; re-typing a password every hour
    // would push her back to doing everything in Instagram DMs.
    maxAge: 30 * 24 * 60 * 60,
  },
  pages: {
    signIn: "/admin/login",
    error: "/admin/login",
  },
  providers: [
    Credentials({
      name: "admin",
      credentials: {
        username: { label: "Identifiant", type: "text" },
        password: { label: "Mot de passe", type: "password" },
      },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;
        const { username, password } = parsed.data;

        // The brake, BEFORE any scrypt work: this is the one choke point both
        // /admin/login and a raw POST to /api/auth/callback/credentials pass
        // through, so it cannot be bypassed by skipping the form. It DELAYS an
        // attempt that is over a limit and then lets it through - it must never
        // refuse a password it has not checked, or an attacker could lock the
        // owner out of her own shop. The one exception is a momentary load shed,
        // which is reported as such rather than as a bad password. See
        // src/lib/admin/login-throttle.ts.
        if (!(await awaitLoginTurn(username))) throw new LoginThrottled();

        const env = readAdminEnv();
        if (!env) {
          // Not configured: still burn the work, so an unconfigured deployment
          // answers as slowly as a configured one and reveals nothing.
          await withLoginWork(() => burnPasswordWork(password));
          recordLoginFailure(username);
          return null;
        }

        if (!usernameMatches(username, env.username)) {
          // Unknown user: spend the same scrypt work as a real verification so
          // the response time does not say which half was wrong.
          await withLoginWork(() => burnPasswordWork(password));
          recordLoginFailure(username);
          return null;
        }

        if (!(await withLoginWork(() => verifyPassword(password, env.passwordHash)))) {
          recordLoginFailure(username);
          return null;
        }

        // Correct password: forget the failed attempts, so no delay an attacker
        // built up on her username outlives his attack.
        clearLoginFailures(username);

        // No e-mail, no image: there is no user profile to show anywhere.
        return { id: ADMIN_USER_ID, name: env.username };
      },
    }),
  ],
  callbacks: {
    /**
     * Pin every token to the one account id: there is exactly one user, so the
     * subject carries no information and nothing downstream keys off it.
     *
     * The token also carries a fingerprint of the credentials it was minted
     * with. The cookie itself is only bound to AUTH_SECRET, so without this a
     * new ADMIN_PASSWORD_HASH would leave a stolen session alive for the rest of
     * its 30-day maxAge; the `session` callback below re-checks the fingerprint
     * against the credentials configured NOW, which is what makes
     * `npm run admin:password` actually sign an old cookie out.
     */
    async jwt({ token, user }) {
      if (user) {
        token.sub = ADMIN_USER_ID;
        const env = readAdminEnv();
        if (env) token.fp = credentialFingerprint(env);
      }
      return token;
    },
    async session({ session, token }) {
      // Rotating ADMIN_USERNAME or ADMIN_PASSWORD_HASH must really revoke an
      // issued cookie. A token minted under other credentials - or one with no
      // fingerprint at all, i.e. issued before this check existed - is refused
      // rather than grandfathered.
      if (!credentialFingerprintMatches(token.fp)) {
        // No `user`, so `isSignedIn()` is false and the layout sends her to the
        // login page. The fingerprint is never copied onto the session: it is
        // derived from the password hash and the browser has no use for it.
        return { ...session, user: undefined } as unknown as Session;
      }
      if (session.user) session.user.id = token.sub ?? ADMIN_USER_ID;
      return session;
    },
  },
};
