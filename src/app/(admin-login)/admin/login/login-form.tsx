"use client";

import { useTranslations } from "next-intl";
import { useActionState, useId } from "react";
import { AlertIcon, BusyLabel, LABEL_CLASS, buttonClass, inputClass } from "@/components/ui/controls";
import { login, type LoginState } from "./actions";

/**
 * The login form. Two fields, one button, thumb-sized - the owner types this on
 * a phone. `useActionState` on a plain <form action>, so it still submits and
 * still logs her in if JavaScript has not loaded yet.
 */
export function LoginForm() {
  const t = useTranslations("admin.login");
  const usernameId = useId();
  const passwordId = useId();
  const errorId = useId();

  const [state, formAction, pending] = useActionState<LoginState, FormData>(login, null);

  return (
    <form action={formAction} className="mt-6">
      {state ? (
        <p
          id={errorId}
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-card border-2 border-rouge bg-rouge-pale px-4 py-3 text-base font-medium text-encre"
        >
          <AlertIcon />
          <span>
            {state.error === "notConfigured"
              ? t("notConfigured")
              : state.error === "throttled"
                ? t("throttled")
                : t("error")}
          </span>
        </p>
      ) : null}

      <label htmlFor={usernameId} className={LABEL_CLASS}>
        {t("username")}
      </label>
      <input
        id={usernameId}
        name="username"
        type="text"
        required
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        aria-describedby={state ? errorId : undefined}
        className={inputClass(false)}
      />

      <label htmlFor={passwordId} className={`${LABEL_CLASS} mt-6`}>
        {t("password")}
      </label>
      <input
        id={passwordId}
        name="password"
        type="password"
        required
        autoComplete="current-password"
        aria-describedby={state ? errorId : undefined}
        className={inputClass(false)}
      />

      {/* aria-disabled, never disabled: the button keeps the focus while the
          login runs, and a second tap is refused here. */}
      <button
        type="submit"
        aria-disabled={pending ? true : undefined}
        onClick={(event) => {
          if (pending) event.preventDefault();
        }}
        className={`${buttonClass("primary", { full: true })} mt-8`}
      >
        <BusyLabel busy={pending} label={t("submit")} busyLabel={t("submitting")} />
      </button>
    </form>
  );
}
