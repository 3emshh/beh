"use client";

import { useTranslations } from "next-intl";
import { useActionState, useId } from "react";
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
          className="mb-4 rounded-card border border-rouge bg-rouge-pale px-4 py-3 text-sm leading-relaxed text-encre"
        >
          {state.error === "notConfigured"
            ? t("notConfigured")
            : state.error === "throttled"
              ? t("throttled")
              : t("error")}
        </p>
      ) : null}

      <label htmlFor={usernameId} className="block text-sm font-medium text-encre">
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
        className="tap mt-1 w-full rounded-card border border-ligne bg-chaux px-4 py-2.5 text-base text-encre"
      />

      <label
        htmlFor={passwordId}
        className="mt-4 block text-sm font-medium text-encre"
      >
        {t("password")}
      </label>
      <input
        id={passwordId}
        name="password"
        type="password"
        required
        autoComplete="current-password"
        aria-describedby={state ? errorId : undefined}
        className="tap mt-1 w-full rounded-card border border-ligne bg-chaux px-4 py-2.5 text-base text-encre"
      />

      <button
        type="submit"
        disabled={pending}
        className="tap mt-6 w-full rounded-card bg-feuille px-4 py-3 text-base font-semibold text-chaux disabled:opacity-70"
      >
        {pending ? t("submitting") : t("submit")}
      </button>
    </form>
  );
}
