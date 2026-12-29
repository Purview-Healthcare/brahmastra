/* Suite 162 (owner, NAEC ledgers, 16 Dec 2026, server 2.173.0 / page 2.186.0): the new ledger columns and the ledger console.
   Posting gets Payment status (Posted / Resolved) and the Charge back payment type; Submission gets Responsibility and Claim kind.
   The new columns are optional: a ledger file made before them still syncs (no "missing columns"), Brahmastra writes its purple
   columns by the file's own header, and adding the empty columns later does not change a row's version (no second act).
   Made-up people, clients and claims only (Testpatient; a fake Microsoft Graph). */
import fs from "fs"; import path from "path"; import { createRequire } from "module";
import { makeRig, REPO } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const require = createRequire(import.meta.url); const XLSX = require("xlsx");
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 900))); };
const IST = 330 * 60000, atIST = (iso, hm) => Date.parse(iso + "T" + hm + ":00Z") - IST;
let NOW = atIST("2026-12-09", "10:00");
const realNow = Date.now; Date.now = () => ++NOW;
const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
const LAYOUT = JSON.parse(W.match(/const LEDGER_LAYOUT = (\{.*?\});\n/)[1]);
const TPL = { posting: W.match(/posting: "([A-Za-z0-9+/=]+)"/)[1], submission: W.match(/submission: "([A-Za-z0-9+/=]+)" \}/)[1] };

// ---- a fake OneDrive: folders, files, and the ledger workbooks (Ledger and Lists sheets by name) ----
const OD = { items: new Map(), seq: 0, books: new Map(), calls: [] };
const mk = (name, parent, kind) => { const id = "it" + (++OD.seq); const it = { id, name, parent, kind, webUrl: "https://od.example/" + id }; OD.items.set(id, it);
  if (kind === "file") { const k = /^Posting Ledger/.test(name) ? "posting" : /^Submission Ledger/.test(name) ? "submission" : "";
    OD.books.set(id, k ? { kind: k, protected: true, sheets: { Ledger: [["group"], LAYOUT[k].map((c) => c.h + (c.need ? " *" : ""))], Lists: [] } } : { sheets: { Sheet1: [] } }); }
  return it; };
const child = (parent, name) => [...OD.items.values()].find((x) => x.parent === parent && x.name.toLowerCase() === name.toLowerCase());
const out = (it) => ({ id: it.id, name: it.name, webUrl: it.webUrl, parentReference: { driveId: "d1" }, ...(it.kind === "folder" ? { folder: {} } : { file: {} }) });
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const colNum = (s) => [...s].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0), colL = (n) => { let s = ""; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const graph = async (url, init) => {
  const m = (init && init.method) || "GET"; const u = new URL(url); const pth = decodeURIComponent(u.pathname.replace(/^\/v1\.0/, ""));
  OD.calls.push(m + " " + pth);
  let r;
  if (m === "POST" && (r = pth.match(/^\/users\/[^/]+\/drive\/root\/children$/))) { const b = JSON.parse(init.body); if (child("root", b.name)) return J({}, 409); return J(out(mk(b.name, "root", "folder")), 201); }
  if (m === "GET" && (r = pth.match(/^\/users\/[^/]+\/drive\/root:\/(.+)$/))) { const it = child("root", r[1]); return it ? J(out(it)) : J({}, 404); }
  if (m === "POST" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/children$/))) { const b = JSON.parse(init.body); if (child(r[1], b.name)) return J({}, 409); return J(out(mk(b.name, r[1], "folder")), 201); }
  if (m === "POST" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/createLink$/))) return J({ link: { webUrl: "https://purview.sharepoint.example/share/" + r[1] } });
  if (m === "PUT" && (r = pth.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+):\/content$/))) { if (child(r[1], r[2])) return J({}, 409); const it = mk(r[2], r[1], "file"); OD.books.get(it.id).bytes = init.body; return J(out(it), 201); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+?):?$/))) { const it = child(r[1], r[2].replace(/:$/, "")); return it ? J(out(it)) : J({}, 404); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)$/))) { const it = OD.items.get(r[1]); return it ? J(out(it)) : J({}, 404); }
  const sheetOf = (id, nm) => { const b = OD.books.get(id); if (!b) return null; if (!b.sheets[nm]) b.sheets[nm] = []; return b.sheets[nm]; };
  if ((r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/protection\/(protect|unprotect)$/))) { OD.books.get(r[1]).protected = r[3] === "protect"; return J({}, 204); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/usedRange/))) {
    const rows = sheetOf(r[1], r[2]); let n = rows.length; while (n > 0 && !(rows[n - 1] || []).some((v) => v !== "" && v != null)) n--;
    const w = Math.max(1, ...rows.slice(0, n).map((x) => (x || []).length));
    return J({ rowCount: Math.max(1, n), address: r[2] + "!A1:" + colL(w) + Math.max(1, n), values: n ? rows.slice(0, n).map((x) => Array.from({ length: w }, (_, i) => (x && x[i] != null ? x[i] : ""))) : [[""]] }); }
  if (m === "PATCH" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/range\(address='([A-Z]+):([A-Z]+)'\)\/format\/protection$/))) {
    const b = OD.books.get(r[1]); if (b.protected) return J({ error: { message: "The sheet is protected" } }, 400); (b.locked = b.locked || new Set()).add(r[3]); return J({}); }
  if (m === "PATCH" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/range\(address='([A-Z]+)(\d+):[A-Z]+\d+'\)$/))) {
    const b = OD.books.get(r[1]); const rows = sheetOf(r[1], r[2]), at = Number(r[4]) - 1, c0 = colNum(r[3]) - 1, body = JSON.parse(init.body);
    if (r[2] === "Ledger" && b.protected) { const w = (body.values || body.formulas)[0].length; if (LAYOUT[b.kind].some((c, i) => i >= c0 && i < c0 + w && (c.g === "back" || c.g === "sup" || c.kind === "formula"))) return J({ error: { message: "The cell you are trying to change is protected" } }, 400); }
    (body.values || body.formulas).forEach((row, i) => { const cur = rows[at + i] || []; row.forEach((v, k) => { cur[c0 + k] = v; }); rows[at + i] = cur; }); return J({}); }
  return J({ error: "fake graph: no route " + m + " " + pth }, 404);
};
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const feed = [P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: "Sunrise Eye Care", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "P1", name: "Paul Poster", department: "Posting", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "paul@purview-healthcare.com" }),
  P({ emp_id: "S1", name: "Sara Supervisor", position: "Team Lead", department: "Posting", project: "Sunrise Eye Care", email: "sara@purview-healthcare.com" }),
  P({ emp_id: "U1", name: "Uma Submitter", department: "Submission", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "uma@purview-healthcare.com" })];
const fetchMock = async (url, init) => {
  if (url.includes("login.microsoftonline.com")) return J({ access_token: "t" });
  if (url.includes("graph.microsoft.com")) return graph(url, init);
  if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed });
  return J({ ok: false }, 404);
};
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|OneDrive|5 PM|Ledger)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { MS_TENANT_ID: "t", MS_CLIENT_ID: "c", MS_CLIENT_SECRET: "s", SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, tryOp, sha, app } = rig; const T = (fn) => tryOp(fn);
const DB = rig.backend.env.DB;
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
const claim = async (id) => (await rows("SELECT * FROM claims WHERE id = ?", id))[0];
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users, U = {};
for (const e of feed) { const u = users.find((x) => x.name === e.name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); U[e.emp_id] = { ...u, as: as((await login(u.email, "pw-" + u.email)).token) }; }
const cl = (await A("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
await DB.prepare("UPDATE clients SET posting_mode = 'person', posting_lead = ?, posting_backup = ?, submission_mode = 'person', submission_lead = ? WHERE id = ?").bind(U.P1.id, U.S1.id, U.U1.id, cl.id).run();
const pool = (await rows("SELECT * FROM claims WHERE client_id = ? AND state IN ('open','assigned') AND claim_no <> '' AND balance > 50 ORDER BY claim_no LIMIT 12", cl.id));
const amt = (c) => (c.billed != null ? c.billed : c.balance);
const serial = (iso) => Math.round(Date.parse(iso + "T00:00:00Z") / 86400000) + 25569;
const bookOf = (kind) => [...OD.books.values()].find((b) => b.kind === kind && b.sheets);
const put = (kind, rowNo, o) => { const b = bookOf(kind); const L = LAYOUT[kind]; const arr = b.sheets.Ledger[rowNo - 1] || []; for (const [h, v] of Object.entries(o)) { const c = L.find((x) => x.h === h); if (!c) throw new Error("no column " + h); arr[c.col - 1] = v; } b.sheets.Ledger[rowNo - 1] = arr; };
const cell = (kind, rowNo, h) => { const b = bookOf(kind); const c = LAYOUT[kind].find((x) => x.h === h); return ((b.sheets.Ledger[rowNo - 1] || [])[c.col - 1]); };
const later = (s = 130) => { NOW += s * 1000; };

S("The templates");
{
  for (const k of ["posting", "submission"]) {
    const wb = XLSX.read(Buffer.from(TPL[k], "base64"), { type: "buffer" });
    const head = XLSX.utils.sheet_to_json(wb.Sheets.Ledger, { header: 1 })[1].map((h) => String(h).replace(/ \*$/, ""));
    ok(k + ": the Ledger sheet's header row is the layout the sync reads", JSON.stringify(head) === JSON.stringify(LAYOUT[k].map((c) => c.h)), head);
    ok(k + ": Read me, Ledger and a hidden Lists sheet", JSON.stringify(wb.SheetNames) === JSON.stringify(["Read me", "Ledger", "Lists"]) && wb.Workbook.Sheets[2].Hidden === 1, [wb.SheetNames, wb.Workbook && wb.Workbook.Sheets]);
  }
  const fs2 = fs.readFileSync(path.join(REPO, "tools/ledger/ledger_posting.xlsx"));
  ok("the embedded posting template is the one tools/ledger/ledger_template.py made", fs2.toString("base64") === TPL.posting);
  const py = fs.readFileSync(path.join(REPO, "tools/ledger/ledger_template.py"), "utf8");
  ok("dropdowns (strict for Next step, Reason, Location, Emp ID, Supervisor decision), date and amount checks, a protected sheet", /errorStyle="stop" if strict/.test(py) && /"!A"/.test(py) && /"!D"/.test(py) && /"!F"/.test(py) && /"!H"/.test(py) && /type="date"/.test(py) && /type="decimal"/.test(py) && /p\.sheet = True/.test(py));
  ok("2.171.0: the Supervisor columns and Balance left are locked in the template, like the purple ones", /locked=\(groups\[h\] in \("back", "sup", "cat"\) or k == "formula"\)/.test(py) && /cell\.protection = Protection\(locked=True\)/.test(py));
  ok("the Emp ID is the only way to name a person in the ledger (no name columns for the team)", LAYOUT.posting.filter((c) => c.g !== "back").every((c) => !/name\)?$/i.test(c.h) || c.h === "Patient name"));
}

// header-based helpers: the file's own header row (row 2), so an older file without the new columns works too
const hcol = (kind, h) => bookOf(kind).sheets.Ledger[1].findIndex((x) => String(x).replace(/ \*$/, "") === h);
const hput = (kind, rowNo, o) => { const b = bookOf(kind); const arr = b.sheets.Ledger[rowNo - 1] || []; for (const [h, v] of Object.entries(o)) { const i = hcol(kind, h); if (i < 0) throw new Error("no column " + h); arr[i] = v; } b.sheets.Ledger[rowNo - 1] = arr; };
const hcell = (kind, rowNo, h) => (bookOf(kind).sheets.Ledger[rowNo - 1] || [])[hcol(kind, h)];
const OPT = { posting: ["Payment status"], submission: ["Responsibility", "Claim kind"] };
// make a book look like a file made before 2.173.0: drop the new columns from the header
const toOld = (kind) => { const b = bookOf(kind); const keep = LAYOUT[kind].map((c, i) => (c.opt ? -1 : i)).filter((i) => i >= 0); b.sheets.Ledger[1] = keep.map((i) => b.sheets.Ledger[1][i]); };
// and back to the new layout: the empty new columns put back in their places
const toNew = (kind) => { const b = bookOf(kind); const old = b.sheets.Ledger.map((r) => r.slice()); const oh = old[1].map((x) => String(x).replace(/ \*$/, ""));
  b.sheets.Ledger = old.map((r, n) => (n === 0 ? r : n === 1 ? LAYOUT[kind].map((c) => c.h + (c.need ? " *" : "")) : LAYOUT[kind].map((c) => { const i = oh.indexOf(c.h); return i < 0 ? "" : r[i]; }))); };

S("The templates and the lists");
{
  for (const [k, hs] of Object.entries(OPT)) ok(k + ": the new columns are in the layout and marked optional", hs.every((h) => { const c = LAYOUT[k].find((x) => x.h === h); return c && c.opt === true && c.g === "work"; }), LAYOUT[k].filter((c) => c.opt));
  ok("only the new columns are optional", LAYOUT.posting.filter((c) => c.opt).map((c) => c.h).join() === "Category,Payment status" && LAYOUT.submission.filter((c) => c.opt).map((c) => c.h).join() === "Category,Responsibility,Claim kind");
  const LL = JSON.parse(W.match(/const LEDGER_LISTS = (\{.*?\});\n/)[1]);
  ok("Payment type has Charge back; Payment status is Posted / Resolved", LL.posting.modes.includes("Charge back") && JSON.stringify(LL.posting.pstatus) === '["Posted","Resolved"]');
  ok("Responsibility and Claim kind lists (NAEC)", JSON.stringify(LL.submission.resp) === '["MBC responsibility","Office responsibility","Medicare crossover","Voucher claim"]' && JSON.stringify(LL.submission.kinds) === '["Exam","Glasses","Contact lens","Voucher"]');
  const ps = LAYOUT.posting.map((c) => c.h);
  ok("Payment status sits right after Balance left (the Excel formula letters stay right)", ps.indexOf("Payment status") === ps.indexOf("Balance left") + 1, ps);
  for (const k of ["posting", "submission"]) { const wb = XLSX.read(Buffer.from(TPL[k], "base64"), { type: "buffer" }); const head = XLSX.utils.sheet_to_json(wb.Sheets.Ledger, { header: 1 })[1].map((h) => String(h).replace(/ \*$/, ""));
    ok(k + ": the template file has the new columns", OPT[k].every((h) => head.includes(h)), head); }
}

const r0 = await A("ledger.create", { client_id: cl.id });
const LP = r0.ledgers.find((l) => l.kind === "posting"), LS = r0.ledgers.find((l) => l.kind === "submission");
const day = serial("2026-12-08");
const base = (c) => ({ "Claim # / Invoice": c.claim_no, "Patient name": c.patient, DOS: c.dos ? serial(c.dos) : "", Location: "Downtown", Payer: c.payer, Billed: amt(c), "Date worked": day });
const [c1, c2, c3, c4, c5, c6] = pool;

S("A ledger file made before the new columns still syncs");
{
  toOld("posting"); toOld("submission");
  hput("posting", 3, { ...base(c1), "Posted by (Emp ID)": "P1", "Check / EFT #": "EFT2001", "Check / EFT date": day, "Payment type": "EFT", "Posted date": day, Allowed: amt(c1) - 10, Paid: amt(c1) - 10, Adjustment: 10, "Next step": "Posted - closed" });
  hput("submission", 3, { ...base(c2), "Submitted by (Emp ID)": "U1", "Submission date": day, "Submission type": "Fresh claim", "Mode": "Electronic", "Status": "Submitted", "Next step": "Submitted - AR follow up" });
  const rp = (await U.P1.as("ledger.sync", { id: LP.id })).results[0];
  ok("posting (no Payment status column): the sync reads the row", rp.ok && rp.rows === 1, rp);
  ok("Brahmastra wrote its result in the file's own Brahmastra result column", hcell("posting", 3, "Brahmastra result") === "Test mode: close the claim", bookOf("posting").sheets.Ledger[2]);
  ok("the purple columns landed by header: Row ID and Synced on in their own columns", /^R[0-9A-F]{9}$/.test(hcell("posting", 3, "Row ID")) && / IST$/.test(hcell("posting", 3, "Synced on")));
  const rs = (await U.U1.as("ledger.sync", { id: LS.id })).results[0];
  ok("submission (no Responsibility / Claim kind): the sync reads the row", rs.ok && rs.rows === 1, rs);
  ok("submission row judged as before", /^Test mode/.test(hcell("submission", 3, "Brahmastra result")), hcell("submission", 3, "Brahmastra result"));
}

S("Adding the empty new columns later changes nothing");
{
  const h0 = (await rows("SELECT rid, hash, acted_hash FROM ledger_rows WHERE ledger_id = ?", LS.id))[0];
  toNew("submission"); later();
  const rs = (await U.U1.as("ledger.sync", { id: LS.id })).results[0];
  const h1 = (await rows("SELECT rid, hash, acted_hash FROM ledger_rows WHERE ledger_id = ?", LS.id))[0];
  ok("the row keeps its version (hash) and nothing new is acted on", rs.ok && h1.rid === h0.rid && h1.hash === h0.hash && rs.acted === 0, [h0, h1, rs]);
  hput("submission", 3, { "Responsibility": "Office responsibility", "Claim kind": "Glasses" }); later();
  const rs2 = (await U.U1.as("ledger.sync", { id: LS.id })).results[0];
  const h2 = (await rows("SELECT hash FROM ledger_rows WHERE ledger_id = ?", LS.id))[0];
  ok("filling them in is a real change (new version), still a good row", rs2.ok && h2.hash !== h0.hash && /^Test mode/.test(hcell("submission", 3, "Brahmastra result")), [h2, hcell("submission", 3, "Problem")]);
  const rr = await U.U1.as("ledger.rows", { id: LS.id });
  ok("the board gets Responsibility and Claim kind", rr.rows[0].data && rr.rows[0].data["Responsibility"] === "Office responsibility" && rr.rows[0].data["Claim kind"] === "Glasses", rr.rows[0].data);
}

S("The new columns are checked");
{
  toNew("posting");
  hput("posting", 4, { ...base(c3), "Posted by (Emp ID)": "P1", "Check / EFT #": "EFT2002", "Check / EFT date": day, "Payment type": "EFT", "Posted date": day, Allowed: amt(c3), Paid: amt(c3), "Payment status": "Done", "Next step": "Posted - closed" });
  hput("posting", 5, { ...base(c4), "Posted by (Emp ID)": "P1", "Check / EFT #": "CB-9", "Check / EFT date": day, "Payment type": "Charge back", "Posted date": day, Paid: -40, "Payment status": "Posted", "Next step": "Posted - closed" });
  hput("posting", 6, { ...base(c5), "Posted by (Emp ID)": "P1", "Check / EFT #": "EFT2003", "Check / EFT date": day, "Payment type": "EFT", "Posted date": day, Allowed: amt(c5), Paid: amt(c5), "Payment status": "Resolved", "Next step": "Posted - closed" });
  hput("submission", 4, { ...base(c6), "Submitted by (Emp ID)": "U1", "Submission date": day, "Submission type": "Fresh claim", "Mode": "Electronic", "Status": "Submitted", "Responsibility": "Somebody", "Claim kind": "Shoes", "Next step": "Submitted - AR follow up" });
  later(); await U.P1.as("ledger.sync", { id: LP.id }); await U.U1.as("ledger.sync", { id: LS.id });
  ok("a Payment status not in the list is a problem", /Payment status "Done" is not in the list/.test(hcell("posting", 4, "Problem")), hcell("posting", 4, "Problem"));
  ok("a charge back on Posted - closed: the problem says to pick Posted - balance left", /A charge back leaves a balance: pick Posted - balance left/.test(hcell("posting", 5, "Problem")), hcell("posting", 5, "Problem"));
  ok("Resolved with good amounts: closes as before", hcell("posting", 6, "Brahmastra result") === "Test mode: close the claim", [hcell("posting", 6, "Brahmastra result"), hcell("posting", 6, "Problem")]);
  ok("Responsibility and Claim kind not in the list are problems", /Responsibility "Somebody" is not in the list/.test(hcell("submission", 4, "Problem")) && /Claim kind "Shoes" is not in the list/.test(hcell("submission", 4, "Problem")), hcell("submission", 4, "Problem"));
  const rr = await U.P1.as("ledger.rows", { id: LP.id });
  const r6 = rr.rows.find((x) => x.row_no === 6);
  ok("the board gets Payment status and Check / EFT date", r6.data["Payment status"] === "Resolved" && r6.data["Check / EFT date"] != null && r6.data["Check / EFT date"] !== "", r6.data);
}

S("The page: cards, filters, then the rows; the console is the Breakdown popup (owner, 23 Dec 2026, 2.246.0)");
{
  const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), html = fs.readFileSync(path.join(REPO, "index.html"), "utf8");
  ok("the console is off the page: only in the Breakdown popup", /function LedgerConsole\(\{ rows, posting, f, setF \}\)/.test(src) && (src.match(/<LedgerConsole /g) || []).length === 1 && /showBreak && <Modal wide title=\{"Breakdown: "/.test(src) && !/Hide console/.test(src) && !/Show console/.test(src));
  ok("posting cards: Payments posted, Charge backs, Supervisor review, Needs fixing", ["Payments posted", "Charge backs", "Supervisor review", "Needs fixing"].every((s) => src.match(/const LEDGER_TABS = [\s\S]*?\]\];/)[0].includes(s)));
  ok("submission cards: Submitted, Not submitted yet, MBC / Office responsibility", ["\"Submitted\"", "Not submitted yet", "MBC responsibility", "Office responsibility"].every((s) => src.match(/const LEDGER_TABS = [\s\S]*?\]\];/)[0].includes(s)));
  ok("every card and bar is a filter (month, payment status, responsibility, claim kind, card)", /pstat: "", resp: "", ckind: "", month: ""/.test(src) && /ledgerMonth\(r, posting\) === f\.month/.test(src) && /ledgerIsCb/.test(src) && /ledgerIsSubmitted/.test(src) && /base\.filter\(\(r\) => ledgerOn\(r, f\.tab\)\)/.test(src));
  {
    // the cards' own rule, on made-up rows
    const cut = (a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a)));
    const ledgerOn = new Function(cut("const LEDGER_TABS =", "const LEDGER_ACTS") + cut("const ledgerNum =", "const ledgerCode") + cut("const ledgerD =", "/* 2.186.0") + cut("const ledgerIsCb =", "const fmtUsd0") + "return ledgerOn;")();
    const r = (status, data = {}, x = {}) => ({ status, data, gone: 0, result: "", ...x });
    ok("a charge back is on Charge backs, not on Payments posted", ledgerOn(r("closed", { Paid: "-40" }), "cb") && !ledgerOn(r("closed", { Paid: "-40" }), "paid") && ledgerOn(r("closed", { Paid: "40" }), "paid"));
    ok("Submitted and Not submitted yet split the rows", ledgerOn(r("submitted", { Status: "Accepted" }), "submitted") && !ledgerOn(r("submitted", { Status: "Accepted" }), "pending") && ledgerOn(r("problem", { Status: "Pending" }), "pending"));
    ok("Needs fixing takes kept open, to check and on hold; All rows takes everything", ["problem", "check", "hold"].every((k) => ledgerOn(r(k), "fix")) && !ledgerOn(r("closed"), "fix") && ledgerOn(r("closed"), ""));
    ok("Supervisor review and Sent to client", ledgerOn(r("review"), "review") && ledgerOn(r("sent", {}, { result: "Sent to client" }), "client") && !ledgerOn(r("sent", {}, { result: "Sent to client" }), "ar"));
  }
  ok("client wise: more than one client starts on the client list, one ledger at a time", /function LedgerClients\(/.test(src) && /clients\.length === 1 \? clients\[0\]\[0\]/.test(src) && /aria-label="Client"/.test(src));
  ok("card and popup styles", /\.ledger-cards\{/.test(html) && /\.ledger-console\{/.test(html) && /\.lc-bar\.neg i\{/.test(html));
  ok("versions", /const VERSION = "2\.(?:(?:2\d\d|1(?:7[3-9]|[89]\d))|[2-9]\d\d)\.\d+"/.test(W) && /const APP_VERSION = "2\.(?:[3-9]\d\d|2\d\d|1(?:8[6-9]|9\d))\.\d+"/.test(src));
}

const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
