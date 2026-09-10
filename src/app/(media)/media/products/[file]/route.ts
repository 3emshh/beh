/**
 * GET /media/products/<file> — the only reader of ./storage/products.
 *
 * Uploaded photos are NOT in public/ (see src/lib/admin/uploads.ts for why), so
 * something has to serve them. This handler is that something, and it is
 * deliberately the dullest file in the project: one regex, one containment
 * assertion, one read.
 *
 * PUBLIC on purpose: a product photo is shown to every visitor of the shop, so
 * there is no `requireAdmin()` here. What protects the disk is the FILENAME
 * rule, not authentication:
 *
 *   - `isStoredFilename()` accepts exactly a v4 UUID plus .webp (the only
 *     format written since the server-side re-encode) or the legacy .jpg / .png
 *     of files stored before it.
 *     No slash, no backslash, no `..`, no absolute path, no second dot. Next.js
 *     has already percent-decoded the segment when we see it, so "..%2f..%2f"
 *     arrives as "../../" and fails the same regex.
 *   - `storedFilePath()` then resolves the path and asserts it still sits inside
 *     the storage directory before anything is read.
 *
 * Anything refused is a 404 with no detail: a probe learns nothing about what
 * exists. Nothing is logged either — a scan would otherwise fill the log with
 * attacker-chosen strings.
 *
 * The `(media)` route group exists for the same reason as `(api)`: with no
 * app/layout.tsx, a route folder sitting directly under src/app breaks the
 * favicon route. Groups do not appear in the URL, so this really is
 * /media/products/<file>. And because every generated name contains a dot,
 * src/middleware.ts (which skips any path with a file extension) never touches
 * these URLs — they are not locale-prefixed.
 */
import { readStoredImage } from "@/lib/admin/uploads";

/** node:fs. Never the edge runtime. */
export const runtime = "nodejs";

/**
 * The bytes come from disk, so nothing may be prerendered or cached at build
 * time; the long browser cache below is what makes the page fast instead.
 */
export const dynamic = "force-dynamic";

/** Refused name, missing file, unreadable file: one answer for all three. */
function notFound(): Response {
  return new Response("Not found", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ file: string }> },
): Promise<Response> {
  const { file } = await params;

  const image = await readStoredImage(file);
  if (!image) return notFound();

  // A stored file is immutable: its name is a UUID and nothing ever overwrites
  // it (uploads use the "wx" flag), so a year of browser cache is safe and the
  // owner's phone re-renders her catalogue without re-downloading it.
  return new Response(new Uint8Array(image.bytes), {
    status: 200,
    headers: {
      "content-type": image.contentType,
      "content-length": String(image.bytes.byteLength),
      "cache-control": "public, max-age=31536000, immutable",
      // The bytes were validated as an image at upload time, but a browser must
      // still never be talked into sniffing them into something else.
      "x-content-type-options": "nosniff",
    },
  });
}
