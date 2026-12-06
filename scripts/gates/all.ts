/**
 * `npm run gates`: every gate that needs no server, one after the other, with
 * a summary at the end. It does not stop at the first red gate, so one run
 * shows the whole state. The build and the browser gates (shots, measure,
 * lighthouse) run separately: they need `npm run build` and a running server.
 */
import { spawnSync } from "node:child_process";

const GATES = ["lint", "typecheck", "test", "test:money", "test:copy", "contrast", "verify:rtl", "lint:design", "check:csv"];

const results: { gate: string; ok: boolean; seconds: number }[] = [];
for (const gate of GATES) {
  console.log(`\n=== ${gate} ===`);
  const t0 = performance.now();
  const run = spawnSync("npm", ["run", "--silent", gate], { stdio: "inherit", shell: true });
  results.push({ gate, ok: run.status === 0, seconds: Math.round((performance.now() - t0) / 100) / 10 });
}

console.log("\n=== samenvatting ===");
for (const r of results) console.log(`  ${r.ok ? "GROEN" : "ROOD "}  ${r.gate} (${r.seconds} s)`);
const red = results.filter((r) => !r.ok).length;
console.log(`\ngates: ${red ? `${red} van ${results.length} rood` : "alles groen"}`);
process.exit(red ? 1 : 0);
