// The report in the terminal.
import { homedir } from "node:os";
import path from "node:path";

const TITLES = {
  outdated: "OUTDATED: the code disagrees. Fix or remove these",
  ask: "ASK ME: only you know if these are still true",
  keep: "KEEP: the code doesn't show these",
  optional: "OPTIONAL: the code already shows these",
  check: "CHECK: these name something the project doesn't have",
  "not checked": "NOT CHECKED",
};
const short = (s, n = 220) => (s = s.replace(/\s+/g, " ").trim()).length > n ? s.slice(0, n - 1) + "…" : s;

export function report({ project, memoryFiles, memories, usage }) {
  const lines = [`Memory check-up for ${project}`];
  if (!memoryFiles.length) return lines.concat("No memory files found (CLAUDE.md, AGENTS.md or Claude Code's memory folder).").join("\n");
  lines.push(`Read ${memories.length} memories from ${memoryFiles.length} file${memoryFiles.length === 1 ? "" : "s"}.`);
  // Inside the project: its own path. Elsewhere: from the home folder.
  const where = m => `${m.file.startsWith(project + path.sep) ? path.relative(project, m.file) : m.file.replace(homedir(), "~")}:${m.line}`;
  for (const label of Object.keys(TITLES)) {
    const list = memories.filter(m => m.label === label);
    if (!list.length) continue;
    lines.push("", `${TITLES[label]} (${list.length})`);
    for (const m of list) {
      lines.push(`  • ${short(m.text)}`, `    ${where(m)}`);
      if (m.reason) lines.push(`    Why: ${short(m.reason, 300)}`);
      if (m.proof) lines.push(`    Proof: ${m.proof.file}:${m.proof.line}  "${short(m.proof.quote, 160)}"`);
      if (m.missing?.length) lines.push(`    Not found in the project: ${m.missing.map(r => r.name).join(", ")}`);
    }
  }
  const count = l => memories.filter(m => m.label === l).length;
  lines.push("", `${count("keep")} keep, ${count("optional")} optional, ${count("outdated")} outdated, ${count("ask")} ask me.`);
  if (usage) lines.push(`Checked by ${usage.model} in ${usage.seconds} s, ${usage.turns} steps, $${(usage.usd ?? 0).toFixed(2)} at list price. Nothing was changed.`);
  return lines.join("\n");
}
