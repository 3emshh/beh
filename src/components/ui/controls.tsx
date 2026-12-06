import { useTranslations } from "next-intl";
import type { InputHTMLAttributes, ReactNode } from "react";

/**
 * The building blocks of ronde 4, version "Registre" (DESIGN.md, Components):
 * one look for every button, field and choice in the shop and the dashboard.
 *
 * - Every tap target is at least 48 x 48 CSS px, the whole row of a choice
 *   included. Heights are min-heights in rem, so 200 % text grows the control.
 * - A field reads label, hint, error, input, in that order (as GOV.UK does). The
 *   error carries an icon, a word and a hidden "Erreur :".
 * - Radios and checkboxes are the browser's own inputs, visually hidden; the
 *   mark next to them is decoration and the focus ring sits on the whole row.
 * - Only transform animates (the press); colours change at once.
 *
 * No "use client": the class helpers and the marks also serve server
 * components. `useTranslations` works on both sides.
 */

/* ---------------------------------------------------------------- buttons */

export type ButtonKind = "primary" | "secondary" | "quiet";

/** A short press, transform only, off with reduced motion (CLAUDE.md, Beweging). */
export const PRESS =
  "transition-transform duration-100 ease-out active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100";

const BUTTON_BASE = `inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-control px-5 py-2 text-center text-base font-semibold ${PRESS}`;

const BUTTON_KIND: Record<ButtonKind, string> = {
  // aria-disabled, not disabled: a busy button keeps its focus.
  primary:
    "bg-feuille text-chaux hover:bg-feuille-fonce aria-disabled:cursor-not-allowed aria-disabled:bg-pierre disabled:cursor-not-allowed disabled:bg-pierre",
  secondary:
    "border-2 border-ligne bg-chaux text-encre hover:bg-chaux-ombree aria-disabled:cursor-not-allowed aria-disabled:text-pierre disabled:cursor-not-allowed disabled:text-pierre",
  quiet:
    "px-2 text-feuille underline decoration-2 underline-offset-4 hover:decoration-4 aria-disabled:cursor-not-allowed aria-disabled:text-pierre disabled:cursor-not-allowed disabled:text-pierre",
};

/**
 * Classes for a button, or for a link that looks like one. `large` is the 56 px
 * main button of a screen (Confirmer ma commande), the default is 48 px.
 */
export function buttonClass(
  kind: ButtonKind = "primary",
  { large = false, full = false }: { large?: boolean; full?: boolean } = {},
): string {
  return [
    BUTTON_BASE,
    BUTTON_KIND[kind],
    large ? "min-h-14 text-lg" : "",
    full ? "w-full" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function Spinner() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0 motion-safe:animate-spin">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** The label of a button, or a spinner and the busy label while it works. */
export function BusyLabel({
  busy,
  label,
  busyLabel,
}: {
  busy: boolean;
  label: ReactNode;
  busyLabel?: ReactNode;
}) {
  return busy ? (
    <>
      <Spinner />
      <span>{busyLabel ?? label}</span>
    </>
  ) : (
    <span>{label}</span>
  );
}

/* ------------------------------------------------------------------ icons */

export function CheckIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`shrink-0 ${className}`}>
      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AlertIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="mt-0.5 size-5 shrink-0">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M12 7.5v5.5" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" />
      <circle cx="12" cy="16.5" r="1.25" fill="currentColor" />
    </svg>
  );
}

/* ----------------------------------------------------------------- fields */

export const LABEL_CLASS = "block text-base font-semibold text-encre";
export const LEGEND_CLASS = "text-base font-semibold text-encre";
export const HINT_CLASS = "mt-1 block text-base text-pierre";

/**
 * Text input, textarea and select share one look. `inline` drops the top
 * margin and the full width, for a field that sits in a row with its button.
 */
export function inputClass(hasError: boolean, { inline = false }: { inline?: boolean } = {}): string {
  return `${inline ? "" : "mt-2 w-full "}block min-h-12 rounded-control border-2 bg-chaux px-3 py-2 text-lg text-encre disabled:cursor-not-allowed disabled:bg-chaux-ombree disabled:text-pierre ${
    hasError ? "border-rouge" : "border-ligne"
  }`;
}

/** ids of the hint and the error, in the order a screen reader should read them. */
export function describedBy(id: string, hasHint: boolean, hasError: boolean): string | undefined {
  const ids = [hasHint ? `${id}-hint` : null, hasError ? `${id}-error` : null].filter(
    (value): value is string => value !== null,
  );
  return ids.length > 0 ? ids.join(" ") : undefined;
}

/**
 * The error of one field: an icon, the hidden "Erreur :" and the sentence. It
 * sits between the hint and the input, so it is read before the value.
 */
export function FieldError({
  id,
  message,
  className = "mt-2",
}: {
  id: string;
  message?: string | null;
  className?: string;
}) {
  const t = useTranslations("common");
  if (!message) return null;
  return (
    <p id={id} className={`flex items-start gap-2 text-base font-medium text-rouge ${className}`}>
      <AlertIcon />
      <span>
        <span className="sr-only">{t("errorPrefix")}</span>
        {message}
      </span>
    </p>
  );
}

/** Several errors for something that is not one input (the cart lines, the form). */
export function ErrorList({
  id,
  messages,
  className = "mt-3",
}: {
  id?: string;
  messages: string[];
  className?: string;
}) {
  const t = useTranslations("common");
  if (messages.length === 0) return null;
  return (
    <ul id={id} className={`space-y-2 text-base font-medium text-rouge ${className}`}>
      {/* Keyed by index: the list is rebuilt whole on every attempt, and two
          lines can produce the same sentence. */}
      {messages.map((message, index) => (
        <li key={index} className="flex items-start gap-2">
          <AlertIcon />
          <span>
            <span className="sr-only">{t("errorPrefix")}</span>
            {message}
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ---------------------------------------------------------------- choices */

const ROW =
  "flex min-h-12 cursor-pointer items-start gap-4 rounded-control py-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-feuille has-disabled:cursor-not-allowed has-disabled:text-pierre";

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "className" | "children">;

/**
 * One radio or checkbox as a row: a 32 px mark, the label and an optional
 * description. The whole row is the tap target.
 */
function ChoiceRow({
  type,
  label,
  description,
  descriptionId,
  className = "",
  ...input
}: InputProps & {
  type: "radio" | "checkbox";
  label: ReactNode;
  description?: ReactNode;
  /** Set it to have the input point at the description. */
  descriptionId?: string;
  className?: string;
}) {
  const checked = Boolean(input.checked);
  return (
    <label className={`${ROW} ${className}`}>
      <input
        {...input}
        type={type}
        className="sr-only"
        aria-describedby={
          [input["aria-describedby"], description && descriptionId ? descriptionId : null]
            .filter(Boolean)
            .join(" ") || undefined
        }
      />
      {type === "radio" ? (
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-encre bg-chaux">
          {checked ? <span className="size-4 rounded-full bg-feuille" /> : null}
        </span>
      ) : (
        <span
          aria-hidden="true"
          className={`grid size-8 shrink-0 place-items-center rounded-tile border-2 border-encre ${
            checked ? "bg-feuille text-chaux" : "bg-chaux"
          }`}
        >
          {checked ? <CheckIcon /> : null}
        </span>
      )}
      <span className="min-w-0 self-center">
        <span className="block text-base font-semibold">{label}</span>
        {description ? (
          <span id={descriptionId} className="mt-1 block text-base font-normal text-pierre">
            {description}
          </span>
        ) : null}
      </span>
    </label>
  );
}

export function RadioRow(props: Omit<Parameters<typeof ChoiceRow>[0], "type">) {
  return <ChoiceRow {...props} type="radio" />;
}

export function CheckboxRow(props: Omit<Parameters<typeof ChoiceRow>[0], "type">) {
  return <ChoiceRow {...props} type="checkbox" />;
}

/**
 * One short value among a few (a size, a colour, 3 / 5 / 10 kg) as a square
 * tile with radio semantics. The ring and the chosen state follow the input
 * through `peer`, so the tile needs no state of its own.
 */
export function ChoiceTile({
  label,
  className = "",
  ...input
}: InputProps & { label: ReactNode; className?: string }) {
  return (
    <label className={`inline-flex ${className}`}>
      <input {...input} type="radio" className="peer sr-only" />
      <span className="grid min-h-12 min-w-12 cursor-pointer place-items-center rounded-control border-2 border-ligne bg-chaux px-3 text-base font-semibold text-encre peer-checked:border-feuille peer-checked:bg-feuille peer-checked:text-chaux peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-feuille peer-disabled:cursor-not-allowed peer-disabled:border-dashed peer-disabled:bg-chaux-ombree peer-disabled:text-pierre peer-disabled:line-through">
        {label}
      </span>
    </label>
  );
}
