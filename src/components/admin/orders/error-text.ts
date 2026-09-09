"use client";

import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { ORDER_STATUSES, type OrderStatus } from "@/db/enums";

/**
 * Server refusal -> French sentence, for the orders board.
 *
 * The transition actions never return a sentence (see
 * `src/lib/admin/order-actions.ts`): they return a message KEY with its ICU
 * parameters, e.g.
 *
 *   { error: "admin.stock.insufficient", params: { name: "Robe midi — M / noir", available: 1 } }
 *
 * The key is a full path in messages/fr.json, so the lookup goes through the
 * ROOT translator. Same widening trick as `src/lib/display.ts` and
 * `src/components/checkout/error-messages.ts`: next-intl v4 types keys as a
 * union derived from the message file, which a key computed at runtime can never
 * satisfy.
 *
 * `params.status` is special: the action returns the RAW enum value
 * ("ready_for_pickup"), never a label, because a server action has no business
 * choosing French words. It is translated here before ICU sees it.
 */
type DynamicTranslator = {
  (key: string, params?: Record<string, string | number>): string;
  has(key: string): boolean;
};

/** Dotted message key, letters/digits/underscore only — nothing exotic. */
const KEY_PATTERN = /^[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*$/;

function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && (ORDER_STATUSES as readonly string[]).includes(value);
}

export function useAdminActionErrorText(): (
  error: string,
  params?: Record<string, string | number>,
) => string {
  const t = useTranslations();

  return useCallback(
    (error: string, params?: Record<string, string | number>): string => {
      const dynamic = t as unknown as DynamicTranslator;
      const generic = dynamic("admin.orders.transition.failed");
      if (typeof error !== "string" || !KEY_PATTERN.test(error)) return generic;

      // `has()` resolves by property access and therefore walks
      // Object.prototype: "admin.orders.constructor" would answer true and t()
      // would then render the key path itself.
      const leaf = error.slice(error.lastIndexOf(".") + 1);
      if (leaf in {}) return generic;
      if (!dynamic.has(error)) return generic;

      const resolved = { ...params };
      if (isOrderStatus(resolved.status)) {
        const statusKey = `admin.orders.status.${resolved.status}`;
        resolved.status = dynamic.has(statusKey) ? dynamic(statusKey) : resolved.status;
      }

      try {
        const text = dynamic(error, resolved);
        return typeof text === "string" && text.length > 0 ? text : generic;
      } catch {
        // A key whose ICU parameters do not match what the action sent must not
        // crash the card she is looking at.
        return generic;
      }
    },
    [t],
  );
}
