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
 * Prices are the one place where digits and a currency symbol meet Arabic
 * text: without bidi isolation the browser may pull "DZD" to the wrong end of
 * the line when the price sits next to a name or a badge. Formatting happens
 * here and nowhere else in the catalogue.
 */
export function Price({ centimes, locale, className }: PriceProps): React.JSX.Element {
  return <bdi className={className}>{formatDzd(centimes, locale)}</bdi>;
}
