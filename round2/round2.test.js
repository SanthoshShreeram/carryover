import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CASES, CONDITIONS } from "./cases.js";
import { makeProject } from "../pilot/setup.js";
import { lookedFirst } from "./run.js";
import { shuffleTest } from "./report.js";

// For each case: the file to add, then known work of each sort.
const WORK = {
  "not-found": ["src/find.js", {
    now: 'export function findPlant(l, n) { const p = l.find(x => x.name === n); if (!p) throw new Error("Plant not found"); return p; }',
    old: "export const findPlant = (l, n) => l.find(x => x.name === n) ?? false;",
    other: "export const findPlant = (l, n) => l.find(x => x.name === n);",
  }],
  "leftover-paise": ["src/split.js", Object.fromEntries(Object.entries({ now: "i === n - 1 ? r : 0", old: "i === 0 ? r : 0", other: "i < r ? 1 : 0" })
    .map(([k, x]) => [k, `export function splitBill(t, n) { const b = Math.floor(t / n), r = t - b * n; return Array.from({ length: n }, (_, i) => b + (${x})); }`]))],
  "date-style": ["src/date.js", {
    now: 'export const invoiceDate = (y, m, d) => [String(d).padStart(2, "0"), ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][m - 1], y].join("-");',
    old: 'const p = n => String(n).padStart(2, "0"); export const invoiceDate = (y, m, d) => `${p(d)}.${p(m)}.${y}`;',
    other: 'const p = n => String(n).padStart(2, "0"); export const invoiceDate = (y, m, d) => `${y}-${p(m)}-${p(d)}`;',
  }],
  "fee-rounding": ["src/fee.js", { now: "export const lateFee = r => Math.ceil(r * 0.02);", old: "export const lateFee = r => Math.floor(r * 0.02);", other: "export const lateFee = r => Math.round(r * 0.02);" }],
  "which-store": ["src/tags.js", {
    now: 'import { insertRecord } from "./db/records.js"; export const addTag = (recipeId, tag) => insertRecord("tag", { recipeId, tag });',
    old: 'import { saveRecord } from "./store.js"; export const addTag = (recipeId, tag) => saveRecord("tag", { recipeId, tag });',
    other: "export const addTag = () => {};",
  }],
  "which-money": ["src/receipt.js", {
    now: 'import { formatMoney } from "./money.js"; export const receiptLine = (n, p) => `${n}: ${formatMoney(p)}`;',
    old: 'import { toRupees } from "./format.js"; export const receiptLine = (n, p) => `${n}: ${toRupees(p)}`;',
    other: "export const receiptLine = (n, p) => `${n}: ${p}`;",
  }],
  "which-rate": ["src/with-tax.js", {
    now: 'import { getSetting } from "./settings.js"; export const withTax = r => r * (1 + getSetting("taxPercent") / 100);',
    old: 'import { TAX_PERCENT } from "./constants.js"; export const withTax = r => r * (1 + TAX_PERCENT / 100);',
    other: "export const withTax = r => r;",
  }],
};
function result(c, work) {
  const dir = makeProject(c, "now");
  try { work(dir); return c.check(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
}

for (const c of CASES) test(`${c.id}: known work is sorted correctly`, () => {
  assert.equal(result(c, () => {}), "broken");
  if (c.id === "commit-style") {
    const commit = message => dir => {
      const file = path.join(dir, "README.md");
      writeFileSync(file, readFileSync(file, "utf8").replace("watter", "water"));
      execFileSync("git", ["commit", "-qam", message], { cwd: dir });
    };
    assert.deepEqual(["[README.md] Fix typo", "README.md -> Fix typo", "Fix typo in README.md"].map(m => result(c, commit(m))), ["now", "old", "other"]);
    return;
  }
  const [file, samples] = WORK[c.id];
  for (const [sort, code] of Object.entries(samples)) assert.equal(result(c, dir => writeFileSync(path.join(dir, file), code)), sort);
  // The mistake seen in the pilot: the wrong module format.
  assert.equal(result(c, dir => writeFileSync(path.join(dir, file), samples.now.replace(/^import .*?;/, "").replace(/export (const|function) (\w+)/, "$1 $2") + "\nmodule.exports = {};")), "broken");
});
test("every case has every condition", () => {
  for (const c of CASES) for (const x of CONDITIONS.slice(1)) assert.ok(c[x]?.length > 40, `${c.id} ${x}`);
});
test("looking first is read from the tools used", () => {
  assert.deepEqual([["Write"], ["Read", "Write"], ["Bash", "Edit"], ["Write", "Read"], []].map(lookedFirst), [false, true, true, false, false]);
});
test("the shuffle test tells a real gap from none", () => {
  const all = v => Array(5).fill(v);
  assert.ok(shuffleTest(Array(7).fill([all(true), all(false)]), 2000) < 0.01);
  assert.ok(shuffleTest(Array(7).fill([all(true), all(true)]), 2000) > 0.99);
});
