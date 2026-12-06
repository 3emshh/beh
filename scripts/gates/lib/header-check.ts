/**
 * The check behind `npm run verify:header`: no heading and no focused element
 * may end up under a fixed or sticky bar (design/ronde-0/audit.md, "Geen
 * scroll-offset voor de vaste kop"). Agreed in ronde 5.
 *
 * Three passes, all in the page itself:
 *
 * 1. Jump targets. Every h1, h2 and h3, every element with tabindex="-1" (the
 *    focus target after a page change or a failed submit) and every target of
 *    an in-page link (#main of the skip link) is scrolled to the top with
 *    scrollIntoView({ block: "start" }), as a jump to an anchor does. Its top
 *    must not lie above the lower edge of the top bars.
 * 2. Tab forward. From the top of the page, every focusable element is focused
 *    in document order; the browser scrolls it into view. It must lie between
 *    the top bars and the bottom bars.
 * 3. Tab backward. The same from the bottom of the page, in reverse order.
 *
 * A bar is a visible fixed or sticky element at least half as wide as the
 * viewport and lower than the whole viewport, touching the top or the bottom
 * edge (or an earlier bar). Elements inside a bar are not checked. Both scroll-padding
 * and smooth scrolling are honoured as the browser applies them, except that
 * smooth scrolling is switched off during the check so every scroll is
 * instant.
 *
 * Not covered, on purpose or for now: a bar that becomes fixed from a scroll
 * listener (the check runs in one synchronous step, so no scroll event fires;
 * this shop has none), a floating button narrower than half the screen, and
 * the visually hidden skip link (it is fixed at the top when focused).
 *
 * The self-test in tests/header-check.test.ts runs this on pages with and
 * without scroll-padding, so a green result is proof and not luck.
 */
import type { Page } from "@playwright/test";

export type HeaderHit = {
  pass: "kop" | "tab-vooruit" | "tab-terug";
  /** tag, id and the start of the text */
  what: string;
  /** how many px are covered */
  covered: number;
};

export type HeaderResult = {
  /** number of elements checked per pass; 0 means the check proved nothing */
  checked: { kop: number; tabVooruit: number; tabTerug: number };
  hits: HeaderHit[];
};

/**
 * Passed as a string: tsx compiles named functions with an esbuild helper
 * (__name) that does not exist inside the page (same as DOM_CHECK_SOURCE).
 */
const SOURCE = `(() => {
  const root = document.documentElement;
  const oldBehavior = root.style.scrollBehavior;
  root.style.scrollBehavior = "auto";
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const TOL = 1;

  function shown(el) {
    if (!el || !el.isConnected) return false;
    if (el.closest("[hidden], [inert], dialog:not([open])")) return false;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return false;
    return true;
  }

  function findBars() {
    const list = [];
    for (const el of document.querySelectorAll("body *")) {
      const cs = getComputedStyle(el);
      if (cs.position !== "fixed" && cs.position !== "sticky") continue;
      // An empty, invisible region (a toast area at opacity 0) covers nothing.
      if (!shown(el) || cs.opacity === "0") continue;
      const r = el.getBoundingClientRect();
      // No upper limit on the height: a header that grows to half the screen
      // at 200 % text is exactly what must be caught. Only something that
      // covers the whole viewport (an overlay) is not a bar.
      if (r.width < vw * 0.5 || r.height <= 0 || r.height >= vh - TOL) continue;
      list.push({ el, top: r.top, bottom: r.bottom });
    }
    let topEdge = 0;
    let grew = true;
    while (grew) {
      grew = false;
      for (const b of list) {
        if (b.top <= topEdge + TOL && b.bottom > topEdge + TOL) { topEdge = b.bottom; grew = true; }
      }
    }
    let bottomEdge = vh;
    grew = true;
    while (grew) {
      grew = false;
      for (const b of list) {
        if (b.bottom >= bottomEdge - TOL && b.top < bottomEdge - TOL) { bottomEdge = b.top; grew = true; }
      }
    }
    return { els: list.map((b) => b.el), topEdge, bottomEdge };
  }

  const barsAtStart = findBars().els;
  function inBar(el) {
    return barsAtStart.some((b) => b === el || b.contains(el));
  }

  // A visually hidden radio or checkbox shows through its label.
  function boxOf(el) {
    const r = el.getBoundingClientRect();
    if (r.width > 2 && r.height > 2) return r;
    const label = el.closest("label") || (el.id ? document.querySelector('label[for="' + CSS.escape(el.id) + '"]') : null);
    if (!label) return null;
    const lr = label.getBoundingClientRect();
    return lr.width > 2 && lr.height > 2 ? lr : null;
  }

  function describe(el) {
    const text = (el.innerText || el.getAttribute("aria-label") || el.value || "").trim().replace(/\\s+/g, " ").slice(0, 40);
    return el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (text ? ' "' + text + '"' : "");
  }

  const hits = [];

  // 1. Jump targets
  const jump = new Set();
  document.querySelectorAll("h1, h2, h3, [tabindex='-1']").forEach((el) => jump.add(el));
  document.querySelectorAll("a[href^='#']").forEach((a) => {
    const id = decodeURIComponent(a.getAttribute("href").slice(1));
    if (!id) return;
    const t = document.getElementById(id);
    if (t) jump.add(t);
  });
  let kop = 0;
  for (const el of jump) {
    if (!shown(el) || inBar(el)) continue;
    const before = el.getBoundingClientRect();
    if (before.width <= 2 || before.height <= 2) continue;
    el.scrollIntoView({ block: "start", behavior: "instant" });
    const r = el.getBoundingClientRect();
    const bars = findBars();
    kop++;
    // The last heading of a short page cannot reach the top: the browser
    // stops at the end of the page, and there a bottom tab bar can cover it.
    const fits = r.height <= bars.bottomEdge - bars.topEdge;
    const covered = Math.max(bars.topEdge - r.top, fits ? r.bottom - bars.bottomEdge : 0);
    if (covered > TOL) hits.push({ pass: "kop", what: describe(el), covered: Math.round(covered) });
  }

  // 2 and 3. Tab order (document order; this shop sets no positive tabindex)
  const focusables = Array.from(document.querySelectorAll(
    "a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex='-1'])"
  )).filter((el) => !el.disabled && shown(el) && !inBar(el) && boxOf(el) && el.getAttribute("tabindex") !== "-1");

  function tabPass(list, pass) {
    let n = 0;
    for (const el of list) {
      // focus() on the element that already has focus does not scroll, so
      // the start of the backward pass would be judged where it was left.
      if (document.activeElement === el) el.blur();
      el.focus();
      if (document.activeElement !== el) continue;
      const box = boxOf(el);
      if (!box) continue;
      // The focus ring is part of what must stay visible: outline plus offset.
      const fcs = getComputedStyle(el);
      const ring = fcs.outlineStyle === "none" ? 0 : (parseFloat(fcs.outlineWidth) || 0) + Math.max(0, parseFloat(fcs.outlineOffset) || 0);
      // Only against a bar: the edge of the viewport itself is not the subject.
      const bars = findBars();
      const ringTop = bars.topEdge > 0 ? ring : 0;
      const ringBottom = bars.bottomEdge < vh ? ring : 0;
      const r = { top: box.top - ringTop, bottom: box.bottom + ringBottom, height: box.height + ringTop + ringBottom };
      n++;
      // Taller than the free space: cannot fit, judge only the top.
      const fits = r.height <= bars.bottomEdge - bars.topEdge;
      const overTop = bars.topEdge - r.top;
      const overBottom = fits ? r.bottom - bars.bottomEdge : 0;
      const covered = Math.max(overTop, overBottom);
      if (covered > TOL) hits.push({ pass, what: describe(el), covered: Math.round(covered) });
    }
    return n;
  }

  window.scrollTo({ top: 0, behavior: "instant" });
  const tabVooruit = tabPass(focusables, "tab-vooruit");
  window.scrollTo({ top: root.scrollHeight, behavior: "instant" });
  const tabTerug = tabPass(focusables.slice().reverse(), "tab-terug");

  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  window.scrollTo({ top: 0, behavior: "instant" });
  root.style.scrollBehavior = oldBehavior;
  return { checked: { kop, tabVooruit, tabTerug }, hits };
})()`;

export function headerCheck(page: Page): Promise<HeaderResult> {
  return page.evaluate(SOURCE) as Promise<HeaderResult>;
}

/** One line per page, the first hits as examples. */
export function summarize(r: HeaderResult, max = 4): string {
  const by = (p: HeaderHit["pass"]) => r.hits.filter((h) => h.pass === p).length;
  const head = `kop ${by("kop")}/${r.checked.kop}, tab vooruit ${by("tab-vooruit")}/${r.checked.tabVooruit}, tab terug ${by("tab-terug")}/${r.checked.tabTerug}`;
  const ex = r.hits.slice(0, max).map((h) => `${h.pass} ${h.what} (${h.covered} px)`);
  return ex.length ? `${head}; bv. ${ex.join("; ")}` : head;
}
