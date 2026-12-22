// Finds an AI's memories for a project and splits them into single memories.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const PROJECT_FILES = ["CLAUDE.md", "CLAUDE.local.md", ".claude/CLAUDE.md", "AGENTS.md"];

// Claude Code keeps its own notes per folder, named after the folder's path.
export const autoMemoryDir = project =>
  path.join(process.env.CLAUDE_CONFIG_DIR || path.join(homedir(), ".claude"), "projects", path.resolve(project).replace(/[^A-Za-z0-9-]/g, "-"), "memory");

const markdownIn = dir => readdirSync(dir).filter(f => f.endsWith(".md") && f !== "MEMORY.md").sort().map(f => path.join(dir, f));

export function memoryFiles(project, extra = []) {
  const files = PROJECT_FILES.map(f => path.join(project, f)).filter(f => existsSync(f));
  const auto = autoMemoryDir(project);
  if (existsSync(auto)) files.push(...markdownIn(auto));
  for (const p of extra) files.push(...(statSync(p).isDirectory() ? markdownIn(p) : [path.resolve(p)]));
  return [...new Set(files)];
}

// Very long paragraphs hold many facts: cut them into pieces of a few sentences.
function pieces(text, max = 500) {
  if (text.length <= max) return [text];
  const out = [];
  let current = "";
  for (const sentence of text.split(/(?<=[.!?])\s+(?=["“(\[A-Z0-9*])/)) {
    if (current && (current + " " + sentence).length > max) { out.push(current.trim()); current = ""; }
    current += (current ? " " : "") + sentence;
  }
  if (current.trim()) out.push(current.trim());
  return out;
}

// One memory per bullet or paragraph. Headings, comments and front matter aren't memories,
// and code blocks stay with the memory before them.
export function splitMemories(text, file) {
  const lines = text.split("\n");
  let i = 0;
  if (lines[0]?.trim() === "---") { i = lines.indexOf("---", 1) + 1 || 0; }
  const items = [];
  let current = null, fence = false, comment = false;
  const close = () => { if (current) items.push(current); current = null; };
  for (; i < lines.length; i++) {
    const line = lines[i], t = line.trim();
    if (comment) { if (t.includes("-->")) comment = false; continue; }
    if (t.startsWith("<!--")) { if (!t.includes("-->")) comment = true; continue; }
    if (t.startsWith("```")) { fence = !fence; if (current) current.text += "\n" + line; continue; }
    if (fence) { if (current) current.text += "\n" + line; continue; }
    if (!t || /^#{1,6}\s/.test(t) || /^[-*_]{3,}$/.test(t)) { close(); continue; }
    const bullet = /^\s*(?:[-*+]|\d+[.)])\s+/.test(line);
    if (bullet || !current) { close(); current = { line: i + 1, text: t.replace(/^(?:[-*+]|\d+[.)])\s+/, "") }; }
    else current.text += " " + t;
  }
  close();
  return items.flatMap(m => pieces(m.text).map(text => ({ file, line: m.line, text }))).filter(m => m.text.replace(/[^A-Za-z]/g, "").length >= 12);
}

export function loadMemories(project, extra = []) {
  const files = memoryFiles(project, extra);
  const memories = files.flatMap(f => splitMemories(readFileSync(f, "utf8"), f)).map((m, n) => ({ id: `M${n + 1}`, ...m }));
  return { files, memories };
}
