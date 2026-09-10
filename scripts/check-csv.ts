/**
 * Assertions for the CSV writer — `npm run check:csv`.
 *
 * `src/lib/admin/csv.ts` is the one place where a customer's own text reaches a
 * spreadsheet on the owner's laptop, so its two pure functions get a check that
 * runs without a database, without a server and without a browser. There is no
 * test runner in this project (none was added for phase 4B); node:assert plus
 * tsx is enough for a pure module, and a non-zero exit is the whole contract.
 *
 * What is pinned here, and why each line exists:
 *   - all seven formula prefixes, including `'` itself, are neutralised;
 *   - the apostrophe round trip: a consumer that strips ONE leading apostrophe
 *     gets the original value back, which is what makes the guard reversible;
 *   - quoting is unconditional and inner quotes are doubled (RFC 4180);
 *   - numbers are never guarded (a negative amount stays a number) and a
 *     non-finite number throws instead of landing in a column of money;
 *   - the file shape: BOM, `;`, CRLF after every line including the last.
 */
import assert from "node:assert/strict";
import {
  CSV_BOM,
  CSV_EOL,
  CSV_SEPARATOR,
  escapeCsvField,
  guardCsvInjection,
  toCsv,
  type CsvColumn,
} from "../src/lib/admin/csv";

let checks = 0;
function check(what: string, run: () => void): void {
  run();
  checks += 1;
  console.log(`  ok  ${what}`);
}

/** What Excel / LibreOffice do on import: strip at most one leading `'`. */
function importAsSpreadsheetWould(cell: string): string {
  return cell.startsWith("'") ? cell.slice(1) : cell;
}

console.log("guardCsvInjection");

check("neutralises every formula prefix", () => {
  for (const prefix of ["=", "+", "-", "@", "\t", "\r", "'"]) {
    const value = `${prefix}SUM(1+1)`;
    assert.equal(guardCsvInjection(value), `'${value}`, `prefix ${JSON.stringify(prefix)}`);
  }
});

check("leaves ordinary text alone", () => {
  for (const value of ["Bénali", "Zoé", "0551234567", "", "1+1", "a=b"]) {
    assert.equal(guardCsvInjection(value), value);
  }
});

check("apostrophe round trip: a leading ' survives the import", () => {
  for (const value of ["'Aïcha", "'Abd el-Kader", "'"]) {
    assert.equal(guardCsvInjection(value), `'${value}`);
    assert.equal(importAsSpreadsheetWould(guardCsvInjection(value)), value);
  }
});

check("a defused formula shows as its own text after import", () => {
  assert.equal(importAsSpreadsheetWould(guardCsvInjection("=cmd|'/c calc'!A1")), "=cmd|'/c calc'!A1");
});

console.log("escapeCsvField");

check("always quotes, and doubles inner quotes", () => {
  assert.equal(escapeCsvField("Bénali"), '"Bénali"');
  assert.equal(escapeCsvField(''), '""');
  assert.equal(escapeCsvField('dit "la couturière"'), '"dit ""la couturière"""');
});

check("null and undefined become an empty quoted field", () => {
  assert.equal(escapeCsvField(null), '""');
  assert.equal(escapeCsvField(undefined), '""');
});

check("numbers are never guarded", () => {
  assert.equal(escapeCsvField(0), '"0"');
  assert.equal(escapeCsvField(-500), '"-500"');
});

check("a non-finite number throws rather than hiding in the sheet", () => {
  assert.throws(() => escapeCsvField(Number.NaN));
  assert.throws(() => escapeCsvField(Number.POSITIVE_INFINITY));
});

check("a formula typed as a name is defused inside the field", () => {
  assert.equal(escapeCsvField("=SUM(1+1)"), '"\'=SUM(1+1)"');
});

console.log("toCsv");

check("BOM, header, ; separator, CRLF after every line", () => {
  type Row = { a: string; b: number };
  const columns: readonly CsvColumn<Row>[] = [
    { key: "a", header: "nom" },
    { key: "b", header: "commandes" },
  ];
  const out = toCsv<Row>([{ a: "=1+1", b: 2 }], columns);
  assert.equal(
    out,
    `${CSV_BOM}"nom"${CSV_SEPARATOR}"commandes"${CSV_EOL}"'=1+1"${CSV_SEPARATOR}"2"${CSV_EOL}`,
  );
  assert.equal(out.charCodeAt(0), 0xfeff);
  assert.ok(out.endsWith(CSV_EOL));
});

check("a header-only file is still a valid file", () => {
  type Row = { a: string };
  const out = toCsv<Row>([], [{ key: "a", header: "nom" }]);
  assert.equal(out, `${CSV_BOM}"nom"${CSV_EOL}`);
});

console.log(`\n${checks} vérifications CSV passées.`);
