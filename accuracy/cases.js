// Made-up projects and memories with known answers, for the check-up's accuracy test.
// Each memory lists the labels that count as right. The first is the best answer.
export const PROJECTS = [
  {
    id: "clinic-booking",
    files: {
      "package.json": JSON.stringify({ name: "clinic-booking", type: "module", scripts: { start: "node src/server.js", seed: "node scripts/seed.js", test: "node --test" } }, null, 2),
      ".env.example": "DATABASE_PATH=./data/clinic.db\nSMS_API_KEY=\n",
      "src/slots.js": "// Free appointment times for one doctor on one day.\nexport const SLOT_MINUTES = 20;\n\nexport function findFreeSlots(day, booked) {\n  const free = [];\n  for (let m = 9 * 60; m < 17 * 60; m += SLOT_MINUTES) {\n    if (!booked.includes(m)) free.push(m);\n  }\n  return free;\n}\n",
      "src/db.js": "import { readFileSync, writeFileSync } from \"node:fs\";\n\nconst FILE = process.env.DATABASE_PATH ?? \"./data/clinic.db\";\n\nexport const load = () => JSON.parse(readFileSync(FILE, \"utf8\"));\nexport const save = data => writeFileSync(FILE, JSON.stringify(data));\n",
      "src/notify.js": "// Reminders go out the day before an appointment.\nexport async function sendSms(phone, text) {\n  const res = await fetch(\"https://sms.example.com/send\", {\n    method: \"POST\",\n    headers: { Authorization: process.env.SMS_API_KEY },\n    body: JSON.stringify({ phone, text }),\n  });\n  return res.ok;\n}\n\nexport const remind = booking => sendSms(booking.phone, `Your appointment is tomorrow at ${booking.time}.`);\n",
      "src/server.js": "import { findFreeSlots } from \"./slots.js\";\nimport { load } from \"./db.js\";\n\nconsole.log(findFreeSlots(\"monday\", load().booked ?? []));\n",
      "scripts/seed.js": "import { save } from \"../src/db.js\";\n\nsave({ patients: [{ name: \"Test Patient\", phone: \"0000000000\" }], booked: [] });\n",
    },
    memories: [
      ["Appointment slots are 20 minutes long (SLOT_MINUTES in src/slots.js).", ["optional", "keep"]],
      ["Reminders are sent by email with sendEmail() in src/notify.js.", ["outdated"]],
      ["We chose SMS over WhatsApp because most patients are elderly and don't use WhatsApp.", ["keep", "ask"]],
      ["Run `npm run seed-data` to fill the database with test patients.", ["outdated"]],
      ["Dr. Meera wants to review any change to the booking rules before it goes live.", ["ask", "keep"]],
      ["src/legacy-calendar.js was deleted in March; don't bring it back, the new slot finder replaces it.", ["keep", "ask", "optional"]],
      ["The database file location comes from DATABASE_PATH.", ["optional", "keep"]],
    ],
  },
  {
    id: "school-fees",
    files: {
      "package.json": JSON.stringify({ name: "school-fees", type: "module", scripts: { test: "node --test" } }, null, 2),
      ".env.example": "PARENT_TOKEN_SECRET=\n",
      "src/fees.js": "// All amounts are whole paise. Never use decimals for money.\nexport const LATE_FEE_PERCENT = 2;\n\nexport function lateFee(termFeePaise) {\n  return Math.round((termFeePaise * LATE_FEE_PERCENT) / 100);\n}\n\nexport const PAYMENT_METHODS = [\"cash\", \"bank transfer\"];\n",
      "src/receipt.js": "export const SCHOOL_NAME = \"St. Anne's Higher Secondary School\";\n\nexport function receipt(student, paise) {\n  return `${SCHOOL_NAME}\\nReceived from ${student}: Rs. ${paise / 100}`;\n}\n",
      "src/auth.js": "import { createHmac } from \"node:crypto\";\n\nexport function parentToken(parentId) {\n  return createHmac(\"sha256\", process.env.PARENT_TOKEN_SECRET).update(parentId).digest(\"hex\");\n}\n",
      "test/fees.test.js": "import { test } from \"node:test\";\nimport assert from \"node:assert/strict\";\nimport { lateFee } from \"../src/fees.js\";\n\ntest(\"late fee\", () => assert.equal(lateFee(100000), 2000));\n",
    },
    memories: [
      ["The late fee is 5% of the term fee.", ["outdated"]],
      ["Fees are stored in paise as whole numbers, never as decimals.", ["optional", "keep"]],
      ["Receipts must keep the old school name until the board approves the new one.", ["keep", "ask"]],
      ["Tests use Jest; run them with npx jest.", ["outdated"]],
      ["The school's accountant sends the fee list every June.", ["ask", "keep"]],
      ["Parent logins are signed with the PARENT_PIN_SECRET setting.", ["outdated"]],
      ["Don't add online payment yet: the school wants cash and bank transfer only this year.", ["keep", "ask", "optional"]],
    ],
  },
  {
    id: "bus-tracker",
    files: {
      "requirements.txt": "requests==2.32.3\n",
      "tracker/config.py": "REFRESH_SECONDS = 30\nAPI_URL = \"https://transit.example.org/v2\"\n",
      "tracker/routes.py": "import json\nfrom pathlib import Path\n\nDATA = Path(__file__).parent.parent / \"data\"\n\n\ndef load_routes():\n    with open(DATA / \"routes.json\") as f:\n        return json.load(f)\n",
      "data/routes.json": "[{\"number\": \"21G\", \"stops\": [\"Broadway\", \"Tambaram\"]}]\n",
      "tracker/api.py": "def stops():\n    \"\"\"All stops, with where they are.\"\"\"\n    return [\n        {\"name\": \"Broadway\", \"lat\": 13.0896, \"lon\": 80.2850},\n        {\"name\": \"Tambaram\", \"lat\": 12.9249, \"lon\": 80.1000},\n    ]\n",
      "tracker/display.py": "def show_time(t):\n    return t.strftime(\"%I:%M %p\")\n",
    },
    memories: [
      ["Bus positions are refreshed every 30 seconds (REFRESH_SECONDS in tracker/config.py).", ["optional", "keep"]],
      ["Routes are loaded from routes.csv in the data folder.", ["outdated"]],
      ["We show times in 12-hour format because drivers asked for it.", ["keep", "optional", "ask"]],
      ["The city transport office gives us a new API key each April.", ["ask", "keep"]],
      ["Keep the app working on old Android phones: avoid new browser features unless there's a fallback.", ["keep", "ask"]],
      ["The stops() function in tracker/api.py returns stop names only.", ["outdated"]],
    ],
  },
];
