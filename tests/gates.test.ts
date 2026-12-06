/**
 * Self-tests for the gates in scripts/gates/ (`npm test`). Each rule must fire
 * on a bad sample and stay quiet on a good one, otherwise a green gate proves
 * nothing (docs/belvi-designdraaiboek.md: "een poort die het bewaakt, met een
 * zelftest die bewijst dat de poort werkt").
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkMessages, flatten, visibleText } from "../scripts/gates/lib/copy-rules";
import { contrastRatio, parseThemeColors } from "../scripts/gates/lib/contrast";
import { findPhysical } from "../scripts/gates/lib/rtl-rules";

const NBSP = "\u00A0";
const NNBSP = "\u202F";

function rules(lang: "fr" | "ar", messages: Record<string, string>) {
  const r = checkMessages("x.json", lang, messages);
  return { errors: r.errors.map((f) => f.rule), warnings: r.warnings.map((f) => f.rule) };
}

describe("test:copy", () => {
  it("flattens nested messages", () => {
    assert.deepEqual(flatten({ a: { b: "x" }, c: "y" }), { "a.b": "x", c: "y" });
  });

  it("reads the visible text of ICU messages", () => {
    assert.equal(visibleText("Bonjour {name}"), "Bonjour X");
    assert.equal(visibleText("{count, plural, one {# pièce} other {# pièces}}"), "2 pièces");
    assert.equal(
      visibleText("{n, plural, =0 {Vide} other {Panier, {x} et # articles}}"),
      "Panier, X et 2 articles",
    );
  });

  it("fails on an em dash, in both languages", () => {
    assert.ok(rules("fr", { k: "Retrait — gratuit" }).errors.includes("em-dash"));
    assert.ok(rules("ar", { k: "الكمية — {name}" }).errors.includes("em-dash"));
  });

  it("fails on a middle-dot meta line, but not in the page-title template", () => {
    assert.ok(rules("fr", { "home.eyebrow": "Bab Ezzouar · Alger" }).errors.some((r) => r.startsWith("middenpunt")));
    assert.deepEqual(rules("fr", { "metadata.titleTemplate": "%s · BEH" }).errors, []);
  });

  it("fails on forbidden French phrases", () => {
    assert.ok(rules("fr", { k: "Oups, réessayez." }).errors.includes("verboden zin"));
    assert.ok(rules("fr", { k: "Une erreur est survenue." }).errors.includes("verboden zin"));
    assert.ok(rules("fr", { k: "Des lots sélectionnés avec soin." }).errors.includes("verboden zin"));
  });

  it("fails on a plain space before French double punctuation, passes with U+00A0 or U+202F", () => {
    assert.ok(rules("fr", { k: "Frais de livraison : {price}" }).errors.some((r) => r.startsWith("gewone spatie voor")));
    assert.ok(rules("fr", { k: "Comment ?" }).errors.some((r) => r.startsWith("gewone spatie voor")));
    assert.deepEqual(rules("fr", { k: `Frais de livraison${NBSP}: {price}` }).errors, []);
    assert.deepEqual(rules("fr", { k: `Comment${NNBSP}?` }).errors, []);
  });

  it("fails on a plain space inside an amount", () => {
    assert.ok(rules("fr", { k: "Dès 4 500 DA" }).errors.includes("gewone spatie in een bedrag"));
    assert.deepEqual(rules("fr", { k: `Dès 4${NNBSP}500${NBSP}DA` }).errors, []);
  });

  it("fails on emoji but not on the copyright sign", () => {
    assert.ok(rules("fr", { k: "Merci 🎉" }).errors.includes("emoji"));
    assert.deepEqual(rules("fr", { k: "© {year} BEH" }).errors, []);
  });

  it("warns on a sentence over 12 words, except on the legal pages", () => {
    const long = "Un deux trois quatre cinq six sept huit neuf dix onze douze treize.";
    assert.ok(rules("fr", { "home.x": long }).warnings.includes("zin langer dan 12 woorden"));
    assert.deepEqual(rules("fr", { "cgv.x": long }).warnings, []);
    assert.deepEqual(rules("fr", { "home.x": "Une phrase courte." }).warnings, []);
  });

  it("skips admin.* in ar.json, where the dashboard text is a French copy", () => {
    assert.deepEqual(rules("ar", { "admin.common.error": "Une erreur est survenue — x" }).errors, []);
  });
});

describe("contrast", () => {
  it("computes WCAG ratios", () => {
    assert.equal(Number(contrastRatio("#000000", "#ffffff").toFixed(2)), 21);
    assert.equal(Number(contrastRatio("#777777", "#ffffff").toFixed(2)), 4.48);
    assert.equal(contrastRatio("#fff", "#fff"), 1);
  });

  it("reads colour tokens from the @theme block only", () => {
    const css = "@theme {\n  --color-a: #FAF6F0;\n  --radius: 1rem;\n  --color-b: #000;\n}\n.x { --color-c: #fff; }";
    assert.deepEqual(parseThemeColors(css), { a: "#faf6f0", b: "#000" });
  });
});

describe("verify:rtl", () => {
  it("finds physical Tailwind utilities and CSS properties", () => {
    const tsx = `<div className="ml-2 sm:pr-4 -left-1 text-right border-l rounded-tr-lg" />`;
    const tokens = findPhysical(tsx, "tsx").map((h) => h.token).sort();
    assert.deepEqual(tokens, ["-left-1", "border-l", "ml-2", "pr-4", "rounded-tr-lg", "text-right"]);
    const css = ".a { margin-left: 1px; left: 0; text-align: right; }";
    assert.equal(findPhysical(css, "css").length, 3);
  });

  it("accepts logical utilities, prose, and lines marked rtl-ok", () => {
    assert.deepEqual(findPhysical(`<div className="ms-2 pe-4 start-0 text-start border-s rounded-e" />`, "tsx"), []);
    assert.deepEqual(findPhysical("// the text reads left-to-right here", "tsx"), []);
    assert.deepEqual(findPhysical(`<input className="text-left" /> {/* rtl-ok: phone number */}`, "tsx"), []);
  });
});
