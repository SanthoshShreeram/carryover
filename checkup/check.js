// Puts it together: memories, simple checks, the AI's labels, and the proof check.
import path from "node:path";
import { loadMemories } from "./memories.js";
import { missingReferences, projectFiles, proofLine } from "./code.js";
import { askClaude, LABELS, prompt } from "./ai.js";

export async function checkup(project, { memory = [], ai = true, model, ask = askClaude } = {}) {
  project = path.resolve(project);
  const { files: memoryFiles, memories } = loadMemories(project, memory);
  const files = projectFiles(project, memoryFiles);
  const hints = Object.fromEntries(memories.map(m => [m.id, missingReferences(m, files, project)]));
  if (!memories.length) return { project, memoryFiles, memories: [], usage: null };

  let answers = [], usage = null;
  if (ai) ({ results: answers, usage } = await ask(prompt(project, memories, hints, memoryFiles), project, { model }));

  const out = memories.map(m => {
    const missing = hints[m.id];
    const a = answers.find(x => x.id === m.id);
    if (!ai) return { ...m, label: missing.length ? "check" : "not checked", reason: missing.length ? "Names something the project doesn't have." : "", missing };
    if (!a || !LABELS.includes(a.label)) return { ...m, label: "ask", reason: "The AI gave no answer for this one.", missing };
    const r = { ...m, label: a.label, reason: a.reason, missing };
    if (a.label === "outdated" || a.label === "optional") {
      const line = proofLine(a, files, project, memoryFiles);
      if (line) r.proof = { file: path.normalize(a.file).replace(/^\.\//, ""), line, quote: a.quote.trim() };
      else Object.assign(r, { label: "ask", reason: `The AI said "${a.label}" (${a.reason.replace(/\.$/, "")}), but its proof isn't in the code, so this needs you.` });
    }
    return r;
  });
  return { project, memoryFiles, memories: out, usage };
}
