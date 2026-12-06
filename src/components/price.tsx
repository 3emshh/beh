import type { AppLocale } from "@/i18n/routing";
import { formatDzd } from "@/lib/money";

type PriceProps = {
  /** Integer DZD centimes, as stored. */
  centimes: number;
  locale: AppLocale;
  className?: string;
};

/**
 * A formatted price, isolated with <bdi>.
 *
 * Prices are the one place where digits and a Latin currency sign meet Arabic
 * text: without bidi isolation the browser may pull "DA" to the wrong end of
 * the number when the price sits next to a name or a badge. The text comes
 * from formatDzd in src/lib/money.ts, the only formatter for amounts.
 */
export function Price({ centimes, locale, className }: PriceProps): React.JSX.Element {
  return <bdi className={className}>{formatDzd(centimes, locale)}</bdi>;
}
