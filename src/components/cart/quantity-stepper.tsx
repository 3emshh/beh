"use client";

/**
 * Minus / value / plus stepper. Labels are passed in rather than read from a
 * namespace, because the same control serves the product page (`product.*`) and
 * the cart page (`cart.*`).
 *
 * The buttons are marked `aria-disabled`, never `disabled`: a button that
 * really disables itself while it holds the focus (pressing "−" down to 1, or
 * "+" up to the stock) is blurred by the browser, which throws the keyboard
 * user back to the top of the document in the middle of an interaction. Staying
 * focusable keeps them where they are; the handlers below refuse the move.
 */
export function QuantityStepper(props: {
  value: number;
  max: number;
  onChange: (next: number) => void;
  quantityLabel: string;
  decreaseLabel: string;
  increaseLabel: string;
  disabled?: boolean;
}) {
  const { value, max, onChange, disabled = false } = props;
  const canDecrease = !disabled && value > 1;
  const canIncrease = !disabled && value < max;

  const buttonBase =
    "tap inline-flex items-center justify-center rounded-full text-xl leading-none transition-colors hover:bg-chaux-ombree aria-disabled:cursor-not-allowed aria-disabled:opacity-40 aria-disabled:hover:bg-transparent";

  return (
    <div
      role="group"
      aria-label={props.quantityLabel}
      className="inline-flex items-center rounded-full border border-ligne bg-chaux"
    >
      <button
        type="button"
        onClick={() => {
          if (canDecrease) onChange(value - 1);
        }}
        aria-disabled={!canDecrease}
        aria-label={props.decreaseLabel}
        className={buttonBase}
      >
        <span aria-hidden="true">&minus;</span>
      </button>
      {/* aria-live so the new quantity is announced after a tap. */}
      <span
        aria-live="polite"
        className="min-w-10 text-center text-base font-medium tabular-nums"
      >
        {value}
      </span>
      <button
        type="button"
        onClick={() => {
          if (canIncrease) onChange(value + 1);
        }}
        aria-disabled={!canIncrease}
        aria-label={props.increaseLabel}
        className={buttonBase}
      >
        <span aria-hidden="true">+</span>
      </button>
    </div>
  );
}
