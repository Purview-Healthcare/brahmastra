/* Suite 194 (2.202.0 / page 2.218.0): the Fax entry ledger (owner, 21 Dec 2026, REC). Data entry types each fax claim in the month's
   Fax entry ledger (Entered By = Emp ID); Brahmastra puts each row that has what it needs on the Submission desk (as for every client:
   no Assigned to, no routing), the Submission person works it in Brahmastra, and Brahmastra writes the status back into the purple
   columns. Counts by Emp ID on the Submission desk page (ledger.faxBoard). Made-up people and patients only (Testpatient; a fake
   Microsoft Graph). */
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

// ---- a fake OneDrive: folders, files, and the ledger workbooks (Ledger and Lists sheets by name) ----
const OD = { items: new Map(), seq: 0, books: new Map(), calls: [] };
const mk = (name, parent, kind) => { const id = "it" + (++OD.seq); const it = { id, name, parent, kind, webUrl: "https://od.example/" + id }; OD.items.set(id, it);
  if (kind === "file") { const k = /^Posting Ledger/.test(name) ? "posting" : /^Submission Ledger/.test(name) ? "submission" : /^Fax Entry Ledger/.test(name) ? "fax" : "";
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
  P({ emp_id: "B1", name: "Bea Biller", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "bea@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Dee Entry", department: "Submission", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "dee@purview-healthcare.com" }),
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

const serial = (iso) => Math.round(Date.parse(iso + "T00:00:00Z") / 86400000) + 25569;
const bookOf = (kind) => [...OD.books.values()].find((b) => b.kind === kind && b.sheets);
const put = (rowNo, o) => { const b = bookOf("fax"); const L = LAYOUT.fax; const arr = b.sheets.Ledger[rowNo - 1] || []; for (const [h, v] of Object.entries(o)) { const c = L.find((x) => x.h === h); if (!c) throw new Error("no column " + h); arr[c.col - 1] = v; } b.sheets.Ledger[rowNo - 1] = arr; };
const cell = (rowNo, h) => { const b = bookOf("fax"); const c = LAYOUT.fax.find((x) => x.h === h); return ((b.sheets.Ledger[rowNo - 1] || [])[c.col - 1]); };
const later = (s = 130) => { NOW += s * 1000; };
const loc = (await rows("SELECT name FROM locations WHERE client_id = ? AND active = 1 ORDER BY name LIMIT 1", cl.id))[0].name;
const fax = (n, o = {}) => ({ "Entry Date": serial("2026-12-08"), "Fax Date": serial("2026-12-07"), "Entered By (Emp ID)": "D1", "Patient Name": "Testpatient Fax" + n, DOB: serial("1990-03-08"),
  Insurance: "MERIDIAN", Type: "Medical", DOS: serial("2026-11-1" + (n % 10)), Location: loc, "Total Charges": 245, "File Name": "12.07.2026 01", "Page No.": n, "Auth#": "N/A", "Primary Ins ID#": "45390577" + n, ...o });
const claimsBefore = (await rows("SELECT COUNT(*) AS n FROM claims WHERE client_id = ?", cl.id))[0].n;

S("Make the Fax entry ledger");
const mk1 = await A("ledger.create", { client_id: cl.id, kind: "fax" });
const LF = (await A("ledger.list", { client_id: cl.id })).ledgers.find((l) => l.kind === "fax");
ok("ledger.create kind fax makes one ledger (only the fax one)", mk1.ledgers.length === 1 && mk1.ledgers[0].kind === "fax" && mk1.ledgers[0].made, mk1);
ok("it is listed as Fax entry ledger, in the Submission folder, Test mode", LF && LF.label === "Fax entry ledger" && /Production › Submission › Fax Entry Ledger/.test(LF.path) && LF.mode === "would", LF);
ok("the file has the fax columns (Entered By, Patient Name, ... Row ID)", bookOf("fax").sheets.Ledger[1].join("|").includes("Entered By (Emp ID) *") && bookOf("fax").sheets.Ledger[1].includes("Row ID"));
ok("no Assigned to column (owner)", !LAYOUT.fax.some((c) => /assign/i.test(c.h)));
ok("the Submission person sees it, a poster does not", (await U.U1.as("ledger.list", { client_id: cl.id })).ledgers.some((l) => l.kind === "fax") && !(await U.P1.as("ledger.list", { client_id: cl.id })).ledgers.some((l) => l.kind === "fax"));
{ // a ledger whose file was put in the folder by hand (plain address): the next sync gives it the team's edit link
  await rows("UPDATE ledgers SET web_url = 'https://x-my.sharepoint.com/personal/a/_layouts/15/Doc.aspx?x=1' WHERE id = ?", LF.id);
  await A("ledger.sync", { id: LF.id }); const u = (await rows("SELECT web_url FROM ledgers WHERE id = ?", LF.id))[0].web_url;
  ok("a plain file address becomes the team's edit link at the next sync", /\/share\//.test(u), u); }
const mk2 = await A("ledger.create", { client_id: cl.id, kind: "fax" });
ok("asking again keeps the one there", !mk2.ledgers[0].made && mk2.ledgers[0].id === LF.id);
const plain = await A("ledger.create", { client_id: cl.id });
ok("Make this month's ledgers still makes Posting and Submission only", plain.ledgers.map((l) => l.kind).join(",") === "posting,submission", plain);

S("Test mode: nothing is sent, the rows say what is missing");
put(3, fax(1)); put(4, fax(2, { DOS: "" })); put(5, fax(3, { Type: "Glasses" })); put(6, fax(4, { "Entered By (Emp ID)": "ZZ9" })); put(7, fax(5, { "File Name": "" }));
later(); const s1 = (await U.U1.as("ledger.sync", { id: LF.id })).results[0];
ok("sync reads 5 rows", s1.ok && s1.rows === 5, s1);
ok("a good row: Test mode: add to the Submission desk", cell(3, "Brahmastra result") === "Test mode: add to the Submission desk", cell(3, "Brahmastra result"));
ok("DOS missing: Needs fixing, not sent", cell(4, "Brahmastra result") === "Needs fixing: not sent" && /DOS missing/.test(cell(4, "Problem")), [cell(4, "Brahmastra result"), cell(4, "Problem")]);
ok("Type not Vision / Medical: Needs fixing", /Type must be Vision or Medical/.test(cell(5, "Problem")), cell(5, "Problem"));
ok("an Emp ID not in Shastra: Needs fixing", /Emp ID ZZ9 is not in Shastra/.test(cell(6, "Problem")), cell(6, "Problem"));
ok("File Name missing is flagged but the row still goes (Test mode)", /File Name missing/.test(cell(7, "Problem")) && cell(7, "Brahmastra result") === "Test mode: add to the Submission desk", [cell(7, "Problem"), cell(7, "Brahmastra result")]);
ok("each row has a Row ID and a Synced on", [3, 4, 5, 6, 7].every((r) => /^F[0-9A-F]{9}$/.test(cell(r, "Row ID")) && /IST$/.test(cell(r, "Synced on"))));
ok("no claim was added in Test mode", (await rows("SELECT COUNT(*) AS n FROM claims WHERE client_id = ?", cl.id))[0].n === claimsBefore);
ok("the sheet is protected again after the write", bookOf("fax").protected === true);

S("Live: the rows go to the Submission desk as for every client");
await A("ledger.setMode", { id: LF.id, mode: "live", note: "Owner checked the would-do rows, made-up" });
later(); const s2 = (await U.U1.as("ledger.sync", { id: LF.id })).results[0];
ok("2 rows sent (3 and 7), 3 still to fix", s2.acted === 2 && s2.counts.desk === 2 && s2.counts.problem === 3, s2);
const k3 = (await rows("SELECT * FROM claims WHERE client_id = ? AND patient = 'Testpatient Fax1'", cl.id))[0];
ok("the claim is made from the row: patient, payer, DOS, charges, location", k3 && k3.payer === "MERIDIAN" && k3.dos === "2026-11-11" && Math.abs(k3.billed - 245) < 0.01 && !!k3.location_id && /^BR-/.test(k3.claim_no), k3);
{ // 2.265.0: the charge corrected in the sheet after the claim was made
  put(3, { "Total Charges": 310 }); later(); await U.U1.as("ledger.sync", { id: LF.id }); const c = (await rows("SELECT billed, balance FROM claims WHERE id = ?", k3.id))[0];
  ok("the charge changed in the ledger: charge and balance follow", k3.balance === 245 && c.billed === 310 && c.balance === 310, c);
  await rows("UPDATE claims SET balance = 50 WHERE id = ?", k3.id); put(3, { "Total Charges": 320 }); later(); await U.U1.as("ledger.sync", { id: LF.id });
  ok("a claim part paid keeps its balance", (await rows("SELECT balance FROM claims WHERE id = ?", k3.id))[0].balance === 50); }
const raw3 = JSON.parse(k3.raw_json);
ok("the fax details are on the claim (DOB, Ins ID, File, Page, Entered By, Source)", raw3.DOB === "03/08/1990" && raw3["Primary Ins ID#"] === "453905771" && raw3["File Name"] === "12.07.2026 01" && raw3["Page No."] === "1" && raw3["Entered By (Emp ID)"] === "D1" && raw3.Source === "Fax entry ledger", raw3);
const h3 = (await rows("SELECT * FROM handoffs WHERE claim_id = ? AND dept = 'submission'", k3.id))[0];
ok("a Submission hand-off for the client's Submission person", h3 && h3.lead_id === U.U1.id && ["pending", "assigned"].includes(h3.status), h3);
ok("given to nobody else (no Assigned to)", h3 && !h3.assigned_to, h3 && h3.assigned_to);
ok("the claim is In process, With Submission", k3.state === "in_process" && k3.handoff_status === "with_submission", [k3.state, k3.handoff_status]);
const ev3 = await rows("SELECT * FROM claim_events WHERE claim_id = ? ORDER BY at", k3.id);
ok("the history says who entered it (Dee Entry, Fax entry ledger)", ev3.some((e) => e.kind === "typed" && e.user_name === "Dee Entry" && e.text === "Fax entry ledger"), ev3.map((e) => [e.kind, e.user_name, e.text]));
ok("the sheet: Sent to the Submission desk, On the Submission desk", cell(3, "Brahmastra result") === "Sent to the Submission desk" && cell(3, "Inventory status") === "On the Submission desk" && (cell(3, "Submission status") || "") === "", [cell(3, "Brahmastra result"), cell(3, "Inventory status")]);
const subLedger = (await A("ledger.list", { client_id: cl.id })).ledgers.find((l) => l.kind === "submission");
const queued = await rows("SELECT COUNT(*) AS n FROM ledger_out WHERE ledger_id = ?", subLedger.id).catch(() => [{ n: 0 }]);
ok("nothing is queued into the Submission ledger for these claims", queued[0].n === 0, queued);
later(); const s3 = (await U.U1.as("ledger.sync", { id: LF.id })).results[0];
ok("a second sync adds nothing again", s3.acted === 0 && (await rows("SELECT COUNT(*) AS n FROM claims WHERE client_id = ? AND patient LIKE 'Testpatient Fax%'", cl.id))[0].n === 2, s3);

S("The Submission person sets the status in Brahmastra: written back to the sheet");
await U.U1.as("handoffs.close", { id: h3.id, outcome: "complete", proof: { date: "2026-12-09", ref: "BATCH77" }, note: "Sent via clearinghouse, made-up" });
const k7 = (await rows("SELECT * FROM claims WHERE client_id = ? AND patient = 'Testpatient Fax5'", cl.id))[0];
const h7 = (await rows("SELECT * FROM handoffs WHERE claim_id = ? AND dept = 'submission'", k7.id))[0];
await U.U1.as("handoffs.close", { id: h7.id, outcome: "client", reason: "Authorization", note: "Auth expired, asked the office, made-up" });
later(); await U.U1.as("ledger.sync", { id: LF.id });
ok("Submitted: status, date, comment, the submitter's Emp ID", cell(3, "Submission status") === "Submitted" && cell(3, "Submission date") === "12/09/2026" && /clearinghouse/.test(cell(3, "Submission comment")) && /BATCH77/.test(cell(3, "Submission comment")) && cell(3, "Submitted by (Emp ID)") === "U1",
  [cell(3, "Submission status"), cell(3, "Submission date"), cell(3, "Submission comment"), cell(3, "Submitted by (Emp ID)")]);
ok("Inventory status: Submitted - AR follow up (with the date)", /^Submitted - AR follow up \d\d\/\d\d\/\d{4}$/.test(cell(3, "Inventory status")), cell(3, "Inventory status"));
ok("the claim went to AR for follow up (as for every client)", (await claim(k3.id)).handoff_status === "submitted");
ok("Need Client Assistance: status, reason and note, Emp ID", cell(7, "Submission status") === "Need Client Assistance" && /Authorization: Auth expired/.test(cell(7, "Submission comment")) && cell(7, "Submitted by (Emp ID)") === "U1" && cell(7, "Inventory status") === "Pending - Need Client Assistance",
  [cell(7, "Submission status"), cell(7, "Submission comment"), cell(7, "Submitted by (Emp ID)"), cell(7, "Inventory status")]);

S("Fix a row in the sheet: sent at the next sync");
put(4, { DOS: serial("2026-11-20") });
later(); const s4 = (await U.U1.as("ledger.sync", { id: LF.id })).results[0];
ok("row 4 is sent now", s4.acted === 1 && cell(4, "Brahmastra result") === "Sent to the Submission desk" && (cell(4, "Problem") || "") === "", [s4, cell(4, "Brahmastra result"), cell(4, "Problem")]);
put(8, fax(1));
later(); await U.U1.as("ledger.sync", { id: LF.id });
ok("the same patient and DOS again: linked to the claim there, not added twice", cell(8, "Brahmastra result") === "Already in Brahmastra: linked" && (await rows("SELECT COUNT(*) AS n FROM claims WHERE client_id = ? AND patient = 'Testpatient Fax1'", cl.id))[0].n === 1, cell(8, "Brahmastra result"));

S("Counts by Emp ID on the Submission desk page");
const fbA = (await A("ledger.faxBoard", {})).ledgers.find((l) => l.id === LF.id);
const d1 = fbA.by_emp.find((x) => x.emp === "D1"), u1 = fbA.by_emp.find((x) => x.emp === "U1");
ok("the admin sees everyone: D1 entered 5 rows (row 6 has ZZ9)", fbA.all && d1 && d1.entered === 5 && d1.name === "Dee Entry", fbA.by_emp);
ok("U1 worked 2: Submitted 1 (row 8 is the same claim: 2), Need Client 1", u1 && u1.submitted === 2 && u1.client === 1, u1);
ok("rows to fix: 5 and 6, with what to fix", fbA.fix_n === 2 && fbA.fix.map((x) => x.row).join(",") === "5,6" && /Type must be/.test(fbA.fix[0].problem), fbA.fix);
ok("the ledger link and Live are there", fbA.web_url && fbA.mode === "live");
const fbD0 = (await U.D1.as("ledger.faxBoard", {})).ledgers.find((l) => l.id === LF.id);
ok("data entry not on the client's Submission team does not see it", !fbD0, fbD0);
// "all users are assigned in Brahmastra" (owner): data entry is on the client's Submission team
await A("clients.saveDeskTeam", { client_id: cl.id, dept: "submission", team: [U.U1.id, U.D1.id] });
const fbD = (await U.D1.as("ledger.faxBoard", {})).ledgers.find((l) => l.id === LF.id);
ok("data entry (not a supervisor) sees only their own: D1 counts, their rows to fix", fbD && !fbD.all && fbD.web_url && fbD.by_emp.length === 1 && fbD.by_emp[0].emp === "D1" && fbD.fix.every((x) => x.emp === "D1") && fbD.fix_n === 1, fbD, fbD);
later(); const sD = await T(() => U.D1.as("ledger.sync", { id: LF.id }));
ok("data entry on the team can press Sync now", sD.ok && sD.r.results[0].ok && sD.r.results[0].by === "Dee Entry", sD);
const fbP = (await U.P1.as("ledger.faxBoard", {})).ledgers;
ok("a poster does not see the fax ledger", !fbP.some((l) => l.id === LF.id));

S("Every column of data entry is on the claim, and a correction follows (2.266.0)");
{
  const one = async (n) => (await rows("SELECT * FROM claims WHERE client_id = ? AND patient = ?", cl.id, n))[0], go = async () => { later(); return (await U.U1.as("ledger.sync", { id: LF.id })).results[0]; };
  const c0 = await claim(k3.id), n0 = (await rows("SELECT COUNT(*) AS n FROM claims WHERE client_id = ?", cl.id))[0].n;
  put(3, { "Patient Name": "Testpatient Renamed", DOS: serial("2026-11-09"), Insurance: "AETNA", "Auth#": "AU-55", DOB: serial("1950-02-03") }); await go();
  const c = await claim(k3.id), raw = JSON.parse(c.raw_json);
  ok("patient, DOS and payer corrected on the same claim", c.patient === "Testpatient Renamed" && c.dos === "2026-11-09" && c.payer === "AETNA" && c.age_days === c0.age_days + 2, c);
  ok("the other columns too, a DOB before 1955 is a date", raw["Auth#"] === "AU-55" && raw.DOB === "02/03/1950" && raw["Patient Name"] === "Testpatient Renamed" && raw.DOS === "11/09/2026", raw);
  ok("no second claim", (await rows("SELECT COUNT(*) AS n FROM claims WHERE client_id = ?", cl.id))[0].n === n0);
  ok("the made-up BR- number and the keys follow the name and DOS", c.fp_key !== c0.fp_key && c.match_key === "fp:" + c.fp_key && /^BR-/.test(c.claim_no) && c.claim_no !== c0.claim_no, [c0.claim_no, c.claim_no, c.match_key]);
  const evs = async () => (await rows("SELECT text FROM claim_events WHERE claim_id = ? AND text LIKE 'Corrected in the%'", k3.id)); ok("the timeline says what was corrected, once", (await evs()).length === 1 && /Patient Name/.test((await evs())[0].text), await evs());
  await go(); ok("read again: nothing more", (await evs()).length === 1);
  put(3, { "Auth#": "" }); await go(); ok("a cell made empty takes nothing away", JSON.parse((await claim(k3.id)).raw_json)["Auth#"] === "AU-55");
  put(3, { DOS: "soon" }); await go(); ok("a DOS that is no date changes nothing", (await claim(k3.id)).dos === "2026-11-09"); put(3, { DOS: serial("2026-11-09") }); await go();
  // a column the team added to the sheet by itself
  const L0 = bookOf("fax").sheets.Ledger, w = LAYOUT.fax.length + 2; L0[1][w] = "Referring doctor"; L0[2][w] = "Dr Sample"; put(9, fax(6)); L0[8][w] = "Dr New"; await go();
  ok("a column added by the team reaches the claim", JSON.parse((await claim(k3.id)).raw_json)["Referring doctor"] === "Dr Sample" && JSON.parse((await one("Testpatient Fax6")).raw_json)["Referring doctor"] === "Dr New");
  await rows("UPDATE claims SET state = 'closed' WHERE id = ?", k3.id); put(3, { Insurance: "CIGNA" }); await go(); ok("a closed claim is left alone", (await claim(k3.id)).payer === "AETNA"); await rows("UPDATE claims SET state = ? WHERE id = ?", c.state, k3.id);
}

S("Rows deleted after they were sent: kept, the team leads are told");
const b = bookOf("fax"); b.sheets.Ledger[7] = [];
later(); const s5 = (await U.U1.as("ledger.sync", { id: LF.id })).results[0];
ok("the sync notes 1 row gone", s5.gone === 1, s5);
ok("the claim stays", !!(await claim(k3.id)));

S("Page: the strip and the button");
const APP = fs.readFileSync(path.join(REPO, "app", "app.jsx"), "utf8");
ok("the client box is on top of the desk and moves the ledger too; on All clients the fax ledger is only a button (owner, 24 Dec 2026)", APP.indexOf("row desk-client") < APP.indexOf('{desk !== "posting" && <FaxLedgerStrip') && /client=\{clientId\} onClient=\{setClientId\}/.test(APP) && /if \(!clientId && !only\) return <div className="row fax-pick"/.test(APP));
ok("FaxLedgerStrip on the desk page (not for posting)", /function FaxLedgerStrip/.test(APP) && /desk !== "posting" && <FaxLedgerStrip/.test(APP));
ok("Make Fax entry ledger on the client card", /Make Fax entry ledger/.test(APP) && /kind: "fax"/.test(APP));
ok("the Fax entry ledger label", /fax: "Fax entry ledger"/.test(APP));

Date.now = realNow;
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
