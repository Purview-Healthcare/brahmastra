/* Reads the demo kit files through the page's own readers (inventory: readWorkbook > autoMap > buildClaims; ledgers:
   ledgerImportRead) and writes them into worker.js between the DEMO_KIT markers, for the one-time demo client job
   (demoClientRun). Run: node tools/demo/embed.mjs <dir made by demo_kit.py> */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import XLSX from "xlsx";
import { makeRig } from "../tests/rig.mjs";
const dir = process.argv[2], root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const { app } = await makeRig({});
const ab = (f) => { const b = fs.readFileSync(path.join(dir, f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const find = (re) => fs.readdirSync(dir).find((f) => re.test(f));
const t = app.tableFromSheet(app.readWorkbook(ab(find(/AR inventory/)), "inv.xlsx")[0].rows), mapping = app.autoMap(t.headers);
const built = app.buildClaims({ rows: t.rows, mapping, kind: "mixed", today: "2026-12-16" });
const lp = app.ledgerImportRead(app.readWorkbook(ab(find(/Posting ledger/)), "p.xlsx")), ls = app.ledgerImportRead(app.readWorkbook(ab(find(/Submission ledger/)), "s.xlsx"));
if (lp.kind !== "posting" || ls.kind !== "submission") throw new Error("ledger kinds: " + lp.kind + " " + ls.kind);
const ev = XLSX.utils.sheet_to_json(XLSX.read(fs.readFileSync(path.join(dir, find(/EV appointment/)))).Sheets.Sheet1, { header: 1, raw: false, dateNF: "mm/dd/yyyy" }).slice(1);
const mp = app.ledgerImportRead(app.readWorkbook(ab(find(/Posting month rows/)), "pm.xlsx")), ms = app.ledgerImportRead(app.readWorkbook(ab(find(/Submission month rows/)), "sm.xlsx"));
if (mp.kind !== "posting" || ms.kind !== "submission") throw new Error("month ledger kinds: " + mp.kind + " " + ms.kind);
const kit = { claims: built.claims, summary: { ...built.summary, mapping }, rows_read: t.rows.length, posting: lp.rows, submission: ls.rows, ev,
  posting_month: mp.rows, submission_month: ms.rows, inventory_b64: fs.readFileSync(path.join(dir, find(/AR inventory/))).toString("base64") };
const js = "/* DEMO_KIT_START (made by tools/demo/embed.mjs: do not edit by hand; synthetic data only) */\nconst DEMO_KIT = " + JSON.stringify(kit) + ";\n/* DEMO_KIT_END */";
const w = path.join(root, "worker.js"); let src = fs.readFileSync(w, "utf8");
src = src.includes("/* DEMO_KIT_START") ? src.replace(/\/\* DEMO_KIT_START[\s\S]*?\/\* DEMO_KIT_END \*\//, () => js) : src.replace("/* APT_TPL_END */", () => "/* APT_TPL_END */\n" + js);
fs.writeFileSync(w, src);
console.log(`demo kit: ${kit.claims.length} claims, ${kit.posting.length} + ${kit.posting_month.length} posting rows, ${kit.submission.length} + ${kit.submission_month.length} submission rows, ${kit.ev.length} EV rows`);
process.exit(0);
