/**
 * Rules for `npm run test:copy`, kept pure so tests/gates.test.ts can prove each
 * rule fires on a bad sample and stays quiet on a good one.
 *
 * Sources: CLAUDE.md (Taal), docs/belvi-designdraaiboek.md section 8 (forbidden
 * AI patterns, at most 12 words per sentence on the site) and the findings of
 * design/ronde-0/audit.md. French typography (a no-break space before : ; ? !
 * and inside « ») is ordinary French typesetting, not a Belgian rule.
 */
import type { Finding } from "./report";

export type Lang = "fr" | "ar";
export type Messages = Record<string, string>;

/** Flattens a nested next-intl messages object to "a.b.c" -> string. */
export function flatten(obj: unknown, prefix = "", out: Messages = {}): Messages {
  if (typeof obj === "string") {
    out[prefix] = obj;
  } else if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
  }
  return out;
}

/** Index just past the brace that closes the one opened at `open`. */
function closingBrace(s: string, open: number): number {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === "{") depth++;
    else if (s[i] === "}") {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  return s.length;
}

/**
 * The text a reader sees, roughly: ICU plural/select keeps its "other" branch
 * (or the last branch), `#` and simple placeholders become a short word.
 * Good enough to count words and to look for patterns; not a full ICU parser.
 */
export function visibleText(icu: string): string {
  let out = "";
  let i = 0;
  while (i < icu.length) {
    const ch = icu[i];
    if (ch !== "{") {
      out += ch;
      i++;
      continue;
    }
    const end = closingBrace(icu, i);
    const inner = icu.slice(i + 1, end - 1);
    const m = /^\s*\w+\s*,\s*(plural|select|selectordinal)\s*,/.exec(inner);
    if (!m) {
      out += "X"; // {name}
    } else {
      const body = inner.slice(m[0].length);
      const branches: Record<string, string> = {};
      let j = 0;
      let lastKey = "";
      while (j < body.length) {
        const keyMatch = /^\s*(=?[\w-]+)\s*\{/.exec(body.slice(j));
        if (!keyMatch) break;
        const braceAt = j + keyMatch[0].length - 1;
        const close = closingBrace(body, braceAt);
        lastKey = keyMatch[1];
        branches[lastKey] = body.slice(braceAt + 1, close - 1);
        j = close;
      }
      const chosen = branches.other ?? branches[lastKey] ?? "";
      out += visibleText(chosen.replace(/#/g, "2"));
    }
    i = end;
  }
  return out;
}

const LEGAL = /^(cgv|retours|confidentialite)\./;

/** Page-title separators may keep their middle dot when it is the only one. */
const MIDDOT_ALLOWED = new Set(["metadata.title", "metadata.titleTemplate"]);

/** Forbidden phrases in French (lower case, matched case-insensitively). */
export const FORBIDDEN_FR: { phrase: RegExp; why: string }[] = [
  { phrase: /\boups\b/i, why: "vage verontschuldiging (sectie 8)" },
  { phrase: /une erreur est survenue/i, why: "zegt niet wat er gebeurde (CLAUDE.md, Taal)" },
  { phrase: /quelque chose s.est mal pass/i, why: "zegt niet wat er gebeurde (sectie 8)" },
  { phrase: /non seulement/i, why: "'non seulement ... mais aussi' (sectie 8)" },
  { phrase: /dans un monde o[uù]/i, why: "AI-opening (sectie 8)" },
  { phrase: /\bimaginez\b/i, why: "AI-opening (sectie 8)" },
  { phrase: /\bd[ée]couvrez\b/i, why: "'ontdek' (sectie 8)" },
  { phrase: /cliquez ici/i, why: "knop zegt niet wat er gebeurt (sectie 8)" },
  { phrase: /en savoir plus/i, why: "knop zegt niet wat er gebeurt (sectie 8)" },
  { phrase: /n.h[ée]sitez pas/i, why: "opvulzin (sectie 8)" },
  { phrase: /s[ée]lectionn[ée]e?s? avec soin/i, why: "hype, en botst met 'sans tri' (audit ronde 0)" },
];

// © ® ™ are Extended_Pictographic in Unicode but are ordinary signs here.
const EMOJI = /(?![©®™])\p{Extended_Pictographic}/u;

function wordCount(sentence: string): number {
  return sentence.split(/\s+/u).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

/** Splits on sentence ends; keeps it simple, as the counts are only warnings. */
function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?؟])\s+|\n+/u)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Checks one language file. The dashboard is French only, so `admin.*` in
 * ar.json holds French copies: those are checked in fr.json only.
 */
export function checkMessages(
  file: string,
  lang: Lang,
  messages: Messages,
): { errors: Finding[]; warnings: Finding[] } {
  const errors: Finding[] = [];
  const warnings: Finding[] = [];

  for (const [key, raw] of Object.entries(messages)) {
    if (lang === "ar" && key.startsWith("admin.")) continue;
    const where = `${file} ${key}`;
    const text = visibleText(raw);
    const quote = (s: string) => JSON.stringify(s.length > 90 ? `${s.slice(0, 87)}...` : s);

    if (raw.includes("—")) errors.push({ rule: "em-dash", where, detail: quote(raw) });
    if (raw.includes("·") && !MIDDOT_ALLOWED.has(key)) {
      errors.push({ rule: "middenpunt (metaregel, sectie 9)", where, detail: quote(raw) });
    }
    if (EMOJI.test(raw)) errors.push({ rule: "emoji", where, detail: quote(raw) });
    if (/\d \d{3}(?!\d)|\d DA\b|\d دج/u.test(text)) {
      errors.push({ rule: "gewone spatie in een bedrag", where, detail: quote(raw) });
    }

    if (lang === "fr") {
      for (const f of FORBIDDEN_FR) {
        if (f.phrase.test(text)) errors.push({ rule: "verboden zin", where, detail: `${quote(raw)}: ${f.why}` });
      }
      // A plain space (U+0020) before : ; ? ! or inside guillemets lets the sign
      // wrap to the start of a new line. It must be U+00A0 or U+202F.
      if (/ [:;?!»]|« /u.test(raw)) {
        errors.push({ rule: "gewone spatie voor : ; ? ! of in « »", where, detail: quote(raw) });
      }
      if (!LEGAL.test(key)) {
        for (const s of sentences(text)) {
          const n = wordCount(s);
          if (n > 12) warnings.push({ rule: "zin langer dan 12 woorden", where, detail: `${n} woorden: ${quote(s)}` });
        }
      }
    } else if (/ :/u.test(raw)) {
      // Arabic sets no space before a colon (audit ronde 0, RTL).
      warnings.push({ rule: "spatie voor een dubbele punt in het Arabisch", where, detail: quote(raw) });
    }
  }
  return { errors, warnings };
}
