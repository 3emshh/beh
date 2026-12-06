"use client";

import { useTranslations } from "next-intl";
import { useActionState, useId } from "react";
import {
  BusyLabel,
  FieldError,
  HINT_CLASS,
  LABEL_CLASS,
  buttonClass,
  inputClass,
} from "@/components/ui/controls";
import { useRouter } from "@/i18n/navigation";
import { lookupOrder } from "@/lib/checkout/actions";

type FormState = { error: "invalid" | "throttled" | "unavailable" } | null;

/**
 * The way back into an order for a browser that has no cookie for it.
 *
 * The order number alone opens nothing — the numbers are sequential and
 * guessable — so the customer proves she is the one who ordered by giving the
 * phone number the order was placed with. The server answers with one generic
 * error for every failure (wrong phone, wrong number, no such order), which is
 * why this component never learns whether the order exists.
 *
 * On success the server action sets the httpOnly cookie and `router.refresh()`
 * re-renders the page, which then finds the token and shows the order. The
 * form therefore needs JavaScript: the action takes typed arguments rather
 * than a FormData, so it cannot be a plain `<form action>` posted without it.
 * Everything else on this route is server-rendered.
 */
export function OrderLookupForm({ orderNumber }: { orderNumber: string }) {
  const t = useTranslations("lookup");
  const router = useRouter();
  const phoneId = useId();
  const hintId = useId();
  const errorId = useId();

  const [state, formAction, pending] = useActionState<FormState, FormData>(
    async (_previous, formData) => {
      const result = await lookupOrder(
        orderNumber,
        String(formData.get("phone") ?? ""),
      );
      if (result.ok) {
        router.refresh();
        return null;
      }
      return { error: result.error };
    },
    null,
  );

  const message =
    state === null
      ? null
      : state.error === "throttled"
        ? t("throttled")
        : state.error === "unavailable"
          ? t("unavailable")
          : t("error");

  return (
    <form action={formAction} className="mt-6 text-start">
      <label htmlFor={phoneId} className={LABEL_CLASS}>
        {t("phoneLabel")}
      </label>
      <span id={hintId} className={HINT_CLASS}>
        {t("phoneHint")}
      </span>
      {/* The live region exists before the error does, so a screen reader
          announces the message when it appears instead of missing the
          insertion. It sits between the hint and the input (ronde 4). */}
      <div role="status" aria-live="polite">
        <FieldError id={errorId} message={message} />
      </div>
      {/* dir="ltr" because a phone number is typed and read left to right on
          /ar too; inputMode="tel" gives a phone keypad on the owner's and the
          customer's phones. */}
      <input
        id={phoneId}
        name="phone"
        type="tel"
        dir="ltr"
        inputMode="tel"
        autoComplete="tel"
        required
        // Wide on purpose: what constrains this field is normalisation, not
        // length. `+213 (0) 550-12-34-56` is 21 characters and must survive
        // being pasted; `normalizeDzPhone` then strips everything but the
        // digits and rejects anything that is not a mobile number.
        maxLength={32}
        aria-describedby={message === null ? hintId : `${hintId} ${errorId}`}
        // Only "invalid" means the input is wrong. A throttle or an outage is
        // about us, not about what she typed.
        aria-invalid={state?.error === "invalid"}
        className={`${inputClass(state?.error === "invalid")} max-w-[16rem] text-start`}
      />

      {/* aria-disabled, never disabled: the button keeps the focus while the
          lookup runs, and a second tap is refused here. */}
      <button
        type="submit"
        aria-disabled={pending ? true : undefined}
        onClick={(event) => {
          if (pending) event.preventDefault();
        }}
        className={`${buttonClass("primary")} mt-6`}
      >
        <BusyLabel busy={pending} label={t("submit")} busyLabel={t("submitting")} />
      </button>
    </form>
  );
}
