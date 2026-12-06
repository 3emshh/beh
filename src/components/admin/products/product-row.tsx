import Image from "next/image";
// next/link, NOT @/i18n/navigation: /admin is not locale-prefixed.
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { AdminProductListItem } from "@/lib/admin/products";
import { formatDzd } from "@/lib/money";
import { labelled } from "@/lib/punctuation";
import { routing } from "@/i18n/routing";
import { ActiveToggle } from "./active-toggle";

/**
 * One product in the list: photo, name, price, what kind it is, its stock (a
 * piece) or its weight (a lot), whether it is on sale, and the two things she
 * does from here — modify, or take it off sale.
 *
 * A card and not a table row: at 320 px a table with a thumbnail, a price and
 * two actions either overflows sideways or shrinks every target below a thumb.
 *
 * Server component: it only formats. The toggle inside it is the client island.
 */

/** Kind badge label. Explicit map, same reason as the audience chips. */
const KIND_LABEL_KEY = {
  lot: "lot.heading",
  piece: "piece.heading",
} as const;

const AUDIENCE_LABEL_KEY = {
  femme: "lot.audienceFemme",
  homme: "lot.audienceHomme",
  mixte: "lot.audienceMixte",
  enfant: "lot.audienceEnfant",
} as const;

export async function ProductRow({ item }: { item: AdminProductListItem }) {
  const t = await getTranslations("admin.products");

  return (
    <article
      className={`rounded-card border px-3 py-3 ${
        item.active ? "border-filet bg-chaux-ombree/50" : "border-filet bg-chaux-ombree/20"
      }`}
    >
      <div className="flex gap-3">
        <div className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-filet">
          {item.imageUrl ? (
            /* `unoptimized`: one owner, one phone — the optimizer would re-fetch
               /media/products/... from the app itself for a 80 px thumbnail. The
               seeded /images/products/*.svg would need it off anyway. */
            <Image
              src={item.imageUrl}
              alt=""
              fill
              sizes="80px"
              unoptimized
              className={`object-cover ${item.active ? "" : "opacity-60"}`}
            />
          ) : (
            <span className="flex h-full items-center justify-center px-1 text-center text-[0.65rem] leading-tight text-pierre">
              {t("card.noImage")}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-encre px-2.5 py-0.5 text-xs font-semibold text-chaux">
              {t(KIND_LABEL_KEY[item.kind])}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                item.active ? "bg-chaux-ombree text-encre" : "bg-filet text-pierre"
              }`}
            >
              {item.active ? t("card.active") : t("card.inactive")}
            </span>
          </div>

          <h2 className="mt-1 text-base font-semibold leading-snug text-encre">{item.nameFr}</h2>

          <p className="mt-0.5 text-sm font-semibold tabular-nums text-pierre">
            {formatDzd(item.priceDzd, routing.defaultLocale)}
          </p>

          {item.kind === "lot" ? (
            <p className="mt-0.5 text-sm text-pierre">
              {`${labelled(t("lot.weight"), "fr")}${item.weightKg} kg`}
              {item.targetAudience ? ` · ${t(AUDIENCE_LABEL_KEY[item.targetAudience])}` : null}
            </p>
          ) : (
            <p className="mt-0.5 text-sm text-pierre">
              {/* Total across every size and colour. A lot shows its weight
                  instead: it is sold by the kilo and has no stock to count. */}
              {`${labelled(t("card.stock"), "fr")}${item.totalStock ?? 0}`}
              {item.brand ? ` · ${item.brand}` : null}
            </p>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-2">
        <Link
          href={`/admin/produits/${item.id}`}
          className="tap inline-flex w-full items-center justify-center rounded-full bg-feuille px-4 py-2 text-sm font-semibold text-chaux transition-colors hover:bg-feuille-fonce"
        >
          {t("card.edit")}
        </Link>
        <ActiveToggle productId={item.id} active={item.active} productName={item.nameFr} />
      </div>
    </article>
  );
}
