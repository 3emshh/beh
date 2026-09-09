"use client";

import type { ReactNode } from "react";

/**
 * Form primitives for the checkout screen.
 *
 * Every control is at least 44px high (`tap`), carries a real <label>, and
 * wires `aria-invalid` / `aria-describedby` to its hint and its error. Logical
 * properties only, so the whole form mirrors in Arabic without a second sheet.
 */

const CONTROL_BASE =
  "tap mt-2 block w-full rounded-card border bg-cream px-4 py-2.5 text-base text-charcoal";
const CONTROL_OK = "border-sand";
const CONTROL_ERROR = "border-accent-deep bg-accent-soft/40";

function controlClass(hasError: boolean): string {
  return `${CONTROL_BASE} ${hasError ? CONTROL_ERROR : CONTROL_OK}`;
}

/** ids of the hint and the error, in the order a screen reader should read them. */
function describedBy(
  id: string,
  hasHint: boolean,
  hasError: boolean,
): string | undefined {
  const ids = [hasHint ? `${id}-hint` : null, hasError ? `${id}-error` : null].filter(
    (value): value is string => value !== null,
  );
  return ids.length > 0 ? ids.join(" ") : undefined;
}

export function FieldError({
  id,
  message,
}: {
  id: string;
  message?: string | null;
}) {
  if (!message) return null;
  return (
    <p id={id} className="mt-2 text-sm font-medium text-accent-deep">
      {message}
    </p>
  );
}

/**
 * Errors for something that is not a single input: the fulfillment radios, the
 * cart lines, the form as a whole. Same tone as FieldError so a problem always
 * looks the same wherever it lands.
 */
export function ErrorList({
  id,
  messages,
}: {
  id?: string;
  messages: string[];
}) {
  if (messages.length === 0) return null;
  return (
    <ul
      id={id}
      className="mt-3 space-y-1 text-sm font-medium text-accent-deep"
    >
      {/* Keyed by index, not by content: the list is re-rendered whole on every
          failed attempt and never reordered, and two lines of the same product
          can legitimately produce the same sentence. */}
      {messages.map((message, index) => (
        <li key={index}>{message}</li>
      ))}
    </ul>
  );
}

function FieldLabel({
  htmlFor,
  children,
  required,
}: {
  htmlFor: string;
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="block text-sm font-medium text-charcoal-soft"
    >
      {children}
      {/* The asterisk is decoration: aria-required carries the meaning. */}
      {required ? <span aria-hidden="true"> *</span> : null}
    </label>
  );
}

interface FieldShellProps {
  id: string;
  label: string;
  hint?: string | null;
  /**
   * The hint changes on its own while the visitor waits (a list loading, an
   * empty result, a failed fetch). Renders it as a permanently mounted live
   * region so a screen reader announces the change instead of missing the
   * insertion — the field it describes is usually disabled meanwhile, and a
   * control that goes silent and unusable with no explanation is the worst
   * case on this form.
   */
  hintLive?: boolean;
  error?: string | null;
  required?: boolean;
  children: ReactNode;
}

function FieldShell({ id, label, hint, hintLive, error, required, children }: FieldShellProps) {
  return (
    <div className="mt-5">
      <FieldLabel htmlFor={id} required={required}>
        {label}
      </FieldLabel>
      {hintLive ? (
        <p
          id={`${id}-hint`}
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="mt-1 min-h-5 text-sm text-muted"
        >
          {hint ?? ""}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1 text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {children}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

interface TextFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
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
}

export function TextField({
  id,
  label,
  value,
  onChange,
  hint,
  error,
  required,
  autoComplete,
  inputMode,
  type = "text",
  dir,
  maxLength,
}: TextFieldProps) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required}>
      <input
        id={id}
        name={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        dir={dir}
        inputMode={inputMode}
        autoComplete={autoComplete}
        maxLength={maxLength}
        aria-required={required ? true : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, Boolean(hint), Boolean(error))}
        className={controlClass(Boolean(error))}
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
    <FieldShell id={id} label={label} hint={hint} error={error} required={required}>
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
        className={controlClass(Boolean(error))}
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
    <FieldShell
      id={id}
      label={label}
      hint={hint}
      hintLive={hintLive}
      error={error}
      required={required}
    >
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
        className={`${controlClass(Boolean(error))} disabled:cursor-not-allowed disabled:bg-cream-deep disabled:text-muted`}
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
      className="mt-8 rounded-card border border-sand bg-cream p-5 sm:p-6"
    >
      <p className="text-sm font-medium text-muted">{stepLabel}</p>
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
