/**
 * Generates the PWA icons from a hand-written SVG.
 *
 *   npm run build:icons
 *
 * The PNGs it writes are COMMITTED (public/icons/*.png): `next build` must not
 * depend on sharp being able to rasterise anything, and the icon set changes
 * about once a year. Re-run this only after editing the mark below.
 *
 * Why an SVG built from <path> data and not <text>: sharp rasterises SVG
 * through librsvg, which resolves fonts against the machine's font list. A
 * <text> element would render with a different face — or a fallback box — on
 * the build machine than on mine, and the icon is the brand. The three
 * letterforms are therefore drawn as explicit outlines, so the output is
 * byte-stable everywhere.
 *
 * Colours come from the design tokens in src/app/globals.css (DESIGN.md):
 *   chaux   #f3f8f8   (the ground of the whole shop)
 *   feuille #19604e   (the one action colour, Vert sapin)
 * The floor tile (mimosa) is NOT in the icon: DESIGN.md keeps the signature
 * next to words about the shop, never in the header, the sidebar or the icon.
 *
 * Two shapes are produced from the same mark:
 * - "rounded": a rounded square with transparent corners, for the manifest's
 *   `purpose: "any"` slot and anywhere the platform draws the icon as-is;
 * - "maskable": full-bleed green with the mark kept inside the central ~55%,
 *   so that Android's mask (a circle of 80% of the width, at worst) can never
 *   clip a letter. It is a SEPARATE file, not the same PNG declared twice:
 *   the rounded one has nowhere near that much padding.
 *
 * The apple-touch-icon reuses the maskable (full-bleed) drawing on purpose:
 * iOS masks the icon to its own squircle and renders transparent pixels black,
 * so an icon with transparent corners gets black ears on the home screen.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const CHAUX = "#f3f8f8";
const FEUILLE = "#19604e";

const OUT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");

/**
 * "BEH" as three outlines on a 193 x 100 grid (B is 63 wide, E 46, H 60, with
 * two 12-unit gaps). `fill-rule="evenodd"` punches the two counters out of the
 * B. Geometric, heavy, no thin strokes: at 192 px the whole word is ~120 px
 * wide, and a hairline would disappear on a phone home screen.
 */
const MARK_WIDTH = 193;
const MARK_HEIGHT = 100;

const MARK_PATHS = [
  // B — stem plus two bowls, counters removed by the even-odd rule.
  "M0,0 H38 A25,25 0 0 1 38,50 A25,25 0 0 1 38,100 H0 Z" +
    " M20,15 H36 A12.5,12.5 0 0 1 36,40 H20 Z" +
    " M20,60 H36 A12.5,12.5 0 0 1 36,85 H20 Z",
  // E — shifted 75 to the right of the B (63 + 12).
  "M75,0 H121 V15 H95 V42 H117 V57 H95 V85 H121 V100 H75 Z",
  // H — shifted 133 (75 + 46 + 12).
  "M133,0 H153 V42 H173 V0 H193 V100 H173 V57 H153 V100 H133 Z",
];

function mark(size: number, scale: number, fill: string = CHAUX): string {
  const width = MARK_WIDTH * scale;
  const height = MARK_HEIGHT * scale;
  const x = (size - width) / 2;
  const y = (size - height) / 2;
  return (
    `<g transform="translate(${x} ${y}) scale(${scale})" fill="${fill}" fill-rule="evenodd">` +
    MARK_PATHS.map((d) => `<path d="${d}"/>`).join("") +
    `</g>`
  );
}

/** Rounded square, transparent outside the corners. Mark at ~62% of the width. */
function roundedSvg(size: number): string {
  const radius = size * 0.22;
  const scale = (size * 0.62) / MARK_WIDTH;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
    `<rect width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="${FEUILLE}"/>` +
    mark(size, scale) +
    `</svg>`
  );
}

/**
 * Full-bleed green, mark at ~47% of the width. The maskable safe zone is the
 * centred circle of diameter 0.8 * size; the largest square inside it is
 * 0.566 * size wide, and the mark plus its own margin stays inside that.
 */
function maskableSvg(size: number): string {
  const scale = (size * 0.47) / MARK_WIDTH;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
    `<rect width="${size}" height="${size}" fill="${FEUILLE}"/>` +
    mark(size, scale) +
    `</svg>`
  );
}

/**
 * The notification badge: the mark ALONE, on a fully transparent ground.
 *
 * Android draws it at roughly 24 px in the status bar and throws the colours
 * away — it keeps the alpha channel and tints it with the system accent. So an
 * opaque drawing (either of the two above) arrives as a solid grey square with
 * no information in it whatsoever. Here the letterforms themselves are the
 * only opaque pixels, which is the one thing that survives that treatment.
 *
 * 72 px is Android's largest badge density bucket; it is downscaled from there.
 * The mark is drawn at 72 % of the width because there is no background plate
 * to sit inside — the padding is the status bar itself.
 */
function badgeSvg(size: number): string {
  const scale = (size * 0.72) / MARK_WIDTH;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
    mark(size, scale, "#ffffff") +
    `</svg>`
  );
}

type Target = {
  file: string;
  size: number;
  svg: (size: number) => string;
  /**
   * Drop the alpha channel and flatten onto the green. Only for the
   * full-bleed drawings, and it is not cosmetic: iOS paints transparent pixels
   * of an apple-touch-icon black, and an Android mask over a half-transparent
   * icon shows the launcher wallpaper through the letters.
   */
  opaque?: boolean;
};

const TARGETS: Target[] = [
  { file: "icon-192.png", size: 192, svg: roundedSvg },
  { file: "icon-512.png", size: 512, svg: roundedSvg },
  { file: "icon-maskable-192.png", size: 192, svg: maskableSvg, opaque: true },
  { file: "icon-maskable-512.png", size: 512, svg: maskableSvg, opaque: true },
  // 180 is the size iOS asks for; it is the only apple-touch-icon we ship.
  { file: "apple-touch-icon.png", size: 180, svg: maskableSvg, opaque: true },
  // Deliberately NOT opaque: the transparency is the whole drawing (see above).
  { file: "badge-72.png", size: 72, svg: badgeSvg },
];

async function main(): Promise<void> {
  await mkdir(OUT_DIR, { recursive: true });

  for (const target of TARGETS) {
    const svg = Buffer.from(target.svg(target.size), "utf8");
    const pipeline = sharp(svg, { density: 384 }).resize(target.size, target.size, {
      fit: "fill",
    });
    const png = await (target.opaque ? pipeline.flatten({ background: FEUILLE }) : pipeline)
      .png({ compressionLevel: 9 })
      .toBuffer();

    const out = path.join(OUT_DIR, target.file);
    await writeFile(out, png);

    // Verify what actually landed on disk rather than what we asked for.
    const meta = await sharp(out).metadata();
    if (meta.width !== target.size || meta.height !== target.size) {
      throw new Error(
        `${target.file}: expected ${target.size}x${target.size}, got ${meta.width}x${meta.height}`,
      );
    }
    if (target.opaque && meta.hasAlpha) {
      throw new Error(`${target.file}: alpha channel survived the flatten`);
    }
    console.log(
      `public/icons/${target.file}  ${meta.width}x${meta.height}  ` +
        `alpha=${meta.hasAlpha}  ${png.byteLength} octets`,
    );
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
