/**
 * Product photo storage: the disk side.
 *
 * SERVER ONLY (node:fs, node:path, node:crypto). Never import this from a
 * client component.
 *
 * ---------------------------------------------------------------------------
 * Why files live in ./storage/products and not in public/
 * ---------------------------------------------------------------------------
 * `public/` is a BUILD input: Next.js copies it once and serves it statically.
 * Writing into it at runtime works on a laptop and breaks the moment the app is
 * rebuilt, deployed from a fresh checkout, or run from a read-only image — the
 * photos would silently disappear. So uploads go to `./storage/products/`
 * (gitignored, backed up with the database) and are served by the route handler
 * at /media/products/<file>, which is the ONLY reader of this directory.
 *
 * The seeded rows still point at `/images/products/*.svg` under public/. Both
 * kinds of URL coexist in `product_image.url`: nothing here touches them.
 *
 * ---------------------------------------------------------------------------
 * Why there is no image library
 * ---------------------------------------------------------------------------
 * A phone camera JPEG is 3-8 MB. Resizing it on the server would mean `sharp`
 * (a native dependency, forbidden here: no new packages), so the DOWNSCALING
 * HAPPENS IN THE BROWSER — see src/components/admin/products/photo-upload.tsx,
 * which draws the file into a <canvas> at a 1600 px max edge and re-encodes it
 * as JPEG at ~0.82 before it ever leaves the phone. This module therefore only
 * validates and writes bytes: it never decodes an image.
 *
 * Which is exactly why the validation below reads the MAGIC BYTES instead of
 * trusting `File.type` or the extension: the client is the owner's browser
 * today, and an unauthenticated stranger's curl tomorrow if a session ever
 * leaks. A file that is not really a JPEG / PNG / WebP is refused.
 */
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/** Public URL prefix of every uploaded photo. Stored in product_image.url. */
export const MEDIA_URL_PREFIX = "/media/products/";

/**
 * Hard cap on one uploaded body, ~2 MB.
 *
 * The browser sends a 1600 px JPEG at quality 0.82, which lands between 150 KB
 * and 600 KB for a phone photo. 2 MB leaves room for an unusually detailed
 * picture and still refuses the raw 8 MB original — which would mean the
 * downscaling silently failed, or that the request did not come from the form.
 */
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

/** The three formats accepted, with the extension each one is stored under. */
const FORMATS = [
  { mime: "image/jpeg", extension: "jpg" },
  { mime: "image/png", extension: "png" },
  { mime: "image/webp", extension: "webp" },
] as const;

export type UploadMime = (typeof FORMATS)[number]["mime"];
export type UploadExtension = (typeof FORMATS)[number]["extension"];

/** Content types the upload endpoint accepts (also the form's `accept` list). */
export const ACCEPTED_UPLOAD_MIMES: readonly UploadMime[] = FORMATS.map((format) => format.mime);

/**
 * A generated filename and nothing else: a v4 UUID plus one of three
 * extensions. Both the writer and the reader use THIS regex, so a name that can
 * be served is by construction a name we generated.
 *
 * No slash, no backslash, no dot beyond the extension separator, no percent
 * sign: `..`, `../etc/passwd`, `C:\Windows\...` and `..%2f..` all fail it.
 */
const STORED_FILENAME =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|webp)$/;

/** True when `name` is exactly one filename this module could have generated. */
export function isStoredFilename(name: string): boolean {
  return STORED_FILENAME.test(name);
}

/** True when `url` is one of our own /media/products/<generated name> URLs. */
export function isStoredMediaUrl(url: string): boolean {
  return url.startsWith(MEDIA_URL_PREFIX) && isStoredFilename(url.slice(MEDIA_URL_PREFIX.length));
}

/**
 * Absolute path of the storage directory.
 *
 * Relative to `process.cwd()`, which is the project root for `next dev`,
 * `next start` and every `tsx scripts/*` run. Resolved per call rather than
 * cached, so a script or a test can chdir first.
 */
export function storageDir(): string {
  return path.resolve(process.cwd(), "storage", "products");
}

/**
 * Absolute path of one stored photo, or null when the name is not exactly one
 * generated filename or when the resolved path escapes the storage directory.
 *
 * Two independent checks on purpose: the regex is the real gate, and the
 * containment assertion is the belt for a future caller that loosens it.
 */
export function storedFilePath(name: string): string | null {
  if (!isStoredFilename(name)) return null;

  const dir = storageDir();
  const resolved = path.resolve(dir, name);
  if (resolved !== path.join(dir, name)) return null;
  if (!resolved.startsWith(dir + path.sep)) return null;

  return resolved;
}

/** Content type to serve a stored file with, derived from its own extension. */
export function contentTypeFor(name: string): UploadMime | null {
  const extension = name.slice(name.lastIndexOf(".") + 1).toLowerCase();
  return FORMATS.find((format) => format.extension === extension)?.mime ?? null;
}

/**
 * Sniff the real format from the first bytes.
 *
 *   JPEG  FF D8 FF
 *   PNG   89 50 4E 47 0D 0A 1A 0A
 *   WebP  "RIFF" ???? "WEBP"
 *
 * Returns null for anything else — a PHP file renamed .jpg, an SVG, a PDF, a
 * text file, a truncated upload.
 */
export function sniffImageFormat(
  bytes: Uint8Array,
): { mime: UploadMime; extension: UploadExtension } | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", extension: "jpg" };
  }

  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length >= png.length && png.every((byte, index) => bytes[index] === byte)) {
    return { mime: "image/png", extension: "png" };
  }

  // "RIFF" .... "WEBP": the 4-byte size field between the two tags is not
  // checked, only the tags themselves.
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mime: "image/webp", extension: "webp" };
  }

  return null;
}

/** Message KEYS (never sentences): the UI resolves them in French. */
export type UploadError =
  | "admin.products.upload.tooLarge"
  | "admin.products.upload.wrongType"
  | "admin.products.upload.failed";

export type SaveUploadResult =
  | { ok: true; url: string; file: string; bytes: number }
  | { ok: false; error: UploadError };

/**
 * Validate `bytes` and write them under a generated name.
 *
 * Order matters: size first (cheap), then the magic bytes, then the write. The
 * declared content type is never consulted.
 *
 * Nothing about the file is logged — not its original name, not its size: a
 * photo the owner took is business data, and the log is not the place for it.
 */
export async function saveUploadedImage(bytes: Uint8Array): Promise<SaveUploadResult> {
  if (bytes.length === 0) return { ok: false, error: "admin.products.upload.wrongType" };
  if (bytes.length > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "admin.products.upload.tooLarge" };
  }

  const format = sniffImageFormat(bytes);
  if (!format) return { ok: false, error: "admin.products.upload.wrongType" };

  const file = `${randomUUID()}.${format.extension}`;
  const dir = storageDir();

  try {
    await mkdir(dir, { recursive: true });
    // `flag: "wx"` fails instead of overwriting: a UUID collision must never
    // silently replace another product's photo.
    await writeFile(path.join(dir, file), bytes, { flag: "wx" });
  } catch {
    return { ok: false, error: "admin.products.upload.failed" };
  }

  return { ok: true, url: `${MEDIA_URL_PREFIX}${file}`, file, bytes: bytes.length };
}

/**
 * Read one stored photo, or null when the name is refused or the file is gone.
 * The route handler turns null into a 404 without saying which of the two it was.
 */
export async function readStoredImage(
  name: string,
): Promise<{ bytes: Buffer; contentType: UploadMime } | null> {
  const filePath = storedFilePath(name);
  const contentType = filePath ? contentTypeFor(name) : null;
  if (!filePath || !contentType) return null;

  try {
    return { bytes: await readFile(filePath), contentType };
  } catch {
    return null;
  }
}
