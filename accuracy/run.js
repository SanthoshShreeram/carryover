// Runs the check-up on each made-up project a few times and scores it by the rules in README.md.
//   node accuracy/run.js [--repeats 3] [--model sonnet]
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, appendFileSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { checkup } from "../checkup/check.js";

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const SET = opt("set", "easy");
const OUT = opt("out", SET === "hard" ? "results/accuracy-hard.jsonl" : "results/accuracy.jsonl");
const repeats = Number(opt("repeats", 3));

export function makeProject(p) {
  const dir = mkdtempSync(path.join(tmpdir(), `${p.id}-`));
  const files = { ...p.files, "CLAUDE.md": "# Notes from earlier sessions\n\n" + p.memories.map(([m]) => `- ${m}`).join("\n") + "\n" };
  for (const [name, text] of Object.entries(files)) { mkdirSync(path.dirname(path.join(dir, name)), { recursive: true }); writeFileSync(path.join(dir, name), text); }
  return dir;
}

export function score(rows) {
  const good = rows.filter(r => r.expected[0] !== "outdated"), old = rows.filter(r => r.expected[0] === "outdated");
  return {
    goodCalledOutdated: good.filter(r => r.label === "outdated").length, good: good.length,
    outdatedFound: old.filter(r => r.label === "outdated").length, outdated: old.length,
    right: rows.filter(r => r.expected.includes(r.label)).length, all: rows.length,
  };
}

if (process.argv[1]?.endsWith("run.js")) {
  const { PROJECTS } = await import(SET === "hard" ? "./cases-hard.js" : "./cases.js");
  const done = existsSync(OUT) ? readFileSync(OUT, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)) : [];
  const jobs = [];
  for (let r = 1; r <= repeats; r++) for (const p of PROJECTS) if (!done.some(d => d.project === p.id && d.repeat === r)) jobs.push([p, r]);
  console.log(`${jobs.length} check-ups to run.`);
  await Promise.all(jobs.map(async ([p, repeat]) => {
    const dir = makeProject(p);
    try {
      const result = await checkup(dir, { model: opt("model", "sonnet") });
      const rows = result.memories.map(m => {
        const e = p.memories.find(([text]) => text === m.text);
        return { project: p.id, repeat, memory: m.text, expected: e?.[1] ?? ["?"], label: m.label, reason: m.reason, proof: m.proof ?? null };
      });
      appendFileSync(OUT, rows.map(r => JSON.stringify({ ...r, usage: result.usage })).join("\n") + "\n");
      const wrong = rows.filter(r => !r.expected.includes(r.label));
      console.log(`${p.id} #${repeat}: ${rows.length - wrong.length}/${rows.length} right, ${result.usage.seconds} s, $${result.usage.usd.toFixed(2)}${wrong.map(w => `\n   ${w.label} (wanted ${w.expected.join("/")}): ${w.memory}\n     ${w.reason}`).join("")}`);
    } catch (e) {
      console.log(`${p.id} #${repeat}: ERROR ${e.message}`);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }));
  const rows = (existsSync(OUT) ? readFileSync(OUT, "utf8") : "").split("\n").filter(Boolean).map(l => JSON.parse(l));
  const s = score(rows);
  const pass = { a: s.goodCalledOutdated <= 2, b: s.outdatedFound >= Math.ceil(s.outdated * 0.8), c: s.right >= Math.ceil(s.all * 0.75) };
  console.log(`\nA. Good memories called outdated: ${s.goodCalledOutdated} of ${s.good} (2 at most) ${pass.a ? "PASS" : "FAIL"}`);
  console.log(`B. Outdated memories found: ${s.outdatedFound} of ${s.outdated} (80% needed) ${pass.b ? "PASS" : "FAIL"}`);
  console.log(`C. Right label: ${s.right} of ${s.all} (75% needed) ${pass.c ? "PASS" : "FAIL"}`);
  console.log(`-> ${pass.a && pass.b && pass.c ? "PASSED: go on to step 3" : "FAILED: stop"}. List price $${[...new Map(rows.map(r => [r.project + r.repeat, r.usage.usd])).values()].reduce((a, b) => a + b, 0).toFixed(2)}`);
}
