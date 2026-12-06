/**
 * `npm run shots`: screenshots of every store route in fr and ar at 360 and 390
 * CSS px, and of the dashboard at 360, 390 and 1280 when a login is given (see
 * scripts/gates/lib/browser.ts). Each page is shot on a second visit, after
 * document.fonts.ready, as the first screen ("__fold") and as the full page.
 *
 * Output goes to .artifacts/shots/ (not committed). A round picks at most three
 * of them for design/ronde-N/ (CLAUDE.md, Werkwijze).
 *
 * Red when a page throws an uncaught error or answers with HTTP 500 or more.
 * Layout checks (tap targets, horizontal scroll) belong to `npm run measure`.
 */
import { chromium, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  ADMIN_PAGES,
  BASE,
  LOCALES,
  STORE_PAGES,
  WIDTHS,
  adminCredentials,
  assertServer,
  login,
  phoneContext,
  settle,
} from "./lib/browser";
import { finish, type Finding } from "./lib/report";

const OUT = join(".artifacts", "shots");
const errors: Finding[] = [];
const index: { file: string; url: string; status: number | null }[] = [];

async function shoot(page: Page, dir: string, name: string, status: number | null) {
  await settle(page);
  mkdirSync(join(OUT, dir), { recursive: true });
  const fold = join(OUT, dir, `${name}__fold.png`);
  await page.screenshot({ path: fold });
  await page.screenshot({ path: join(OUT, dir, `${name}.png`), fullPage: true });
  index.push({ file: fold.replace(/\\/g, "/"), url: page.url().replace(BASE, ""), status });
}

async function visit(page: Page, path: string, where: string): Promise<number | null> {
  const res = await page.goto(BASE + path, { waitUntil: "domcontentloaded" });
  const status = res?.status() ?? null;
  if (status !== null && status >= 500) errors.push({ rule: "HTTP 5xx", where, detail: `${path} gaf ${status}` });
  return status;
}

function watchErrors(page: Page, where: string) {
  page.on("pageerror", (e) => errors.push({ rule: "fout in de pagina", where, detail: e.message.slice(0, 160) }));
}

async function main() {
  await assertServer();
  const browser = await chromium.launch();
  try {
    for (const vp of WIDTHS) {
      for (const loc of LOCALES) {
        const tag = `${loc}-${vp.w}`;
        const ctx = await phoneContext(browser, vp);
        const page = await ctx.newPage();
        watchErrors(page, `winkel ${tag}`);
        await visit(page, `/${loc}`, tag); // warm-up: the shots are a second visit
        await settle(page);
        for (const p of STORE_PAGES) {
          const status = await visit(page, `/${loc}${p.path}`, `winkel ${tag} ${p.name}`);
          await shoot(page, `winkel/${tag}`, p.name, status);
        }
        // Cart and checkout with one lot in the cart, through the real button.
        await visit(page, `/${loc}/p/lot-femme-3kg`, tag);
        await settle(page);
        await page.locator("main form button[type=submit], main button").filter({ hasText: loc === "fr" ? "Ajouter au panier" : "أضيفوا إلى السلة" }).last().click();
        await page.waitForTimeout(500);
        await shoot(page, `winkel/${tag}`, "14-lot-ajoute", null);
        await shoot(page, `winkel/${tag}`, "15-panier-plein", await visit(page, `/${loc}/panier`, tag));
        await shoot(page, `winkel/${tag}`, "16-commander", await visit(page, `/${loc}/commander`, tag));
        await settle(page);
        await page.locator('main button[type="submit"]').last().click();
        await page.waitForTimeout(600);
        await shoot(page, `winkel/${tag}`, "17-commander-erreurs", null);
        await ctx.close();
        console.log(`winkel ${tag}: ${STORE_PAGES.length + 4} schermen`);
      }
    }

    const creds = adminCredentials();
    if (!creds) {
      console.log("dashboard: overgeslagen (SHOTS_ADMIN_USERNAME en SHOTS_ADMIN_PASSWORD_FILE ontbreken)");
    } else {
      for (const vp of [...WIDTHS, { w: 1280, h: 800 }]) {
        const tag = `fr-${vp.w}`;
        const ctx =
          vp.w >= 1024
            ? await browser.newContext({ viewport: { width: vp.w, height: vp.h } })
            : await phoneContext(browser, vp);
        const page = await ctx.newPage();
        watchErrors(page, `dashboard ${tag}`);
        await login(page, creds);
        for (const p of ADMIN_PAGES) {
          const status = await visit(page, p.path, `dashboard ${tag} ${p.name}`);
          await shoot(page, `dashboard/${tag}`, p.name, status);
        }
        await ctx.close();
        console.log(`dashboard ${tag}: ${ADMIN_PAGES.length} schermen`);
      }
    }
  } finally {
    await browser.close();
  }
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "index.json"), JSON.stringify(index, null, 2));
  console.log(`${index.length} schermen in ${OUT.replace(/\\/g, "/")}/`);
  finish("shots", errors);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
