"use client";

import { useTranslations } from "next-intl";
import { useCallback } from "react";

/**
 * Server-side error codes -> readable text.
 *
 * The order action (src/lib/checkout/actions.ts) never returns a sentence: a
 * server action has no reliable locale, so it returns MESSAGE KEYS of the
 * `checkout` namespace instead, optionally carrying ICU parameters:
 *
 *   "errors.invalidPhone"
 *   "errors.lineStock|name=Robe midi|available=2"
 *
 * The key comes first, then `|`-separated `name=value` pairs. A value that
 * looks like an integer is passed as a number, so ICU plurals work; everything
 * else is passed as a string. This is the only place that shape is decoded.
 */
export interface ParsedErrorCode {
  key: string;
  params: Record<string, string | number>;
}

/** Dotted message key, letters/digits/underscore only — nothing exotic. */
const KEY_PATTERN = /^[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*$/;

export function parseErrorCode(code: string): ParsedErrorCode {
  const parts = code.split("|");
  const key = (parts[0] ?? "").trim();
  const params: Record<string, string | number> = {};

  for (const part of parts.slice(1)) {
    const equals = part.indexOf("=");
    if (equals <= 0) continue;
    const name = part.slice(0, equals).trim();
    if (name.length === 0) continue;
    // Only the FIRST "=" separates: a value may contain one.
    const value = part.slice(equals + 1);
    params[name] = /^-?\d+$/.test(value.trim()) ? Number(value.trim()) : value;
  }

  return { key, params };
}

/**
 * next-intl v4 types message keys as a union derived from messages/fr.json, so
 * a key computed at runtime can never satisfy it. The translator is widened
 * once here (same trick as src/lib/display.ts) and every lookup goes through
 * `has()` plus a try/catch.
 */
type DynamicTranslator = {
  (key: string, params?: Record<string, string | number>): string;
  has(key: string): boolean;
};

/**
 * Returns a function turning one error code into text for the visitor.
 *
 * An unknown key, a malformed code or a message whose parameters do not match
 * falls back to `checkout.errors.generic`: a customer must never see a raw key
 * or a crashed form because the server learned a new error tomorrow.
 */
export function useCheckoutErrorText(): (code: string) => string {
  const t = useTranslations("checkout");

  return useCallback(
    (code: string): string => {
      const dynamic = t as unknown as DynamicTranslator;
      const generic = dynamic("errors.generic");
      if (typeof code !== "string" || code.length === 0) return generic;

      const { key, params } = parseErrorCode(code);
      if (!KEY_PATTERN.test(key)) return generic;

      // `has()` walks Object.prototype, so "errors.constructor" would answer
      // true and t() would then render the key path. Reject those leaves.
      const leaf = key.slice(key.lastIndexOf(".") + 1);
      if (leaf in {}) return generic;
      if (!dynamic.has(key)) return generic;

      try {
        const text = dynamic(key, params);
        return typeof text === "string" && text.length > 0 ? text : generic;
      } catch {
        return generic;
      }
    },
    [t],
  );
}
