import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { cache } from "react";
import { AddToCartLot } from "@/components/cart/add-to-cart-lot";
import { AddToCartPiece } from "@/components/cart/add-to-cart-piece";
import { Price } from "@/components/price";
import { ProductImage } from "@/components/product-image";
import { Link } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { getProductBySlug, type ProductDetail } from "@/lib/catalog";
import { categoryLabel } from "@/lib/display";
import { buildAlternates } from "@/lib/seo";
import { NavSection } from "@/components/nav/nav-section";

type Props = { params: Promise<{ locale: string; slug: string }> };

// Reads the database: never prerendered, and deliberately no
// generateStaticParams, so `next build` never needs a live PostgreSQL.
export const dynamic = "force-dynamic";

/** generateMetadata and the page both need the product: one query per request. */
const loadProduct = cache(async (slug: string) => getProductBySlug(slug));

function localised(product: ProductDetail, locale: AppLocale) {
  return {
    name: locale === "ar" ? product.nameAr : product.nameFr,
    description: locale === "ar" ? product.descriptionAr : product.descriptionFr,
  };
}

/** Alt text for a photo: the owner's localised alt, else the product name. */
function imageAlt(
  image: ProductDetail["images"][number] | undefined,
  locale: AppLocale,
  name: string,
): string {
  if (!image) return name;
  return (locale === "ar" ? image.altAr : image.altFr) ?? name;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const product = await loadProduct(slug);
  if (!product) return buildAlternates(locale, `/p/${slug}`);

  const { name, description } = localised(product, locale);
  const alternates = buildAlternates(locale, `/p/${slug}`);

  // SVG seed placeholders are skipped: social platforms render them badly or
  // not at all, and an og:image nobody can display is worse than none.
  const cover = product.images[0];
  const raster = cover && !cover.url.toLowerCase().endsWith(".svg") ? cover : undefined;

  return {
    title: name,
    ...(description ? { description } : {}),
    ...alternates,
    openGraph: {
      ...alternates.openGraph,
      ...(raster
        ? { images: [{ url: raster.url, alt: imageAlt(raster, locale, name) }] }
        : {}),
    },
  };
}

function BackArrow() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-5 shrink-0 rtl:-scale-x-100"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M19 12H5" />
      <path d="m11 18-6-6 6-6" />
    </svg>
  );
}

/** One label/value row of the product sheet. */
function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
      <dt className="text-pierre">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

export default async function ProductPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const product = await loadProduct(slug);
  if (!product) notFound();

  const [t, tCatalog, tFriperie] = await Promise.all([
    getTranslations("product"),
    getTranslations("catalog"),
    getTranslations("friperie"),
  ]);

  const { name, description } = localised(product, locale);
  const isLot = product.kind === "lot";
  const cover = product.images[0];
  const coverUrl = cover?.url ?? null;

  const cartProduct = {
    productId: product.id,
    slug: product.slug,
    nameFr: product.nameFr,
    nameAr: product.nameAr,
    unitPriceDzd: product.priceDzd,
    imageUrl: coverUrl,
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      <NavSection value={isLot ? "friperie" : "pretAPorter"} />
      <Link
        href={isLot ? "/friperie" : "/pret-a-porter"}
        className="tap inline-flex items-center gap-2 text-base font-medium text-pierre hover:text-encre"
      >
        <BackArrow />
        {t(isLot ? "backTo.friperie" : "backTo.pretAPorter")}
      </Link>

      {/* min-w-0 on both columns: a grid item is otherwise as wide as its
          widest content, and the photo strip would push the page sideways
          at 200 % text (ronde 5, the tab bar went off the screen). */}
      <div className="mt-4 grid gap-8 md:grid-cols-2 md:gap-10">
        <div className="min-w-0">
          <ProductImage
            src={coverUrl}
            alt={cover ? imageAlt(cover, locale, name) : tCatalog("imagePlaceholder")}
            priority
            sizes="(min-width: 768px) 45vw, 92vw"
          />

          {product.images.length > 1 && (
            // A horizontal strip, not a JS gallery: every photo is visible and
            // scrollable on a phone without a single kilobyte of client code.
            <ul className="mt-3 flex gap-3 overflow-x-auto pb-1">
              {product.images.map((image, index) => (
                <li key={`${image.url}-${index}`} className="w-20 shrink-0 sm:w-24">
                  <ProductImage
                    src={image.url}
                    alt={t("gallery.thumbnailAlt", {
                      index: String(index + 1),
                      total: String(product.images.length),
                    })}
                    ratio="square"
                    sizes="96px"
                  />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="min-w-0">
          <p className="text-sm font-medium uppercase tracking-wide text-pierre rtl:tracking-normal">
            {t(isLot ? "kind.lot" : "kind.piece")}
          </p>
          <h1 className="mt-1 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl rtl:tracking-normal">
            {name}
          </h1>

          <p className="mt-3 text-2xl font-semibold">
            <Price centimes={product.priceDzd} locale={locale} />
            {/* A real space, so "pour le lot" can go to the next line at 200 % text. */}
            {isLot && " "}
            {isLot && (
              <span className="text-base font-normal text-pierre">
                {tFriperie("perLot")}
              </span>
            )}
          </p>

          <dl className="mt-5 space-y-2 text-base">
            {isLot ? (
              <>
                {product.weightKg !== null && (
                  <Fact label={t("weight")}>
                    {t("weightValue", { weight: String(product.weightKg) })}
                  </Fact>
                )}
                {product.targetAudience && (
                  <Fact label={t("audience_")}>{t(`audience.${product.targetAudience}`)}</Fact>
                )}
              </>
            ) : (
              <>
                {product.brand && <Fact label={t("brand")}>{product.brand}</Fact>}
                {product.category && (
                  <Fact label={t("category")}>{categoryLabel(tCatalog, product.category)}</Fact>
                )}
              </>
            )}
          </dl>

          {description && (
            <p className="mt-5 max-w-prose text-base leading-relaxed text-pierre">
              {description}
            </p>
          )}

          {isLot && (
            // Said again on the product itself: a lot is bought whole, there
            // is no size to pick and nothing further to choose.
            <p className="mt-5 rounded-card border border-filet bg-chaux-ombree p-4 text-base text-pierre">
              {tFriperie("noSizes")}
            </p>
          )}

          <div className="mt-6">
            {isLot ? (
              <AddToCartLot item={cartProduct} />
            ) : product.variants.length > 0 ? (
              <AddToCartPiece product={cartProduct} variants={product.variants} />
            ) : (
              <p className="rounded-card border border-filet bg-chaux-ombree p-4 text-base text-pierre">
                {t("notAvailable")}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
