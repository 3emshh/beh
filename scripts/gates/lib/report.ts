/**
 * Shared output for the gates in scripts/gates/: one line per finding, a
 * summary line, and the exit code as the whole contract (0 green, 1 red).
 */

export type Finding = {
  /** Short rule id, stable across runs, for example "em-dash". */
  rule: string;
  /** Where: "messages/fr.json checkout.submit" or "src/x.tsx:12". */
  where: string;
  /** What was found, quoted or measured. */
  detail: string;
};

export function printFindings(title: string, findings: Finding[], limitPerRule = 25): void {
  const byRule = new Map<string, Finding[]>();
  for (const f of findings) {
    const list = byRule.get(f.rule) ?? [];
    list.push(f);
    byRule.set(f.rule, list);
  }
  for (const [rule, list] of byRule) {
    console.log(`\n${title}, ${rule}: ${list.length}`);
    for (const f of list.slice(0, limitPerRule)) {
      console.log(`  ${f.where}  ${f.detail}`);
    }
    if (list.length > limitPerRule) {
      console.log(`  ... en nog ${list.length - limitPerRule}`);
    }
  }
}

/** Ends the process: prints a one-line verdict and sets the exit code. */
export function finish(gate: string, errors: Finding[], warnings: Finding[] = []): never {
  if (warnings.length) printFindings(`${gate} waarschuwing`, warnings, 10);
  if (errors.length) printFindings(`${gate} fout`, errors);
  const verdict = errors.length ? "ROOD" : "GROEN";
  console.log(
    `\n${gate}: ${verdict} (${errors.length} fouten, ${warnings.length} waarschuwingen)`,
  );
  process.exit(errors.length ? 1 : 0);
}
