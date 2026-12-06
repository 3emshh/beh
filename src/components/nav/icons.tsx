/**
 * Icons of the shop's tab bar (ronde 5, Onglets), drawn on a 24 px grid with a
 * 1.6 px stroke like the cart icon of the shop. Each has an outline form for an
 * unchosen tab and a filled form for the chosen one (Material 3, navigation
 * bar: "Use a filled icon for the active destination"). Always decorative: the
 * word next to the icon carries the meaning.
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

/** Friperie: a hanger. */
export function HangerIcon({ filled, className }: IconProps) {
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

/** Prêt-à-porter: a T-shirt. */
export function ShirtIcon({ filled, className }: IconProps) {
  return (
    <Svg className={className}>
      <path
        d="M8.5 4 4 6.3 2.5 10.2l3 1.3V20h13v-8.5l3-1.3L20 6.3 15.5 4c-.6 1.5-2 2.4-3.5 2.4S9.1 5.5 8.5 4Z"
        fill={filled ? "currentColor" : "none"}
      />
    </Svg>
  );
}

/** Panier: the bag of the shop's cart link. */
export function BagIcon({ filled, className }: IconProps) {
  return (
    <Svg className={className}>
      <path
        d="M6 8h12l-1.2 10.2A2 2 0 0 1 14.8 20H9.2a2 2 0 0 1-2-1.8L6 8Z"
        fill={filled ? "currentColor" : "none"}
      />
      <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
    </Svg>
  );
}

/** La boutique: a shop front with an awning. */
export function ShopIcon({ filled, className }: IconProps) {
  return (
    <Svg className={className}>
      <path d="M5.5 12.5V20h13v-7.5" />
      <path d="M10 20v-4.5h4V20" />
      <path
        d="M5.5 4h13L20 9.5v.6a2.6 2.6 0 0 1-5.2 0 2.6 2.6 0 0 1-5.6 0 2.6 2.6 0 0 1-5.2 0v-.6L5.5 4Z"
        fill={filled ? "currentColor" : "none"}
      />
    </Svg>
  );
}
