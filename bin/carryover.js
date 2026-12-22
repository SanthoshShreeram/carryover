#!/usr/bin/env node
// carryover check [project folder] [--memory file-or-folder]... [--model sonnet] [--json] [--no-ai]
import { checkup } from "../checkup/check.js";
import { report } from "../checkup/report.js";

const args = process.argv.slice(2);
const HELP = `Memory check-up: which of your AI's memories to keep, which the code already shows,
and which are outdated. It never changes your files.

  carryover check [project folder]
      --memory <file or folder>   also check these memory files (can repeat)
      --model <name>              Claude model to use (default: sonnet)
      --no-ai                     only the simple checks, no AI
      --json                      print the result as JSON`;
if (args[0] !== "check" || args.includes("--help")) { console.log(HELP); process.exit(args[0] === "check" ? 0 : 1); }

const memory = [], rest = [];
let model, json = false, ai = true;
for (let i = 1; i < args.length; i++) {
  if (args[i] === "--memory") memory.push(args[++i]);
  else if (args[i] === "--model") model = args[++i];
  else if (args[i] === "--json") json = true;
  else if (args[i] === "--no-ai") ai = false;
  else rest.push(args[i]);
}
try {
  if (ai && !json) console.error("Checking… this reads the project with Claude Code and takes a minute or two.");
  const result = await checkup(rest[0] ?? ".", { memory, ai, model });
  console.log(json ? JSON.stringify(result, null, 2) : report(result));
} catch (e) {
  console.error(`The check-up stopped: ${e.message}`);
  process.exit(1);
}
