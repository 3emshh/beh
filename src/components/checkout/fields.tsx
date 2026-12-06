"use client";

import type { ReactNode } from "react";
import {
  FieldError,
  HINT_CLASS,
  LABEL_CLASS,
  describedBy,
  inputClass,
} from "@/components/ui/controls";

/**
 * Form primitives for the checkout screen, on the building blocks of ronde 4
 * (src/components/ui/controls.tsx): label, hint, error, input, in that order.
 *
 * Every control is at least 48 px high, carries a real <label>, and wires
 * `aria-invalid` / `aria-describedby` to its hint and its error. Logical
 * properties only, so the whole form mirrors in Arabic without a second sheet.
 * Every field of this form is required except the consent box, which says
 * "Facultatif" itself, so there is no asterisk.
 */

export { ErrorList, FieldError } from "@/components/ui/controls";

interface FieldShellProps {
  id: string;
  label: string;
  hint?: string | null;
  /**
   * The hint changes on its own while the visitor waits (a list loading, an
   * empty result, a failed fetch). Renders it as a permanently mounted live
   * region so a screen reader announces the change instead of missing the
   * insertion: the field it describes is usually disabled meanwhile, and a
   * control that goes silent and unusable with no explanation is the worst
   * case on this form.
   */
  hintLive?: boolean;
  error?: string | null;
  children: ReactNode;
}

function FieldShell({ id, label, hint, hintLive, error, children }: FieldShellProps) {
  return (
    <div className="mt-6">
      <label htmlFor={id} className={LABEL_CLASS}>
        {label}
      </label>
      {hintLive ? (
        <span
          id={`${id}-hint`}
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className={`${HINT_CLASS} min-h-6`}
        >
          {hint ?? ""}
        </span>
      ) : hint ? (
        <span id={`${id}-hint`} className={HINT_CLASS}>
          {hint}
        </span>
      ) : null}
      <FieldError id={`${id}-error`} message={error} />
      {children}
    </div>
  );
}

interface TextFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Checked when the field is left; an empty field waits for the submit. */
  onBlur?: () => void;
  hint?: string | null;
  error?: string | null;
  required?: boolean;
  autoComplete?: string;
  inputMode?: "text" | "tel";
  type?: "text" | "tel";
  /**
   * Force a reading direction on the VALUE. Left undefined the input inherits
   * the page direction, which is what a name or an address wants; a phone
   * number does not (see the phone field on the checkout form).
   */
  dir?: "ltr" | "rtl";
  maxLength?: number;
  /** Extra classes for the input, e.g. a narrower width for a phone number. */
  className?: string;
}

export function TextField({
  id,
  label,
  value,
  onChange,
  onBlur,
  hint,
  error,
  required,
  autoComplete,
  inputMode,
  type = "text",
  dir,
  maxLength,
  className = "",
}: TextFieldProps) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <input
        id={id}
        name={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        dir={dir}
        inputMode={inputMode}
        autoComplete={autoComplete}
        maxLength={maxLength}
        aria-required={required ? true : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, Boolean(hint), Boolean(error))}
        className={`${inputClass(Boolean(error))} ${className}`}
      />
    </FieldShell>
  );
}

interface TextAreaFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string | null;
  error?: string | null;
  required?: boolean;
  autoComplete?: string;
  maxLength?: number;
  rows?: number;
}

export function TextAreaField({
  id,
  label,
  value,
  onChange,
  hint,
  error,
  required,
  autoComplete,
  maxLength,
  rows = 3,
}: TextAreaFieldProps) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <textarea
        id={id}
        name={id}
        rows={rows}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        maxLength={maxLength}
        aria-required={required ? true : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, Boolean(hint), Boolean(error))}
        className={inputClass(Boolean(error))}
      />
    </FieldShell>
  );
}

interface SelectFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string | null;
  /** See FieldShellProps: for a hint that changes while an option list loads. */
  hintLive?: boolean;
  error?: string | null;
  required?: boolean;
  disabled?: boolean;
  autoComplete?: string;
  children: ReactNode;
}

export function SelectField({
  id,
  label,
  value,
  onChange,
  hint,
  hintLive,
  error,
  required,
  disabled,
  autoComplete,
  children,
}: SelectFieldProps) {
  return (
    <FieldShell id={id} label={label} hint={hint} hintLive={hintLive} error={error}>
      <select
        id={id}
        name={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        autoComplete={autoComplete}
        aria-required={required ? true : undefined}
        aria-invalid={error ? true : undefined}
        // A live hint is always in the DOM, so the description must always
        // point at it: letting it flicker in and out would drop the region a
        // screen reader is listening to.
        aria-describedby={describedBy(id, hintLive === true || Boolean(hint), Boolean(error))}
        className={inputClass(Boolean(error))}
      >
        {children}
      </select>
    </FieldShell>
  );
}

/**
 * One step of the form. The steps are plain sections, always visible: a wizard
 * that hides the next question makes a first order feel risky, and the client
 * asked for the whole sequence to be readable at a glance.
 */
export function FormSection({
  id,
  stepLabel,
  title,
  children,
}: {
  id: string;
  /** Already formatted, e.g. "Étape 2 sur 5". */
  stepLabel: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={`${id}-heading`}
      className="mt-8 rounded-card border border-filet bg-chaux p-5 sm:p-6"
    >
      <p className="text-sm font-medium text-pierre">{stepLabel}</p>
      <h2
        id={`${id}-heading`}
        className="mt-1 text-xl font-semibold tracking-tight rtl:tracking-normal"
      >
        {title}
      </h2>
      {children}
    </section>
  );
}
