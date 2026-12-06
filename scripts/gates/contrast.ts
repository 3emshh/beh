/**
 * `npm run contrast`: reads the colour tokens from src/app/globals.css and
 * measures a fixed list of pairs that the site really uses. Text needs 4.5:1,
 * borders, icons and the focus ring 3:1 (CLAUDE.md, Kleur). The list follows
 * the tokens of DESIGN.md (ronde 3): a pair is here because the code uses it,
 * or because DESIGN.md defines the component it belongs to (the floor tile,
 * the done status).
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
  { fg: "encre", bg: "chaux", need: 4.5, use: "lopende tekst, prijzen" },
  { fg: "encre", bg: "chaux-ombree", need: 4.5, use: "tekst op een vlak (kaders, gekozen tab)" },
  { fg: "encre", bg: "feuille-pale", need: 4.5, use: "tekst in een gekozen optie (manier van levering)" },
  { fg: "encre", bg: "rouge-pale", need: 4.5, use: "tekst in de foutsamenvatting" },
  { fg: "pierre", bg: "chaux", need: 4.5, use: "tweede tekst, hints" },
  { fg: "pierre", bg: "chaux-ombree", need: 4.5, use: "tweede tekst op een vlak" },
  { fg: "pierre", bg: "filet", need: 4.5, use: "label 'Hors vente' in de productlijst" },
  { fg: "feuille", bg: "chaux", need: 4.5, use: "link, gekozen tab in het dashboard" },
  { fg: "feuille", bg: "chaux-ombree", need: 4.5, use: "link op een vlak" },
  { fg: "chaux", bg: "feuille", need: 4.5, use: "tekst op de hoofdknop, gekozen chip" },
  { fg: "chaux", bg: "feuille-fonce", need: 4.5, use: "tekst op de ingedrukte hoofdknop" },
  { fg: "chaux", bg: "encre", need: 4.5, use: "tekst op een donkere knop of label" },
  { fg: "chaux", bg: "pierre", need: 4.5, use: "tekst op een uitgeschakelde of aangeraakte donkere knop" },
  { fg: "rouge", bg: "chaux", need: 4.5, use: "fout onder een veld" },
  { fg: "rouge", bg: "chaux-ombree", need: 4.5, use: "fout in een kader" },
  { fg: "rouge", bg: "rouge-pale", need: 4.5, use: "lijst van fouten in de foutsamenvatting" },
  { fg: "encre", bg: "mimosa", need: 4.5, use: "cijfer 2 op de verdiepingstegel" },
  { fg: "bleu-fait", bg: "bleu-pale", need: 4.5, use: "status klaar (Retirée, Livrée)" },
  // Non-text, 3:1
  { fg: "ligne", bg: "chaux", need: 3, use: "rand van een veld, een keuze of een tweede knop" },
  { fg: "ligne", bg: "chaux-ombree", need: 3, use: "rand van een veld in een kader" },
  { fg: "feuille", bg: "chaux", need: 3, use: "focusring, rand van een gekozen optie" },
  { fg: "feuille", bg: "chaux-ombree", need: 3, use: "focusring op een vlak" },
  { fg: "rouge", bg: "chaux", need: 3, use: "rand van een veld met een fout" },
  { fg: "rouge", bg: "chaux-ombree", need: 3, use: "rand van een veld met een fout in een kader" },
  { fg: "mimosa-rand", bg: "chaux", need: 3, use: "rand van de verdiepingstegel" },
  { fg: "encre", bg: "chaux", need: 3, use: "rand van een keuzerondje of vinkje (ronde 4)" },
  { fg: "rouge", bg: "rouge-pale", need: 3, use: "rand van de foutmelding bij het inloggen" },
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
