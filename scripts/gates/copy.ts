/**
 * `npm run test:copy`: the language gate over messages/fr.json and
 * messages/ar.json. Fails on em dashes, middle-dot meta lines, emoji, plain
 * spaces in amounts, forbidden French phrases and plain spaces before French
 * double punctuation. Sentences over 12 words are warnings (legal pages
 * excluded). Rules and their reasons: scripts/gates/lib/copy-rules.ts.
 */
import { readFileSync } from "node:fs";
import { checkMessages, flatten, type Lang } from "./lib/copy-rules";
import { finish, type Finding } from "./lib/report";

const errors: Finding[] = [];
const warnings: Finding[] = [];

for (const lang of ["fr", "ar"] as Lang[]) {
  const file = `messages/${lang}.json`;
  const messages = flatten(JSON.parse(readFileSync(file, "utf8")));
  const r = checkMessages(file, lang, messages);
  errors.push(...r.errors);
  warnings.push(...r.warnings);
  console.log(`${file}: ${Object.keys(messages).length} teksten nagekeken`);
}

finish("test:copy", errors, warnings);
