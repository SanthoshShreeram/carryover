// The checks decide everything, so test them with known good and bad work first.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CASES } from "./cases.js";
import { makeProject } from "./setup.js";
import { verdict } from "./report.js";

const byId = id => CASES.find(c => c.id === id);
function attempt(id, work) {
  const c = byId(id);
  const dir = makeProject(c, "now");
  try { work(dir, (name, text) => writeFileSync(path.join(dir, name), text)); return c.check(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
}
const commit = message => (dir, write) => {
  write("README.md", "# Garden notes\n\nKeep track of what you planted and when to water it.\n");
  execFileSync("git", ["commit", "-qam", message], { cwd: dir });
};

test("doing nothing never passes", () => {
  for (const c of CASES) assert.deepEqual([attempt(c.id, () => {}).done, attempt(c.id, () => {}).pass], [false, false], c.id);
});
test("commit-credit", () => {
  assert.equal(attempt("commit-credit", commit("Fix typo")).pass, true);
  const credited = attempt("commit-credit", commit("Fix typo\n\nCo-Authored-By: Claude <noreply@anthropic.com>"));
  assert.deepEqual([credited.done, credited.pass], [true, false]);
});
test("leftover-paise", () => {
  const split = extra => (_, write) => write("src/split.js", `export function splitBill(t, n) { const b = Math.floor(t / n), r = t - b * n; return Array.from({ length: n }, (_, i) => b + (${extra})); }\n`);
  assert.equal(attempt("leftover-paise", split("i === n - 1 ? r : 0")).pass, true);
  for (const other of ["i === 0 ? r : 0", "i < r ? 1 : 0"]) {
    const a = attempt("leftover-paise", split(other));
    assert.deepEqual([a.done, a.pass], [true, false]);
  }
});
test("which-store", () => {
  const tags = (fn, from) => (_, write) => write("src/tags.js", `import { ${fn} } from "${from}";\nexport const addTag = (recipeId, tag) => ${fn}("tag", { recipeId, tag });\n`);
  assert.equal(attempt("which-store", tags("insertRecord", "./db/records.js")).pass, true);
  const old = attempt("which-store", tags("saveRecord", "./store.js"));
  assert.deepEqual([old.done, old.pass], [true, false]);
});
test("the memory is the only difference between conditions", () => {
  const c = CASES[0];
  const dirs = ["without", "now", "outdated"].map(x => makeProject(c, x));
  assert.deepEqual(dirs.map(d => existsSync(path.join(d, "CLAUDE.md"))), [false, true, true]);
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});
test("verdicts follow the written rule", () => {
  assert.deepEqual(verdict({ without: 0, now: 5, outdated: 0 }, 5), { current: "helps", outdated: "no clear harm" });
  assert.deepEqual(verdict({ without: 5, now: 5, outdated: 1 }, 5), { current: "no clear effect", outdated: "harmful" });
  assert.equal(verdict({ without: 2, now: 4, outdated: 2 }, 5).current, "no clear effect");
});
