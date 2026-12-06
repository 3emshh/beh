"use client";

import { useEffect } from "react";

/**
 * Keeps html { scroll-padding } equal to the real height of the fixed or
 * sticky bars, plus 8 px (design/ronde-0/audit.md: "scroll-padding-top: hoogte
 * kop + 8px"). A fixed value in CSS breaks as soon as a bar grows: 200 % text,
 * a label on two lines, an Android font setting. So the bars are measured with
 * a ResizeObserver and the CSS values in globals.css are only the fallback
 * before hydration.
 *
 * A bar marks itself with data-bar="top" or data-bar="bottom". The bottom value
 * is also written to --bar-bottom, which the page uses as padding so the last
 * row is never hidden under a bottom tab bar.
 */
export function ScrollInsets() {
  useEffect(() => {
    const root = document.documentElement;
    const GAP = 8;

    function update() {
      const top = document.querySelector<HTMLElement>('[data-bar="top"]');
      const bottom = document.querySelector<HTMLElement>('[data-bar="bottom"]');
      // A bar hidden on a wide screen (display: none) has no height.
      const topH = top?.offsetHeight ?? 0;
      const bottomH = bottom?.offsetHeight ?? 0;
      root.style.scrollPaddingTop = `${topH + GAP}px`;
      root.style.scrollPaddingBottom = `${bottomH + GAP}px`;
      root.style.setProperty("--bar-bottom", `${bottomH}px`);
    }

    // The bars change without a remount (another version, another page in a
    // shared layout), so observe whatever [data-bar] exists now, and look
    // again when the DOM changes.
    const ro = new ResizeObserver(update);
    function watch() {
      ro.disconnect();
      document.querySelectorAll<HTMLElement>("[data-bar]").forEach((el) => ro.observe(el));
      update();
    }
    watch();
    const mo = new MutationObserver(watch);
    mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", update);
    return () => {
      mo.disconnect();
      ro.disconnect();
      window.removeEventListener("resize", update);
      root.style.scrollPaddingTop = "";
      root.style.scrollPaddingBottom = "";
      root.style.removeProperty("--bar-bottom");
    };
  }, []);

  return null;
}
