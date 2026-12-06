/**
 * `npm run test:money`: amounts and dates (CLAUDE.md, Bedragen en datums).
 *
 * - Every amount is whole dinars, "4 500 DA": U+202F between the thousands,
 *   U+00A0 before the currency sign, Western digits, in fr and in ar.
 * - The currency sign is CURRENCY_SYMBOL and nothing else: every expected
 *   amount below is built from it, so switching /ar to "دج" is one line in
 *   src/lib/money.ts and these tests stay green.
 * - Every date is written out with no-break spaces, in Africa/Algiers.
 * - No amount and no date contains a plain space (U+0020).
 * - Nothing in src/ formats an amount or a date another way.
 *
 * The special characters are built with String.fromCharCode, so this file
 * holds no invisible character itself.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, it } from "node:test";
import { pickupDeadline } from "../src/lib/checkout/pricing";
import { algiersParts, formatDate, formatDateTime, formatTime } from "../src/lib/dates";
import {
  CURRENCY_SYMBOL,
  formatCount,
  formatDzd,
  formatDzdInText,
  formatDzdParts,
  formatPercent,
  groupDigits,
  toCentimes,
} from "../src/lib/money";

const NN = String.fromCharCode(0x202f); // narrow no-break space
const NB = String.fromCharCode(0x00a0); // no-break space
const MINUS = String.fromCharCode(0x2212);
const FSI = String.fromCharCode(0x2068);
const PDI = String.fromCharCode(0x2069);
const LOCALES = ["fr", "ar"] as const;
const FR = CURRENCY_SYMBOL.fr;
const AR = CURRENCY_SYMBOL.ar;

/** The amounts plan.md asks for, in whole dinars. */
const AMOUNTS: [number, string][] = [
  [0, "0"],
  [250, "250"],
  [4_500, `4${NN}500`],
  [12_500, `12${NN}500`],
  [1_234_567, `1${NN}234${NN}567`],
];

function assertClean(text: string): void {
  assert.ok(!text.includes(" "), `gewone spatie in ${JSON.stringify(text)}`);
  assert.ok(!/[٠-٩۰-۹]/.test(text), `Oosterse cijfers in ${JSON.stringify(text)}`);
}

describe("bedragen", () => {
  for (const locale of LOCALES) {
    for (const [dinars, number] of AMOUNTS) {
      it(`${dinars} dinars in ${locale}`, () => {
        const text = formatDzd(dinars * 100, locale);
        assert.equal(text, `${number}${NB}${CURRENCY_SYMBOL[locale]}`);
        assertClean(text);
      });
    }
  }

  it("het muntteken komt uit één constante per taal", () => {
    assert.deepEqual(Object.keys(CURRENCY_SYMBOL).sort(), [...LOCALES].sort());
    for (const locale of LOCALES) {
      const symbol = CURRENCY_SYMBOL[locale];
      assert.ok(symbol.length > 0, `leeg muntteken voor ${locale}`);
      assert.ok(!/[\s\d]/.test(symbol), `spatie of cijfer in het muntteken voor ${locale}`);
      assert.ok(formatDzd(450_000, locale).endsWith(`${NB}${symbol}`));
    }
  });

  it("rondt af op hele dinars, zonder ,00", () => {
    assert.equal(formatDzd(450_049, "fr"), `4${NN}500${NB}${FR}`);
    assert.equal(formatDzd(450_050, "fr"), `4${NN}501${NB}${FR}`);
    assert.equal(formatDzd(-250_000, "fr"), `${MINUS}2${NN}500${NB}${FR}`);
    assert.equal(formatDzd(-40, "fr"), `0${NB}${FR}`);
    assert.equal(formatDzd(-250_000, "ar"), `${MINUS}2${NN}500${NB}${AR}`);
  });

  it("geeft de delen terug, en een label voor schermlezers", () => {
    const parts = formatDzdParts(450_000, "fr");
    assert.equal(parts.number, `4${NN}500`);
    assert.equal(parts.currency, FR);
    assert.equal(formatDzdParts(450_000, "ar").currency, AR);
    assert.equal(parts.text, `${parts.sign}${parts.number}${NB}${parts.currency}`);
    assert.equal(parts.label, `4${NN}500${NB}dinars`);
    assert.equal(formatDzdParts(100, "fr").label, `1${NB}dinar`);
    assert.equal(formatDzdParts(450_000, "ar").label, `4${NN}500${NB}دينار جزائري`);
  });

  it("isoleert een bedrag in een zin", () => {
    assert.equal(formatDzdInText(40_000, "ar"), `${FSI}400${NB}${AR}${PDI}`);
    assert.equal(formatDzdInText(40_000, "fr"), `${FSI}400${NB}${FR}${PDI}`);
  });

  it("telt en rekent procenten met dezelfde groepering", () => {
    assert.equal(groupDigits(1_000), `1${NN}000`);
    assert.equal(formatCount(1_234), `1${NN}234`);
    assert.equal(formatPercent(0.125), `13${NN}%`);
    assert.equal(formatPercent(0), `0${NN}%`);
  });

  it("weigert wat geen bedrag is", () => {
    assert.throws(() => formatDzd(Number.NaN, "fr"), TypeError);
    assert.throws(() => formatDzd(Number.POSITIVE_INFINITY, "ar"), TypeError);
    assert.equal(toCentimes(2_500), 250_000);
    assert.equal(toCentimes(2_500.5), 250_050);
  });
});

describe("datums", () => {
  // 17:00 UTC is 18:00 in Algiers (UTC+1 all year, no DST).
  const sunday = new Date("2026-12-06T17:00:00Z");
  // Still 31 December in UTC, already New Year's Day in Algiers.
  const newYear = new Date("2026-12-31T23:30:00Z");

  it("rekent in Africa/Algiers", () => {
    assert.deepEqual(algiersParts(newYear), { year: 2027, month: 1, day: 1, weekday: 5, hour: 0, minute: 30 });
    assert.equal(formatTime(sunday), "18:00");
  });

  it("schrijft een datum met vaste spaties", () => {
    assert.equal(formatDate(sunday, "fr"), `6${NB}décembre${NB}2026`);
    assert.equal(formatDate(sunday, "ar"), `6${NB}ديسمبر${NB}2026`);
    assert.equal(formatDate(newYear, "fr"), `1er${NB}janvier${NB}2027`);
    assert.equal(formatDate(new Date("2026-07-14T10:00:00Z"), "ar"), `14${NB}جويلية${NB}2026`);
  });

  it("schrijft dag, datum en uur", () => {
    assert.equal(formatDateTime(sunday, "fr"), `dimanche${NB}6${NB}décembre${NB}2026${NB}à${NB}18:00`);
    assert.equal(formatDateTime(sunday, "ar"), `الأحد،${NB}6${NB}ديسمبر${NB}2026${NB}في${NB}18:00`);
  });

  it("de ophaaltermijn komt uit de code en valt 48 uur later, nooit vroeger of later", () => {
    const deadline = pickupDeadline(sunday);
    assert.equal(deadline.getTime() - sunday.getTime(), 48 * 3_600_000);
    assert.equal(formatDateTime(deadline, "fr"), `mardi${NB}8${NB}décembre${NB}2026${NB}à${NB}18:00`);
  });

  it("geen gewone spatie en geen Oosterse cijfers, elke maand, beide talen", () => {
    for (let month = 0; month < 12; month++) {
      const date = new Date(Date.UTC(2026, month, 1, 8, 5));
      for (const locale of LOCALES) {
        assertClean(formatDate(date, locale));
        assertClean(formatDateTime(date, locale));
      }
    }
  });

  it("weigert een ongeldige datum", () => {
    assert.throws(() => formatDate(new Date("niet een datum"), "fr"), RangeError);
  });
});

describe("geen andere formatter in src/", () => {
  const SRC = join(process.cwd(), "src");
  /** Intl.DateTimeFormat only to read calendar numbers, never to write a date. */
  const DATE_PARTS_ALLOWED = new Set([
    "lib/dates.ts",
    "lib/admin/stats.ts",
    "lib/admin/leads.ts",
    "lib/checkout/pricing.ts",
  ]);
  const RULES: { name: string; re: RegExp; allowed?: Set<string> }[] = [
    { name: "Intl.NumberFormat", re: /Intl\.NumberFormat/ },
    { name: "toLocaleString", re: /\.toLocale(Date|Time)?String\(/ },
    { name: "next-intl format.number / format.dateTime", re: /\bformat\.(number|dateTime)\(/ },
    { name: 'style: "currency"', re: /style:\s*["']currency["']/ },
    { name: "Intl.DateTimeFormat", re: /Intl\.DateTimeFormat\(/, allowed: DATE_PARTS_ALLOWED },
  ];

  function walk(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return walk(path);
      return /\.(ts|tsx)$/.test(name) ? [path] : [];
    });
  }

  it("alle bedragen via src/lib/money.ts, alle datums via src/lib/dates.ts", () => {
    const found: string[] = [];
    for (const file of walk(SRC)) {
      const rel = relative(SRC, file).split(sep).join("/");
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, i) => {
          if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
          for (const rule of RULES) {
            if (rule.re.test(line) && !rule.allowed?.has(rel)) found.push(`src/${rel}:${i + 1} ${rule.name}`);
          }
        });
    }
    assert.deepEqual(found, []);
  });
});
