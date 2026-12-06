"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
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
  const [isPending, startTransition] = useTransition();

  // A prop that changed under us (after a refresh) wins over our local guess.
  const shown = isPending ? optimistic : active;
  const label = shown ? t("toggle.deactivate") : t("toggle.activate");

  function toggle() {
    const next = !shown;
    setError(null);
    setOptimistic(next);

    startTransition(async () => {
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
        disabled={isPending}
        onClick={toggle}
        aria-label={`${labelled(label, "fr")}${productName}`}
        className={`tap inline-flex w-full items-center justify-center rounded-full border px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-70 ${
          shown
            ? "border-ligne bg-chaux text-pierre hover:bg-chaux-ombree"
            : "border-feuille bg-feuille text-chaux hover:bg-feuille-fonce"
        }`}
      >
        {label}
      </button>
      <p role="alert" className="min-h-5 text-xs font-medium text-rouge">
        {error ?? ""}
      </p>
    </div>
  );
}
