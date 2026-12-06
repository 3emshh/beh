/**
 * `npm run contrast`: reads the colour tokens from src/app/globals.css and
 * measures a fixed list of pairs that the site really uses (counted with grep
 * over src/**\/*.tsx in ronde 1). Text needs 4.5:1, borders, icons and the
 * focus ring 3:1 (CLAUDE.md, Kleur). When the tokens change in ronde 3, this
 * list changes with them: a pair is only here if the code uses it.
 */
import { readFileSync } from "node:fs";
import { contrastRatio, formatRatio, parseThemeColors } from "./lib/contrast";
import { finish, type Finding } from "./lib/report";

const tokens = parseThemeColors(readFileSync("src/app/globals.css", "utf8"));
console.log(`src/app/globals.css: ${Object.keys(tokens).length} kleurtokens`);

function color(name: string): string {
  const hex = tokens[name];
  if (!hex) throw new Error(`onbekend token: ${name}`);
  return hex;
}

type Pair = { fg: string; bg: string; need: 4.5 | 3; use: string };

const PAIRS: Pair[] = [
  // Text, 4.5:1
  { fg: "charcoal", bg: "cream", need: 4.5, use: "lopende tekst" },
  { fg: "charcoal", bg: "cream-deep", need: 4.5, use: "tekst op kaarten en vlakken" },
  { fg: "charcoal-soft", bg: "cream", need: 4.5, use: "tweede tekst" },
  { fg: "charcoal-soft", bg: "cream-deep", need: 4.5, use: "tweede tekst op vlakken" },
  { fg: "muted", bg: "cream", need: 4.5, use: "gedempte tekst, hints" },
  { fg: "muted", bg: "cream-deep", need: 4.5, use: "gedempte tekst op vlakken" },
  { fg: "accent-deep", bg: "cream", need: 4.5, use: "links, foutmelding onder een veld" },
  { fg: "accent-deep", bg: "accent-soft", need: 4.5, use: "foutsamenvatting, gekozen optie, status" },
  { fg: "accent", bg: "cream", need: 4.5, use: "text-accent (1 plaats)" },
  { fg: "cream", bg: "accent", need: 4.5, use: "tekst op de hoofdknop" },
  { fg: "cream", bg: "accent-deep", need: 4.5, use: "tekst op de ingedrukte hoofdknop" },
  { fg: "cream", bg: "charcoal", need: 4.5, use: "tekst op donkere knop en kaart" },
  { fg: "cream", bg: "muted", need: 4.5, use: "tekst op de uitgeschakelde knop" },
  // Non-text, 3:1
  { fg: "sand", bg: "cream", need: 3, use: "rand van een veld (CONTROL_OK in src/components/checkout/fields.tsx) en van keuzes" },
  { fg: "accent", bg: "cream", need: 3, use: "focusring" },
  { fg: "accent", bg: "cream-deep", need: 3, use: "focusring op een vlak" },
  { fg: "accent-deep", bg: "cream", need: 3, use: "rand van een veld met een fout" },
];

const errors: Finding[] = [];
for (const p of PAIRS) {
  const fg = color(p.fg);
  const bg = color(p.bg);
  const r = contrastRatio(fg, bg);
  const ok = r >= p.need;
  const line = `${ok ? "ok  " : "FOUT"} ${p.fg} ${fg} op ${p.bg} ${bg}: ${formatRatio(r)} (eis ${p.need}:1) ${p.use}`;
  console.log(`  ${line}`);
  if (!ok) {
    errors.push({ rule: "contrast te laag", where: `${p.fg} op ${p.bg}`, detail: `${formatRatio(r)}, eis ${p.need}:1, ${p.use}` });
  }
}

finish("contrast", errors);
