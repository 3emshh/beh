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
          className="mb-4 rounded-card border border-accent bg-accent-soft px-4 py-3 text-sm leading-relaxed text-charcoal"
        >
          {state.error === "notConfigured"
            ? t("notConfigured")
            : state.error === "throttled"
              ? t("throttled")
              : t("error")}
        </p>
      ) : null}

      <label htmlFor={usernameId} className="block text-sm font-medium text-charcoal">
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
        className="tap mt-1 w-full rounded-card border border-sand bg-cream px-4 py-2.5 text-base text-charcoal"
      />

      <label
        htmlFor={passwordId}
        className="mt-4 block text-sm font-medium text-charcoal"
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
        className="tap mt-1 w-full rounded-card border border-sand bg-cream px-4 py-2.5 text-base text-charcoal"
      />

      <button
        type="submit"
        disabled={pending}
        className="tap mt-6 w-full rounded-card bg-accent px-4 py-3 text-base font-semibold text-cream disabled:opacity-70"
      >
        {pending ? t("submitting") : t("submit")}
      </button>
    </form>
  );
}
