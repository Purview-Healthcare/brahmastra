/* Suite 300 (owner, 31 Dec 2026; server 2.311.0 / page 2.358.0): the box of what earlier months left open with Submission, and an earlier month's ledger is read
   while a row in it is open. Made-up people only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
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
  if (OD.down) return J({ error: { message: "down" } }, 503);
  if (OD.busy && m === "PATCH") return J({ error: { message: "The file is locked" } }, 423);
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
  P({ emp_id: "B1", name: "Bea Biller", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "bea@purview-healthcare.com" }),
  P({ emp_id: "U1", name: "Uma Submitter", department: "Submission", project: "Sunrise Eye Care", reports_to: "Quin Submitlead", email: "uma@purview-healthcare.com" }),
  P({ emp_id: "U2", name: "Udit Submitter", department: "Submission", project: "Sunrise Eye Care", reports_to: "Quin Submitlead", email: "udit@purview-healthcare.com" }),
  P({ emp_id: "Q1", name: "Quin Submitlead", position: "Team Lead", department: "Submission", project: "Sunrise Eye Care", email: "quin@purview-healthcare.com" }),
  P({ emp_id: "X1", name: "Xena Poster", department: "Posting", project: "Sunrise Eye Care", email: "xena@purview-healthcare.com" }),
  P({ emp_id: "N1", name: "Nora Otherclient", department: "Submission", project: "Somewhere Else", email: "nora@purview-healthcare.com" }),
  P({ emp_id: "U3", name: "Usha Submitter", department: "Submission", project: "Sunrise Eye Care", reports_to: "Quin Submitlead", email: "usha@purview-healthcare.com" })];
const fetchMock = async (url, init) => {
  if (url.includes("login.microsoftonline.com")) return J({ access_token: "t" });
  if (url.includes("graph.microsoft.com")) return graph(url, init);
  if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed });
  return J({ ok: false }, 404);
};
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|OneDrive|5 PM|Ledger|QA|Production|New client|Month|EV|Posting)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { MS_TENANT_ID: "t", MS_CLIENT_ID: "c", MS_CLIENT_SECRET: "s", SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, tryOp, sha, app } = rig; const T = (fn) => tryOp(fn);
const DB = rig.backend.env.DB;
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users, U = {};
for (const e of feed) { const u = users.find((x) => x.name === e.name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); U[e.emp_id] = { ...u, as: as((await login(u.email, "pw-" + u.email)).token) }; }

const minute = async () => { const ps = []; await rig.worker.default.scheduled({ cron: "* * * * *" }, { ...rig.backend.env, ...rig.liveEnv, DEMO: false }, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); };
const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const sun = (await A("clients.list")).clients.find((c) => c.name === "Sunrise Eye Care");
await A("clients.saveResponsibility", { client_id: sun.id, dept: "submission", mode: "person", lead: U.Q1.id });
await sql("DELETE FROM handoffs");
for (const month of ["2026-12", "2027-01"]) await A("ledger.create", { client_id: sun.id, kind: "submission", month });
const lgOf = async (m) => (await rows("SELECT * FROM ledgers WHERE client_id = ? AND kind = 'submission' AND month = ?", sun.id, m))[0];
const dec = await lgOf("2026-12"), jan = await lgOf("2027-01"), H = LAYOUT.submission.map((c) => c.h);
// typed in December's Excel, as the team does
const book = OD.books.get(dec.item_id).sheets.Ledger, type = (o) => { book.push(H.map((h) => o[h] ?? "")); return book.length - 1; };
const claim = (n, emp, o = {}) => type({ "Claim # / Invoice": "SUN-9" + n, "Patient name": "Testpatient " + "ABCDEFGH"[n], DOS: "2026-12-0" + (n + 1), Location: "", Payer: "Aetna", Billed: 100, "Submitted by (Emp ID)": emp, Comment: "Inventory 12/20/2026 · Medical · New inventory: to work", ...o });
const r1 = claim(1, "U1"); claim(2, "U1"); claim(3, "U2"); claim(4, ""); claim(5, "U2", { "Next step": "Need supervisor assistance", Comment: "Which insurance is it", "Date worked": "2026-12-20", Status: "Not submitted" });
claim(6, "U1", { "Next step": "Not submitted", Reason: "Missing claim data", Comment: "The file is not here yet", "Date worked": "2026-12-20", Status: "Not submitted" });
for (let i = 0; i < 3; i++) { NOW += 300000; await minute(); }
const st = async () => rows("SELECT rid, claim_no, status, next_step, emp_id, problem FROM ledger_rows WHERE ledger_id = ? AND gone = 0 ORDER BY row_no", dec.id);
const box = async (u, o = {}) => u.as("ledger.left", o), one = (r) => r.clients.find((c) => c.client_id === sun.id), led = (r) => ((one(r) || {}).ledgers || [])[0];
// AR's claims: two sent in December, one of them waiting on the client, one in January, one done, one with Posting
const cs = await rows("SELECT id FROM claims WHERE client_id = ? LIMIT 6", sun.id); let k = 0;
const hand = (day, status, dept, who) => sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, assigned_to, lead_id, created_at, created_by_name, saag_action, due_at) VALUES (?,?,?,?,?,?,?,?,'Bea Biller','Need to Resubmit',?)", "h" + ++k, cs[k - 1].id, sun.id, dept, status, who, U.Q1.id, atIST(day, "23:59"), atIST(day, "23:59") + 9e8);
await hand("2026-12-31", "assigned", "submission", U.U1.id); await hand("2026-12-10", "client", "submission", U.U2.id); await hand("2027-01-01", "assigned", "submission", U.U1.id); await hand("2026-12-11", "complete", "submission", U.U1.id); await hand("2026-12-12", "assigned", "posting", U.X1.id);

S("In December nothing is late yet");
ok("the rows are read", (await st()).length === 6, await st());
ok("no box in December", (await box(U.Q1)).n === 0 && (await box(U.U1)).n === 0, await box(U.Q1));

S("1 January: the box");
NOW = atIST("2027-01-01", "09:00"); for (const e of Object.values(U)) e.as = as((await login(e.email, "pw-" + e.email)).token);
{
  const q = await box(U.Q1), l = led(q);
  ok("the supervisor: 6 rows of December's ledger, by what they wait for", l && l.n === 6 && l.todo + l.fix === 4 && l.nobody + l.fix >= 1 && l.ask === 1 && l.notsub === 1, [l, await st()]);
  ok("and AR's 2 claims sent in December, not January's, not done, not Posting's", one(q).ar && one(q).ar.n === 2 && one(q).ar.client_n === 1 && one(q).ar.from === "2026-12-10" && one(q).ar.to === "2026-12-31", one(q).ar);
  ok("8 in all, all of December", q.n === 8 && q.months.join() === "2026-12", q);
  const u1 = await box(U.U1), u2 = await box(U.U2); ok("a submitter: their own only", led(u1).n === 2 && one(u1).ar.n === 1 && led(u2).n === 1 && one(u2).ar.n === 1, [u1, u2]);
  const u3 = await box(U.U3), n1 = await box(U.N1), b1 = await box(U.B1), x1 = await box(U.X1); ok("nothing for a submitter with no open claim, another client's, a biller, a poster", [u3, n1, b1, x1].every((r) => r.n === 0), [u3, n1, b1, x1]);
  for (const [n, p] of [["supervisor", "Q1"], ["submitter", "U1"]]) { const r = (await U[p].as("ledger.rows", { id: dec.id })).rows.filter((x) => x.left), h = await U[p].as("handoffs.list", { dept: "submission", view: "openall", client_id: sun.id, to_ms: atIST("2027-01-01", "00:00") - 1 }), b = one(await box(U[p]));
    ok(n + ": See the claims lists exactly what the box counts", r.length === b.ledgers[0].n && h.total === b.ar.n, [r.length, h.total, b]); }
  ok("January's own rows are never marked", (await U.Q1.as("ledger.rows", { id: jan.id })).rows.every((x) => !x.left));
}

S("10 January: December's Excel is still read, the box goes down");
NOW = atIST("2027-01-10", "10:00"); for (const e of Object.values(U)) e.as = as((await login(e.email, "pw-" + e.email)).token);
{
  const row = book[r1], set = (h, v) => { row[H.indexOf(h)] = v; };
  set("Next step", "Need AR assistance"); set("Reason", "Missing claim data"); set("Comment", "The member ID is missing"); set("Status", "Not submitted"); set("Date worked", "2027-01-09");
  for (let i = 0; i < 4; i++) { NOW += 1900000; await minute(); }
  ok("a claim finished in December's Excel after the 5th is read by itself", (await st())[0].next_step === "Need AR assistance", (await st())[0]);
  ok("the box has one less, for both", led(await box(U.Q1)).n === 5 && led(await box(U.U1)).n === 1, [led(await box(U.Q1)), led(await box(U.U1))]);
  const r2 = (await st())[1]; const w = await T(() => U.U1.as("ledger.work", { id: dec.id, rids: [r2.rid], step: "ar", reason: "Missing claim data", comment: "The card is missing" }));
  ok("a claim of December is worked in Brahmastra in January", w.ok, w); ok("the submitter has no ledger row left", !led(await box(U.U1)), await box(U.U1));
  ok("it is in December's Excel", book[r1 + 1][H.indexOf("Next step")] === "Need AR assistance", book[r1 + 1]);
}

S("All done: no box, and the file is not read any more");
{
  await sql("UPDATE ledger_rows SET status = 'sent', work_json = '', next_step = 'Need AR assistance' WHERE ledger_id = ?", dec.id); await sql("UPDATE handoffs SET status = 'complete' WHERE created_at < ?", atIST("2027-01-01", "00:00"));
  ok("no box", (await box(U.Q1)).n === 0 && (await box(U.U1)).n === 0, await box(U.Q1));
  const at = (await lgOf("2026-12")).last_sync_at; for (let i = 0; i < 3; i++) { NOW += 1900000; await minute(); }
  ok("December's file is left alone, January's is read", (await lgOf("2026-12")).last_sync_at === at && (await lgOf("2027-01")).last_sync_at > at);
}

Date.now = realNow;
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
