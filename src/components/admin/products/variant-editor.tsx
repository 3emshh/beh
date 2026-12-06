"use client";

import { useTranslations } from "next-intl";
import { ErrorList, buttonClass, inputClass } from "@/components/ui/controls";

/**
 * The size × colour × stock editor. PIECES ONLY.
 *
 * It exists nowhere near the lot form, and that is the domain rule made
 * physical: a friperie lot is sold by the kilo, in a weight and for an audience,
 * with no size, no colour and no stock to track. There is no `kind` switch in
 * this project's forms — there are two forms, and only one of them imports this
 * file.
 *
 * The unique (product, size, colour) rule is enforced three times, deliberately:
 * here as she types (so she sees it before she saves), in the server action
 * (`duplicateVariant`, so a caller bypassing the form is refused too), and by
 * `variant_product_size_color_unique` in PostgreSQL (the real guarantee). The
 * client and action comparisons ignore case and accents — "Noir" and "noir" are
 * one colour to a human, and two stock lines for one colour is how stock goes
 * wrong.
 */

export interface VariantRow {
  /**
   * The `variant.id` this line was loaded from, absent for a line she adds here.
   *
   * Never editable and never shown: it is what makes retyping a size an UPDATE of
   * that row instead of a delete + insert, which would unhook the stock of every
   * order already placed on it (see `syncVariants` in product-actions.ts).
   */
  id?: number;
  size: string;
  color: string;
  stockQty: string;
  /**
   * The stock this line held when the page was rendered. Kept beside the value
   * she types so the save can tell "untouched" from "recounted" — stock moves in
   * SQL whenever an order is confirmed or cancelled, so this form's snapshot is
   * never authoritative about it.
   */
  stockLoaded?: number;
}

/** Blank row appended by "Ajouter une ligne". Stock starts at 0, not empty. */
export function emptyVariantRow(): VariantRow {
  return { size: "", color: "", stockQty: "0" };
}

function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/**
 * Index of the first row that repeats an earlier (size, colour), or -1.
 * Rows still being typed (either field empty) are not compared: three blank rows
 * are not three duplicates, they are three rows she has not filled yet.
 */
export function firstDuplicateRow(rows: readonly VariantRow[]): number {
  const seen = new Set<string>();
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (row.size.trim() === "" || row.color.trim() === "") continue;
    const key = `${fold(row.size)}|${fold(row.color)}`;
    if (seen.has(key)) return index;
    seen.add(key);
  }
  return -1;
}

/** The ronde 4 field; a duplicate line marks both of its inputs. */
const cellClass = (invalid: boolean) => inputClass(invalid);
const CELL_LABEL = "block text-base font-semibold text-encre";

export function VariantEditor({
  rows,
  onChange,
  error,
  disabled = false,
}: {
  rows: VariantRow[];
  onChange: (rows: VariantRow[]) => void;
  /** Message already in French (a duplicate, or "add at least one line"). */
  error?: string;
  disabled?: boolean;
}) {
  const t = useTranslations("admin.products.piece");
  const duplicate = firstDuplicateRow(rows);

  function update(index: number, patch: Partial<VariantRow>) {
    onChange(rows.map((row, position) => (position === index ? { ...row, ...patch } : row)));
  }

  return (
    <div className="mt-2">
      {/* One card per line, not a table: at 320 px a three-column table with a
          delete button either overflows or shrinks the inputs below a thumb. */}
      <ul className="flex flex-col gap-3">
        {rows.map((row, index) => (
          <li
            key={index}
            className={`rounded-card border bg-chaux px-3 py-3 ${
              duplicate === index ? "border-rouge" : "border-filet"
            }`}
          >
            <div className="flex flex-wrap gap-3">
              <label className="min-w-[8rem] flex-1">
                <span className={CELL_LABEL}>{t("variantSize")}</span>
                <input
                  type="text"
                  value={row.size}
                  maxLength={20}
                  disabled={disabled}
                  autoComplete="off"
                  aria-invalid={duplicate === index ? true : undefined}
                  onChange={(event) => update(index, { size: event.target.value })}
                  className={cellClass(duplicate === index)}
                />
              </label>
              <label className="min-w-[8rem] flex-1">
                <span className={CELL_LABEL}>{t("variantColor")}</span>
                <input
                  type="text"
                  value={row.color}
                  maxLength={40}
                  disabled={disabled}
                  autoComplete="off"
                  aria-invalid={duplicate === index ? true : undefined}
                  onChange={(event) => update(index, { color: event.target.value })}
                  className={cellClass(duplicate === index)}
                />
              </label>
            </div>

            <div className="mt-3 flex flex-wrap items-end gap-3">
              <label className="w-28">
                <span className={CELL_LABEL}>{t("variantStock")}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={row.stockQty}
                  maxLength={6}
                  disabled={disabled}
                  autoComplete="off"
                  onChange={(event) => update(index, { stockQty: event.target.value })}
                  className={`${cellClass(false)} tabular-nums`}
                />
              </label>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(rows.filter((_, position) => position !== index))}
                className={`${buttonClass("quiet")} ms-auto`}
              >
                {t("removeVariant")}
              </button>
            </div>
          </li>
        ))}
      </ul>

      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange([...rows, emptyVariantRow()])}
        className={`${buttonClass("secondary", { full: true })} mt-4`}
      >
        {t("addVariant")}
      </button>

      {/* The duplicate message wins: it is about a line she can see, while the
          field-level error may be about the list as a whole. */}
      <div role="alert" className="mt-2 min-h-6">
        <ErrorList
          messages={duplicate >= 0 ? [t("duplicateVariant")] : error ? [error] : []}
          className=""
        />
      </div>
    </div>
  );
}
