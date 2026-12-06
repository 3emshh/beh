/**
 * `npm run lint:design`: validates DESIGN.md with @google/design.md 0.4.0
 * (`design.md lint`). DESIGN.md is written in ronde 3, after the choice of a
 * direction; until then this gate says so and stays green, so it can already
 * sit in `npm run gates`.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

const FILE = "DESIGN.md";

if (!existsSync(FILE)) {
  console.log("lint:design: overgeslagen, DESIGN.md bestaat nog niet (komt in ronde 3).");
  process.exit(0);
}

const bin = join("node_modules", ".bin", process.platform === "win32" ? "design.md.cmd" : "design.md");
const run = spawnSync(bin, ["lint", FILE, "--format", "json"], { stdio: "inherit", shell: process.platform === "win32" });
console.log(`\nlint:design: ${run.status === 0 ? "GROEN" : "ROOD"}`);
process.exit(run.status ?? 1);
