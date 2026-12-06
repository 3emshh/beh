/**
 * `npm run verify:header`: no heading and no focused element under the fixed
 * or sticky menu bar (scripts/gates/lib/header-check.ts explains the check).
 * On a production build at http://localhost:3210, like measure.
 *
 * Pages: every store page in fr and ar at 360 and 390 px, and at 360 px once
 * more with 200 % text (a bar that grows must not cover more); the dashboard
 * when a login is given (SHOTS_ADMIN_USERNAME, SHOTS_ADMIN_PASSWORD_FILE).
 * Extra paths can be given as arguments, for example a design page:
 *   npm run verify:header -- "/ontwerp/navigatie?v=1&lang=ar"
 * Extra paths replace the store pages, so a round can check its design page
 * alone.
 *
 * Before the pages, the self-test runs on two fixed pages (a sticky header
 * without and with scroll-padding): when the check does not go red on the bad
 * one, the gate stops, because a green result would prove nothing.
 *
 * Red on: any hit, or a page where nothing was checked.
 */
import { chromium, type Browser } from "@playwright/test";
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
import { headerCheck, summarize, type HeaderResult } from "./lib/header-check";
import { finish, type Finding } from "./lib/report";

const errors: Finding[] = [];

async function selfTest(browser: Browser) {
  const body = Array.from({ length: 10 }, (_, i) => `<h2>Section ${i}</h2>` + `<p style="height:50px;margin:0"><a href="#">Lien ${i}</a></p>`.repeat(4)).join("");
  const html = (css: string) =>
    `<!doctype html><html><head><style>body{margin:0}${css}</style></head><body><header style="position:sticky;top:0;height:64px;background:#eee"></header><main><h1>Titre</h1>${body}</main></body></html>`;
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 } });
  const page = await ctx.newPage();
  await page.setContent(html(""));
  const bad = await headerCheck(page);
  await page.setContent(html("html{scroll-padding-top:72px}"));
  const good = await headerCheck(page);
  await ctx.close();
  if (!bad.hits.length || good.hits.length) {
    console.error(`Zelftest mislukt: zonder scroll-padding ${bad.hits.length} treffers (moet > 0), met ${good.hits.length} (moet 0).`);
    process.exit(1);
  }
  console.log(`zelftest: zonder scroll-padding ${bad.hits.length} treffers, met scroll-padding 0`);
}

function record(where: string, r: HeaderResult) {
  const nothing = r.checked.kop === 0 && r.checked.tabVooruit === 0;
  console.log(`  ${where}: ${summarize(r)}`);
  if (nothing) errors.push({ rule: "niets gecontroleerd", where, detail: "geen kop en geen focusbaar element gevonden" });
  for (const h of r.hits) errors.push({ rule: `onder de vaste balk (${h.pass})`, where, detail: `${h.what}, ${h.covered} px bedekt` });
}

async function main() {
  const extra = process.argv.slice(2).filter((a) => a.startsWith("/"));
  await assertServer();
  const browser = await chromium.launch();
  try {
    await selfTest(browser);

    const targets: { path: string; label: string }[] = extra.length
      ? extra.map((p) => ({ path: p, label: p }))
      : LOCALES.flatMap((loc) => STORE_PAGES.map((p) => ({ path: `/${loc}${p.path}`, label: `/${loc}${p.path || ""}` })));

    const runs = [
      { vp: WIDTHS[0], zoom: false },
      { vp: WIDTHS[1], zoom: false },
      { vp: WIDTHS[0], zoom: true },
    ];
    for (const run of runs) {
      const size = `${run.vp.w}${run.zoom ? " 200 %" : ""}`;
      console.log(`\n@${size}`);
      const ctx = await phoneContext(browser, run.vp);
      const page = await ctx.newPage();
      for (const t of targets) {
        await page.goto(`${BASE}${t.path}`);
        await settle(page);
        if (run.zoom) {
          await page.evaluate(() => {
            document.documentElement.style.fontSize = "200%";
          });
          await page.waitForTimeout(300);
        }
        record(`${t.label} @${size}`, await headerCheck(page));
      }
      await ctx.close();
    }

    if (!extra.length) {
      const creds = adminCredentials();
      if (creds) {
        console.log("\ndashboard @360");
        const ctx = await phoneContext(browser, WIDTHS[0]);
        const page = await ctx.newPage();
        await login(page, creds);
        for (const p of ADMIN_PAGES) {
          await page.goto(`${BASE}${p.path}`);
          await settle(page);
          record(`${p.path} @360`, await headerCheck(page));
        }
        await ctx.close();
      } else {
        console.log("\ndashboard: overgeslagen (geen SHOTS_ADMIN_USERNAME en SHOTS_ADMIN_PASSWORD_FILE)");
      }
    }
  } finally {
    await browser.close();
  }
  finish("verify:header", errors);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
