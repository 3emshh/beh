"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { setMarketingConsent, type ConsentActionResult } from "@/lib/admin/lead-actions";
import { labelled } from "@/lib/punctuation";

/**
 * « Retirer le consentement » / « Noter son consentement », one tap, on the card.
 *
 * ---------------------------------------------------------------------------
 * Why a submit button and not a checkbox, and why not optimistic
 * ---------------------------------------------------------------------------
 * This control changes what the owner is legally allowed to do with a person.
 * A checkbox in a scrolling list flips on a stray touch, and a stray touch here
 * either drops a real consent or invents one — so it is a button that says what
 * it will do, and it says « Enregistrement… » while the write is in flight
 * instead of flipping the badge first. The badge follows the DATABASE, never a
 * guess: `router.refresh()` re-reads the row, and until it comes back the card
 * still shows the state that is actually stored.
 *
 * A withdrawal is the case that must always work, because it is the one the law
 * gives the customer (loi 18-07) and the one that keeps the « Consentement
 * donné » export honest.
 */
export function ConsentToggle({
  customerId,
  marketingConsent,
  customerName,
}: {
  customerId: number;
  marketingConsent: boolean;
  /** For the accessible label, so ten buttons do not all read "Retirer". */
  customerName: string;
}) {
  const t = useTranslations("admin.leads.consent");
  const tRoot = useTranslations();
  const router = useRouter();

  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const next = !marketingConsent;
  const label = next ? t("grant") : t("revoke");

  function submit() {
    setError(null);

    startTransition(async () => {
      let result: ConsentActionResult;
      try {
        result = await setMarketingConsent(customerId, next);
      } catch {
        // `requireAdmin()` throws on an expired session, and so does a request
        // that dies on the way. Silence here would read as "done".
        setError(tRoot("admin.orders.transition.expired"));
        return;
      }

      if (!result.ok) {
        setError(t("failed"));
        return;
      }

      router.refresh();
    });
  }

  return (
    <form
      className="mt-3"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <button
        type="submit"
        disabled={isPending}
        aria-label={`${labelled(label, "fr")}${customerName}`}
        className={`tap inline-flex w-full items-center justify-center rounded-full border px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-70 ${
          next
            ? "border-ligne bg-chaux text-pierre hover:bg-chaux-ombree"
            : "border-encre bg-chaux-ombree text-encre hover:bg-filet"
        }`}
      >
        {isPending ? t("saving") : label}
      </button>
      <p className="mt-1 text-xs leading-relaxed text-pierre">
        {next ? t("grantHint") : t("revokeHint")}
      </p>
      <p role="alert" className="min-h-5 text-xs font-medium text-rouge">
        {error ?? ""}
      </p>
    </form>
  );
}
