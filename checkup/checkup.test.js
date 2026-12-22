import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { splitMemories } from "./memories.js";
import { missingReferences, projectFiles, proofLine, references } from "./code.js";
import { checkup } from "./check.js";

test("memories are split by bullet and paragraph, without headings, comments or front matter", () => {
  const text = "---\nname: x\n---\n# Notes\n\n<!-- generated\nby a tool -->\n- Use pnpm, not npm, in this repo.\n- Dates are shown as\n  21-Dec-2026 everywhere.\n\nThe API lives in src/api.\n```\nnpm run dev\n```\n## Later\n1. Ship the beta first, then the docs.";
  assert.deepEqual(splitMemories(text, "f").map(m => [m.line, m.text]), [
    [8, "Use pnpm, not npm, in this repo."],
    [9, "Dates are shown as 21-Dec-2026 everywhere."],
    [12, "The API lives in src/api.\n```\nnpm run dev\n```"],
    [17, "Ship the beta first, then the docs."],
  ]);
});

test("long notes are cut between sentences, never inside Next.js or 3.5-flash", () => {
  const long = Array.from({ length: 12 }, (_, i) => `Fact ${i} is about Next.js and gemini-3.5-flash on example.com today.`).join(" ");
  const parts = splitMemories(long, "f").map(m => m.text);
  assert.ok(parts.length > 1);
  assert.equal(parts.join(" "), long);
  assert.ok(parts.every(p => p.startsWith("Fact ")));
});

test("references: files, functions, scripts and settings, but not prose or web addresses", () => {
  const refs = references("Save with insertRecord() from src/db/records.js, run `npm run seed`, set GEMINI_MODEL. Code/Codex and opens/skips, cash/bank, see paperless.example.com/upload, ~/Downloads/x.pdf, the `src/lib/` folder, Next.js, 24/7.");
  assert.deepEqual(refs, [
    { kind: "file", name: "src/db/records.js" }, { kind: "file", name: "src/lib/" },
    { kind: "function", name: "insertRecord" }, { kind: "script", name: "seed" }, { kind: "setting", name: "GEMINI_MODEL" },
  ]);
});

function fixture(files) {
  const dir = mkdtempSync(path.join(tmpdir(), "checkup-test-"));
  for (const [name, text] of Object.entries(files)) { mkdirSync(path.dirname(path.join(dir, name)), { recursive: true }); writeFileSync(path.join(dir, name), text); }
  return dir;
}

test("missing references and proof are checked against the real files", () => {
  const dir = fixture({ "package.json": '{"scripts":{"seed":"node seed.js"}}', "src/db/records.js": "export function insertRecord(type, row) {\n  return row;\n}\n", ".env": "SECRET_KEY=abc", "CLAUDE.md": "Use saveRecord()." });
  try {
    const files = projectFiles(dir, [path.join(dir, "CLAUDE.md")]);
    assert.deepEqual(files.map(f => f.rel).sort(), ["package.json", "src/db/records.js"]); // no secrets, no memory files
    const names = text => missingReferences({ text }, files, dir).map(r => r.name);
    assert.deepEqual(names("Use insertRecord() from records.js and npm run seed."), []);
    assert.deepEqual(names("Use saveRecord() from src/store.js, npm run seed-data, SECRET_KEY."), ["src/store.js", "saveRecord", "seed-data", "SECRET_KEY"]);
    assert.equal(proofLine({ file: "src/db/records.js", quote: "export function   insertRecord(type, row) {" }, files), 1);
    assert.equal(proofLine({ file: "./src/db/records.js", quote: "return row;" }, files), 2);
    assert.equal(proofLine({ file: "src/db/records.js", quote: "return rows;" }, files), 0);
    assert.equal(proofLine({ file: "CLAUDE.md", quote: "Use saveRecord()" }, files), 0);
    assert.equal(proofLine({ file: "../../etc/passwd", quote: "root" }, files), 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("a label without real proof becomes 'ask', and missing answers too", async () => {
  const dir = fixture({ "src/a.js": "export const RATE = 18;\n", "CLAUDE.md": "- The rate is 12 percent, from RATE.\n- The rate is 18 percent.\n- Release on Fridays only.\n- Logos belong to the designer." });
  try {
    const fake = async () => ({ usage: null, results: [
      { id: "M1", label: "outdated", reason: "It is 18 now.", file: "src/a.js", quote: "export const RATE = 18;" },
      { id: "M2", label: "optional", reason: "Shown in code.", file: "src/a.js", quote: "RATE = 12" },
      { id: "M3", label: "keep", reason: "A rule." },
    ] });
    const { memories } = await checkup(dir, { ask: fake });
    assert.deepEqual(memories.map(m => [m.label, m.proof?.line ?? null]), [["outdated", 1], ["ask", null], ["keep", null], ["ask", null]]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("accuracy cases: every memory has a right answer, and the scoring counts as written", async () => {
  const { PROJECTS } = await import("../accuracy/cases.js");
  const { score } = await import("../accuracy/run.js");
  const all = PROJECTS.flatMap(p => p.memories);
  assert.equal(all.length, 20);
  assert.equal(all.filter(([, e]) => e[0] === "outdated").length, 7);
  assert.ok(all.every(([, e]) => e.length && e.every(l => ["keep", "optional", "outdated", "ask"].includes(l))));
  const s = score([{ expected: ["keep"], label: "outdated" }, { expected: ["outdated"], label: "outdated" }, { expected: ["ask", "keep"], label: "keep" }]);
  assert.deepEqual(s, { goodCalledOutdated: 1, good: 2, outdatedFound: 1, outdated: 1, right: 2, all: 3 });
});

test("proof may come from an installed package, never from a memory file or a secret", () => {
  const dir = fixture({ "node_modules/next/dist/x.js": "export const agentRules = true;\n", "node_modules/.env": "KEY=1\n", "AGENTS.md": "Read the docs.\n" });
  try {
    const mem = [path.join(dir, "AGENTS.md")];
    assert.equal(proofLine({ file: "node_modules/next/dist/x.js", quote: "agentRules = true" }, [], dir, mem), 1);
    assert.equal(proofLine({ file: "node_modules/.env", quote: "KEY=1" }, [], dir, mem), 0);
    assert.equal(proofLine({ file: "AGENTS.md", quote: "Read the docs." }, [], dir, mem), 0);
    assert.equal(proofLine({ file: "../outside.js", quote: "x" }, [], dir, mem), 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("hard accuracy cases are well formed", async () => {
  const { PROJECTS } = await import("../accuracy/cases-hard.js");
  const all = PROJECTS.flatMap(p => p.memories);
  assert.equal(all.length, 20);
  assert.equal(all.filter(([, e]) => e[0] === "outdated").length, 10);
  assert.ok(all.every(([, e]) => e.every(l => ["keep", "optional", "outdated", "ask"].includes(l))));
  for (const p of PROJECTS) for (const f of Object.keys(p.files)) if (f.endsWith(".json")) JSON.parse(p.files[f]);
});
