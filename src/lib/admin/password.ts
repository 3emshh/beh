/**
 * Password hashing for the single admin account.
 *
 * Pure `node:crypto` scrypt - no extra dependency, no native build, nothing to
 * recompile when Node is upgraded. There is exactly one account (the owner),
 * created by `npm run admin:password` and pasted into `.env.local`; there is no
 * registration, no reset and no user table, so this module never touches the
 * database and stays unit-testable on its own.
 *
 * Stored format (a single opaque string):
 *
 *     scrypt.<N>.<r>.<p>.<saltBase64url>.<hashBase64url>
 *
 * Every character is in [A-Za-z0-9_.-] and that is not cosmetic: "$" USED to be
 * the separator, and Next.js runs dotenv-expand over every value it reads from
 * a .env file, so `ADMIN_PASSWORD_HASH=scrypt$16384$8$1$...` arrived in
 * process.env with `$<word>` stretches replaced by empty strings - a mangled
 * hash, an admin that reports itself "not configured", and no way in. Quoting
 * the value does not help (dotenv strips the quotes before expanding). base64url
 * also drops "+", "/" and "=", so no shell, docker-compose or secrets-manager
 * parser has anything left to chew on either.
 *
 * The parameters travel with the hash so raising the cost later does not
 * invalidate an existing hash. `parseStoredHash` still reads the legacy
 * "$"-separated form, so a hash pasted before this change keeps working.
 */
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";

/** Cost parameters for a NEW hash. Existing hashes carry their own. */
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

/**
 * Upper bounds used when READING a stored hash. The stored string comes from an
 * environment variable, i.e. from a human with a text editor: a typo turning
 * N into 1<<30 would otherwise let a login request allocate gigabytes.
 */
const MAX_N = 1 << 20;
const MAX_R = 64;
const MAX_P = 16;
const MAX_KEY_LENGTH = 128;

type ScryptParams = {
  n: number;
  r: number;
  p: number;
  salt: Buffer;
  keyLength: number;
};

/**
 * Unicode normalisation before hashing. The owner may type her password on a
 * phone keyboard one day and a laptop the next; NFKC makes the two byte
 * sequences identical for accented characters. Applied identically on hash and
 * on verify, so it can never make a correct password fail.
 */
function normalise(password: string): string {
  return password.normalize("NFKC");
}

function scryptAsync(
  password: string,
  salt: Buffer,
  keyLength: number,
  n: number,
  r: number,
  p: number,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(
      normalise(password),
      salt,
      keyLength,
      // The default maxmem (32 MiB) sits just above what N=16384 / r=8 needs
      // (128*N*r = 16 MiB); ask for twice the requirement so a future cost
      // bump does not fail with ERR_CRYPTO_INVALID_SCRYPT_PARAMS.
      { N: n, r, p, maxmem: 128 * n * r * 2 },
      (error, derived) => (error ? reject(error) : resolve(derived)),
    );
  });
}

/** Hash a password into the storable `scrypt.<N>.<r>.<p>.<salt>.<hash>` string. */
export async function hashPassword(password: string): Promise<string> {
  if (typeof password !== "string" || password.length === 0) {
    throw new TypeError("hashPassword expects a non-empty password");
  }
  const salt = randomBytes(SALT_LENGTH);
  const derived = await scryptAsync(password, salt, KEY_LENGTH, SCRYPT_N, SCRYPT_R, SCRYPT_P);
  return [
    "scrypt",
    SCRYPT_N,
    SCRYPT_R,
    SCRYPT_P,
    salt.toString("base64url"),
    derived.toString("base64url"),
  ].join(".");
}

function parseInteger(value: string, max: number): number | null {
  if (!/^[1-9]\d{0,9}$/.test(value)) return null;
  const parsed = Number(value);
  return parsed <= max ? parsed : null;
}

function decodeBase64(value: string, maxBytes: number): Buffer | null {
  // Either alphabet: a new hash is base64url ("-" and "_", unpadded), a hash
  // pasted before the separator change is standard base64 ("+", "/", padded).
  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(value)) return null;
  // Node's base64url decoder also accepts the standard alphabet and padding.
  const buffer = Buffer.from(value, "base64url");
  if (buffer.length === 0 || buffer.length > maxBytes) return null;
  // Reject input that decoding silently truncated (a stray character). Compare
  // in one alphabet, since the input may legitimately be in either.
  const normalised = value.replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  if (buffer.toString("base64url") !== normalised) return null;
  return buffer;
}

/**
 * Split a stored hash string into its parameters and expected digest.
 * Returns null for anything malformed - never throws, so a mistyped
 * ADMIN_PASSWORD_HASH makes the login fail rather than the route crash.
 */
function parseStoredHash(stored: string): { params: ScryptParams; expected: Buffer } | null {
  if (typeof stored !== "string") return null;
  const trimmed = stored.trim();
  // "." is the separator now; "$" is the legacy one (see the module header). A
  // base64url field never contains "$" and a base64 field never contains ".",
  // so the two forms can never be confused.
  const parts = trimmed.split(trimmed.includes(".") ? "." : "$");
  if (parts.length !== 6) return null;
  const [scheme, rawN, rawR, rawP, rawSalt, rawHash] = parts;
  if (scheme !== "scrypt") return null;

  const n = parseInteger(rawN, MAX_N);
  const r = parseInteger(rawR, MAX_R);
  const p = parseInteger(rawP, MAX_P);
  if (n === null || r === null || p === null) return null;
  // scrypt requires N to be a power of two greater than 1.
  if (n < 2 || (n & (n - 1)) !== 0) return null;

  const salt = decodeBase64(rawSalt, 64);
  const expected = decodeBase64(rawHash, MAX_KEY_LENGTH);
  if (!salt || !expected) return null;

  return { params: { n, r, p, salt, keyLength: expected.length }, expected };
}

/** True when `stored` is a syntactically valid hash this module can verify. */
export function isValidPasswordHash(stored: string): boolean {
  return parseStoredHash(stored) !== null;
}

/**
 * Verify a password against a stored hash. Returns false - never throws - for
 * a wrong password, a tampered hash or a malformed hash string.
 */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (typeof password !== "string" || password.length === 0) return false;
  const parsed = parseStoredHash(stored);
  if (!parsed) return false;

  const { params, expected } = parsed;
  let derived: Buffer;
  try {
    derived = await scryptAsync(
      password,
      params.salt,
      params.keyLength,
      params.n,
      params.r,
      params.p,
    );
  } catch {
    return false;
  }
  // Both buffers are keyLength bytes by construction, but timingSafeEqual
  // throws on a length mismatch, so check it rather than trust it.
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

/**
 * Spend the same scrypt work as `verifyPassword` and discard the result.
 *
 * Called when the submitted username does not match, so that "unknown user"
 * and "wrong password" cost the same. Without it the response time tells an
 * attacker which half of the credentials was wrong - which is exactly the half
 * worth guessing first.
 */
export async function burnPasswordWork(password: string): Promise<void> {
  // Still pay the cost for an empty password: it must not be the fast path.
  await hashPassword(typeof password === "string" && password.length > 0 ? password : " ");
}

/** A fresh AUTH_SECRET (or generated password): random bytes as base64url. */
export function generateSecret(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}
