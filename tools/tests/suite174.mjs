/* Suite 174 (owner, 18 Dec 2026, page 2.208.0): Download CSV on every Audit list, the rows shown with the filters on. Page code
   only (no server change): each list has its button, the claims list writes every filtered row, and objCSV makes a safe CSV. */
import fs from "fs"; import path from "path";
import { REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 400))); };
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
const fn = (name) => { const i = src.indexOf("function " + name + "("); if (i < 0) return ""; const j = src.indexOf("\nfunction ", i + 10); return src.slice(i, j < 0 ? undefined : j); };

S("objCSV writes plain objects (same code as the page)");
const grab = (re) => (src.match(re) || [""])[0];
const code = [grab(/const csvSafe = [^\n]+/), grab(/function toCSV\(rows, cols\) \{[\s\S]*?\n\}/), grab(/function objCSV\(list\) \{[\s\S]*?\n\}/)].join("\n");
const F = new Function(code + "\nreturn { objCSV };")();
const out = F.objCSV([{ "Claim #": "7711", Note: 'say "hi", ok' }, { "Claim #": "=1+1", Extra: "x" }]).split("\r\n");
ok("header from the keys, in order of first use", out[0] === "Claim #,Note,Extra", out[0]);
ok("quotes and commas escaped", out[1] === '7711,"say ""hi"", ok",', out[1]);
ok("a formula is made plain text", out[2] === "'=1+1,,x", out[2]);

S("Every Audit list has its Download CSV");
const has = (f, re) => re.test(fn(f));
ok("Audit › Claims: every filtered row (rows, not the 1,000 shown), plan in the file name", has("AuditClaims", /<CsvBtn rows=\{rows\} name=\{"Audit claims - " \+ \(\{ all: "All claims", sug: "Suggested sample", stage: "Stage target only" \}\[f\.plan\]\)/));
ok("Audit › Claims: Why this sample", has("AuditClaims", /<CsvBtn rows=\{d\.billers\} name=\{"Audit why this sample/));
ok("My audit set: the rows of the tile picked", has("AuditSetView", /<CsvBtn rows=\{rows\} name="Audit set"/));
ok("Dashboard: CSV of the same rows as the Excel", has("AuditDash", /download\(true\)/) && has("AuditDash", /if \(asCsv\)/));
ok("Rebuttals: all three lists", (fn("AuditRebuttals").match(/<CsvBtn rows=\{d\.(tl|qa|done)\}/g) || []).length === 3);
ok("Rework, Error list, My quality", has("AuditRework", /<CsvBtn rows=\{rows\}/) && has("AuditErrors", /<CsvBtn rows=\{meta\.errors\}/) && has("MyQuality", /<CsvBtn rows=\{d\.rows\}/));
ok("Posting audit: each poster, check-wise (filter picked), rework / rebuttals, my lines", has("PqaDeck", /<CsvBtn rows=\{d\.posters\}/) && has("PqaChecks", /<CsvBtn rows=\{rows\}/) && has("PqaList", /<CsvBtn rows=\{rows\}/) && has("PqaMine", /<CsvBtn rows=\{d\.rows\}/));
S("Score Achieved, Score Deducted, Error Type, Auditor Comments (owner, 29 Dec 2026, page 2.304.0)");
const G = new Function(["QA_CRIT_UI", "audScore2", "audTypes", "audScoreCsv", "audSayCsv", "qaPctUi"].map((n) => (src.match(new RegExp("^const " + n + " = [^\\n]+", "m")) || [""])[0]).join("\n") + "\nreturn { audScoreCsv, audSayCsv };")();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const es = [{ name: "Wrong_Action", crit: "M", weight: 0.05, note: "Should be an appeal" }, { name: "Typo", crit: "NF", weight: 0.02, note: "" }];
const r1 = { ...G.audScoreCsv(0.93, es), ...G.audSayCsv(es, "Read the EOB", "Send the appeal") };
ok("both scores, each error with its deduction and type, the comments in one cell", same(r1, { "Score Achieved": "93%", "Score Deducted": "7%", Errors: "Wrong_Action (-5%); Typo (-2%)", "Error Type": "Major; Non-fatal", "Auditor Comments": "Wrong_Action: Should be an appeal | Read the EOB | Suggestion: Send the appeal" }), r1);
const r2 = G.audScoreCsv(0, [{ name: "Wrong_Payer", crit: "F", weight: 0.1 }]);
ok("a fatal error: achieved 0%, deducted 100%", same(r2, { "Score Achieved": "0%", "Score Deducted": "100%", Errors: "Wrong_Payer (-10%)", "Error Type": "Fatal" }), r2);
ok("no error: 100% and 0%", same(G.audScoreCsv(1, []), { "Score Achieved": "100%", "Score Deducted": "0%", Errors: "", "Error Type": "" }));
ok("not audited: the columns are there, empty", same({ ...G.audScoreCsv(null, false), ...G.audSayCsv(false, false, false) }, { "Score Achieved": "", "Score Deducted": "", Errors: "", "Error Type": "", "Auditor Comments": "" }));
ok("Claims, Rework, Rebuttals have them", ["AuditClaims", "AuditRework", "AuditRebuttals"].every((f) => has(f, /audScoreCsv\(/) && has(f, /audSayCsv\(/)));
ok("My audit set (CSV and Excel) and My quality too", (fn("AuditSetView").match(/audScoreCsv\(/g) || []).length === 2 && has("MyQuality", /audScoreCsv\(/) && has("AuditDash", /audScore2\(/) && has("AuditDash", /"Error Type": audTypes\(/));
ok("Posting: check-wise (CSV and Excel), rework / rebuttals, my lines", has("PqaChecks", /audScore2\(a \? a\.score : null\), "Error Type"/) && has("PqaChecks", /"Score Achieved", "Score Deducted", "Error Type", "Auditor Comments", "Auditor"\]/) && ["PqaList", "PqaMine"].every((f) => has(f, /"Error Type": audTypes\([^\n]*audScore2\(/)));
ok("Submission: claims, rework, rebuttals, my audits", has("SqaClaims", /audScore2\(/) && has("SqaClaims", /"Auditor Comments": r\.audit/) && /const sqaCsv = [^\n]*"Error Type": [^\n]*audScore2\(/.test(src));
ok("Audit trail", has("AuditView", /<CsvBtn rows=\{rows\} name="Audit trail"/));
ok("the Excel downloads stay", /Download shown \(Excel\)|Download \{tick\.size/.test(src) && /Download set \(Excel: claims, errors, notes\)/.test(src) && /Download Excel \(check-wise\)/.test(src));
ok("page version 2.202.0 or later", /const APP_VERSION = "2\.(20[2-9]|2[1-9]\d|[3-9]\d\d)\.\d+"/.test(src));
const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
ok("the rules say it", /Audit: Download CSV on every list/.test(rules));

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
