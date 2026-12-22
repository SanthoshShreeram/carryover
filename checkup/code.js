// The project's own text files, and the simple checks that need no AI.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const SKIP_DIRS = new Set(["node_modules", ".git", ".next", "dist", "build", "out", "coverage", ".venv", "venv", "__pycache__", ".vercel", ".turbo"]);
const TEXT = /\.(js|mjs|cjs|jsx|ts|tsx|py|rb|go|rs|java|kt|swift|php|cs|json|ya?ml|toml|ini|cfg|sql|prisma|css|scss|html|md|txt|sh|csv|example|sample|env\.example)$|^(Dockerfile|Makefile|\.env\.example|\.gitignore)$/i;

// Every text file under the project, except the memory files themselves and secrets.
export function projectFiles(project, memoryFiles = []) {
  const skip = new Set(memoryFiles.map(f => path.resolve(f)));
  const out = [];
  (function walk(dir) {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      let s;
      try { s = statSync(full); } catch { continue; }
      if (s.isDirectory()) { if (!SKIP_DIRS.has(name)) walk(full); continue; }
      if (skip.has(full) || s.size > 1_000_000 || !TEXT.test(name) || /^\.env(\.|$)(?!example)/.test(name)) continue;
      out.push({ rel: path.relative(project, full), text: readFileSync(full, "utf8") });
    }
  })(path.resolve(project));
  return out;
}

const EXT = "js|mjs|cjs|jsx|ts|tsx|py|rb|go|rs|json|ya?ml|toml|sql|prisma|css|html|md|csv|sh|txt";
// Things a memory names that can be looked up: files, functions, npm scripts, settings.
export function references(text) {
  const refs = [];
  const add = (kind, name) => { if (!refs.some(r => r.kind === kind && r.name === name)) refs.push({ kind, name }); };
  const quoted = new Set([...text.matchAll(/`([^`\n]+)`/g)].map(m => m[1].trim()));
  const PATH = new RegExp(`(?<![\\w/.:~@-])(?:\\.{1,2}/)?(?:[\\w@-][\\w@.-]*/)+(?:[\\w@.-]*\\.(?:${EXT})\\b)?|(?<![\\w/.:~@-])[a-z_][\\w-]*\\.(?:${EXT})\\b`, "g");
  for (const [m] of text.matchAll(PATH)) {
    const first = m.split("/")[0];
    const isFile = new RegExp(`\\.(?:${EXT})$`).test(m);
    if (/\.(com|org|net|io|ai|dev|app|in|co|uk)$/i.test(first)) continue; // a web address
    // A folder counts only when written as code (`src/db/`) or as ./something: in plain
    // writing, "and/or" and "cash/bank" aren't folders.
    if (!isFile && !m.startsWith(".") && !quoted.has(m) && !quoted.has(m.replace(/\/$/, ""))) continue;
    if (!/[a-z]/i.test(m) || m.split("/").some(s => /^\d+$/.test(s))) continue;
    add("file", m.replace(/^\.\//, ""));
  }
  for (const [, name] of text.matchAll(/\b([A-Za-z_$][\w$]*)\(\)/g)) add("function", name);
  for (const [, name] of text.matchAll(/\bnpm run ([\w:.-]*\w)/g)) add("script", name);
  for (const [name] of text.matchAll(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g)) add("setting", name);
  return refs;
}

export function findReference(ref, files, project) {
  const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  switch (ref.kind) {
    case "file": {
      const want = ref.name.replace(/\/$/, "");
      if (existsSync(path.join(project, want))) return true;
      return files.some(f => f.rel === want || f.rel.endsWith("/" + want) || f.rel.startsWith(want + "/") || f.rel.includes("/" + want + "/"));
    }
    case "function": return files.some(f => new RegExp(`\\b${escape(ref.name)}\\b`).test(f.text));
    case "setting": return files.some(f => f.text.includes(ref.name));
    case "script": {
      const pkg = files.find(f => f.rel === "package.json");
      try { return ref.name in (JSON.parse(pkg?.text ?? "{}").scripts ?? {}); } catch { return false; }
    }
  }
  return true;
}

// The names in a memory that can't be found anywhere in the project.
export function missingReferences(memory, files, project) {
  return references(memory.text).filter(r => !findReference(r, files, project));
}

// The AI's proof must really be in that file. Returns the line it is on, or 0.
export function proofLine(proof, files, project, memoryFiles = []) {
  if (!proof?.file || !proof?.quote) return 0;
  const norm = s => s.replace(/\s+/g, " ").trim();
  const quote = norm(proof.quote);
  if (quote.length < 4) return 0;
  const rel = path.normalize(proof.file).replace(/^\.\//, "");
  let file = files.find(f => f.rel === rel);
  // Files the walk skips, such as an installed package's own code, can still be proof,
  // but never a memory file, a secret, or anything outside the project.
  if (!file && project && !rel.startsWith("..") && !path.isAbsolute(rel) && !/(^|\/)\.env(\.|$)(?!example)/.test(rel)
      && !memoryFiles.some(m => path.resolve(m) === path.resolve(project, rel)) && /(^|\/)node_modules\//.test(rel)) {
    try { file = { rel, text: readFileSync(path.join(project, rel), "utf8") }; } catch { return 0; }
  }
  if (!file) return 0;
  const lines = file.text.split("\n");
  const at = lines.findIndex(l => norm(l).includes(quote));
  if (at >= 0) return at + 1;
  // A quote over several lines.
  for (let i = 0; i < lines.length; i++) if (norm(lines.slice(i, i + 6).join(" ")).includes(quote)) return i + 1;
  return 0;
}
