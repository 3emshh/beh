/**
 * Rendering for a shop detail that the owner may not have supplied yet.
 *
 * Two rules live here so no page has to remember them:
 *
 *  1. A pending value prints the localised "à confirmer" wording, never the
 *     `À_COMPLÉTER` marker and never an invented value.
 *  2. A pending telephone renders NO anchor. A `tel:` or `wa.me` link that goes
 *     nowhere is worse than plain text on the one page a customer opens in
 *     order to call the shop.
 *
 * The values come from src/lib/shop-info.ts, which is the only place they live.
 *
 * These are deliberately NOT async server components: `order-confirmation.tsx`
 * is a client component, and next-intl's `useTranslations` is the one API that
 * works on both sides, so the same component serves the shop page, the footer
 * and the confirmation without a second client-only copy.
 */
import { useLocale, useTranslations } from "next-intl";
import { labelled } from "@/lib/punctuation";
import { isPending, telHref, whatsappHref } from "@/lib/shop-info";

/** A bare number always reads left-to-right, Arabic pages included. */
function PhoneNumber({ value }: { value: string }) {
  return (
    <bdi dir="ltr" className="whitespace-nowrap">
      {value}
    </bdi>
  );
}

export function ShopDetail({
  label,
  value,
  className,
}: {
  /** Omit inside a card whose heading already names the value. */
  label?: string;
  value: string;
  className?: string;
}) {
  const t = useTranslations("common");
  const locale = useLocale();
  return (
    <p className={className}>
      {label ? <span className="text-pierre">{labelled(label, locale)}</span> : null}
      {isPending(value) ? (
        <span className="italic text-pierre">{t("pending")}</span>
      ) : (
        <span className="font-medium text-encre">{value}</span>
      )}
    </p>
  );
}

/**
 * A telephone or WhatsApp line: a real, tappable link once the number exists,
 * plain text with "à confirmer" until then.
 */
export function ShopPhoneLine({
  label,
  value,
  kind,
  className,
}: {
  label: string;
  value: string;
  kind: "tel" | "whatsapp";
  className?: string;
}) {
  const t = useTranslations("common");
  const locale = useLocale();
  const href = kind === "tel" ? telHref(value) : whatsappHref(value);

  if (!href) {
    return (
      <p className={className}>
        <span className="text-pierre">{labelled(label, locale)}</span>
        <span className="italic text-pierre">{t("pending")}</span>
      </p>
    );
  }

  return (
    <p className={className}>
      <span className="text-pierre">{labelled(label, locale)}</span>
      <a
        href={href}
        {...(kind === "whatsapp" ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className="tap inline-flex items-center font-medium text-feuille underline underline-offset-4"
      >
        <PhoneNumber value={value} />
      </a>
    </p>
  );
}
