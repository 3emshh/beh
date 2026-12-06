/**
 * The checks a product field runs when it is left (ronde 4). They mirror the
 * zod schemas in src/lib/admin/product-actions.ts, which stay the rule: that
 * file is "use server" and can only export actions, so the client keeps this
 * small copy. A value that passes here can still be refused by the server.
 */

/** Whole dinars, 1 to 9 999 999 DA (priceSchema). */
export function checkPrice(value: string, message: string): string | undefined {
  const v = value.trim();
  return /^\d{1,7}$/.test(v) && Number(v) >= 1 ? undefined : message;
}

/** Whole kilos, 1 to 200 (weightSchema). */
export function checkWeight(value: string, message: string): string | undefined {
  const v = value.trim();
  return /^\d{1,3}$/.test(v) && Number(v) >= 1 && Number(v) <= 200 ? undefined : message;
}
