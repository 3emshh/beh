/**
 * Icons of the dashboard navigation (ronde 6, Comptoir), on the 24 px grid with
 * the 1.6 px stroke of the shop's tab bar (src/components/nav/icons.tsx).
 * Outline for an unchosen tab, filled for the chosen one. Always decorative:
 * the word next to the icon carries the meaning.
 */

type IconProps = { filled?: boolean; className?: string };

function Svg({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      className={className ?? "size-6 shrink-0"}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

/** Commandes: a box with its lid. */
export function OrdersIcon({ filled, className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M4 8.5 12 4l8 4.5v8.2L12 21l-8-4.3V8.5Z" fill={filled ? "currentColor" : "none"} />
      <path d="M4 8.5 12 13l8-4.5M12 13v8" stroke={filled ? "var(--color-chaux)" : "currentColor"} />
    </Svg>
  );
}

/** Clientes: a person. */
export function ClientsIcon({ filled, className }: IconProps) {
  return (
    <Svg className={className}>
      <circle cx="12" cy="8" r="3.6" fill={filled ? "currentColor" : "none"} />
      <path d="M4.8 20c.6-3.7 3.5-5.8 7.2-5.8s6.6 2.1 7.2 5.8H4.8Z" fill={filled ? "currentColor" : "none"} />
    </Svg>
  );
}

/** Produits: a hanger, as Friperie in the shop. */
export function ProductsIcon({ filled, className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M10 5.5a2 2 0 1 1 2 2v1.2" />
      <path
        d="M12 8.7 3.6 15.2a1.4 1.4 0 0 0 .9 2.5h15a1.4 1.4 0 0 0 .9-2.5L12 8.7Z"
        fill={filled ? "currentColor" : "none"}
      />
    </Svg>
  );
}

/** Chiffres: three bars. */
export function NumbersIcon({ filled, className }: IconProps) {
  return (
    <Svg className={className}>
      <rect x="4" y="11" width="4" height="9" rx="1" fill={filled ? "currentColor" : "none"} />
      <rect x="10" y="4" width="4" height="16" rx="1" fill={filled ? "currentColor" : "none"} />
      <rect x="16" y="14" width="4" height="6" rx="1" fill={filled ? "currentColor" : "none"} />
    </Svg>
  );
}
