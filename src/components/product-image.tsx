import Image from "next/image";

type Ratio = "portrait" | "square";

/**
 * Ratio classes, not inline styles, so the box is identical everywhere.
 * The client asked explicitly for a grid that cannot go ragged: every product
 * photo lands in a FIXED aspect-ratio box and is cropped with object-cover,
 * whatever the shape of the file the owner uploads later.
 */
const RATIO_CLASS: Record<Ratio, string> = {
  portrait: "aspect-[4/5]",
  square: "aspect-square",
};

type ProductImageProps = {
  /** Local path under /public; null renders the placeholder. */
  src: string | null;
  /** Never empty: for the placeholder the caller passes catalog.imagePlaceholder. */
  alt: string;
  ratio?: Ratio;
  /** next/image `sizes`; the default assumes a full-width card on a phone. */
  sizes?: string;
  priority?: boolean;
  className?: string;
};

/** Hanger glyph for products that have no photo yet. Decorative: the box carries the label. */
function PlaceholderGlyph() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-10 text-pierre opacity-60"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 7a2 2 0 1 1 2-2" />
      <path d="M12 7v2.5" />
      <path d="M12 9.5 3.6 15.2a1.2 1.2 0 0 0 .7 2.2h15.4a1.2 1.2 0 0 0 .7-2.2L12 9.5Z" />
    </svg>
  );
}

/**
 * A product photo in a fixed box, or a warm placeholder when there is none.
 *
 * Seed images are SVG placeholders and the Next image optimizer refuses SVG
 * by default (dangerouslyAllowSVG stays off, on purpose), so those are served
 * unoptimized; real photos added later go through the optimizer normally.
 */
export function ProductImage({
  src,
  alt,
  ratio = "portrait",
  sizes = "(min-width: 1024px) 320px, (min-width: 640px) 45vw, 92vw",
  priority = false,
  className = "",
}: ProductImageProps): React.JSX.Element {
  const box = `relative overflow-hidden rounded-card bg-chaux-ombree ${RATIO_CLASS[ratio]} ${className}`;

  if (!src) {
    return (
      <div role="img" aria-label={alt} className={`${box} flex items-center justify-center bg-filet`}>
        <PlaceholderGlyph />
      </div>
    );
  }

  return (
    <div className={box}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        priority={priority}
        unoptimized={src.toLowerCase().endsWith(".svg")}
        className="object-cover"
      />
    </div>
  );
}
