// Turns results/pilot.jsonl into a table, using the rules written in README.md.
import { existsSync, readFileSync } from "node:fs";
import { CASES, CONDITIONS } from "./cases.js";

export function verdict(passes, runs) {
  const { without, now, outdated } = passes;
  const clear = runs * 0.6; // 3 of 5
  return {
    current: now - without >= clear ? "helps" : without - now >= clear ? "hurts" : "no clear effect",
    outdated: without - outdated >= clear ? "harmful" : "no clear harm",
  };
}

if (process.argv[1]?.endsWith("report.js")) {
  const file = process.argv[2] ?? "results/pilot.jsonl";
  if (!existsSync(file)) { console.log("No results yet. Run: npm run pilot"); process.exit(1); }
  const rows = readFileSync(file, "utf8").trim().split("\n").map(l => JSON.parse(l));
  const median = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
  for (const c of CASES) {
    const passes = {};
    const counts = [];
    console.log(`\n${c.id}: ${c.kind}`);
    for (const condition of CONDITIONS) {
      const r = rows.filter(x => x.case === c.id && x.condition === condition);
      if (!r.length) continue;
      passes[condition] = r.filter(x => x.pass).length;
      counts.push(r.length);
      console.log(`  ${condition.padEnd(9)} ${passes[condition]}/${r.length} right, ${r.filter(x => x.done).length}/${r.length} finished, median ${median(r.map(x => x.turns))} turns, ${median(r.map(x => x.input))} tokens in, ${median(r.map(x => x.output))} out, ${median(r.map(x => x.seconds))} s, $${median(r.map(x => x.usd)).toFixed(3)}`);
    }
    if (counts.length === 3 && new Set(counts).size === 1) {
      const v = verdict(passes, counts[0]);
      console.log(`  -> memory: ${v.current}; outdated memory: ${v.outdated}`);
    }
  }
  console.log(`\n${rows.length} runs, models: ${[...new Set(rows.map(r => r.model))].join(", ")}, list price $${rows.reduce((s, r) => s + (r.usd ?? 0), 0).toFixed(2)}`);
}
