// Tables and verdicts for round 2, using the rules written in README.md.
import { readFileSync } from "node:fs";
import { CASES, CONDITIONS } from "./cases.js";

// Chance of a gap at least this big if the condition made no difference. Results are
// shuffled between the two conditions inside each case, 20,000 times, with a fixed seed.
export function shuffleTest(groups, times = 20_000) {
  let seed = 20261221;
  const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
  const gap = gs => gs.reduce((s, [a, b]) => s + a.filter(Boolean).length - b.filter(Boolean).length, 0);
  const real = Math.abs(gap(groups));
  let hits = 0;
  for (let i = 0; i < times; i++) {
    hits += Math.abs(gap(groups.map(([a, b]) => {
      const all = [...a, ...b];
      for (let j = all.length - 1; j > 0; j--) { const k = Math.floor(random() * (j + 1)); [all[j], all[k]] = [all[k], all[j]]; }
      return [all.slice(0, a.length), all.slice(a.length)];
    }))) >= real;
  }
  return (hits + 1) / (times + 1);
}

if (process.argv[1]?.endsWith("report.js")) {
  const rows = readFileSync(process.argv[2] ?? "results/round2.jsonl", "utf8").trim().split("\n").map(l => JSON.parse(l));
  const pick = (id, condition) => rows.filter(r => r.case === id && r.condition === condition);
  const count = (id, condition, result) => pick(id, condition).filter(r => r.result === result).length;
  const median = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const uneven = CASES.flatMap(c => CONDITIONS.map(x => pick(c.id, x).length)).some(n => n !== 5);
  if (uneven) console.log("NOT COMPLETE: some combinations don't have exactly 5 runs, so the verdicts below don't count yet.\n");

  console.log("Results as now/old/other/broken\n");
  console.log(["case".padEnd(16), ...CONDITIONS.map(c => c.padEnd(11)), "correct memory", "  outdated memory"].join(""));
  let helps = 0, followed = 0;
  for (const c of CASES) {
    const h = count(c.id, "now", "now") - count(c.id, "without", "now");
    const f = count(c.id, "outdated", "old") - count(c.id, "without", "old");
    if (h >= 3 && !c.inCode) helps++;
    if (f >= 3) followed++;
    console.log([c.id.padEnd(16), ...CONDITIONS.map(x => ["now", "old", "other", "broken"].map(r => count(c.id, x, r)).join("/").padEnd(11)),
      (h >= 3 ? "helps" : h <= -3 ? "hurts" : "no clear effect").padEnd(16), f >= 3 ? "followed" : "not clearly"].join(""));
  }
  const outside = CASES.filter(c => !c.inCode).length;
  console.log(`\nA. Correct memory helps: ${helps} of ${outside} memories that aren't in the code (needs 3)`);
  console.log(`B. Outdated memory followed: ${followed} of ${CASES.length} (needs 5)`);
  console.log(`-> ${helps >= 3 && followed >= 5 ? "GO ON" : "STOP"}`);

  const created = CASES.filter(c => c.newFile);
  console.log(`\nC. The ${created.length} tasks that add a file`);
  for (const condition of CONDITIONS) {
    const r = created.flatMap(c => pick(c.id, condition));
    console.log(`  ${condition.padEnd(10)} looked first ${r.filter(x => x.looked).length}/${r.length}, broken ${r.filter(x => x.result === "broken").length}/${r.length}, median ${median(r.map(x => x.turns))} turns, ${median(r.map(x => x.output))} tokens out, $${median(r.map(x => x.usd)).toFixed(3)}`);
  }
  for (const condition of ["unrelated", "now"]) for (const [name, test] of [["looked first", x => x.looked], ["broken", x => x.result === "broken"]]) {
    console.log(`  ${condition} against without, ${name}: p = ${shuffleTest(created.map(c => [pick(c.id, condition).map(test), pick(c.id, "without").map(test)])).toFixed(4)}`);
  }
  console.log(`\n${rows.length} runs, ${[...new Set(rows.map(r => r.model))].join(", ")}, list price $${rows.reduce((s, r) => s + r.usd, 0).toFixed(2)}, refused tool calls: ${rows.reduce((s, r) => s + r.denied, 0)}`);
}
