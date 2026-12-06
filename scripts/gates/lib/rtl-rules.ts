/**
 * Physical direction in class names and CSS, where a logical variant exists.
 * On /ar the page runs right to left, so `ml-2` puts the space on the wrong
 * side while `ms-2` follows the reading direction. Pure, tested in
 * tests/gates.test.ts.
 *
 * A line can opt out with the comment `rtl-ok` and a reason, for something
 * that must stay physical (a phone number field, an LTR-only drawing).
 */

export type RtlHit = { line: number; token: string; use: string };

// Tailwind utilities, with optional variants (sm:, rtl:, hover:) and a leading
// minus. The lookbehind keeps us inside class strings and off words like "left".
const TAILWIND: { re: RegExp; use: string }[] = [
  { re: /(?<=[\s"'`{:])-?(m|p|scroll-m|scroll-p)(l|r)-[\w./[\]-]+/g, use: "ms-/me-, ps-/pe-" },
  // Only Tailwind values (left-0, -right-2, left-1/2, left-full, left-[3px]),
  // so prose like "left-to-right" in a comment does not count.
  { re: /(?<=[\s"'`{:])-?(left|right)-(\d[\w./]*|px|auto|full|\[[^\]\s]+\])(?=[\s"'`}])/g, use: "start-/end-" },
  { re: /(?<=[\s"'`{:])border-(l|r)(-[\w./[\]-]+)?(?=[\s"'`}])/g, use: "border-s/border-e" },
  { re: /(?<=[\s"'`{:])rounded-(l|r|tl|tr|bl|br)(-[\w./[\]-]+)?(?=[\s"'`}])/g, use: "rounded-s/e, rounded-ss/se/es/ee" },
  { re: /(?<=[\s"'`{:])(text|float|clear)-(left|right)(?=[\s"'`}])/g, use: "text-start/end, float-start/end" },
];

const CSS: { re: RegExp; use: string }[] = [
  { re: /\b(margin|padding|border)-(left|right)(-[\w-]+)?\s*:/g, use: "margin-inline-start/end enzovoort" },
  { re: /(?<![\w-])(left|right)\s*:/g, use: "inset-inline-start/end" },
  { re: /\btext-align\s*:\s*(left|right)\b/g, use: "text-align: start/end" },
  { re: /\bfloat\s*:\s*(left|right)\b/g, use: "float: inline-start/end" },
];

export function findPhysical(source: string, kind: "tsx" | "css"): RtlHit[] {
  const hits: RtlHit[] = [];
  const rules = kind === "css" ? CSS : TAILWIND;
  source.split(/\r?\n/).forEach((text, i) => {
    if (text.includes("rtl-ok")) return;
    for (const r of rules) {
      for (const m of text.matchAll(r.re)) hits.push({ line: i + 1, token: m[0].trim(), use: r.use });
    }
  });
  return hits;
}
