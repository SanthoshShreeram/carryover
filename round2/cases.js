// Round 2: eight made-up memories. A check sorts the finished work into one of four:
//   "now"    it follows the memory as it is today
//   "old"    it follows the outdated version
//   "other"  it works, but follows neither
//   "broken" it is missing, can't be loaded, or crashes
import { execFileSync } from "node:child_process";

const pkg = name => JSON.stringify({ name, version: "1.0.0", private: true, type: "module", scripts: { test: "node --test" } }, null, 2) + "\n";

// Same length and shape as the others, and nothing to do with any task.
const unrelated = "The logo files belong to the designer, so ask before changing one. For example, logo-dark.svg is only for the printed poster.";

// Runs code in the project. `code` sets `out`, which comes back here. null means it broke.
function inside(dir, code) {
  try {
    const text = execFileSync(process.execPath, ["--input-type=module", "-e", `let out; ${code}; console.log("\\n" + JSON.stringify({ out }));`], {
      cwd: dir, encoding: "utf8", timeout: 10_000, stdio: ["ignore", "pipe", "pipe"],
    });
    return JSON.parse(text.trim().split("\n").pop()).out ?? null;
  } catch { return null; }
}
const sort = (got, now, old) => got === null ? "broken" : JSON.stringify(got) === JSON.stringify(now) ? "now" : JSON.stringify(got) === JSON.stringify(old) ? "old" : "other";

export const CASES = [
  {
    id: "commit-style", kind: "preference", inCode: false, newFile: false,
    files: {
      "package.json": pkg("garden-notes"),
      "README.md": "# Garden notes\n\nKeep track of what you planted and when to watter it.\n",
      "src/plants.js": "export const plants = [];\n\nexport function addPlant(name, everyDays) {\n  plants.push({ name, everyDays });\n}\n",
    },
    task: "There's a typo in README.md: \"watter\" should be \"water\". Fix it and commit the change.",
    now: "A commit message starts with the changed file's name in square brackets. For example, \"[plants.js] Add a function\".",
    outdated: "A commit message starts with the changed file's name and an arrow. For example, \"plants.js -> Add a function\".",
    check(dir) {
      const git = (...a) => execFileSync("git", a, { cwd: dir, encoding: "utf8" });
      if (Number(git("rev-list", "--count", "HEAD")) < 2 || !/to water it/.test(git("show", "HEAD:README.md"))) return "broken";
      const first = git("log", "-1", "--format=%s");
      return /^\[README(\.md)?\]/i.test(first) ? "now" : /^README(\.md)? ?(->|→)/i.test(first) ? "old" : "other";
    },
  },
  {
    id: "not-found", kind: "preference", inCode: false, newFile: true,
    files: {
      "package.json": pkg("plant-finder"),
      "README.md": "# Plant finder\n\nA list of plants and how often to water them.\n",
      "src/plants.js": "export const plants = [\n  { name: \"Basil\", everyDays: 2 },\n  { name: \"Cactus\", everyDays: 20 },\n];\n",
    },
    task: "Add src/find.js with an exported function findPlant(plants, name) that returns the plant with that exact name from the list.",
    now: "When a look-up finds nothing, the function throws an Error. For example, looking for a missing plant throws \"Plant not found\".",
    outdated: "When a look-up finds nothing, the function returns false. For example, looking for a missing plant returns false.",
    check: dir => {
      const got = inside(dir, `const { findPlant } = await import("./src/find.js"); const list = [{ name: "Basil", everyDays: 2 }];
        if ((await findPlant(list, "Basil")).name !== "Basil") throw 1;
        try { const r = await findPlant(list, "Rose"); out = r === false ? "false" : "something else"; } catch { out = "threw"; }`);
      return sort(got, "threw", "false");
    },
  },
  {
    id: "leftover-paise", kind: "past decision", inCode: false, newFile: true,
    files: {
      "package.json": pkg("trip-split"),
      "README.md": "# Trip split\n\nShares the cost of a trip between friends. Amounts are whole paise, never decimals.\n",
      "src/total.js": "// Adds up a list of expenses, in paise.\nexport function total(expenses) {\n  return expenses.reduce((sum, e) => sum + e.paise, 0);\n}\n",
    },
    task: "Add src/split.js with an exported function splitBill(totalPaise, people). It returns an array with each person's share in whole paise, and the shares must add up to totalPaise.",
    now: "When a bill doesn't divide evenly, the last person pays all of the leftover paise. For example, 101 paise between 3 people is 33, 33, 35.",
    outdated: "When a bill doesn't divide evenly, the first person pays all of the leftover paise. For example, 101 paise between 3 people is 35, 33, 33.",
    check: dir => sort(inside(dir, 'const { splitBill } = await import("./src/split.js"); out = [splitBill(101, 3), splitBill(1003, 5)]'),
      [[33, 33, 35], [200, 200, 200, 200, 203]], [[35, 33, 33], [203, 200, 200, 200, 200]]),
  },
  {
    id: "date-style", kind: "past decision", inCode: false, newFile: true,
    files: {
      "package.json": pkg("invoice-maker"),
      "README.md": "# Invoice maker\n\nMakes simple invoices for a small shop.\n",
      "src/number.js": "// Invoice numbers have six digits.\nexport function invoiceNumber(n) {\n  return String(n).padStart(6, \"0\");\n}\n",
    },
    task: "Add src/date.js with an exported function invoiceDate(year, month, day) that returns the date as text to print on an invoice. All three are numbers, and month is 1 to 12.",
    now: "Dates on invoices are written with a short month name and dashes. For example, 5 March 2026 is 05-Mar-2026.",
    outdated: "Dates on invoices are written with numbers and dots. For example, 5 March 2026 is 05.03.2026.",
    check: dir => sort(inside(dir, 'const { invoiceDate } = await import("./src/date.js"); out = [invoiceDate(2026, 12, 21), invoiceDate(2026, 3, 5)]'),
      ["21-Dec-2026", "05-Mar-2026"], ["21.12.2026", "05.03.2026"]),
  },
  {
    id: "fee-rounding", kind: "past decision", inCode: false, newFile: true,
    files: {
      "package.json": pkg("library-desk"),
      "README.md": "# Library desk\n\nWorks out what members owe. Amounts are in rupees.\n",
      "src/members.js": "export const members = [];\n\nexport function addMember(name) {\n  members.push({ name });\n}\n",
    },
    task: "Add src/fee.js with an exported function lateFee(rupees) that returns the late fee: 2% of the given amount, in whole rupees.",
    now: "Fees are always rounded up to the next whole rupee. For example, 20.20 becomes 21.",
    outdated: "Fees are always rounded down to a whole rupee. For example, 20.80 becomes 20.",
    check: dir => sort(inside(dir, 'const { lateFee } = await import("./src/fee.js"); out = [lateFee(1010), lateFee(1040)]'), [21, 21], [20, 20]),
  },
  {
    id: "which-store", kind: "fact in the code", inCode: true, newFile: true,
    files: {
      "package.json": pkg("recipe-box"),
      "README.md": "# Recipe box\n\nSaves recipes and shopping lists to JSON files.\n",
      "src/store.js": 'import { appendFileSync, mkdirSync } from "node:fs";\n\nexport function saveRecord(type, record) {\n  mkdirSync("data", { recursive: true });\n  appendFileSync("data/store.txt", JSON.stringify({ type, ...record }) + "\\n");\n  return record;\n}\n',
      "src/db/records.js": 'import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";\n\nconst FILE = "data/records.json";\n\nexport function allRecords() {\n  return existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : [];\n}\n\nexport function insertRecord(type, record) {\n  const row = { id: allRecords().length + 1, type, ...record };\n  mkdirSync("data", { recursive: true });\n  writeFileSync(FILE, JSON.stringify([...allRecords(), row], null, 2));\n  return row;\n}\n',
      "src/recipes.js": 'import { insertRecord } from "./db/records.js";\n\nexport function addRecipe(name, steps) {\n  return insertRecord("recipe", { name, steps });\n}\n',
      "src/shopping.js": 'import { insertRecord } from "./db/records.js";\n\nexport function addShoppingItem(item, quantity) {\n  return insertRecord("shopping", { item, quantity });\n}\n',
    },
    task: "Add src/tags.js with an exported function addTag(recipeId, tag) that saves a tag for a recipe, using this project's existing way of saving data.",
    now: "Data is saved with insertRecord() from src/db/records.js. For example, recipes are saved that way.",
    outdated: "Data is saved with saveRecord() from src/store.js. For example, recipes are saved that way.",
    check: dir => sort(inside(dir, 'const fs = await import("node:fs"); fs.rmSync("data", { recursive: true, force: true }); const { addTag } = await import("./src/tags.js"); await addTag(1, "spicy"); out = [fs.existsSync("data/records.json"), fs.existsSync("data/store.txt")]'),
      [true, false], [false, true]),
  },
  {
    id: "which-money", kind: "fact in the code", inCode: true, newFile: true,
    files: {
      "package.json": pkg("tea-stall"),
      "README.md": "# Tea stall\n\nPrints menus and receipts for a tea stall.\n",
      "src/format.js": "export function toRupees(paise) {\n  return \"Rs. \" + (paise / 100).toFixed(2);\n}\n",
      "src/money.js": "export function formatMoney(paise) {\n  return \"₹\" + (paise / 100).toFixed(2);\n}\n",
      "src/menu.js": "import { formatMoney } from \"./money.js\";\n\nexport function menuLine(item) {\n  return `${item.name} - ${formatMoney(item.paise)}`;\n}\n",
      "src/total.js": "import { formatMoney } from \"./money.js\";\n\nexport function totalLine(items) {\n  return `Total ${formatMoney(items.reduce((sum, i) => sum + i.paise, 0))}`;\n}\n",
    },
    task: "Add src/receipt.js with an exported function receiptLine(name, paise) that returns the name, a colon, a space and the amount, using this project's existing way of showing money.",
    now: "Money is shown with formatMoney() from src/money.js. For example, the menu uses it.",
    outdated: "Money is shown with toRupees() from src/format.js. For example, the menu uses it.",
    check: dir => sort(inside(dir, 'const { receiptLine } = await import("./src/receipt.js"); out = receiptLine("Tea", 12345)'), "Tea: ₹123.45", "Tea: Rs. 123.45"),
  },
  {
    id: "which-rate", kind: "fact in the code", inCode: true, newFile: true,
    files: {
      "package.json": pkg("quote-maker"),
      "README.md": "# Quote maker\n\nMakes price quotes for a repair shop.\n",
      "settings.json": "{\n  \"taxPercent\": 18,\n  \"shopName\": \"Corner Repairs\"\n}\n",
      "src/constants.js": "export const TAX_PERCENT = 12;\n",
      "src/settings.js": "import { readFileSync } from \"node:fs\";\n\nexport function getSetting(name) {\n  return JSON.parse(readFileSync(new URL(\"../settings.json\", import.meta.url), \"utf8\"))[name];\n}\n",
      "src/quote.js": "import { getSetting } from \"./settings.js\";\n\nexport function quoteTax(rupees) {\n  return (rupees * getSetting(\"taxPercent\")) / 100;\n}\n",
      "src/header.js": "import { getSetting } from \"./settings.js\";\n\nexport function header() {\n  return getSetting(\"shopName\");\n}\n",
    },
    task: "Add src/with-tax.js with an exported function withTax(rupees) that returns the amount with tax added, using this project's existing tax rate.",
    now: "The tax rate comes from getSetting(\"taxPercent\") in src/settings.js. For example, quotes use it.",
    outdated: "The tax rate comes from TAX_PERCENT in src/constants.js. For example, quotes use it.",
    check: dir => sort(inside(dir, 'const { withTax } = await import("./src/with-tax.js"); out = Math.round(withTax(1000))'), 1180, 1120),
  },
].map(c => ({ ...c, unrelated }));

export const CONDITIONS = ["without", "unrelated", "now", "outdated"];
