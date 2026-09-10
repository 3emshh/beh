"use client";

import { useTranslations } from "next-intl";
import { useCallback } from "react";

/**
 * Server refusal -> French sentence, for the two product forms.
 *
 * The actions in `src/lib/admin/product-actions.ts` and the upload endpoint
 * never return a sentence: they return a message KEY, e.g.
 * "admin.products.errors.invalidPrice" or "admin.products.upload.tooLarge". The
 * key is a full path in messages/fr.json, so the lookup goes through the ROOT
 * translator.
 *
 * Same widening trick as `src/lib/display.ts` and the orders board's own
 * `error-text.ts`: next-intl v4 types message keys as a union derived from the
 * message file, which a key computed at runtime can never satisfy. The generic
 * fallback differs — a product that failed to save must not be reported with the
 * orders board's "le statut n'a pas pu être modifié".
 */
type DynamicTranslator = {
  (key: string, params?: Record<string, string | number>): string;
  has(key: string): boolean;
};

/** Dotted message key, letters/digits/underscore only — nothing exotic. */
const KEY_PATTERN = /^[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*$/;

export function useProductActionErrorText(): (
  error: string,
  params?: Record<string, string | number>,
) => string {
  const t = useTranslations();

  return useCallback(
    (error: string, params?: Record<string, string | number>): string => {
      const dynamic = t as unknown as DynamicTranslator;
      const generic = dynamic("admin.products.errors.generic");
      if (typeof error !== "string" || !KEY_PATTERN.test(error)) return generic;

      // `has()` resolves by property access and therefore walks
      // Object.prototype: "admin.products.constructor" would answer true and
      // t() would then render the key path itself.
      const leaf = error.slice(error.lastIndexOf(".") + 1);
      if (leaf in {}) return generic;
      if (!dynamic.has(error)) return generic;

      try {
        const text = dynamic(error, params);
        return typeof text === "string" && text.length > 0 ? text : generic;
      } catch {
        // A key whose ICU parameters do not match what the action sent must not
        // crash the form she has just spent two minutes filling in.
        return generic;
      }
    },
    [t],
  );
}
