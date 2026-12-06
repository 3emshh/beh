"use client";

// next/navigation, NOT @/i18n/navigation: /admin lives outside [locale], so a
// locale-aware router would send her to /fr/admin, which does not exist.
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import {
  ALLOWED_TRANSITIONS,
  STATUS_FLOW,
  type Fulfillment,
  type OrderStatus,
} from "@/db/enums";
import {
  cancelOrder,
  changeStatus,
  type AdminActionResult,
} from "@/lib/admin/order-actions";
import { useAdminActionErrorText } from "./error-text";
import {
  BusyLabel,
  ErrorList,
  FieldError,
  LABEL_CLASS,
  buttonClass,
  inputClass,
} from "@/components/ui/controls";
import { afterPaint } from "@/components/ui/use-busy-action";

/** Every status that can be a TARGET (nothing ever goes back to pending). */
type TargetStatus = Exclude<OrderStatus, "pending">;

/**
 * Button label per target status. Explicit map rather than a computed
 * `statusAction.${to}`: next-intl v4 types its keys from the message file, and
 * this way a renamed key is a compile error instead of a French sentence
 * missing from her phone.
 */
const ACTION_LABEL_KEY = {
  confirmed: "statusAction.confirm",
  ready_for_pickup: "statusAction.readyForPickup",
  picked_up: "statusAction.pickedUp",
  shipped: "statusAction.ship",
  delivered: "statusAction.deliver",
  cancelled: "statusAction.cancel",
} as const satisfies Record<TargetStatus, `statusAction.${string}`>;

/** One-tap fills for the motive. "Autre motif" is deliberately not one of them:
 *  it would store the word "Autre" as the reason, which answers nothing in three
 *  weeks. When none of these fits, she types. */
const CANCEL_PRESETS = ["customerRefused", "unreachable", "outOfStock", "duplicate"] as const;

/**
 * The status buttons of one card, plus the cancellation form.
 *
 * Only the transitions the machine allows FROM the current status AND that fit
 * this order's fulfillment (a pickup is never "expédiée"). The server re-checks
 * every one of them inside the transaction — this list is a convenience, not a
 * permission.
 *
 * Everything is thumb-sized and stacked: she taps these one-handed, on a phone,
 * usually while the customer is on the line.
 */
export function OrderStatusActions({
  orderNumber,
  status,
  fulfillment,
}: {
  orderNumber: string;
  status: OrderStatus;
  fulfillment: Fulfillment;
}) {
  const t = useTranslations("admin.orders");
  const tCancel = useTranslations("admin.cancel");
  const tCommon = useTranslations("admin.common");
  const errorText = useAdminActionErrorText();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [isPending, startTransition] = useTransition();
  /** Which button is working, so only that one shows progress. */
  const [busyTo, setBusyTo] = useState<OrderStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [askingReason, setAskingReason] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);

  const targets = ALLOWED_TRANSITIONS[status]
    .filter((to): to is TargetStatus => to !== "pending")
    // "confirmed -> shipped" is right for a delivery and nonsense for a pickup;
    // cancelling is always available while the order is not terminal.
    .filter((to) => to === "cancelled" || STATUS_FLOW[fulfillment].includes(to));

  const forward = targets.filter((to) => to !== "cancelled");
  const canCancel = targets.includes("cancelled");

  // A terminal order (retirée / livrée / annulée) has nothing left to offer.
  if (targets.length === 0) return null;

  // A tap is busy from the moment it lands until the server answered.
  const busy = isPending || busyTo !== null;

  function run(to: OrderStatus, action: () => Promise<AdminActionResult>) {
    if (busy) return;
    setError(null);
    setBusyTo(to);
    // Spinner first, then the request (ronde 4).
    void afterPaint().then(() => startTransition(async () => {
      let result: AdminActionResult;
      try {
        result = await action();
      } catch {
        // `requireAdmin()` throws — a session that expired during the 30 days,
        // an AUTH_SECRET that was rotated, a cleared cookie — and so does a
        // request that dies on the way. Without this the promise rejects, the
        // button stays on "Chargement…" for ever and she is told nothing.
        setBusyTo(null);
        setError(errorText("admin.orders.transition.expired"));
        return;
      }
      setBusyTo(null);
      if (result.ok) {
        setAskingReason(false);
        setReason("");
        // The card is about to leave the filter she is looking at (the board
        // defaults to "en attente"), and it would take this component — and any
        // confirmation rendered inside it — with it. So the confirmation lives
        // on the PAGE, keyed by `fait`, which also survives a reload. The filter
        // she chose is left exactly as it is.
        const next = new URLSearchParams(searchParams.toString());
        next.set("fait", orderNumber);
        next.set("faitStatut", to);
        // Nothing left to keep open: this card is gone from the list.
        if (next.get("ouvert") === orderNumber) next.delete("ouvert");
        // The card only survives the current filter when she is looking at
        // "tous" or at exactly the status it is moving to. When it does, keep her
        // scroll position: she is still looking at it. When it does not, the card
        // vanishes and that page-level confirmation is the ONLY acknowledgement
        // she gets - so scroll to the top, where it is, instead of leaving her
        // staring at the gap the card left.
        const currentFilter = searchParams.get("statut") ?? "pending";
        const staysVisible = currentFilter === "tous" || currentFilter === to;
        router.replace(`/admin?${next.toString()}`, { scroll: !staysVisible });
        return;
      }
      setError(errorText(result.error, result.params));
    }));
  }

  function submitCancel() {
    const trimmed = reason.trim();
    if (trimmed.length === 0) {
      // The server refuses it too; this only saves her a round trip. Said at
      // the field it is about, like every field since ronde 4.
      setReasonError(tCancel("reasonRequired"));
      document.getElementById(`reason-${orderNumber}`)?.focus();
      return;
    }
    run("cancelled", () => cancelOrder(orderNumber, trimmed));
  }

  return (
    <div className="mt-5 border-t border-filet pt-4">
      {/* aria-disabled, never disabled: a busy button keeps the focus, and
          `run` refuses a second tap. */}
      <div className="flex flex-col gap-3">
        {forward.map((to) => (
          <button
            key={to}
            type="button"
            aria-disabled={busy ? true : undefined}
            onClick={() => run(to, () => changeStatus(orderNumber, to))}
            className={buttonClass("primary", { full: true })}
          >
            <BusyLabel busy={busyTo === to} label={t(ACTION_LABEL_KEY[to])} busyLabel={tCommon("loading")} />
          </button>
        ))}

        {canCancel && !askingReason ? (
          <button
            type="button"
            aria-disabled={busy ? true : undefined}
            onClick={() => {
              if (busy) return;
              setError(null);
              setAskingReason(true);
            }}
            className={buttonClass("secondary", { full: true })}
          >
            {t(ACTION_LABEL_KEY.cancelled)}
          </button>
        ) : null}
      </div>

      {canCancel && askingReason ? (
        <div className="mt-4 rounded-card border border-filet bg-chaux p-4">
          <h4 className="text-base font-semibold">{tCancel("headingFor", { number: orderNumber })}</h4>

          {/* Shortcuts that fill the reason below; she can still edit it. */}
          <div className="mt-3 flex flex-wrap gap-3">
            {CANCEL_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                aria-disabled={busy ? true : undefined}
                onClick={() => {
                  if (busy) return;
                  setReason(tCancel(`presets.${preset}`));
                  setReasonError(null);
                  setError(null);
                }}
                className={buttonClass("secondary")}
              >
                {tCancel(`presets.${preset}`)}
              </button>
            ))}
          </div>

          <label className={`${LABEL_CLASS} mt-4`} htmlFor={`reason-${orderNumber}`}>
            {tCancel("reasonLabel")}
          </label>
          <FieldError id={`reason-${orderNumber}-error`} message={reasonError} />
          <textarea
            id={`reason-${orderNumber}`}
            name="reason"
            required
            rows={2}
            maxLength={500}
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              if (event.target.value.trim() !== "") setReasonError(null);
            }}
            aria-invalid={reasonError ? true : undefined}
            aria-describedby={reasonError ? `reason-${orderNumber}-error` : undefined}
            className={inputClass(Boolean(reasonError))}
          />

          <div className="mt-4 flex flex-col gap-3">
            <button
              type="button"
              aria-disabled={busy ? true : undefined}
              onClick={submitCancel}
              className={buttonClass("primary", { full: true })}
            >
              <BusyLabel busy={busyTo === "cancelled"} label={tCancel("confirm")} busyLabel={tCommon("loading")} />
            </button>
            <button
              type="button"
              aria-disabled={busy ? true : undefined}
              onClick={() => {
                if (busy) return;
                setAskingReason(false);
                setReason("");
                setReasonError(null);
                setError(null);
              }}
              className={buttonClass("secondary", { full: true })}
            >
              {tCancel("abort")}
            </button>
          </div>
        </div>
      ) : null}

      {/* Always in the DOM, so a message that appears later is announced instead
          of being silently swapped in. Failures only: the confirmation is
          rendered by the page (see `fait` above), which outlives this card. */}
      <div role="alert" aria-live="assertive" className="mt-3 min-h-6">
        <ErrorList messages={error ? [error] : []} className="" />
      </div>
    </div>
  );
}
