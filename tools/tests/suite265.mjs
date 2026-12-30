/* Suite 265 (page 2.328.0; owner, 30 Dec 2026: a file was uploaded with no client picked, "i want this message that why unable to load"): every
   upload box says in plain words why a file did not load. */
import fs from "fs"; import vm from "vm";
import { makeRig, REPO } from "./rig.mjs";
const results = []; const S = (n) => console.log("\n## " + n);
const ok = (name, cond, info) => { results.push(!!cond); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 600))); };
const { app } = await makeRig({});
const X = (n) => vm.runInContext(n, app), src = fs.readFileSync(REPO + "/app/app.jsx", "utf8");
const bytes = (t) => { const b = new TextEncoder().encode(t); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const why = (buf, name) => { try { X("readWorkbook")(buf, name); return ""; } catch (e) { return X("fileSay")(e); } };
S("The file itself");
ok("a good CSV is read", why(bytes("Claim #,Patient\n1,A\n"), "a.csv") === "");
ok("a PDF is named as one", /list\.pdf is a PDF.*Excel \(\.xlsx, \.xls\) and CSV/.test(why(bytes("%PDF-1.7"), "list.pdf")), why(bytes("%PDF-1.7"), "list.pdf"));
ok("a ZIP says to take the file out", /ZIP folder.*take the Excel file out/.test(why(bytes("PK"), "list.zip")));
ok("a file of 0 KB", /is empty \(0 KB\)/.test(why(new ArrayBuffer(0), "a.xlsx")));
ok("a CSV with nothing in it", /has no rows|is empty/.test(why(bytes("\n\n"), "a.csv")), why(bytes("\n\n"), "a.csv"));
ok("a damaged Excel file", /does not open as an Excel file/.test(why(bytes("PK\u0003\u0004 not really a workbook"), "a.xlsx")), why(bytes("PK\u0003\u0004 not really a workbook"), "a.xlsx"));
const real = X("XLSX.read"); X("XLSX").read = () => { throw new Error("File is password-protected"); };
ok("a password", /has a password.*take the password off/.test(why(bytes("x"), "a.xlsx"))); X("XLSX").read = real;
ok("a file moved or still syncing", /moved, changed or is still syncing/.test(X("fileSay")(Object.assign(new Error("x"), { name: "NotReadableError" }))));
S("What is still needed before Load");
const need = (o) => X("uploadNeeds")({ client: { id: "c" }, rows: 5, mappingOk: true, summary: { included: 3, excluded: {} }, split: false, hasLoc: false, ...o }).map((x) => x[0]).join("|");
ok("nothing: ready", need({}) === "");
ok("no client comes first", need({ client: null, mappingOk: false }) === "the client|the Claim # column", need({ client: null, mappingOk: false }));
ok("a sheet with only the column names", need({ rows: 0 }) === "a file with claims");
ok("no claim to work says what was left out", /Paid: 4/.test(X("uploadNeeds")({ client: {}, rows: 4, mappingOk: true, summary: { included: 0, excluded: { Paid: { n: 4 } } } })[0][1]));
ok("a split with no Location column", need({ split: true }) === "the Location column");
S("A drop");
const drop = (files, busy) => { let got = "", said = ""; X("takeDrop")({ dataTransfer: { files } }, busy, (f) => { got = f; }, (x) => { said = x.t; }); return got || said; };
ok("one file goes on", drop(["f"]) === "f");
ok("none, two, or while one is read: said, not loaded", /No file came through/.test(drop([])) && /2 files were dropped/.test(drop(["a", "b"])) && /Not read yet/.test(drop(["a"], true)));
S("Every upload box");
const part = (a, b) => src.slice(src.indexOf("function " + a + "("), src.indexOf("function " + b + "("));
for (const [n, a, b] of [["Upload inventory", "UploadWizard", "ReviewStep"], ["Patient details", "DetailsReport", "InvHead"], ["Review file", "ReviewFileBox", "LedgerBoard"]]) { const t = part(a, b); ok(n + ": stops with no client and says so", /stopNoClient\(/.test(t) && /<UploadStop/.test(t) && !/toast\("Could not read/.test(t)); }
ok("Submission inventory and past ledger use the same words", /setErr\(fileSay\(e\)\)/.test(part("SubLedgerUploadBox", "rvRead")) && /fileSay\(e\)/.test(part("LedgerImportModal", "LedgerEditModal")));
ok("a file error in the OneDrive window shows there (it stayed on Downloading)", /throw msError\("file", fileSay\(e\)\)/.test(part("UploadWizard", "ReviewStep")));
ok("a past ledger with no rows says so", /No rows under the column names/.test(X("ledgerImportRead")([{ name: "Ledger", rows: [["Claim # / Invoice", "Check / EFT #"]] }]).error || ""));
const bad = results.filter((x) => !x).length; console.log(`\n==== ${results.length - bad} passed, ${bad} failed of ${results.length}`); process.exit(bad ? 1 : 0);
