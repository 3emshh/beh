/**
 * `npm run lighthouse`: Lighthouse 13 in its default mobile setting (simulated
 * slow 4G and a 4x slower CPU) on a production build at http://localhost:3210.
 * The browser is the Chromium that Playwright already uses, started with a
 * debugging port. Lighthouse's own error reporting is opt-in and this script
 * does not opt in, so nothing leaves the machine.
 *
 * Plain JavaScript run with node, not tsx: Lighthouse sends some of its
 * functions into the page as source text, and the helper that tsx (esbuild)
 * adds around named functions does not exist there.
 *
 * Red under 90 for performance, under 100 for accessibility, or a CLS above 0
 * (CLAUDE.md, Beweging en prestatie).
 * Reports: .artifacts/lighthouse/<page>.html (not committed).
 */
import { chromium } from "@playwright/test";
import lighthouse from "lighthouse";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE = process.env.GATES_BASE_URL ?? "http://localhost:3210";
// Paths given as arguments replace the default list, for example a design
// page: npm run lighthouse -- "/ontwerp/navigatie?v=2&lang=ar"
const ARG_PAGES = process.argv.slice(2).filter((a) => a.startsWith("/"));
const PAGES = ARG_PAGES.length ? ARG_PAGES : ["/fr", "/ar", "/fr/friperie", "/fr/p/robe-midi-fleurie-zara", "/fr/commander"];
const PORT = 9333;

async function assertServer() {
  try {
    const res = await fetch(`${BASE}/fr`, { redirect: "manual" });
    if (res.status >= 500) throw new Error(`HTTP ${res.status}`);
  } catch (e) {
    console.error(`Geen server op ${BASE} (${e instanceof Error ? e.message : e}).\nStart eerst een productiebuild: npm run build && npm run start`);
    process.exit(2);
  }
}

async function main() {
  await assertServer();
  const out = join(".artifacts", "lighthouse");
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: [`--remote-debugging-port=${PORT}`] });
  const errors = [];
  const rows = [];
  try {
    for (const p of PAGES) {
      const result = await lighthouse(BASE + p, {
        port: PORT,
        output: "html",
        logLevel: "error",
        onlyCategories: ["performance", "accessibility"],
      });
      if (!result) throw new Error(`geen resultaat voor ${p}`);
      const { lhr, report } = result;
      writeFileSync(join(out, `${p.replace(/^\//, "").replace(/[^\w.-]/g, "_") || "home"}.html`), String(report));
      const score = (k) => Math.round((lhr.categories[k]?.score ?? 0) * 100);
      const audit = (k) => lhr.audits[k]?.displayValue ?? "";
      const row = {
        page: p,
        performance: score("performance"),
        accessibility: score("accessibility"),
        lcp: audit("largest-contentful-paint"),
        tbt: audit("total-blocking-time"),
        cls: audit("cumulative-layout-shift"),
      };
      rows.push(row);
      console.log(`${p}: prestaties ${row.performance}, toegankelijkheid ${row.accessibility}, LCP ${row.lcp}, TBT ${row.tbt}, CLS ${row.cls}`);
      if (row.performance < 90) errors.push(`${p}: prestaties ${row.performance} (eis 90)`);
      const cls = lhr.audits["cumulative-layout-shift"]?.numericValue ?? 0;
      if (cls > 0) errors.push(`${p}: CLS ${cls.toFixed(4)} (eis 0)`);
      if (row.accessibility < 100) {
        const refs = new Set(lhr.categories.accessibility.auditRefs.filter((r) => r.weight > 0).map((r) => r.id));
        const failing = Object.values(lhr.audits)
          .filter((a) => refs.has(a.id) && a.score !== null && a.score < 1)
          .map((a) => a.id);
        errors.push(`${p}: toegankelijkheid ${row.accessibility} (eis 100): ${failing.join(", ")}`);
      }
    }
  } finally {
    await browser.close();
  }
  writeFileSync(join(out, "summary.json"), JSON.stringify(rows, null, 2));
  for (const e of errors) console.log(`  FOUT ${e}`);
  console.log(`\nlighthouse: ${errors.length ? "ROOD" : "GROEN"} (${errors.length} fouten)`);
  process.exit(errors.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
