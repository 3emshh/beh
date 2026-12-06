"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { BusyLabel, ErrorList, buttonClass } from "@/components/ui/controls";
import { useBusyAction } from "@/components/ui/use-busy-action";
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
  // Spinner first, then the change (ronde 4).
  const action = useBusyAction();
  const isPending = action.busy;

  const next = !marketingConsent;
  const label = next ? t("grant") : t("revoke");

  function submit() {
    if (isPending) return;
    setError(null);

    action.run(async () => {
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
        aria-disabled={isPending ? true : undefined}
        aria-label={`${labelled(label, "fr")}${customerName}`}
        className={buttonClass("secondary", { full: true })}
      >
        <BusyLabel busy={isPending} label={label} busyLabel={t("saving")} />
      </button>
      <p className="mt-1 text-sm text-pierre">
        {next ? t("grantHint") : t("revokeHint")}
      </p>
      <div role="alert" className="min-h-6">
        <ErrorList messages={error ? [error] : []} className="mt-1" />
      </div>
    </form>
  );
}
