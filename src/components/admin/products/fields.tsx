"use client";

import { useId } from "react";

/**
 * The field primitives both product forms are built from.
 *
 * Shared LOOK, not shared logic: the lot form and the piece form are two
 * separate components with two separate server actions (a lot has no size, a
 * piece has no weight, and no hidden `kind` field decides which). What they do
 * share is what a field looks like under a thumb — a real <label>, a 44 px
 * target, a 16 px font so iOS does not zoom on focus, and the error sentence
 * directly under the input rather than in a banner at the top of the page.
 *
 * Every input is controlled by the form's own state: the forms submit through a
 * server action with a typed object, not through FormData, because the variant
 * editor and the photo list are arrays and a flat FormData would flatten them.
 */

const INPUT_CLASS =
  "tap mt-1 w-full rounded-card border border-sand bg-cream px-4 py-2.5 text-base text-charcoal";

const INVALID_CLASS = "border-accent";

/** Red sentence under a field, and the id so the input can point at it. */
function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1 text-sm font-medium text-accent-deep">
      {message}
    </p>
  );
}

export function TextField({
  label,
  value,
  onChange,
  error,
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

  return (
    <div className="mt-4">
      <label htmlFor={id} className="block text-sm font-medium text-charcoal">
        {label}
      </label>
      {hint ? (
        <p id={hintId} className="mt-0.5 text-xs text-muted">
          {hint}
        </p>
      ) : null}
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
        aria-invalid={error ? true : undefined}
        aria-describedby={[error ? errorId : null, hint ? hintId : null]
          .filter(Boolean)
          .join(" ") || undefined}
        onChange={(event) => onChange(event.target.value)}
        className={`${INPUT_CLASS} ${error ? INVALID_CLASS : ""}`}
      />
      <FieldError id={errorId} message={error} />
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
    <div className="mt-4">
      <label htmlFor={id} className="block text-sm font-medium text-charcoal">
        {label}
      </label>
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
        className={`mt-1 w-full rounded-card border border-sand bg-cream px-4 py-2.5 text-base text-charcoal ${
          error ? INVALID_CLASS : ""
        }`}
      />
      <FieldError id={errorId} message={error} />
    </div>
  );
}

/**
 * A whole-number field with a numeric keypad and, above it, one-tap chips for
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
  hint,
  presets,
  suffix,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  /** One-tap values, e.g. ["3", "5", "10"]. */
  presets?: readonly string[];
  /** Unit shown after the chips, e.g. "kg" or "DA". */
  suffix?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;

  return (
    <div className="mt-4">
      <label htmlFor={id} className="block text-sm font-medium text-charcoal">
        {label}
      </label>
      {hint ? (
        <p id={hintId} className="mt-0.5 text-xs text-muted">
          {hint}
        </p>
      ) : null}

      {presets && presets.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {presets.map((preset) => (
            <button
              key={preset}
              type="button"
              disabled={disabled}
              aria-pressed={value === preset}
              onClick={() => onChange(preset)}
              className={`tap inline-flex items-center rounded-full border px-4 text-sm font-medium transition-colors ${
                value === preset
                  ? "border-accent bg-accent text-cream"
                  : "border-sand bg-cream text-charcoal-soft hover:bg-cream-deep"
              }`}
            >
              {suffix ? `${preset} ${suffix}` : preset}
            </button>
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
        aria-invalid={error ? true : undefined}
        aria-describedby={[error ? errorId : null, hint ? hintId : null]
          .filter(Boolean)
          .join(" ") || undefined}
        onChange={(event) => onChange(event.target.value)}
        className={`${INPUT_CLASS} ${error ? INVALID_CLASS : ""}`}
      />
      <FieldError id={errorId} message={error} />
    </div>
  );
}

/**
 * One choice among a few, as chips rather than a <select>: a native select on a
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
    <fieldset className="mt-4" aria-describedby={error ? errorId : undefined}>
      <legend className="text-sm font-medium text-charcoal">{label}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className={`tap inline-flex cursor-pointer items-center rounded-full border px-4 text-sm font-medium transition-colors ${
              value === option.value
                ? "border-accent bg-accent text-cream"
                : "border-sand bg-cream text-charcoal-soft hover:bg-cream-deep"
            }`}
          >
            <input
              type="radio"
              name={id}
              value={option.value}
              checked={value === option.value}
              disabled={disabled}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
      <FieldError id={errorId} message={error} />
    </fieldset>
  );
}

/** The "en vente" switch. A plain checkbox with a big label: no custom toggle. */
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
  const id = useId();

  return (
    <div className="mt-4">
      <label htmlFor={id} className="tap flex items-center gap-3 text-base font-medium text-charcoal">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
          className="size-6 rounded border-sand accent-[var(--color-accent)]"
        />
        {label}
      </label>
    </div>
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
    <section className="mt-6 rounded-card border border-sand bg-cream-deep/40 px-4 py-4">
      <h2 className="text-base font-semibold text-charcoal">{title}</h2>
      {children}
    </section>
  );
}
