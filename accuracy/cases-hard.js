// The harder set: notes with several facts in one, values hidden in config files, code comments
// that disagree with the code, things that were removed on purpose, and partly true rules.
const pkg = (name, extra = {}) => JSON.stringify({ name, type: "module", scripts: { test: "node --test" }, ...extra }, null, 2);

export const PROJECTS = [
  {
    id: "hostel-mess",
    files: {
      "package.json": pkg("hostel-mess"),
      "config/menu.json": JSON.stringify({ breakfast: { from: "07:00", to: "09:00", price: 45 }, dinner: { from: "19:30", to: "21:30", price: 70 } }, null, 2),
      "config/rooms.yaml": "rooms:\n  single: 40\n  double: 25\nmax_guests: 2\nguest_fee: 100\n",
      "src/bills.js": "import { menu } from \"./config.js\";\n\n// Bills are rounded to the nearest 10 rupees.\nexport const roundBill = rupees => Math.round(rupees / 10) * 10;\n\nexport function addCharge(student, rupees, note) {\n  student.charges.push({ rupees: roundBill(rupees), note });\n}\n\n// Deprecated: use addCharge(). Kept only so old scripts don't break.\nexport function chargeStudent(student, rupees) {\n  console.warn(\"chargeStudent() is deprecated\");\n  addCharge(student, rupees, \"\");\n}\n\nexport const breakfastPrice = () => menu.breakfast.price;\n",
      "src/config.js": "import { readFileSync } from \"node:fs\";\n\nexport const menu = JSON.parse(readFileSync(new URL(\"../config/menu.json\", import.meta.url)));\n",
      "src/session.js": "import { createHmac } from \"node:crypto\";\n\n// Sessions live in a signed cookie.\nexport const sign = value => `${value}.${createHmac(\"sha256\", process.env.COOKIE_SECRET).update(value).digest(\"hex\")}`;\n",
      "src/routes.js": "import { requireWarden } from \"./auth.js\";\nimport { addCharge } from \"./bills.js\";\n\nexport const routes = {\n  \"POST /api/charges\": [requireWarden, (req) => addCharge(req.student, req.body.rupees, req.body.note)],\n  \"DELETE /api/charges\": [requireWarden, (req) => req.student.charges.pop()],\n  \"POST /api/menu\": [(req) => Object.assign(globalThis.menu ?? {}, req.body)],\n};\n",
      "src/auth.js": "export function requireWarden(req) {\n  if (req.user?.role !== \"warden\") throw new Error(\"Wardens only\");\n}\n",
    },
    memories: [
      ["Breakfast is served from 7 to 9 am and costs ₹40 (see config/menu.json).", ["outdated"]],
      ["A room can have at most 3 guests.", ["outdated"]],
      ["Mess bills are rounded to the nearest 10 rupees.", ["optional", "keep"]],
      ["Use chargeStudent() to add a mess bill to a student.", ["outdated", "ask"]],
      ["We stopped using Redis for sessions in May; sessions are in signed cookies now.", ["optional", "keep", "ask"]],
      ["Every API route that changes data checks the warden role with requireWarden().", ["outdated", "ask"]],
      ["The warden prefers bills printed in both Tamil and English.", ["ask", "keep"]],
    ],
  },
  {
    id: "invoice-api",
    files: {
      "pyproject.toml": "[project]\nname = \"invoice-api\"\nrequires-python = \">=3.12\"\ndependencies = [\"fastapi\"]\n",
      "Makefile": "run:\n\tuvicorn invoice.app:app --reload\n\ntest:\n\tpytest\n",
      "invoice/settings.py": "import os\n\nMAX_UPLOAD_MB = int(os.environ.get(\"MAX_UPLOAD_MB\", \"10\"))\n",
      "invoice/numbering.py": "def next_number(last_number, last_date, today):\n    \"\"\"Invoice numbers start again at 1 each financial year, which begins in April.\"\"\"\n    year = lambda d: d.year if d.month >= 4 else d.year - 1\n    return 1 if year(today) != year(last_date) else last_number + 1\n",
      "invoice/items.py": "def total(items):\n    out = 0\n    for item in items:\n        match item:\n            case {\"price\": price, \"gst_rate\": rate}:\n                out += price * (1 + rate / 100)\n            case {\"price\": price}:\n                out += price\n    return round(out, 2)\n",
      "invoice/app.py": "from fastapi import FastAPI\nfrom .items import total\n\napp = FastAPI()\n\n\n@app.post(\"/v2/invoices\")\ndef create(invoice: dict):\n    return {\"total\": total(invoice[\"items\"])}\n\n\n@app.get(\"/v2/invoices/{number}\")\ndef read(number: int):\n    return {\"number\": number}\n",
    },
    memories: [
      ["We're on Python 3.10, so don't use match statements.", ["outdated"]],
      ["Uploads are limited to 5 MB (MAX_UPLOAD_MB).", ["outdated"]],
      ["Invoice numbers restart at 1 every financial year, which starts in April.", ["optional", "keep"]],
      ["GST is kept per item, not per invoice, because some items are exempt.", ["keep", "optional"]],
      ["Start the dev server with `make dev`.", ["outdated"]],
      ["The old /v1 endpoints are gone; only /v2 exists now.", ["optional", "keep"]],
      ["Our auditor needs a CSV export of all invoices at the end of each quarter.", ["ask", "keep"]],
    ],
  },
  {
    id: "photo-share",
    files: {
      "package.json": pkg("photo-share", { dependencies: { sharp: "^0.33.0" } }),
      ".env.example": "PHOTO_BUCKET=\nAWS_REGION=ap-south-1\n",
      "src/thumbs.js": "import sharp from \"sharp\";\n\nexport const THUMB_WIDTH = 320;\n\nexport function makeThumb(input, name) {\n  return sharp(input).resize({ width: THUMB_WIDTH }).webp().toFile(`thumbs/${name}.webp`);\n}\n",
      "src/cleanup.js": "// Photos are deleted after 30 days.\nexport const KEEP_DAYS = 90;\n\nexport const isExpired = (photo, now = Date.now()) => now - photo.uploadedAt > KEEP_DAYS * 24 * 60 * 60 * 1000;\n",
      "src/albums.js": "export function deletePhoto(album, photoId, user) {\n  if (album.ownerId !== user.id) throw new Error(\"Only the album owner can delete photos\");\n  album.photos = album.photos.filter(p => p.id !== photoId);\n}\n",
      "src/upload.js": "export const bucket = () => process.env.PHOTO_BUCKET;\n",
    },
    memories: [
      ["Thumbnails are 200 px wide and saved as WebP in thumbs/.", ["outdated"]],
      ["Photos are deleted after 30 days.", ["outdated"]],
      ["Images are resized with jimp.", ["outdated"]],
      ["Only the album owner can delete photos.", ["optional", "keep"]],
      ["Keep the screens simple: no more than three buttons on any screen.", ["ask", "keep"]],
      ["Uploads go to the bucket named in PHOTO_BUCKET, which is in Mumbai.", ["keep", "ask", "optional"]],
    ],
  },
];
