import { getTranslations } from "next-intl/server";
import { Price } from "@/components/price";
import { ProductImage } from "@/components/product-image";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import type { CatalogImage, LotListItem, PieceListItem } from "@/lib/catalog";
import { categoryLabel, messageKeySlug, sizeLabel } from "@/lib/display";

/**
 * "Taille unique" already contains the word "Taille": prefixing it with the
 * generic size label would render "Taille Taille unique". A real size list
 * ("S · M · L") still needs the prefix to be readable.
 */
function isOneSizeOnly(sizes: string[]): boolean {
  return sizes.length === 1 && messageKeySlug(sizes[0]) === "unique";
}

/**
 * Alt text for a card image: the localised alt written by the owner, falling
 * back to the product name, so a photo is never announced as "image".
 */
function imageAlt(image: CatalogImage | null, locale: AppLocale, name: string): string {
  if (!image) return name;
  const alt = locale === "ar" ? image.altAr : image.altFr;
  return alt ?? name;
}

/** Shared card shell: the whole card is ONE link, which is the only tap target. */
const CARD_CLASS =
  "group tap flex h-full w-full flex-col rounded-card bg-cream-deep/60 p-3 transition-colors hover:bg-cream-deep focus-visible:bg-cream-deep";

type LotCardProps = {
  lot: LotListItem;
  locale: AppLocale;
  /** Only the first card of the first row should preload its image. */
  priority?: boolean;
};

/** A friperie lot: weight badge, audience, price per lot. */
export async function LotCard({ lot, locale, priority = false }: LotCardProps) {
  const tCatalog = await getTranslations("catalog");
  const tFriperie = await getTranslations("friperie");
  const tProduct = await getTranslations("product");

  const name = locale === "ar" ? lot.nameAr : lot.nameFr;

  return (
    <Link href={`/p/${lot.slug}`} className={CARD_CLASS}>
      <div className="relative">
        <ProductImage
          src={lot.image?.url ?? null}
          alt={lot.image ? imageAlt(lot.image, locale, name) : tCatalog("imagePlaceholder")}
          priority={priority}
        />
        {/* The weight is the single most important fact about a lot, so it
            sits on the photo and not only in the text below. */}
        <span className="absolute start-2 top-2 rounded-full bg-charcoal px-3 py-1 text-sm font-semibold text-cream">
          {tFriperie("lotBadge", { weight: String(lot.weightKg) })}
        </span>
      </div>

      <h3 className="mt-3 text-lg font-semibold leading-snug">{name}</h3>

      <p className="mt-1 text-base text-charcoal-soft">
        <span className="text-muted">{tFriperie("audienceLabel")}</span>{" "}
        {tProduct(`audience.${lot.targetAudience}`)}
      </p>

      <p className="mt-2 text-lg font-semibold">
        <Price centimes={lot.priceDzd} locale={locale} />{" "}
        <span className="text-base font-normal text-muted">{tFriperie("perLot")}</span>
      </p>
    </Link>
  );
}

type PieceCardProps = {
  piece: PieceListItem;
  locale: AppLocale;
  priority?: boolean;
};

/** A prêt-à-porter piece: brand, name, category, price, sizes and stock state. */
export async function PieceCard({ piece, locale, priority = false }: PieceCardProps) {
  const tCatalog = await getTranslations("catalog");
  const tProduct = await getTranslations("product");

  const name = locale === "ar" ? piece.nameAr : piece.nameFr;

  return (
    <Link href={`/p/${piece.slug}`} className={CARD_CLASS}>
      <div className="relative">
        <ProductImage
          src={piece.image?.url ?? null}
          alt={piece.image ? imageAlt(piece.image, locale, name) : tCatalog("imagePlaceholder")}
          priority={priority}
          // Out of stock is dimmed, never hidden: the piece may come back and
          // the customer can still see what it looks like.
          className={piece.hasStock ? "" : "opacity-60"}
        />
        {!piece.hasStock && (
          <span className="absolute start-2 top-2 rounded-full bg-charcoal px-3 py-1 text-sm font-semibold text-cream">
            {tProduct("stock.out")}
          </span>
        )}
      </div>

      {piece.brand && (
        <p className="mt-3 text-sm font-medium uppercase tracking-wide text-muted rtl:tracking-normal">
          {piece.brand}
        </p>
      )}

      <h3 className="mt-1 text-lg font-semibold leading-snug">{name}</h3>

      {piece.category && (
        <p className="mt-1 text-base text-charcoal-soft">
          {categoryLabel(tCatalog, piece.category)}
        </p>
      )}

      {piece.sizes.length > 0 && (
        <p className="mt-1 text-sm text-muted">
          {!isOneSizeOnly(piece.sizes) && <>{tProduct("sizeLabel")}{" "}</>}
          {piece.sizes.map((size) => sizeLabel(tCatalog, size)).join(" · ")}
        </p>
      )}

      <p className="mt-2 text-lg font-semibold">
        <Price centimes={piece.priceDzd} locale={locale} />
      </p>
    </Link>
  );
}
