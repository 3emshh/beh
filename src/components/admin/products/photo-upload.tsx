"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useProductActionErrorText } from "./error-text";

/**
 * The photo section of both product forms: take or choose a picture, watch it
 * upload, reorder, remove.
 *
 * ---------------------------------------------------------------------------
 * The whole point of this file: the phone downscales, not the server
 * ---------------------------------------------------------------------------
 * The owner photographs a dress with her phone. That file is 3-8 MB, 4000 px
 * wide, and often rotated only by an EXIF flag. Uploading it as is would cost her
 * minutes of mobile data per photo, standing in the shop on a 3G connection.
 *
 * So the resizing happens HERE too, in her browser, before a single byte is sent:
 * the file is decoded, drawn into a <canvas> whose longest edge is at most
 * 1600 px, and re-encoded as JPEG at quality 0.82. A phone photo comes out
 * between 150 KB and 600 KB — 10 to 40 times smaller.
 *
 * This is a COURTESY, not the guarantee. `src/lib/admin/uploads.ts` re-encodes
 * every upload server-side with sharp (rotate, same 1600 px cap, WebP q80, EXIF
 * and its GPS coordinates dropped) and stores only that: the endpoint is public
 * to anyone holding a session cookie, so it cannot trust this file. Sending the
 * original would work — it would just cost her the data.
 *
 * 1600 px is chosen against the storefront, not arbitrarily: product cards are
 * shown in a 4/5 box at up to 320 CSS px, so 1600 px still leaves room for a
 * retina zoom on the product page and for a future crop.
 *
 * EXIF ORIENTATION. `createImageBitmap(file, { imageOrientation: "from-image" })`
 * is the option in the HTML spec's ImageBitmapOptions that applies the EXIF
 * rotation while decoding (Chrome 79+, Firefox 77+, Safari 15+ — a 2026 phone
 * has it). There is no reliable feature test: a browser that does not know the
 * member ignores it instead of throwing, so an unknown-option case cannot be
 * detected, only the missing-function and decode-failure cases can. When
 * `createImageBitmap` is absent or throws we fall back to an <img> element,
 * which every current browser renders with its EXIF orientation applied. The
 * residual case — a browser old enough to have `createImageBitmap` but not the
 * orientation member — would upload a sideways photo, which she can see in the
 * thumbnail and retake. We do not parse EXIF by hand for it.
 */

/** Longest edge of the uploaded picture, in pixels. */
const MAX_EDGE = 1600;

/** JPEG quality of the re-encode. 0.82 is where the artefacts stop showing. */
const JPEG_QUALITY = 0.82;

/** Same cap as the server action's zod schema. */
const MAX_PHOTOS = 8;

/** Where the bytes go. Under /admin, so next-intl never rewrites the URL. */
const UPLOAD_URL = "/admin/produits/televerser";

type Decoded = ImageBitmap | HTMLImageElement;

function decodeWithImgElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new window.Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("decode failed"));
    };
    image.src = url;
  });
}

async function decode(file: File): Promise<Decoded> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      // Not an image, out of memory, or an option this browser refuses: the
      // <img> path below handles all three.
    }
  }
  return decodeWithImgElement(file);
}

/**
 * The two ways a downscale can fail, kept apart because they are two different
 * sentences to the owner:
 *   - "decode": the bytes she picked are not an image this browser can read, so
 *     the answer is "choose another photo" (`upload.wrongType`).
 *   - "encode": the photo was fine and the CANVAS gave up — no 2d context, or a
 *     `toBlob` that called back with null, which is what a memory-starved phone
 *     does on a 12 MP picture. Telling her the format is wrong there sends her
 *     hunting for a problem her photo does not have; the answer is "réessayez"
 *     (`upload.failed`).
 */
type DownscaleResult = { ok: true; blob: Blob } | { ok: false; reason: "decode" | "encode" };

/**
 * Downscale to a JPEG blob, reporting WHICH half failed when it does.
 *
 * The output is always JPEG, even for a PNG or WebP input: these are photographs
 * of clothes, none of them needs transparency, and one encoder means one code
 * path. The server sniffs the real format anyway.
 *
 * Because JPEG has no alpha channel, transparency is deliberately FLATTENED
 * ONTO WHITE below — not merely dropped. Left to itself the canvas composites a
 * transparent pixel onto solid black, so a cut-out PNG would reach the server,
 * and then the storefront, sitting on a black rectangle. The fill is load-
 * bearing; do not delete it as dead code.
 */
async function downscale(file: File): Promise<DownscaleResult> {
  let source: Decoded;
  try {
    source = await decode(file);
  } catch {
    return { ok: false, reason: "decode" };
  }

  const width = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const height = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  if (!width || !height) return { ok: false, reason: "decode" };

  // Never upscale a photo that is already small.
  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));

  const context = canvas.getContext("2d");
  if (!context) return { ok: false, reason: "encode" };
  // JPEG has no alpha channel: the spec composites a transparent canvas onto
  // solid BLACK, so a cut-out PNG would arrive with a black background. Fill
  // first — white, the same neutral the storefront card sits on.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  if (source instanceof ImageBitmap) source.close();

  return new Promise<DownscaleResult>((resolve) => {
    canvas.toBlob(
      (blob) => resolve(blob ? { ok: true, blob } : { ok: false, reason: "encode" }),
      "image/jpeg",
      JPEG_QUALITY,
    );
  });
}

type UploadAnswer = { ok: true; url: string } | { ok: false; error: string };

/**
 * POST the blob with XMLHttpRequest, not fetch: `xhr.upload.onprogress` is the
 * only way to show a real percentage, and on a phone connection an upload that
 * looks frozen is an upload she cancels.
 */
function upload(blob: Blob, onProgress: (percent: number) => void): Promise<UploadAnswer> {
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.open("POST", UPLOAD_URL);
    request.setRequestHeader("content-type", blob.type || "image/jpeg");

    request.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    };

    request.onload = () => {
      try {
        const body = JSON.parse(request.responseText) as { ok?: boolean; url?: unknown; error?: unknown };
        if (request.status >= 200 && request.status < 300 && body.ok && typeof body.url === "string") {
          resolve({ ok: true, url: body.url });
          return;
        }
        resolve({
          ok: false,
          error: typeof body.error === "string" ? body.error : "admin.products.upload.failed",
        });
      } catch {
        resolve({ ok: false, error: "admin.products.upload.failed" });
      }
    };

    request.onerror = () => resolve({ ok: false, error: "admin.products.upload.failed" });
    request.onabort = () => resolve({ ok: false, error: "admin.products.upload.failed" });

    request.send(blob);
  });
}

type Phase = "idle" | "processing" | "uploading";

/**
 * @param urls Photo URLs in the order they will be shown, first = cover.
 * @param onChange Called with the new order / the new list. The form holds the
 *   state; nothing is written to the database until she saves, which is what
 *   makes "retirer" undoable by simply not saving.
 * @param onBusyChange Lifted out of this component so the form can disable its
 *   own "Enregistrer" while a photo is still being downscaled or uploaded.
 *   Saving mid-upload would post the image list WITHOUT the in-flight photo,
 *   unmount the form before `onChange` lands, and still show her the
 *   "enregistré" confirmation. Pass a stable setter, not an inline arrow: the
 *   effect below has it in its dependency list.
 */
export function PhotoUpload({
  urls,
  onChange,
  disabled = false,
  onBusyChange,
}: {
  urls: string[];
  onChange: (urls: string[]) => void;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const t = useTranslations("admin.products.upload");
  const errorText = useProductActionErrorText();

  const chooseRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  const [phase, setPhase] = useState<Phase>("idle");
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const busy = phase !== "idle";
  const full = urls.length >= MAX_PHOTOS;

  // Driven off the derived phase and not from inside handleFiles, so every exit
  // path — success, a refused file, an unexpected throw — releases the flag.
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);

    // One at a time, in the order she picked them: two parallel uploads on a
    // phone connection are slower than two sequential ones, and the progress
    // number would have to become a list.
    const accepted: string[] = [];
    // What is left of the 8-photo cap. Anything beyond it used to be dropped in
    // silence, which on a multi-select reads as photos that vanished.
    const room = MAX_PHOTOS - urls.length;
    if (files.length > room) setError(t("maxReached"));

    try {
      for (const file of Array.from(files).slice(0, room)) {
        setPhase("processing");
        setPercent(0);

        const result = await downscale(file);
        if (!result.ok) {
          // Her photo, or the phone's encoder: two different failures, two
          // different sentences. See `DownscaleResult`.
          setError(
            errorText(
              result.reason === "decode"
                ? "admin.products.upload.wrongType"
                : "admin.products.upload.failed",
            ),
          );
          break;
        }

        setPhase("uploading");
        const answer = await upload(result.blob, setPercent);
        if (!answer.ok) {
          setError(errorText(answer.error));
          break;
        }
        accepted.push(answer.url);
      }
    } catch {
      // `downscale` names its own failures (decode vs encode), so this catch is
      // only for the UNEXPECTED throw: a browser with no `canvas.toBlob` at all,
      // an out-of-memory that surfaces as an exception. Without it the rejection
      // escaped handleFiles, `phase` stayed on "processing" for ever, and both
      // photo buttons were left disabled with no message at all: a dead form on
      // the exact old phone the fallback path exists for.
      setError(errorText("admin.products.upload.failed"));
    } finally {
      // `finally` owns the reset, so no throw can leave the buttons disabled.
      setPhase("idle");
      setPercent(0);
      if (accepted.length > 0) onChange([...urls, ...accepted]);
    }
  }

  function move(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= urls.length) return;
    const next = [...urls];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  /**
   * Removing a photo drops it from the list the form will save; the file itself
   * stays in ./storage/products. Deleting it here would delete a file another
   * product may also point at, and an orphan JPEG costs kilobytes while a wrong
   * delete costs a photo. See `syncImages` in product-actions.ts.
   */
  function remove(index: number) {
    onChange(urls.filter((_, position) => position !== index));
  }

  return (
    <div className="mt-2">
      {urls.length > 0 ? (
        <ul className="mt-2 flex flex-col gap-2">
          {urls.map((url, index) => (
            <li
              key={url}
              className="flex items-center gap-3 rounded-card border border-sand bg-cream px-3 py-2"
            >
              <div className="relative size-16 shrink-0 overflow-hidden rounded-2xl bg-cream-deep">
                {/* `unoptimized`: the admin is one phone, and the optimizer would
                    have to re-fetch /media/products/... from the app itself for a
                    thumbnail nobody but her will ever see. */}
                <Image
                  src={url}
                  alt=""
                  fill
                  sizes="64px"
                  unoptimized
                  className="object-cover"
                />
              </div>

              <div className="min-w-0 flex-1">
                {index === 0 ? (
                  <p className="text-sm font-semibold text-charcoal">{t("cover")}</p>
                ) : (
                  <p className="text-sm text-muted">{index + 1}</p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={disabled || busy || index === 0}
                  onClick={() => move(index, -1)}
                  aria-label={t("moveUp")}
                  className="tap inline-flex items-center justify-center rounded-full border border-sand bg-cream text-lg text-charcoal-soft disabled:text-muted/50"
                >
                  <span aria-hidden="true">&#8593;</span>
                </button>
                <button
                  type="button"
                  disabled={disabled || busy || index === urls.length - 1}
                  onClick={() => move(index, 1)}
                  aria-label={t("moveDown")}
                  className="tap inline-flex items-center justify-center rounded-full border border-sand bg-cream text-lg text-charcoal-soft disabled:text-muted/50"
                >
                  <span aria-hidden="true">&#8595;</span>
                </button>
                <button
                  type="button"
                  disabled={disabled || busy}
                  onClick={() => remove(index)}
                  aria-label={t("removeImage")}
                  className="tap inline-flex items-center justify-center rounded-full border border-sand bg-cream text-lg text-accent-deep disabled:text-muted/50"
                >
                  <span aria-hidden="true">&#215;</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {/* Two inputs, because "prendre une photo" and "choisir dans la galerie"
          are two different gestures: `capture="environment"` opens the back
          camera directly, which is what she wants standing in the shop. */}
      <input
        ref={cameraRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="sr-only"
        onChange={(event) => {
          void handleFiles(event.target.files);
          event.target.value = "";
        }}
      />
      <input
        ref={chooseRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="sr-only"
        onChange={(event) => {
          void handleFiles(event.target.files);
          event.target.value = "";
        }}
      />

      <div className="mt-3 flex flex-col gap-2">
        <button
          type="button"
          disabled={disabled || busy || full}
          onClick={() => cameraRef.current?.click()}
          className="tap inline-flex w-full items-center justify-center rounded-full bg-accent px-5 py-3 text-base font-semibold text-cream transition-colors hover:bg-accent-deep disabled:cursor-not-allowed disabled:bg-muted"
        >
          {t("take")}
        </button>
        <button
          type="button"
          disabled={disabled || busy || full}
          onClick={() => chooseRef.current?.click()}
          className="tap inline-flex w-full items-center justify-center rounded-full border border-sand bg-cream px-5 py-3 text-base font-medium text-charcoal-soft transition-colors hover:bg-cream-deep disabled:cursor-not-allowed disabled:text-muted"
        >
          {t("choose")}
        </button>
      </div>

      {/* Always in the DOM so a change is announced rather than swapped in. */}
      <p role="status" aria-live="polite" className="mt-2 min-h-5 text-sm text-charcoal-soft">
        {phase === "processing" ? t("processing") : null}
        {phase === "uploading"
          ? percent > 0
            ? t("progress", { percent })
            : t("uploading")
          : null}
        {/* Both buttons are disabled at 8 photos; a disabled button with no
            words is a button she taps twice and calls broken. */}
        {phase === "idle" && full ? t("maxReached") : null}
      </p>

      {phase === "uploading" ? (
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-sand"
        >
          <div
            className="h-full rounded-full bg-accent transition-[width]"
            style={{ width: `${percent}%` }}
          />
        </div>
      ) : null}

      <p role="alert" aria-live="assertive" className="mt-1 min-h-5 text-sm font-medium text-accent-deep">
        {error ?? ""}
      </p>
    </div>
  );
}
