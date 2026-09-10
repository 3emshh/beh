/**
 * POST /admin/produits/televerser — receives ONE product photo.
 *
 * ---------------------------------------------------------------------------
 * Why a route handler and not a server action
 * ---------------------------------------------------------------------------
 * Two reasons, both about the phone:
 *
 *  1. PROGRESS. A server action gives no upload progress event, and on a 3G
 *     connection in Bab Ezzouar a 400 KB photo takes seconds. The form uploads
 *     with XMLHttpRequest so `upload.onprogress` can drive a real percentage
 *     ("42 % envoyés") instead of a spinner that tells her nothing.
 *  2. BODY SIZE. A server action body is capped at 1 MB by default and raising
 *     it is a global setting; here the cap is explicit (12 MB — a phone photo
 *     fits, see MAX_UPLOAD_BYTES), local, and enforced while the bytes are read.
 *
 * It lives under /admin on purpose: src/middleware.ts skips /admin entirely, so
 * next-intl never rewrites this URL into /fr/admin/... (which would 404).
 *
 * The request body is the RAW image bytes, not multipart: the client has just
 * produced them with `canvas.toBlob()` and there is nothing else to send.
 *
 * The browser-side downscale is a courtesy to her mobile data, never a promise:
 * `saveUploadedImage` re-encodes whatever arrives (rotate, 1600 px long edge,
 * WebP q80, EXIF dropped) and only the result is written.
 *
 * SECURITY, in this order:
 *   1. `requireAdmin()` — a photo endpoint that anyone could POST to is a free
 *      disk-filling service. A missing session is a 401, not a 500, because the
 *      form must be able to say "reconnectez-vous".
 *   2. the declared content type must be one of the three we accept (cheap).
 *   3. the body is read with a hard byte cap, so a lying content-length cannot
 *      make us buffer a gigabyte.
 *   4. the MAGIC BYTES decide whether this is really a JPEG / PNG / WebP before
 *      any decoder touches it; the declared type is never trusted for that, and
 *      the STORED format is always WebP — see src/lib/admin/uploads.ts.
 *
 * Nothing is logged: not the size, not the outcome. The answer is a message KEY,
 * which the form renders in French.
 */
import { requireAdmin } from "@/lib/admin/auth";
import {
  ACCEPTED_UPLOAD_MIMES,
  MAX_UPLOAD_BYTES,
  saveUploadedImage,
} from "@/lib/admin/uploads";

/** node:fs (through uploads.ts). Never the edge runtime. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(body: unknown, status: number): Response {
  return Response.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

/**
 * Read the body, refusing anything past `MAX_UPLOAD_BYTES` WHILE it arrives.
 *
 * `request.arrayBuffer()` would buffer whatever the client sends before we could
 * measure it, and `content-length` is a claim, not a fact.
 */
async function readCappedBody(request: Request): Promise<Uint8Array | "too-large" | null> {
  const declared = Number(request.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > MAX_UPLOAD_BYTES) return "too-large";

  const body = request.body;
  if (!body) return null;

  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > MAX_UPLOAD_BYTES) {
        await reader.cancel();
        return "too-large";
      }
      chunks.push(value);
    }
  } catch {
    return null;
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function POST(request: Request): Promise<Response> {
  try {
    await requireAdmin();
  } catch {
    return json({ ok: false, error: "admin.orders.transition.expired" }, 401);
  }

  // Only a first sieve — the magic bytes below are what actually decide.
  const declaredType = (request.headers.get("content-type") ?? "").split(";")[0].trim();
  if (!(ACCEPTED_UPLOAD_MIMES as readonly string[]).includes(declaredType)) {
    return json({ ok: false, error: "admin.products.upload.wrongType" }, 415);
  }

  const bytes = await readCappedBody(request);
  if (bytes === "too-large") {
    return json({ ok: false, error: "admin.products.upload.tooLarge" }, 413);
  }
  if (!bytes) return json({ ok: false, error: "admin.products.upload.failed" }, 400);

  const saved = await saveUploadedImage(bytes);
  if (!saved.ok) {
    // wrongType is the caller's fault (422) — a file that is not one of the
    // three formats, or one sharp cannot decode; a write failure is ours (500).
    const status = saved.error === "admin.products.upload.failed" ? 500 : 422;
    return json({ ok: false, error: saved.error }, status);
  }

  // The URL is what the form puts in its hidden state and what the save action
  // re-validates before it becomes a product_image row.
  return json({ ok: true, url: saved.url }, 201);
}
