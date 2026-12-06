import localFont from "next/font/local";

/**
 * The shop's two font files: Noto Kufi Arabic for both scripts (DESIGN.md,
 * Typography). Own subsets made with scripts/fonts/subset.py from the
 * google/fonts TTF, because the files Google serves have no U+202F, the narrow
 * no-break space in "4 500 DA". Licence: SIL OFL 1.1 (OFL.txt in this folder),
 * no Reserved Font Name.
 *
 * - latin (17 KB): used on every page. It also brings the digits and U+202F
 *   to /ar, so prices look the same in both languages.
 * - arabic (30 KB): only in the /ar font stack (globals.css), so /fr does not
 *   download it.
 *
 * preload false on both (DESIGN.md, Typography). A Windows build never
 * preloaded them anyway (next 15.5.29 matches the font loader with a
 * forward-slash path, vercel/next.js#102771), a Linux build would. With false
 * both behave the same. Measured on 6 December 2026 with a Windows build fixed
 * to preload (design/ronde-3/vervolg.md): FCP 56 to 184 ms later on all eight
 * measured pages, for a font that only shows on the first visit.
 *
 * display "optional": the browser waits at most about 100 ms for the font and
 * otherwise keeps the system font for that page view, so text never jumps
 * (CLS 0). From the next page on the file is in the cache.
 *
 * adjustFontFallback false: the generated metric fallback (Arial) would sit
 * between the Latin and the Arabic family in the stack, and since Arial has
 * Arabic glyphs on Windows the Arabic file would never be used (found on the
 * design page in ronde 0).
 */
export const latinFont = localFont({
  src: "./noto-kufi-arabic-latin.woff2",
  weight: "400 700",
  variable: "--font-latin",
  display: "optional",
  adjustFontFallback: false,
  preload: false,
});

export const arabicFont = localFont({
  src: "./noto-kufi-arabic-arabic.woff2",
  weight: "400 700",
  variable: "--font-arabic",
  display: "optional",
  adjustFontFallback: false,
  preload: false,
});
