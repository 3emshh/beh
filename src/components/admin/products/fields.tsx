"use client";

import { useId, useState } from "react";
import {
  CheckboxRow,
  ChoiceTile,
  FieldError,
  HINT_CLASS,
  LABEL_CLASS,
  LEGEND_CLASS,
  inputClass,
} from "@/components/ui/controls";

/**
 * The field primitives both product forms are built from, on the building
 * blocks of ronde 4 (src/components/ui/controls.tsx).
 *
 * Shared LOOK, not shared logic: the lot form and the piece form are two
 * separate components with two separate server actions (a lot has no size, a
 * piece has no weight, and no hidden `kind` field decides which). What they do
 * share is what a field looks like under a thumb: a real <label>, a 48 px
 * target, a font of at least 16 px so iOS does not zoom on focus, and the error
 * sentence at the field (label, hint, error, input) rather than in a banner at
 * the top of the page.
 *
 * A field may take a `check`: it runs when the field is left, on a value that
 * is not empty, so a wrong price shows at once and an empty field waits for the
 * save. The server checks everything again and has the last word.
 *
 * Every input is controlled by the form's own state: the forms submit through a
 * server action with a typed object, not through FormData, because the variant
 * editor and the photo list are arrays and a flat FormData would flatten them.
 */

type Check = (value: string) => string | undefined;

/** The error to show: the server's, else the one found when the field was left. */
function useBlurCheck(value: string, check: Check | undefined) {
  const [local, setLocal] = useState<string | undefined>(undefined);
  return {
    local,
    onBlur: () => {
      if (!check || value.trim() === "") return;
      setLocal(check(value));
    },
    /** Once shown, the error goes as soon as the value is right. */
    onValue: (next: string) => {
      if (local !== undefined && check && check(next) === undefined) setLocal(undefined);
    },
  };
}

function describe(...ids: (string | null)[]): string | undefined {
  return ids.filter(Boolean).join(" ") || undefined;
}

export function TextField({
  label,
  value,
  onChange,
  error,
  check,
  dir,
  maxLength,
  autoComplete = "off",
  inputMode,
  hint,
  required = true,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  check?: Check;
  /** "rtl" for the Arabic name and description. */
  dir?: "ltr" | "rtl";
  maxLength?: number;
  autoComplete?: string;
  inputMode?: "text" | "numeric" | "decimal";
  hint?: string;
  required?: boolean;
  disabled?: boolean;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const blur = useBlurCheck(value, check);
  const shown = error ?? blur.local;

  return (
    <div className="mt-6">
      <label htmlFor={id} className={LABEL_CLASS}>
        {label}
      </label>
      {hint ? (
        <span id={hintId} className={HINT_CLASS}>
          {hint}
        </span>
      ) : null}
      <FieldError id={errorId} message={shown} />
      <input
        id={id}
        type="text"
        dir={dir}
        value={value}
        required={required}
        disabled={disabled}
        maxLength={maxLength}
        inputMode={inputMode}
        autoComplete={autoComplete}
        aria-invalid={shown ? true : undefined}
        aria-describedby={describe(hint ? hintId : null, shown ? errorId : null)}
        onChange={(event) => {
          onChange(event.target.value);
          blur.onValue(event.target.value);
        }}
        onBlur={blur.onBlur}
        className={inputClass(Boolean(shown))}
      />
    </div>
  );
}

export function TextAreaField({
  label,
  value,
  onChange,
  error,
  dir,
  rows = 3,
  maxLength = 4000,
  /**
   * Required by default, like `TextField`: both product descriptions are
   * mandatory in both languages (the storefront is bilingual, and a product with
   * no Arabic copy shows an Arabic customer nothing), so the constraint is
   * visible on the field instead of arriving as a server error after a save.
   */
  required = true,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  dir?: "ltr" | "rtl";
  rows?: number;
  maxLength?: number;
  required?: boolean;
  disabled?: boolean;
}) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div className="mt-6">
      <label htmlFor={id} className={LABEL_CLASS}>
        {label}
      </label>
      <FieldError id={errorId} message={error} />
      <textarea
        id={id}
        dir={dir}
        rows={rows}
        value={value}
        required={required}
        disabled={disabled}
        maxLength={maxLength}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => onChange(event.target.value)}
        className={inputClass(Boolean(error))}
      />
    </div>
  );
}

/**
 * A whole-number field with a numeric keypad and, above it, one-tap tiles for
 * the values she uses every day (3 / 5 / 10 kg).
 *
 * `inputMode="numeric"` rather than `type="number"`: the spinner arrows are
 * useless on a phone, and a number input silently reports "" for anything it
 * dislikes, which is how a price becomes 0.
 */
export function NumberField({
  label,
  value,
  onChange,
  error,
  check,
  hint,
  presets,
  suffix,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  check?: Check;
  hint?: string;
  /** One-tap values, e.g. ["3", "5", "10"]. */
  presets?: readonly string[];
  /** Unit shown in the tiles, e.g. "kg" or "DA". */
  suffix?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const blur = useBlurCheck(value, check);
  const shown = error ?? blur.local;

  const set = (next: string) => {
    onChange(next);
    blur.onValue(next);
  };

  return (
    <div className="mt-6">
      <label htmlFor={id} className={LABEL_CLASS}>
        {label}
      </label>
      {hint ? (
        <span id={hintId} className={HINT_CLASS}>
          {hint}
        </span>
      ) : null}
      <FieldError id={errorId} message={shown} />

      {presets && presets.length > 0 ? (
        // Shortcuts that fill the field below; the field stays the one value.
        <div role="group" aria-label={label} className="mt-3 flex flex-wrap gap-3">
          {presets.map((preset) => (
            <ChoiceTile
              key={preset}
              name={`${id}-preset`}
              value={preset}
              checked={value === preset}
              disabled={disabled}
              onChange={() => set(preset)}
              label={suffix ? `${preset} ${suffix}` : preset}
            />
          ))}
        </div>
      ) : null}

      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={value}
        disabled={disabled}
        maxLength={9}
        aria-invalid={shown ? true : undefined}
        aria-describedby={describe(hint ? hintId : null, shown ? errorId : null)}
        onChange={(event) => set(event.target.value)}
        onBlur={blur.onBlur}
        className={`${inputClass(Boolean(shown))} max-w-[10rem] tabular-nums`}
      />
    </div>
  );
}

/**
 * One choice among a few, as tiles rather than a <select>: a native select on a
 * phone opens a wheel she has to scroll and confirm, for four values that fit on
 * one line. Radio semantics are kept for the screen reader.
 */
export function ChipChoice<T extends string>({
  label,
  value,
  options,
  onChange,
  error,
  disabled = false,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  error?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <fieldset className="mt-6" aria-describedby={error ? errorId : undefined}>
      <legend className={LEGEND_CLASS}>{label}</legend>
      <FieldError id={errorId} message={error} />
      <div className="mt-3 flex flex-wrap gap-3">
        {options.map((option) => (
          <ChoiceTile
            key={option.value}
            name={id}
            value={option.value}
            checked={value === option.value}
            disabled={disabled}
            onChange={() => onChange(option.value)}
            label={option.label}
          />
        ))}
      </div>
    </fieldset>
  );
}

/** The "en vente" box. A real checkbox with the whole row as its target. */
export function CheckboxField({
  label,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <CheckboxRow
      checked={checked}
      disabled={disabled}
      onChange={(event) => onChange(event.target.checked)}
      label={label}
      className="mt-4"
    />
  );
}

/** A titled block, so the long form reads as three or four short ones. */
export function FormSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-6 rounded-card border border-filet bg-chaux-ombree/40 px-4 py-4">
      <h2 className="text-lg font-semibold text-encre">{title}</h2>
      {children}
    </section>
  );
}
