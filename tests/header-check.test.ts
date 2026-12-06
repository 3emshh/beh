/**
 * Self-test for `npm run verify:header` (scripts/gates/lib/header-check.ts).
 * The check must go red on a page whose sticky or fixed bar covers headings or
 * focused links, and green on the same page with the right scroll-padding.
 * Without this, a green gate could mean the check looked at nothing.
 *
 * Runs in Chromium from @playwright/test on fixed HTML (setContent), so it
 * needs no server and runs in `npm test`.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { chromium, type Browser } from "@playwright/test";
import { headerCheck } from "../scripts/gates/lib/header-check";

// Twelve sections with a heading and four links each, one link every 50 px: a
// dense list, as in the shop. Chrome scrolls a focused element only when it is
// outside the viewport, and then centres it; a link that is inside the
// viewport but under a bar stays where it is. That is the case to catch.
const ROWS = Array.from(
  { length: 12 },
  (_, i) =>
    `<h2 id="s${i}">Section ${i}</h2>` +
    Array.from({ length: 4 }, (_, j) => `<p style="height:50px;margin:0"><a href="#s${i}">Lien ${i}.${j}</a></p>`).join(""),
).join("");

function page(opts: { header?: "sticky" | "fixed" | "none"; bottom?: boolean; css?: string }) {
  const header =
    opts.header === "none"
      ? ""
      : `<header style="position:${opts.header ?? "sticky"};top:0;left:0;right:0;height:64px;background:#eee;z-index:1"><a href="#main">BEH</a></header>`;
  const offset = opts.header === "fixed" ? "padding-top:64px;" : "";
  const bottom = opts.bottom
    ? `<nav style="position:fixed;bottom:0;left:0;right:0;height:64px;background:#ddd"><a href="#a">Friperie</a></nav>`
    : "";
  return `<!doctype html><html><head><style>body{margin:0;${offset}font:16px sans-serif} ${opts.css ?? ""}</style></head>
<body>${header}<main id="main" tabindex="-1"><h1>Friperie</h1>${ROWS}</main>${bottom}<div style="height:${opts.bottom ? 64 : 0}px"></div></body></html>`;
}

let browser: Browser;

describe("verify:header", () => {
  before(async () => {
    browser = await chromium.launch();
  });
  after(async () => {
    await browser.close();
  });

  async function run(html: string) {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 780 } });
    const p = await ctx.newPage();
    await p.setContent(html);
    const r = await headerCheck(p);
    await ctx.close();
    return r;
  }

  it("fails on a sticky header without scroll-padding", async () => {
    const r = await run(page({ header: "sticky" }));
    assert.ok(r.checked.kop > 10, `only ${r.checked.kop} jump targets checked`);
    assert.ok(r.hits.some((h) => h.pass === "kop"), "a heading under the sticky header was not found");
    assert.ok(r.hits.some((h) => h.pass === "tab-terug"), "a link under the sticky header was not found when tabbing back");
  });

  it("passes on a sticky header with scroll-padding-top", async () => {
    const r = await run(page({ header: "sticky", css: "html{scroll-padding-top:72px}" }));
    assert.deepEqual(r.hits, []);
  });

  it("fails on a fixed header without scroll-padding, passes with it", async () => {
    assert.ok((await run(page({ header: "fixed" }))).hits.length > 0);
    assert.deepEqual((await run(page({ header: "fixed", css: "html{scroll-padding-top:72px}" }))).hits, []);
  });

  it("fails on a fixed bottom bar without scroll-padding-bottom, passes with it", async () => {
    const bad = await run(page({ header: "none", bottom: true }));
    assert.ok(bad.hits.some((h) => h.pass === "tab-vooruit"), "a link under the bottom bar was not found when tabbing forward");
    const good = await run(page({ header: "none", bottom: true, css: "html{scroll-padding-bottom:72px}" }));
    assert.deepEqual(good.hits, []);
  });

  it("does not check the links inside a bar, and counts what it checked", async () => {
    const r = await run(page({ header: "sticky", css: "html{scroll-padding-top:72px}" }));
    assert.ok(r.checked.tabVooruit >= 12 && r.checked.tabTerug >= 12);
    assert.ok(!r.hits.some((h) => h.what.includes("BEH")));
  });

  it("fails on a header that grows to more than half the screen (200 % text)", async () => {
    const r = await run(page({ header: "sticky", css: "html{scroll-padding-top:72px} header{height:420px !important}" }));
    assert.ok(r.hits.some((h) => h.pass === "kop"), "a tall sticky header was not seen as a bar");
  });

  it("scrolls the start of the backward pass into view even when it still has focus", async () => {
    // One link at the top of a long page: the forward pass ends on it, the
    // backward pass starts on it from the bottom. Found on /admin/chiffres.
    const html = `<!doctype html><html><body style="margin:0"><main><h1>Chiffres</h1><a href="#">Se déconnecter</a><div style="height:3000px"></div></main></body></html>`;
    assert.deepEqual((await run(html)).hits, []);
  });

  it("fails on the last heading of a page when a bottom bar covers it", async () => {
    const html = `<!doctype html><html><body style="margin:0"><main><h1>Lots</h1><div style="height:1200px"></div><h2 id="fin">Fin</h2></main><nav style="position:fixed;bottom:0;left:0;right:0;height:64px;background:#ddd"></nav></body></html>`;
    assert.ok((await run(html)).hits.some((h) => h.pass === "kop" && h.what.includes("fin")));
  });

  it("counts the focus ring: a link just below the bar with its ring under it", async () => {
    // Header 64 px, link 2 px below it, ring 3 px plus 2 px offset: the box is
    // free, the ring is not. With 8 px of room the ring is free too.
    const html = (gap: number) =>
      `<!doctype html><html><head><style>body{margin:0} a:focus{outline:3px solid #000;outline-offset:2px}</style></head><body><header style="position:sticky;top:0;height:64px;background:#eee"></header><main><a href="#" style="display:block;margin-top:${gap}px">Friperie</a><div style="height:2000px"></div></main></body></html>`;
    assert.ok((await run(html(2))).hits.some((h) => h.pass === "tab-vooruit"), "ring under the bar not found");
    assert.deepEqual((await run(html(8))).hits, []);
  });

  it("does not treat an invisible fixed region as a bar", async () => {
    const html = page({ header: "none", css: "" }).replace("<main", `<div style="position:fixed;top:0;left:0;right:0;height:120px;opacity:0"></div><main`);
    assert.deepEqual((await run(html)).hits, []);
  });

  it("honours smooth scrolling in the page by switching it off during the check", async () => {
    const r = await run(page({ header: "sticky", css: "html{scroll-behavior:smooth}" }));
    assert.ok(r.hits.some((h) => h.pass === "kop"));
  });
});
