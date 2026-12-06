import localFont from "next/font/local";

/**
 * Own subsets built with fontTools from the google/fonts TTFs, so that U+202F
 * (narrow no-break space, used between thousands in "4 500 DA") is really in the
 * file the browser gets. The woff2 files Google serves, and next/font/google
 * downloads, do not have it (measured in ronde 0, see design/ronde-0/audit.md).
 * Licences: OFL 1.1, the OFL-*.txt files next to the fonts. None of these four
 * families has a Reserved Font Name.
 *
 * adjustFontFallback false: the generated metric fallback (Arial) would sit
 * between the Latin and the Arabic family in the stack, and since Arial has
 * Arabic glyphs on Windows the Arabic file would never be requested.
 *
 * display "swap" on purpose: this page exists to compare letters, so the real
 * font must show on the first visit. The shop itself will use "optional"
 * (section 7 of the playbook).
 */

// 1. La pesée: Noto Sans Arabic for both scripts (its Latin is Noto Sans).
export const peseeLatin = localFont({
  src: "./fonts/noto-sans-arabic-latin.woff2",
  weight: "400 900",
  variable: "--f-pesee-lat",
  display: "swap",
  adjustFontFallback: false,
});
export const peseeArabic = localFont({
  src: "./fonts/noto-sans-arabic-arabic.woff2",
  weight: "400 900",
  variable: "--f-pesee-ar",
  display: "swap",
  adjustFontFallback: false,
  preload: false,
});

// 2. Vitrine: Onest for Latin and digits, Vazirmatn for Arabic.
export const vitrineLatin = localFont({
  src: "./fonts/onest-latin.woff2",
  weight: "400 700",
  variable: "--f-vitrine-lat",
  display: "swap",
  adjustFontFallback: false,
});
export const vitrineArabic = localFont({
  src: "./fonts/vazirmatn-arabic.woff2",
  weight: "400 700",
  variable: "--f-vitrine-ar",
  display: "swap",
  adjustFontFallback: false,
  preload: false,
});

// 3. Deuxième étage: Noto Kufi Arabic for both scripts.
export const etageLatin = localFont({
  src: "./fonts/noto-kufi-arabic-latin.woff2",
  weight: "400 700",
  variable: "--f-etage-lat",
  display: "swap",
  adjustFontFallback: false,
});
export const etageArabic = localFont({
  src: "./fonts/noto-kufi-arabic-arabic.woff2",
  weight: "400 700",
  variable: "--f-etage-ar",
  display: "swap",
  adjustFontFallback: false,
  preload: false,
});

export const fontVariables = [
  peseeLatin,
  peseeArabic,
  vitrineLatin,
  vitrineArabic,
  etageLatin,
  etageArabic,
]
  .map((f) => f.variable)
  .join(" ");
