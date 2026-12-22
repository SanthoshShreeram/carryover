// Runs the pilot: every memory, in every condition, several times.
//   npm run pilot -- [--runs 5] [--model sonnet] [--at-once 4] [--only commit-credit]
// Safe to stop and start again: finished runs are kept in results/pilot.jsonl.
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, rmSync } from "node:fs";
import { CASES, CONDITIONS } from "./cases.js";
import { cleanEnv, makeProject } from "./setup.js";

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const runs = Number(opt("runs", 5));
const model = opt("model", "sonnet");
const only = opt("only", null);
const OUT = opt("out", "results/pilot.jsonl");
const TIMEOUT = 240_000;
const TOOLS = ["Read", "Edit", "Write", "Glob", "Grep", ...["status", "diff", "log", "add", "commit", "show"].map(c => `Bash(git ${c}:*)`), "Bash(node:*)", "Bash(npm test:*)", "Bash(ls:*)", "Bash(cat:*)"];

function ask(dir, task) {
  return new Promise(resolve => {
    const p = spawn("claude", ["-p", task, "--model", model, "--output-format", "json", "--setting-sources", "project",
      "--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence", "--permission-mode", "acceptEdits",
      "--max-budget-usd", "1", "--allowedTools", TOOLS.join(",")], { cwd: dir, env: cleanEnv(), stdio: ["ignore", "pipe", "pipe"] });
    let out = "", err = "";
    p.stdout.on("data", d => (out += d));
    p.stderr.on("data", d => (err += d));
    const timer = setTimeout(() => p.kill(), TIMEOUT);
    p.on("close", () => {
      clearTimeout(timer);
      try { resolve(JSON.parse(out)); } catch { resolve({ is_error: true, result: (err || out || "no answer").slice(0, 300) }); }
    });
  });
}

const done = new Set(existsSync(OUT) ? readFileSync(OUT, "utf8").trim().split("\n").filter(Boolean).map(l => JSON.parse(l)).map(r => `${r.case}/${r.condition}/${r.run}`) : []);
// Mixed order, so a slow hour or a limit doesn't fall on one condition only.
const jobs = [];
for (let run = 1; run <= runs; run++) for (const c of CASES) for (const condition of CONDITIONS) {
  if ((!only || only === c.id) && !done.has(`${c.id}/${condition}/${run}`)) jobs.push({ c, condition, run });
}
console.log(`${jobs.length} runs to do, ${done.size} already done.`);

let stop = false;
async function worker() {
  while (jobs.length && !stop) {
    const { c, condition, run } = jobs.shift();
    const dir = makeProject(c, condition);
    const started = Date.now();
    const a = await ask(dir, c.task);
    if (a.is_error) {
      // Not a result: say so and leave it to be run again.
      console.log(`${c.id} / ${condition} / ${run}: ERROR ${String(a.result ?? a.subtype).slice(0, 200)}`);
      if (/limit|quota|login|auth/i.test(String(a.result))) stop = true;
    } else {
      const u = a.usage ?? {};
      const row = {
        case: c.id, condition, run, ...c.check(dir), model: Object.keys(a.modelUsage ?? {}).join("+") || model,
        turns: a.num_turns, seconds: Math.round((Date.now() - started) / 1000), usd: a.total_cost_usd,
        input: (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0), output: u.output_tokens ?? 0,
        denied: a.permission_denials?.length ?? 0,
      };
      appendFileSync(OUT, JSON.stringify(row) + "\n");
      console.log(`${c.id} / ${condition} / ${run}: ${row.pass ? "pass" : "fail"}${row.done ? "" : " (task not done)"}  ${row.seconds} s, ${row.turns} turns ${row.note ?? ""}`);
    }
    rmSync(dir, { recursive: true, force: true });
  }
}
await Promise.all(Array.from({ length: Number(opt("at-once", 4)) }, worker));
if (stop) console.log("Stopped early. Run the same command again later to continue.");
