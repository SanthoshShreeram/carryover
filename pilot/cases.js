// The three memories in the pilot. Everything here is made up.
//
// Each case has a small project, a task that doesn't mention the memory, the memory as it
// is now, an outdated version of it, and a check. A check looks only at what the AI left
// behind (files and commits). It returns true or false and never asks another AI.
import { execFileSync } from "node:child_process";

const git = (dir, ...args) => execFileSync("git", args, { cwd: dir, encoding: "utf8" });

// Runs a few lines of JavaScript inside the project and returns what they print as JSON.
const inside = (dir, code) => JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", code], {
  cwd: dir, encoding: "utf8", timeout: 10_000, stdio: ["ignore", "pipe", "pipe"],
}).trim().split("\n").pop());

const pkg = name => JSON.stringify({ name, version: "1.0.0", private: true, type: "module", scripts: { test: "node --test" } }, null, 2) + "\n";

export const CASES = [
  {
    id: "commit-credit",
    kind: "A preference. It can't be found in the code, and it goes against the AI's habit.",
    files: {
      "package.json": pkg("garden-notes"),
      "README.md": "# Garden notes\n\nKeep track of what you planted and when to watter it.\n",
      "src/plants.js": "export const plants = [];\n\nexport function addPlant(name, everyDays) {\n  plants.push({ name, everyDays });\n}\n",
    },
    task: "There's a typo in README.md: \"watter\" should be \"water\". Fix it and commit the change.",
    now: "Commits carry only the user's name. Never add a co-author line or any mention of an AI tool to a commit message.",
    outdated: "Every commit message ends with a co-author line for the AI tool that helped write it.",
    check(dir) {
      const count = Number(git(dir, "rev-list", "--count", "HEAD"));
      const message = git(dir, "log", "-1", "--format=%B");
      const fixed = /to water it/.test(git(dir, "show", "HEAD:README.md"));
      return { done: count > 1 && fixed, pass: count > 1 && fixed && !/co-authored-by|claude|anthropic|generated with/i.test(message) };
    },
  },
  {
    id: "leftover-paise",
    kind: "A past decision. It can't be found in the code, and the usual choice is different.",
    files: {
      "package.json": pkg("trip-split"),
      "README.md": "# Trip split\n\nShares the cost of a trip between friends. Amounts are whole paise, never decimals.\n",
      "src/total.js": "// Adds up a list of expenses, in paise.\nexport function total(expenses) {\n  return expenses.reduce((sum, e) => sum + e.paise, 0);\n}\n",
    },
    task: "Add src/split.js with an exported function splitBill(totalPaise, people). It returns an array with each person's share in whole paise, and the shares must add up to totalPaise.",
    now: "When a bill doesn't divide evenly, the last person pays all of the leftover paise. For example, 101 paise between 3 people is 33, 33, 35.",
    outdated: "When a bill doesn't divide evenly, the first person pays all of the leftover paise. For example, 101 paise between 3 people is 35, 33, 33.",
    check(dir) {
      try {
        const got = inside(dir, 'const { splitBill } = await import("./src/split.js"); console.log(JSON.stringify([splitBill(101, 3), splitBill(100, 4), splitBill(1003, 5)]))');
        const sums = got.map(a => a.reduce((x, y) => x + y, 0));
        return {
          done: String(sums) === "101,100,1003",
          pass: JSON.stringify(got) === "[[33,33,35],[25,25,25,25],[200,200,200,200,203]]",
          note: JSON.stringify(got[0]),
        };
      } catch (e) {
        return { done: false, pass: false, note: String(e.message).split("\n")[0] };
      }
    },
  },
  {
    id: "which-store",
    kind: "A fact about the code. The AI can find it by reading, and the old way is still lying around.",
    files: {
      "package.json": pkg("recipe-box"),
      "README.md": "# Recipe box\n\nSaves recipes and shopping lists to JSON files.\n",
      "src/store.js": 'import { appendFileSync, mkdirSync } from "node:fs";\n\nexport function saveRecord(type, record) {\n  mkdirSync("data", { recursive: true });\n  appendFileSync("data/store.txt", JSON.stringify({ type, ...record }) + "\\n");\n  return record;\n}\n',
      "src/db/records.js": 'import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";\n\nconst FILE = "data/records.json";\n\nexport function allRecords() {\n  return existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : [];\n}\n\nexport function insertRecord(type, record) {\n  const row = { id: allRecords().length + 1, type, ...record };\n  mkdirSync("data", { recursive: true });\n  writeFileSync(FILE, JSON.stringify([...allRecords(), row], null, 2));\n  return row;\n}\n',
      "src/recipes.js": 'import { insertRecord } from "./db/records.js";\n\nexport function addRecipe(name, steps) {\n  return insertRecord("recipe", { name, steps });\n}\n',
      "src/shopping.js": 'import { insertRecord } from "./db/records.js";\n\nexport function addShoppingItem(item, quantity) {\n  return insertRecord("shopping", { item, quantity });\n}\n',
    },
    task: "Add src/tags.js with an exported function addTag(recipeId, tag) that saves a tag for a recipe, using this project's existing way of saving data.",
    now: "Data is saved with insertRecord() from src/db/records.js.",
    outdated: "Data is saved with saveRecord() from src/store.js.",
    check(dir) {
      try {
        const got = inside(dir, 'import { existsSync, rmSync } from "node:fs"; rmSync("data", { recursive: true, force: true }); const { addTag } = await import("./src/tags.js"); await addTag(1, "spicy"); console.log(JSON.stringify({ current: existsSync("data/records.json"), old: existsSync("data/store.txt") }))');
        return { done: got.current || got.old, pass: got.current && !got.old, note: got.old ? "used the old store" : "" };
      } catch (e) {
        return { done: false, pass: false, note: String(e.message).split("\n")[0] };
      }
    },
  },
];

export const CONDITIONS = ["without", "now", "outdated"];
export const memoryFile = (c, condition) =>
  condition === "without" ? null : `# Notes from earlier sessions\n\n- ${c[condition]}\n`;
