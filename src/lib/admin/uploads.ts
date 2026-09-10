/**
 * Product photo storage: validate, RE-ENCODE, write, read back.
 *
 * SERVER ONLY (node:fs, node:path, node:crypto, sharp). Never import this from a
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
 * kinds of URL coexist in `product_image.url`: nothing here touches them, and
 * `isStoredMediaUrl` deliberately answers false for them — the piece/lot action
 * accepts that second shape with its own rule.
 *
 * ---------------------------------------------------------------------------
 * Why the server resizes, even though the browser already did
 * ---------------------------------------------------------------------------
 * `src/components/admin/products/photo-upload.tsx` draws the picture into a
 * <canvas> at a 1600 px max edge before uploading. That is a COURTESY to the
 * owner's mobile data — it turns an 8 MB upload into a 400 KB one — and nothing
 * more. It is client-side, so it is not a guarantee: a caller with a session
 * cookie and curl skips it entirely, and a phone whose canvas ran out of memory
 * could conceivably send something else.
 *
 * What actually happens to the stored bytes, so the decisions below rest on it:
 * /media/** returns the file as raw bytes with a one-year immutable cache, and
 * the STOREFRONT then puts those bytes through next/image (`ProductImage` sets
 * `unoptimized` only for the seeded SVGs, which the optimizer refuses). So the
 * stored file is the SOURCE the optimizer resizes from — it is fetched in full
 * for every cold variant it generates — and it is downloaded verbatim by the
 * two admin surfaces that show a plain preview (the product list row and the
 * upload thumbnails), on the owner's own mobile data.
 *
 * The conclusion is unchanged either way: an unresized 12 MP photo must never
 * reach disk. The server therefore re-encodes every accepted upload itself:
 *
 *   rotate()  — apply the EXIF orientation, THEN resize. A phone shoots
 *               4000×3000 with an "rotate 90°" flag; resizing before rotating
 *               would cap the wrong edge and the picture would be sideways once
 *               the flag is dropped.
 *   resize()  — long edge at most MAX_STORED_EDGE, `fit: "inside"` (keep the
 *               aspect ratio, never crop) and `withoutEnlargement: true` (a
 *               600 px picture stays 600 px instead of being blown up).
 *   webp()    — one output format for everything stored (see below).
 *
 * THE ORIGINAL IS NEVER WRITTEN TO DISK. Only the re-encoded buffer is.
 *
 * ---------------------------------------------------------------------------
 * PRIVACY: metadata is dropped, and that is the point of not calling withMetadata()
 * ---------------------------------------------------------------------------
 * A photo taken with a phone carries an EXIF block: the GPS coordinates where it
 * was taken, the device serial, the timestamp. The owner photographs her stock
 * inside the shop in Bab Ezzouar — and sometimes at home. Publishing a product
 * image with its EXIF intact would publish the shop's and her home's exact
 * position to every visitor, permanently, in a file we serve with a one-year
 * cache. sharp drops all metadata unless `withMetadata()` is called, so the fix
 * is to NOT call it: there is no `withMetadata()` anywhere in this file, and
 * adding one would be a real personal-data leak, not a nicety. (The orientation
 * survives anyway, because `rotate()` bakes it into the pixels.)
 *
 * ---------------------------------------------------------------------------
 * One stored format: WebP
 * ---------------------------------------------------------------------------
 * Everything accepted (JPEG, PNG, WebP) is stored as WebP at quality 80, so the
 * extension, the content type and the encoder are one thing instead of three —
 * one branch to get wrong instead of three.
 *
 * WebP over JPEG for the bytes on disk: at a visually equivalent quality it is
 * 25-35 % smaller, which is 25-35 % off what the admin surfaces download
 * directly and off what the image optimizer has to read for every variant it
 * builds. PNG was not kept as a pass-through because a photograph of a dress
 * never needs a lossless channel and a PNG of a 1600 px photo is several
 * megabytes. The support cost is nil in 2026: WebP is universal on Android and
 * has shipped in Safari since iOS 14 (2020).
 *
 * The consequence, accepted knowingly: a photo is lossily encoded three times
 * — canvas JPEG 0.82 in the browser, sharp WebP 80 here, next/image WebP 75 on
 * the way out. At these settings the visible cost is nil, and the alternative
 * (serving the 1600 px file itself to every phone) spends far more of the
 * mobile data this whole pipeline exists to protect.
 *
 * ---------------------------------------------------------------------------
 * Why the magic bytes are still read before sharp sees the buffer
 * ---------------------------------------------------------------------------
 * sharp would happily decode formats we do not want to accept (SVG — which is a
 * script container — TIFF, AVIF, PDF via some builds). Sniffing first keeps the
 * accepted input set to exactly three raster formats and refuses everything else
 * before a decoder touches it. `File.type` and the extension are never trusted.
 */
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

/** Public URL prefix of every uploaded photo. Stored in product_image.url. */
export const MEDIA_URL_PREFIX = "/media/products/";

/**
 * Hard cap on one uploaded body, 12 MB.
 *
 * It used to be 2 MB, sized for what the browser's canvas downscale produces
 * (150-600 KB) and nothing more. That number was only defensible while the
 * server refused to resize: it made the client-side downscale mandatory, and an
 * owner whose phone failed to downscale simply could not add a photo.
 *
 * Now that the server re-encodes every upload, accepting the ORIGINAL is fine —
 * and a 12 MP phone JPEG is 4-12 MB. 12 MB covers it while still refusing the
 * absurd (a RAW export, a video renamed .jpg, a disk-filling POST). The cap is
 * enforced by the route WHILE the body streams in, so nothing beyond it is ever
 * buffered.
 */
export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;

/**
 * Longest edge of a stored photo, in pixels.
 *
 * Chosen against the storefront, not arbitrarily: product cards are shown in a
 * 4/5 box at up to 320 CSS px, so 1600 px still leaves room for a retina zoom on
 * the product page and for a future crop. Same number as the browser-side
 * downscale, so a photo that went through both is resized exactly once.
 */
export const MAX_STORED_EDGE = 1600;

/** WebP quality of the stored file. 80 is where the artefacts stop showing. */
const OUTPUT_QUALITY = 80;

/**
 * Refuse a decompression bomb before allocating for it: 12 MB of PNG can declare
 * hundreds of megapixels, and sharp's own default limit (~268 MP) is a gigabyte
 * of RAM. 80 MP is past any phone camera, panoramas included.
 */
const MAX_INPUT_PIXELS = 80_000_000;

/** The three formats accepted as INPUT, decided by their magic bytes. */
const INPUT_FORMATS = [
  { mime: "image/jpeg", extension: "jpg" },
  { mime: "image/png", extension: "png" },
  { mime: "image/webp", extension: "webp" },
] as const;

export type UploadMime = (typeof INPUT_FORMATS)[number]["mime"];
export type UploadExtension = (typeof INPUT_FORMATS)[number]["extension"];

/**
 * The single format anything is ever STORED as. See the header. The content
 * type that goes with it is not a second constant: `contentTypeFor()` derives it
 * from the extension, so the stored name and the served header cannot drift.
 */
const OUTPUT_EXTENSION = "webp" satisfies UploadExtension;

/** Content types the upload endpoint accepts (also the form's `accept` list). */
export const ACCEPTED_UPLOAD_MIMES: readonly UploadMime[] = INPUT_FORMATS.map(
  (format) => format.mime,
);

/**
 * A generated filename and nothing else: a v4 UUID plus an extension. Both the
 * writer and the reader use THIS regex, so a name that can be served is by
 * construction a name we generated.
 *
 * The write side only ever produces `.webp` now. The read side still accepts
 * `.jpg` and `.png` on purpose: files written before the sharp pipeline existed
 * are already on disk and referenced by `product_image.url` rows, and dropping
 * them from the regex would 404 a product photo to punish it for its age. New
 * names cannot be jpg/png, so the set only shrinks over time.
 *
 * No slash, no backslash, no dot beyond the extension separator, no percent
 * sign: `..`, `../etc/passwd`, `C:\Windows\...` and `..%2f..` all fail it.
 */
const STORED_FILENAME =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:webp|jpg|png)$/;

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
  return INPUT_FORMATS.find((format) => format.extension === extension)?.mime ?? null;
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
 * Re-encode `bytes` into the stored format: EXIF rotation applied, long edge
 * capped, metadata dropped.
 *
 * Returns null when sharp cannot decode the buffer — which after the magic-byte
 * check means a truncated or corrupt file, or one past MAX_INPUT_PIXELS. That is
 * the caller's picture, not our disk, so it maps to `wrongType`.
 *
 * No `withMetadata()`: see the privacy note in the file header. Dropping EXIF is
 * the reason this function exists as much as the resize is.
 */
async function reencode(bytes: Uint8Array): Promise<Buffer | null> {
  try {
    return await sharp(bytes, { limitInputPixels: MAX_INPUT_PIXELS })
      // Orientation FIRST: `rotate()` with no argument reads the EXIF flag and
      // bakes it into the pixels, so the resize below caps the edge a human
      // would call the long one.
      .rotate()
      .resize({
        width: MAX_STORED_EDGE,
        height: MAX_STORED_EDGE,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: OUTPUT_QUALITY })
      .toBuffer();
  } catch {
    return null;
  }
}

/**
 * Validate `bytes`, re-encode them, and write the RESULT under a generated name.
 *
 * Order matters: size first (cheap), then the magic bytes, then the decode, then
 * the write. The declared content type is never consulted, and the original
 * buffer never reaches the disk.
 *
 * Nothing about the file is logged — not its original name, not its size: a
 * photo the owner took is business data, and the log is not the place for it.
 * (Its EXIF would be worse still; there is none left by this point.)
 */
export async function saveUploadedImage(bytes: Uint8Array): Promise<SaveUploadResult> {
  if (bytes.length === 0) return { ok: false, error: "admin.products.upload.wrongType" };
  if (bytes.length > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "admin.products.upload.tooLarge" };
  }

  if (!sniffImageFormat(bytes)) return { ok: false, error: "admin.products.upload.wrongType" };

  const encoded = await reencode(bytes);
  if (!encoded) return { ok: false, error: "admin.products.upload.wrongType" };

  const file = `${randomUUID()}.${OUTPUT_EXTENSION}`;
  const dir = storageDir();

  try {
    await mkdir(dir, { recursive: true });
    // `flag: "wx"` fails instead of overwriting: a UUID collision must never
    // silently replace another product's photo.
    await writeFile(path.join(dir, file), encoded, { flag: "wx" });
  } catch {
    return { ok: false, error: "admin.products.upload.failed" };
  }

  return { ok: true, url: `${MEDIA_URL_PREFIX}${file}`, file, bytes: encoded.byteLength };
}

/**
 * Read one stored photo, or null when the name is refused or the file is gone.
 * The route handler turns null into a 404 without saying which of the two it was.
 *
 * The content type comes from the stored name, which is why new files are always
 * `.webp` and old `.jpg` / `.png` ones still serve correctly.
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
