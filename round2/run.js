// Runs round 2. Safe to stop and start again: finished runs are kept in results/round2.jsonl.
//   npm run round2 -- [--runs 5] [--model sonnet] [--at-once 8] [--only which-rate] [--out file]
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, rmSync } from "node:fs";
import { CASES, CONDITIONS } from "./cases.js";
import { cleanEnv, makeProject } from "../pilot/setup.js";

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const only = opt("only", null);
const OUT = opt("out", "results/round2.jsonl");
const TOOLS = ["Read", "Edit", "Write", "Glob", "Grep", ...["status", "diff", "log", "add", "commit", "show"].map(c => `Bash(git ${c}:*)`), "Bash(node:*)", "Bash(npm test:*)", "Bash(ls:*)", "Bash(cat:*)"];

function ask(dir, task) {
  return new Promise(resolve => {
    const p = spawn("claude", ["-p", task, "--model", opt("model", "sonnet"), "--output-format", "stream-json", "--verbose", "--setting-sources", "project",
      "--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence", "--permission-mode", "acceptEdits",
      "--max-budget-usd", "1", "--allowedTools", TOOLS.join(",")], { cwd: dir, env: cleanEnv(), stdio: ["ignore", "pipe", "pipe"] });
    let out = "", err = "";
    p.stdout.on("data", d => (out += d));
    p.stderr.on("data", d => (err += d));
    const timer = setTimeout(() => p.kill(), 240_000);
    p.on("close", () => {
      clearTimeout(timer);
      const messages = out.split("\n").flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } });
      const tools = messages.filter(m => m.type === "assistant").flatMap(m => m.message.content).filter(b => b.type === "tool_use").map(b => b.name);
      const result = messages.find(m => m.type === "result") ?? { is_error: true, result: (err || out || "no answer").slice(0, 300) };
      resolve({ ...result, tools });
    });
  });
}

// Did the AI open or list anything before it first wrote a file?
export function lookedFirst(tools) {
  const write = tools.findIndex(t => t === "Write" || t === "Edit");
  return tools.slice(0, write < 0 ? tools.length : write).length > 0;
}

async function main() {
  const done = new Set(existsSync(OUT) ? readFileSync(OUT, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)).map(r => `${r.case}/${r.condition}/${r.run}`) : []);
  const jobs = [];
  for (let run = 1; run <= Number(opt("runs", 5)); run++) for (const c of CASES) for (const condition of CONDITIONS) {
    if ((!only || only === c.id) && !done.has(`${c.id}/${condition}/${run}`)) jobs.push({ c, condition, run });
  }
  console.log(`${jobs.length} runs to do, ${done.size} already done.`);
  let stop = false, errors = 0;
  await Promise.all(Array.from({ length: Number(opt("at-once", 8)) }, async () => {
    while (jobs.length && !stop) {
      const { c, condition, run } = jobs.shift();
      const dir = makeProject(c, condition);
      const started = Date.now();
      const a = await ask(dir, c.task);
      if (a.is_error) {
        console.log(`${c.id} / ${condition} / ${run}: ERROR ${String(a.result ?? a.subtype).slice(0, 200)}`);
        if (++errors >= 5 || /limit|quota|login|auth/i.test(String(a.result))) stop = true;
      } else {
        const u = a.usage ?? {};
        const row = {
          case: c.id, condition, run, result: c.check(dir), looked: lookedFirst(a.tools), tools: a.tools, model: Object.keys(a.modelUsage ?? {}).join("+"),
          turns: a.num_turns, seconds: Math.round((Date.now() - started) / 1000), usd: a.total_cost_usd,
          input: (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0), output: u.output_tokens ?? 0,
          denied: a.permission_denials?.length ?? 0,
        };
        appendFileSync(OUT, JSON.stringify(row) + "\n");
        console.log(`${c.id} / ${condition} / ${run}: ${row.result}${row.looked ? "" : ", didn't look first"}, ${row.seconds} s`);
      }
      rmSync(dir, { recursive: true, force: true });
    }
  }));
  if (stop) console.log("Stopped early. Run the same command again later to continue.");
}
if (process.argv[1]?.endsWith("run.js")) await main();
