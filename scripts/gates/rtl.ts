/**
 * `npm run verify:rtl`: no physical direction (ml-, pr-, left-, text-right,
 * margin-left ...) in src/ where a logical variant exists. Rules and the
 * `rtl-ok` opt-out: scripts/gates/lib/rtl-rules.ts.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { findPhysical } from "./lib/rtl-rules";
import { finish, type Finding } from "./lib/report";

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx|ts|css)$/.test(name)) out.push(p);
  }
  return out;
}

const files = walk("src");
const errors: Finding[] = [];
for (const file of files) {
  const kind = file.endsWith(".css") ? "css" : "tsx";
  for (const h of findPhysical(readFileSync(file, "utf8"), kind)) {
    errors.push({ rule: "fysieke richting", where: `${file.replace(/\\/g, "/")}:${h.line}`, detail: `${h.token} (gebruik ${h.use})` });
  }
}
console.log(`src/: ${files.length} bestanden nagekeken`);
finish("verify:rtl", errors);
