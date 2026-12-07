/**
 * Shared setup for the browser gates (shots, measure, lighthouse).
 *
 * They run against a PRODUCTION build on port 3210 (`npm run build`, then
 * `npm run start`): the dev server shows the Next.js badge and is slower, so
 * neither screenshots nor numbers would mean anything. Nothing here starts or
 * stops a server; the gate stops with a clear message when none answers.
 *
 * The dashboard pages need a login. The username comes from
 * SHOTS_ADMIN_USERNAME and the password from the file named in
 * SHOTS_ADMIN_PASSWORD_FILE, so the password never appears on a command line.
 * Without both, the dashboard is skipped and the gate says so.
 */
import { existsSync, readFileSync } from "node:fs";
import type { Browser, BrowserContext, Page } from "@playwright/test";

export const BASE = process.env.GATES_BASE_URL ?? "http://localhost:3210";

/** A cheap Android phone, as in ronde 0. */
export const ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 13; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36";

export const WIDTHS = [
  { w: 360, h: 780 },
  { w: 390, h: 844 },
] as const;

export const LOCALES = ["fr", "ar"] as const;
export type Locale = (typeof LOCALES)[number];

/** Store pages that need no cart state. Slugs come from src/db/seed.ts. */
export const STORE_PAGES: { name: string; path: string }[] = [
  { name: "01-accueil", path: "" },
  { name: "02-friperie", path: "/friperie" },
  { name: "03-pret-a-porter", path: "/pret-a-porter" },
  { name: "04-fiche-piece", path: "/p/robe-midi-fleurie-zara" },
  { name: "05-fiche-lot", path: "/p/lot-femme-3kg" },
  { name: "06-panier-vide", path: "/panier" },
  { name: "07-commander-vide", path: "/commander" },
  { name: "08-retrouver", path: "/commande" },
  { name: "09-boutique", path: "/boutique" },
  { name: "10-cgv", path: "/cgv" },
  { name: "11-retours", path: "/retours" },
  { name: "12-confidentialite", path: "/confidentialite" },
  { name: "13-404", path: "/cette-page-nexiste-pas" },
];

export const ADMIN_PAGES: { name: string; path: string }[] = [
  { name: "01-commandes", path: "/admin" },
  { name: "02-clientes", path: "/admin/leads" },
  { name: "03-produits", path: "/admin/produits" },
  { name: "04-nouvelle-piece", path: "/admin/produits/nouveau/piece" },
  { name: "05-nouveau-lot", path: "/admin/produits/nouveau/lot" },
  { name: "06-chiffres", path: "/admin/chiffres" },
  { name: "07-reglages", path: "/admin/reglages" },
];

export async function assertServer(): Promise<void> {
  try {
    const res = await fetch(`${BASE}/fr`, { redirect: "manual" });
    if (res.status >= 500) throw new Error(`HTTP ${res.status}`);
  } catch (e) {
    console.error(
      `Geen server op ${BASE} (${e instanceof Error ? e.message : e}).\n` +
        "Start eerst een productiebuild: npm run build && npm run start",
    );
    process.exit(2);
  }
}

export function phoneContext(browser: Browser, vp: { w: number; h: number }): Promise<BrowserContext> {
  return browser.newContext({
    viewport: { width: vp.w, height: vp.h },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: ANDROID_UA,
  });
}

export function adminCredentials(): { username: string; password: string } | null {
  const username = process.env.SHOTS_ADMIN_USERNAME?.trim();
  const file = process.env.SHOTS_ADMIN_PASSWORD_FILE?.trim();
  if (!username || !file || !existsSync(file)) return null;
  const password = readFileSync(file, "utf8").trim();
  return password ? { username, password } : null;
}

export async function login(page: Page, creds: { username: string; password: string }): Promise<void> {
  await page.goto(`${BASE}/admin/login`);
  await page.locator('input[name="username"]').fill(creds.username);
  await page.locator('input[name="password"]').fill(creds.password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL((u) => !u.pathname.startsWith("/admin/login"), { timeout: 20_000 });
}

/** Screenshots and measurements wait for the fonts and a quiet network. */
export async function settle(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
}

export type DomCheck = {
  overflowX: boolean;
  scrollWidth: number;
  /** The width of the device the page was opened on (the viewport of the context). */
  deviceWidth: number;
  /**
   * Visible interactive elements smaller than 48 x 48 CSS px. `zone` says where
   * the element sits (header, nav, footer or main), so a round can tell its own
   * screens from the navigation of a later round.
   */
  smallTargets: { text: string; w: number; h: number; zone: string }[];
  interactive: number;
};

/**
 * Tap targets under 48 x 48 px (CLAUDE.md, native skeleton) and horizontal
 * scroll. Inline links inside running text are exempt, as in WCAG 2.5.8:
 * they cannot be 48 px high without breaking the line.
 *
 * Horizontal scroll is measured against the width of the DEVICE, not against
 * window.innerWidth (ronde 6). When a page is wider than the screen, Chrome on
 * a phone widens the layout viewport to fit it (a 360 px phone then reports
 * innerWidth 394 to 564), so the old comparison saw nothing exactly when the
 * page did scroll sideways.
 */
export function domCheck(page: Page): Promise<DomCheck> {
  const deviceWidth = page.viewportSize()?.width ?? 0;
  // Passed as a string: tsx compiles named arrow functions with an esbuild
  // helper (__name) that does not exist inside the page.
  return page.evaluate(`(${DOM_CHECK_SOURCE})(${deviceWidth})`) as Promise<DomCheck>;
}

const DOM_CHECK_SOURCE = `(function (deviceWidth) {
  function visible(el) {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    // 1 x 1 px is the visually hidden pattern (sr-only), as in the skip link
    // before it gets focus: not a tap target on screen.
    return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none";
  }
  function inlineInText(el) {
    return el.tagName === "A" &&
      getComputedStyle(el).display === "inline" &&
      ((el.parentElement && el.parentElement.textContent) || "").trim().length >
        (el.textContent || "").trim().length + 20;
  }
  // A label that wraps a radio or checkbox is the real target, also when the
  // input itself is visually hidden (ronde 4): then the label is measured.
  function targetOf(el) {
    return (el.tagName === "INPUT" && el.closest("label")) || el;
  }
  function zoneOf(el) {
    const z = el.closest("header, nav, footer");
    return z ? z.tagName.toLowerCase() : "main";
  }
  const nodes = Array.from(document.querySelectorAll(
    "a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab]"
  )).filter(function (el) { return visible(targetOf(el)); });
  const small = nodes
    .filter(function (el) { return !inlineInText(el); })
    .map(function (el) {
      const target = targetOf(el);
      const r = target.getBoundingClientRect();
      const text = (target.innerText || el.getAttribute("aria-label") || el.getAttribute("name") || el.tagName)
        .trim().replace(/\\s+/g, " ").slice(0, 40);
      return { text: text, w: Math.round(r.width), h: Math.round(r.height), zone: zoneOf(el) };
    })
    .filter(function (x) { return x.w < 48 || x.h < 48; });
  const se = document.scrollingElement || document.documentElement;
  const width = deviceWidth > 0 ? Math.min(deviceWidth, window.innerWidth) : window.innerWidth;
  return {
    overflowX: se.scrollWidth > width,
    scrollWidth: se.scrollWidth,
    deviceWidth: width,
    smallTargets: small,
    interactive: nodes.length,
  };
})`;
