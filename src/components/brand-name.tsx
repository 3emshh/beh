/**
 * "Boutique d'Élégance Hollandaise" is a claim of origin: it is never
 * translated, so it stays in Latin script on Arabic pages too.
 *
 * A Latin run inside an RTL paragraph must be isolated, otherwise the
 * bidirectional algorithm moves its punctuation around (the apostrophe of
 * "d'Élégance" and any trailing "." jump to the wrong side). `<bdi>` isolates
 * it, `dir="ltr"` fixes its internal direction and `lang="fr"` tells the
 * browser and screen readers which language to render and pronounce.
 *
 * It stays an INLINE element on purpose: the surrounding block keeps the page
 * direction, so the brand still sits at the start of the line in RTL. Never
 * put `dir="ltr"` on the block itself — that would left-align it on /ar.
 */
export function BrandName({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <bdi dir="ltr" lang="fr" className={className}>
      {children}
    </bdi>
  );
}
