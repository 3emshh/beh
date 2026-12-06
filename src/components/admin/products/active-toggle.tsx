"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { BusyLabel, ErrorList, buttonClass } from "@/components/ui/controls";
import { useBusyAction } from "@/components/ui/use-busy-action";
import { useState } from "react";
import { setProductActive, type ToggleActionResult } from "@/lib/admin/product-actions";
import { labelled } from "@/lib/punctuation";
import { useProductActionErrorText } from "./error-text";

/**
 * On sale / off sale, from the list, in one tap. No form, no page.
 *
 * OPTIMISTIC: the badge flips the moment she taps, because on a phone
 * connection a round trip is long enough for her to tap again. If the action
 * refuses, the badge flips back and says why. `router.refresh()` afterwards is
 * what re-reads the row from the database, so the optimistic value is never left
 * standing as the truth.
 *
 * This is the ONLY way a product leaves the shop: there is no delete button
 * anywhere on this screen (see `admin.products.deleteNotice`), because
 * `order_item` points at the product and last month's sales must keep reading
 * correctly.
 */
export function ActiveToggle({
  productId,
  active,
  productName,
}: {
  productId: number;
  active: boolean;
  /** For the accessible label, so three toggles do not all read "Retirer". */
  productName: string;
}) {
  const t = useTranslations("admin.products");
  const errorText = useProductActionErrorText();
  const router = useRouter();

  const [optimistic, setOptimistic] = useState(active);
  const [error, setError] = useState<string | null>(null);
  // Spinner first, then the change (ronde 4).
  const action = useBusyAction();
  const isPending = action.busy;

  // A prop that changed under us (after a refresh) wins over our local guess.
  const shown = isPending ? optimistic : active;
  const label = shown ? t("toggle.deactivate") : t("toggle.activate");

  function toggle() {
    if (isPending) return;
    const next = !shown;
    setError(null);
    setOptimistic(next);

    action.run(async () => {
      let result: ToggleActionResult;
      try {
        result = await setProductActive(productId, next);
      } catch {
        setOptimistic(!next);
        setError(errorText("admin.orders.transition.expired"));
        return;
      }

      if (!result.ok) {
        setOptimistic(!next);
        setError(errorText(result.error));
        return;
      }

      router.refresh();
    });
  }

  return (
    <div className="mt-2">
      <button
        type="button"
        aria-disabled={isPending ? true : undefined}
        onClick={toggle}
        aria-label={`${labelled(label, "fr")}${productName}`}
        className={buttonClass("secondary", { full: true })}
      >
        <BusyLabel busy={isPending} label={label} />
      </button>
      <div role="alert" className="min-h-6">
        <ErrorList messages={error ? [error] : []} className="mt-1" />
      </div>
    </div>
  );
}
