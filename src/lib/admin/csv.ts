/**
 * The CSV writer.
 *
 * PURE on purpose: no database, no `next` import, no React. It can be imported
 * from a plain `tsx` script and asserted byte for byte, which is exactly how it
 * was verified — the file lands in Excel on a Windows phone-shop laptop, and
 * "it looked fine in the terminal" is not a check.
 *
 * ---------------------------------------------------------------------------
 * The four decisions baked in here
 * ---------------------------------------------------------------------------
 * 1. UTF-8 BOM. Without it, Excel on Windows opens the file in the legacy
 *    codepage and "Bénali" becomes "BÃ©nali". The BOM is three bytes of
 *    apology to a spreadsheet, and it is not optional.
 * 2. CRLF line endings, per RFC 4180 — including after the last row.
 * 3. `;` as the separator, because a French/Algerian Windows Excel splits on
 *    the list separator of the locale, which is `;`. A comma would put every
 *    row in column A. Amounts therefore use the French decimal comma, which is
 *    only safe BECAUSE the separator is a semicolon.
 * 4. Every field is quoted, always. Not "quoted when needed": a fixed shape is
 *    one thing to reason about, and inner quotes are doubled per RFC 4180.
 *
 * ---------------------------------------------------------------------------
 * CSV injection (the reason this file exists at all)
 * ---------------------------------------------------------------------------
 * A spreadsheet treats a cell starting with `=`, `+`, `-`, `@`, TAB or CR as a
 * FORMULA, not as text. A customer who types `=cmd|'/c calc'!A1` as her name
 * gets that formula executed on the owner's laptop when she opens the export.
 * Quoting does not help — Excel unquotes first, then evaluates. The only fix is
 * to make the cell start with something else, so a leading `'` is prepended:
 * Excel shows the original text and evaluates nothing.
 *
 * A value that ALREADY starts with `'` is guarded too, for the same reason: the
 * importer strips one leading apostrophe either way, so doubling it is what
 * keeps the transform reversible and `'Aïcha` still `'Aïcha` after a round trip.
 *
 * Applied to STRINGS only. A number is produced by our own SQL, never typed by
 * anyone, and a negative amount must stay a number in the sheet rather than
 * become the text `'-500`.
 */

/**
 * Byte-order mark, built from its code point rather than typed as a literal:
 * an invisible U+FEFF sitting in this source file is exactly the kind of thing
 * an editor, a copy-paste or a linter silently eats.
 */
export const CSV_BOM = String.fromCharCode(0xfeff);

/** Field separator: the list separator a French Excel expects. */
export const CSV_SEPARATOR = ";";

/** RFC 4180 line ending. */
export const CSV_EOL = "\r\n";

/**
 * Characters that make a spreadsheet read a cell as a formula.
 * TAB and CR are in the list because Excel strips them and then looks at the
 * next character, so `\t=1+1` is a formula too.
 *
 * `'` is in the list so the escape character escapes ITSELF. The guard works
 * because an importer strips one leading apostrophe; a name that legitimately
 * starts with one — `'Aïcha`, `'Abd el-Kader`, both typed at checkout — would
 * otherwise lose it and the file would stop matching the database. Doubled, it
 * survives: the importer strips exactly one and the transform stays reversible.
 */
const FORMULA_PREFIXES = ["=", "+", "-", "@", "\t", "\r", "'"] as const;

/** Prefix a `'` when the text would otherwise be evaluated as a formula. */
export function guardCsvInjection(value: string): string {
  return FORMULA_PREFIXES.some((prefix) => value.startsWith(prefix)) ? `'${value}` : value;
}

/**
 * One field, always quoted, inner quotes doubled, formulas defused.
 *
 * `null` / `undefined` become an empty quoted field: an absent value must look
 * absent, not like the word "null".
 */
export function escapeCsvField(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '""';
  if (typeof value === "number") {
    // NaN or Infinity in a column of money is a bug upstream; writing it into
    // the file would hide it inside a spreadsheet. Fail loudly instead.
    if (!Number.isFinite(value)) {
      throw new Error(`escapeCsvField: refusing to write a non-finite number (${value})`);
    }
    return `"${value}"`;
  }
  return `"${guardCsvInjection(value).replace(/"/g, '""')}"`;
}

export interface CsvColumn<Row> {
  /** Key to read on each row. */
  key: keyof Row & string;
  /** French header text, written as the first line. */
  header: string;
}

/**
 * BOM + header line + one line per row, CRLF everywhere.
 *
 * The column list drives both the header and the order of the cells, so a
 * column cannot silently end up under the wrong heading.
 */
export function toCsv<Row extends Record<string, string | number | null>>(
  rows: readonly Row[],
  columns: readonly CsvColumn<Row>[],
): string {
  const line = (cells: readonly (string | number | null)[]): string =>
    cells.map(escapeCsvField).join(CSV_SEPARATOR) + CSV_EOL;

  let out = CSV_BOM + line(columns.map((column) => column.header));
  for (const row of rows) {
    out += line(columns.map((column) => row[column.key] ?? null));
  }
  return out;
}
