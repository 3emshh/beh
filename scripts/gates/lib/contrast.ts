/**
 * WCAG 2.x contrast and the @theme colour tokens of src/app/globals.css.
 * Pure functions, tested in tests/gates.test.ts.
 */

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function rgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? [...h].map((x) => x + x).join("") : h;
  if (!/^[0-9a-f]{6}$/i.test(full)) throw new Error(`geen hexkleur: ${hex}`);
  return [0, 2, 4].map((i) => Number.parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
}

export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(fg: string, bg: string): number {
  const a = luminance(fg);
  const b = luminance(bg);
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

/** `--color-name: #hex;` lines inside the @theme block. */
export function parseThemeColors(css: string): Record<string, string> {
  const theme = /@theme\s*\{([\s\S]*?)\n\}/.exec(css);
  if (!theme) throw new Error("geen @theme-blok gevonden");
  const out: Record<string, string> = {};
  for (const m of theme[1].matchAll(/--color-([\w-]+)\s*:\s*(#[0-9a-fA-F]{3,6})\s*;/g)) {
    out[m[1]] = m[2].toLowerCase();
  }
  return out;
}

export function formatRatio(r: number): string {
  return `${r.toFixed(2).replace(".", ",")}:1`;
}
