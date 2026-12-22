/* Suite 195 (A to Z bug test, 22 Dec 2026): the Fax entry ledger when things go wrong or the month ends. The same claim typed twice
   before one sync; a sync cut off half way; December's rows worked in January; Create new on its Files line. Made-up people and
   patients only (Testpatient; a fake Microsoft Graph). */
import fs from "fs"; import path from "path"; import { createRequire } from "module";
import { makeRig, REPO } from "./rig.mjs";
const require = createRequire(import.meta.url); const XLSX = require("xlsx");
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 900))); };
const IST = 330 * 60000, atIST = (iso, hm) => Date.parse(iso + "T" + hm + ":00Z") - IST;
let NOW = atIST("2026-12-28", "10:00");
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
const fax = (n, o = {}) => ({ "Entry Date": serial("2026-12-24"), "Fax Date": serial("2026-12-23"), "Entered By (Emp ID)": "D1", "Patient Name": "Testpatient Fax" + n, DOB: serial("1990-03-08"),
  Insurance: "MERIDIAN", Type: "Medical", DOS: serial("2026-11-1" + (n % 10)), Location: loc, "Total Charges": 245, "File Name": "12.07.2026 01", "Page No.": n, "Auth#": "N/A", "Primary Ins ID#": "45390577" + n, ...o });
const claimsBefore = (await rows("SELECT COUNT(*) AS n FROM claims WHERE client_id = ?", cl.id))[0].n;

S("Make the Fax entry ledger");

const step = async (id) => (await rows("SELECT * FROM handoffs WHERE claim_id = ? AND dept = 'submission' ORDER BY created_at DESC", id))[0];
const waitUntil = async () => { const ps = []; await rig.worker.default.scheduled({ cron: "* * * * *" }, rig.backend.env, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); };
await A("ledger.create", { client_id: cl.id, kind: "fax" });
let LF = (await A("ledger.list", { client_id: cl.id })).ledgers.find((l) => l.kind === "fax");
await A("ledger.setMode", { id: LF.id, mode: "live", note: "made-up check, going live" });

S("The same patient and DOS typed twice before one sync");
put(3, fax(1)); put(4, fax(1, { "Page No.": 9 })); put(5, fax(2));
later(); const s1 = await T(() => U.U1.as("ledger.sync", { id: LF.id }));
ok("the sync does not stop", s1.ok && s1.r.results[0].ok, s1);
const f1 = await rows("SELECT * FROM claims WHERE client_id = ? AND patient = 'Testpatient Fax1'", cl.id), f2 = await rows("SELECT * FROM claims WHERE client_id = ? AND patient = 'Testpatient Fax2'", cl.id);
ok("one claim for the pair, one for the other row", f1.length === 1 && f2.length === 1, [f1.length, f2.length]);
ok("both are on the Submission desk", f1[0] && f2[0] && !!(await step(f1[0].id)) && !!(await step(f2[0].id)));
ok("the second row says it is linked", cell(3, "Brahmastra result") === "Sent to the Submission desk" && cell(4, "Brahmastra result") === "Already in Brahmastra: linked", [cell(3, "Brahmastra result"), cell(4, "Brahmastra result")]);

S("A sync cut off after the claims were stored, before the desk had them");
put(6, fax(3)); 
{ const real = DB.batch.bind(DB); let hit = 0; DB.batch = (st) => { hit++; if (hit === 2) { DB.batch = real; throw new Error("made-up: the server stopped here"); } return real(st); };
  later(); await T(() => U.U1.as("ledger.sync", { id: LF.id })); DB.batch = real; }
const c3 = (await rows("SELECT * FROM claims WHERE client_id = ? AND patient = 'Testpatient Fax3'", cl.id))[0];
ok("(set-up) the claim is there with no desk step", !!c3 && !(await step(c3.id)), c3 && c3.handoff_status);
later(); await U.U1.as("ledger.sync", { id: LF.id });
ok("the next sync puts it on the Submission desk", c3 && !!(await step(c3.id)), cell(6, "Brahmastra result"));

S("Month end: December's rows still get their status in January");
NOW = atIST("2027-01-12", "11:00"); await DB.prepare("UPDATE sessions SET expires_at = expires_at + ?").bind(90 * 86400000).run();
const tok2 = as((await login(U.U1.email, "pw-" + U.U1.email)).token);
await tok2("handoffs.close", { id: (await step(f2[0].id)).id, outcome: "complete", proof: { date: "2027-01-12", ref: "BATCHJAN" }, note: "Sent, made-up" });
await waitUntil();
ok("the December ledger shows Submitted", cell(5, "Submission status") === "Submitted" && /BATCHJAN/.test(cell(5, "Submission comment") || ""), [cell(5, "Submission status"), cell(5, "Submission comment")]);

S("Files table: Edit > Create new on the Fax entry ledger");
const A2 = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
const n1 = await T(() => A2("files.set", { client_id: cl.id, key: "ledger:" + LF.id, action: "new" }));
ok("a new Fax entry ledger file is made in the Submission folder", n1.ok && n1.r.made && /Fax Entry Ledger.*\(2\)\.xlsx/.test(n1.r.path), n1);

Date.now = realNow;
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
