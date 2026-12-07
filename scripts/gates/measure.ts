/**
 * `npm run measure`: the measurement baseline of CLAUDE.md (Beweging en
 * prestatie), on a production build at http://localhost:3210.
 *
 * 1. Load, per page, on a cold cache with the CPU 4x slower and a slow mobile
 *    connection (1.6 Mbit/s down, 750 kbit/s up, 150 ms latency, the same as
 *    ronde 0): bytes per resource type, LCP, CLS and the longest task.
 * 2. Layout, per page, in fr and ar at 360 and 390 CSS px: tap targets under
 *    48 x 48 px and horizontal scroll. The dashboard too, when a login is given.
 *
 * Red on: CLS above 0, a task longer than 50 ms, a tap target under 48 px,
 * horizontal scroll. Weight and LCP are recorded, not judged (CLAUDE.md asks to
 * note them). Output: .artifacts/measure/measure.json (not committed).
 */
import { chromium } from "@playwright/test";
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
  domCheck,
  login,
  phoneContext,
  settle,
  type DomCheck,
} from "./lib/browser";
import { finish, type Finding } from "./lib/report";

/** Pages for the load measurement: the ones a customer opens on mobile data. */
const LOAD_PAGES = [
  "/fr",
  "/ar",
  "/fr/friperie",
  "/fr/pret-a-porter",
  "/fr/p/robe-midi-fleurie-zara",
  "/ar/p/lot-femme-3kg",
  "/fr/panier",
  "/fr/commander",
];

type Load = {
  page: string;
  totalKB: number;
  byTypeKB: Record<string, number>;
  fcp: number;
  lcp: number;
  cls: number;
  longestTask: number;
  longTasks: number[];
};

const errors: Finding[] = [];
const kb = (n: number) => Math.round(n / 1024);

async function main() {
  await assertServer();
  const browser = await chromium.launch();
  const loads: Load[] = [];
  const layout: (DomCheck & { page: string; size: string })[] = [];

  try {
    for (const p of LOAD_PAGES) {
      const ctx = await phoneContext(browser, WIDTHS[0]);
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 150,
        downloadThroughput: (1.6 * 1024 * 1024) / 8,
        uploadThroughput: (750 * 1024) / 8,
      });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      const res: Record<string, { type?: string; len?: number }> = {};
      cdp.on("Network.responseReceived", (e) => {
        res[e.requestId] = { ...res[e.requestId], type: e.type };
      });
      cdp.on("Network.loadingFinished", (e) => {
        res[e.requestId] = { ...res[e.requestId], len: e.encodedDataLength };
      });
      await page.addInitScript(() => {
        const w = window as unknown as { __lcp: number; __cls: number; __long: number[] };
        w.__lcp = 0;
        w.__cls = 0;
        w.__long = [];
        new PerformanceObserver((l) => {
          for (const e of l.getEntries()) w.__lcp = e.startTime;
        }).observe({ type: "largest-contentful-paint", buffered: true });
        new PerformanceObserver((l) => {
          for (const e of l.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
            if (!e.hadRecentInput) w.__cls += e.value;
          }
        }).observe({ type: "layout-shift", buffered: true });
        new PerformanceObserver((l) => {
          for (const e of l.getEntries()) w.__long.push(Math.round(e.duration));
        }).observe({ type: "longtask", buffered: true });
      });
      await page.goto(BASE + p, { waitUntil: "load", timeout: 120_000 });
      await page.waitForTimeout(2500);
      const perf = await page.evaluate(() => {
        const w = window as unknown as { __lcp: number; __cls: number; __long: number[] };
        const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0;
        return { lcp: Math.round(w.__lcp), cls: Number(w.__cls.toFixed(4)), longTasks: w.__long, fcp: Math.round(fcp) };
      });
      const byType: Record<string, number> = {};
      let total = 0;
      for (const r of Object.values(res)) {
        if (!r.len) continue;
        const t = r.type ?? "Other";
        byType[t] = (byType[t] ?? 0) + r.len;
        total += r.len;
      }
      const load: Load = {
        page: p,
        totalKB: kb(total),
        byTypeKB: Object.fromEntries(Object.entries(byType).map(([k, v]) => [k, kb(v)])),
        ...perf,
        longestTask: Math.max(0, ...perf.longTasks),
      };
      loads.push(load);
      if (load.cls > 0) errors.push({ rule: "CLS boven 0", where: p, detail: String(load.cls) });
      if (load.longestTask > 50) {
        errors.push({ rule: "taak langer dan 50 ms", where: p, detail: `${load.longestTask} ms (alle: ${perf.longTasks.join(", ")})` });
      }
      console.log(
        `laden ${p}: ${load.totalKB} KB (fonts ${load.byTypeKB.Font ?? 0}, script ${load.byTypeKB.Script ?? 0}), FCP ${load.fcp} ms, LCP ${load.lcp} ms, CLS ${load.cls}, langste taak ${load.longestTask} ms`,
      );
      await ctx.close();
    }

    const check = async (pagePath: string, size: string, run: () => Promise<DomCheck>) => {
      const d = await run();
      layout.push({ page: pagePath, size, ...d });
      if (d.overflowX) errors.push({ rule: "horizontale scroll", where: `${pagePath} @${size}`, detail: `scrollWidth ${d.scrollWidth} op een scherm van ${d.deviceWidth}` });
      if (d.smallTargets.length) {
        const sample = d.smallTargets.slice(0, 4).map((t) => `"${t.text}" ${t.w}x${t.h} (${t.zone})`).join(", ");
        errors.push({
          rule: "tikdoel kleiner dan 48 x 48 px",
          where: `${pagePath} @${size}`,
          detail: `${d.smallTargets.length} van ${d.interactive}: ${sample}`,
        });
      }
    };

    for (const vp of WIDTHS) {
      for (const loc of LOCALES) {
        const ctx = await phoneContext(browser, vp);
        const page = await ctx.newPage();
        for (const p of STORE_PAGES) {
          const path = `/${loc}${p.path}`;
          await page.goto(BASE + path, { waitUntil: "domcontentloaded" });
          await settle(page);
          await check(path, String(vp.w), () => domCheck(page));
        }
        await ctx.close();
      }
    }

    const creds = adminCredentials();
    if (!creds) {
      console.log("dashboard: overgeslagen (SHOTS_ADMIN_USERNAME en SHOTS_ADMIN_PASSWORD_FILE ontbreken)");
    } else {
      for (const vp of WIDTHS) {
        const ctx = await phoneContext(browser, vp);
        const page = await ctx.newPage();
        await login(page, creds);
        for (const p of ADMIN_PAGES) {
          await page.goto(BASE + p.path, { waitUntil: "domcontentloaded" });
          await settle(page);
          await check(p.path, String(vp.w), () => domCheck(page));
        }
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }

  const out = join(".artifacts", "measure");
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "measure.json"), JSON.stringify({ base: BASE, loads, layout }, null, 2));
  console.log(`\n${loads.length} pagina's geladen, ${layout.length} layoutcontroles, details in .artifacts/measure/measure.json`);
  finish("measure", errors);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
