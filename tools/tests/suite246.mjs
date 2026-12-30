/* Suite 246 (owner, 29 Dec 2026; server 2.266.0 / page 2.311.0): NAEC: a submitter sees earlier work only as counts by date; Unique ID and Allocation date in the Excel ledger. Made-up people only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 900))); };
const IST = 330 * 60000, atIST = (iso, hm) => Date.parse(iso + "T" + hm + ":00Z") - IST;
let NOW = atIST("2026-12-22", "10:00");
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
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|OneDrive|5 PM|Ledger)/.test(String(a[0]))) return; _log(...a); };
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
const cl = (await A("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
await DB.prepare("UPDATE clients SET submission_mode = 'person', submission_lead = ?, submission_backup = ? WHERE id = ?").bind(U.Q1.id, U.U2.id, cl.id).run();
const setTeam = (ids) => A("clients.saveDeskTeam", { client_id: cl.id, dept: "submission", team: ids });
await setTeam([U.U1.id, U.U2.id, U.U3.id]);
const loc = (await rows("SELECT name FROM locations WHERE client_id = ? AND active = 1 ORDER BY name LIMIT 1", cl.id))[0].name;
const bookOf = () => [...OD.books.values()].find((b) => b.kind === "submission" && b.sheets);
const col = (h) => LAYOUT.submission.find((x) => x.h === h).col - 1;
const ledgerRows = () => bookOf().sheets.Ledger.slice(2).filter((r) => r && r.some((v) => v !== "" && v != null));
const inv = (n, payer) => ({ row: n + 1, claim_no: String(46600000 + n), account_no: String(65600000 + n), patient: "Testpatient Inv" + n, dos: "2026-12-1" + (n % 10), payer, plan: payer, type: "Vision", balance: String(100 + n), location: loc, office: "", assign: "" });
const at = (cn) => ledgerRows().find((x) => String(x[col("Claim # / Invoice")]) === String(cn)), cell = (cn, h) => (at(cn) || [])[col(h)];
const Q = U.Q1.as, sync = async (id) => { NOW += 130000; return (await A("ledger.sync", { id })).results[0]; };
const board = async (who = Q) => who("ledger.rows", { id: LG.id });
const lrow = async (cn) => (await board()).rows.find((r) => r.claim_no === String(cn));
const RESUB = { status: "Claim In Process", sub_status: "Need to allow some time", action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" };
let LG;


await DB.prepare("UPDATE clients SET code = 'NAEC' WHERE id = ?").bind(cl.id).run();
const pay = (r, more = {}) => ({ client_id: cl.id, file: "Inventory.xlsx", pick: true, rows: r, ...more }), N = (i) => String(46600000 + i), T1 = U.U1.as;
const sheetCol = (h) => bookOf().sheets.Ledger[1].indexOf(h), val = (cn, h) => (at(cn) || [])[sheetCol(h)], dayOf = (v) => new Date(Date.UTC(1899, 11, 30) + Number(v) * 86400000).toISOString().slice(0, 10);
S("1. Unique ID and Allocation date in the Excel");
{
  const F = [1, 2, 3, 4, 5].map((i) => ({ ...inv(i, i === 2 ? "AETNA" : "EYEMED"), plan: i === 1 ? "EYEMED MANUAL PLAN" : "", ...(i === 1 ? { raw: { Carrier: "EYEMED", Plan: "EYEMED MANUAL PLAN" } } : {}), uid: i === 5 ? "" : N(i) + "-" + (i === 2 ? "AETNA" : "EYEMED") + "-NAEC" }));
  await Q("subledger.add", pay(F, { rest: true, picks: { [F[0].row]: { u: U.U1.id, g: "fresh" }, [F[1].row]: { u: U.U1.id, g: "fresh" }, [F[2].row]: { u: U.U3.id, g: "fresh" } } }));
  LG = (await A("ledger.list", { client_id: cl.id })).ledgers.find((l) => l.kind === "submission" && !l.history); await sync(LG.id);
  ok("both columns are there, after the last one", sheetCol("Unique ID") > sheetCol("Claim type") && sheetCol("Allocation date") === sheetCol("Unique ID") + 1, bookOf().sheets.Ledger[1].slice(-5));
  ok("the inventory's unique ID", val(N(1), "Unique ID") === N(1) + "-EYEMED-NAEC" && val(N(2), "Unique ID") === N(2) + "-AETNA-NAEC", at(N(1)));
  ok("2.277.0: the Plan beside them, from the submission file", sheetCol("Plan") === sheetCol("Allocation date") + 1 && val(N(1), "Plan") === "EYEMED MANUAL PLAN" && !val(N(2), "Plan"), bookOf().sheets.Ledger[1].slice(-4));
  ok("none in the file: made the same way", val(N(5), "Unique ID") === N(5) + "-EYEMED-NAEC", val(N(5), "Unique ID"));
  ok("the day it was given; nobody on it: empty", dayOf(val(N(1), "Allocation date")) === "2026-12-22" && !val(N(4), "Allocation date"), [val(N(1), "Allocation date"), val(N(4), "Allocation date")]);
  ok("on the Ledger page too", (await lrow(N(1))).uid === N(1) + "-EYEMED-NAEC" && (await lrow(N(1))).alloc_day === "2026-12-22");
  NOW += 86400000;   // the next day
  await sync(LG.id); ok("the next day the date stays", dayOf(val(N(1), "Allocation date")) === "2026-12-22");
  const id = (await lrow(N(4))).rid, id3 = (await lrow(N(3))).rid; await Q("ledger.assign", { id: LG.id, rids: [id, id3], user_id: U.U1.id }); await sync(LG.id);
  ok("given later, or to someone else: the new day", dayOf(val(N(4), "Allocation date")) === "2026-12-23" && dayOf(val(N(3), "Allocation date")) === "2026-12-23", [val(N(4), "Allocation date"), val(N(3), "Allocation date")]);
  at(N(1))[sheetCol("Unique ID")] = ""; at(N(1))[sheetCol("Allocation date")] = ""; await sync(LG.id);
  ok("emptied: filled again", val(N(1), "Unique ID") === N(1) + "-EYEMED-NAEC" && dayOf(val(N(1), "Allocation date")) === "2026-12-22");
  const xl = (iso) => Math.round((Date.parse(iso) - Date.UTC(1899, 11, 30)) / 86400000);
  at(N(5))[sheetCol("Unique ID")] = N(5) + "-VSP-NAEC"; at(N(1))[sheetCol("Allocation date")] = xl("2026-12-20"); await sync(LG.id); await sync(LG.id);
  ok("typed in the Excel: it stays, and Brahmastra has it", val(N(5), "Unique ID") === N(5) + "-VSP-NAEC" && (await lrow(N(5))).uid === N(5) + "-VSP-NAEC" && dayOf(val(N(1), "Allocation date")) === "2026-12-20" && (await lrow(N(1))).alloc_day === "2026-12-20", await lrow(N(1)));
  at(N(1))[sheetCol("Allocation date")] = xl("2026-12-22"); await sync(LG.id);
  const n0 = OD.calls.length; await sync(LG.id); ok("nothing changed: nothing is written again", !OD.calls.slice(n0).some((x) => /^PATCH.*Ledger/.test(x)), OD.calls.slice(n0));
  // a ledger from before this version: rows with no saved date
  await DB.prepare("UPDATE ledger_rows SET alloc_day = '', uid = ''").run(); for (const r of ledgerRows()) { r[sheetCol("Allocation date")] = ""; r[sheetCol("Unique ID")] = ""; } await sync(LG.id);
  ok("claims in the ledger already: the inventory's day, and the day assigned here", dayOf(val(N(1), "Allocation date")) === "2026-12-22" && dayOf(val(N(4), "Allocation date")) === "2026-12-23" && val(N(2), "Unique ID") === N(2) + "-AETNA-NAEC", at(N(4)));
}
S("2. The submitter: today's work in detail, earlier days as counts");
{
  const rid = async (i) => (await lrow(N(i))).rid, work = async (i, step) => T1("ledger.work", { id: LG.id, rids: [await rid(i)], step, comment: "Sent on the portal", mode: "Portal", reason: "Other" });
  await work(1, "submitted"); await work(2, "ar"); await sync(LG.id);
  let b = await board(T1); ok("the same day: done and still to work, only their own", b.counts_only && b.rows.map((r) => r.claim_no).sort().join() === [1, 2, 3, 4].map(N).join(), b.rows.map((r) => r.claim_no));
  ok("2.278.0: no Excel link and no past ledgers (NAEC's Submission is No)", !b.ledger.web_url && !b.ledger.path && (await T1("ledger.list", { client_id: cl.id })).ledgers.every((l) => !l.web_url && !l.path) && (await T1("ledger.list", { client_id: cl.id })).ledgers.every((l) => !l.history));
  NOW += 86400000; await work(3, "submitted"); await sync(LG.id);
  b = await board(T1); ok("the next day yesterday's claims are gone from the list", b.rows.map((r) => r.claim_no).sort().join() === [3, 4].map(N).join(), b.rows.map((r) => r.claim_no));
  const m = await T1("subwork.mine", { from: "2026-12-01", to: "2026-12-24" });
  ok("counts by date, newest first", m.on && m.days.map((d) => [d.day, d.submitted, d.ar, d.total, d.production].join()).join(" ") === "2026-12-24,1,0,1,1 2026-12-23,1,1,2,1.5", m.days);
  ok("no claim, patient or comment in it", !/466000|Testpatient|portal/i.test(JSON.stringify(m)));
  ok("another day range only", (await T1("subwork.mine", { from: "2026-12-23", to: "2026-12-23" })).days.length === 1);
  ok("dates the wrong way round are refused", !(await T(() => T1("subwork.mine", { from: "2026-12-24", to: "2026-12-01" }))).ok);
  const c = (await rows("SELECT id FROM claims WHERE client_id = ? LIMIT 2", cl.id)).map((x) => x.id);
  await DB.prepare("INSERT INTO notes (id, claim_id, user_id, kind, comment, created_at) VALUES ('nx1', ?, ?, 'desk', 'old note', ?)").bind(c[0], U.U1.id, NOW - 86400000).run();
  ok("My work's list has no NAEC claim", !(await T1("history.mine", { from_ms: 0, to_ms: NOW + 1000 })).rows.length);
  // claims AR sent: finished yesterday, finished today
  for (const [k, id, when] of [["h1", c[0], NOW - 86400000], ["h2", c[1], NOW - 1000]]) await DB.prepare("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, due_at, assigned_to, done_at, done_by, done_by_name) VALUES (?,?,?,'submission','complete',?,?,?,?,?,'Uma Submitter')").bind(k, id, cl.id, when - 5000, when + 5000, U.U1.id, when, U.U1.id).run();
  const h = await T1("handoffs.list", { view: "done", client_id: cl.id }); ok("AR claims: Completed has today's only", h.rows.map((r) => r.id).join() === "h2" && h.total === 1, h.rows.map((r) => r.id));
  ok("both are in the counts", (await T1("subwork.mine", { from: "2026-12-23", to: "2026-12-24" })).days.map((d) => d.submitted).join() === "2,2");
}
S("3. Typed in the Excel: Brahmastra has it");
{
  const XL = (iso) => Math.round((Date.parse(iso) - Date.UTC(1899, 11, 30)) / 86400000), a = at(N(4));
  Object.assign(a, { [col("Next step")]: "Need client assistance", [col("Reason")]: "Other", [col("Comment")]: "Client to send the ID card", [col("Status")]: "Not submitted", [col("Date worked")]: XL("2026-12-24") });
  const five = at(N(5)); five[col("Submitted by (Emp ID)")] = "U1";
  const nw = []; Object.assign(nw, { [col("Claim # / Invoice")]: N(8), [col("Patient name")]: "Testpatient Typed", [col("DOS")]: XL("2026-12-12"), [col("Payer")]: "VSP", [col("Location")]: loc, [col("Billed")]: 90, [col("Submitted by (Emp ID)")]: "U1" }); bookOf().sheets.Ledger.push(nw);
  await sync(LG.id); const b = await board(T1), g = (i) => b.rows.find((r) => r.claim_no === N(i));
  ok("status, reason, comment and date worked", g(4).next_step === "Need client assistance" && g(4).work_day === "2026-12-24" && g(4).data.Comment === "Client to send the ID card" && g(4).data.Reason === "Other", g(4));
  ok("the person (Emp ID) typed in the Excel: the claim is on their list, given today", !!g(5) && g(5).alloc_day === "2026-12-24", g(5));
  ok("a new claim typed in the Excel: on their list, with its unique ID and date", !!g(8) && g(8).uid === N(8) + "-VSP-NAEC" && g(8).alloc_day === "2026-12-24" && val(N(8), "Unique ID") === N(8) + "-VSP-NAEC", g(8));
  ok("and it is in the counts by date", (await T1("subwork.mine", { from: "2026-12-24", to: "2026-12-24" })).days[0].client === 1);
  at(N(8))[col("Payer")] = "HealthPlus"; await sync(LG.id); const r = await lrow(N(8));
  ok("2.277.0: a plan's name in the sheet shows as its Carrier on the page, with the Plan; the cell stays", r.data.Payer === "BLUE CROSS BLUE SHIELD OF NEW YORK EMPIRE" && r.plan === "HealthPlus" && cell(N(8), "Payer") === "HealthPlus", r);
}
S("4. Everyone else as before");
{
  U.U2.as = as((await login(U.U2.email, "pw-" + U.U2.email)).token);   // two days later: signed in again
  ok("the team lead sees every row and the Excel", (await board()).rows.length === 6 && !(await board()).counts_only && !!(await board()).ledger.web_url);
  ok("the client card's backup too", (await board(U.U2.as)).rows.length === 6 && !(await U.U2.as("subwork.mine", { from: "2026-12-01", to: "2026-12-24" })).on);
  await DB.prepare("UPDATE clients SET code = 'SUN' WHERE id = ?").bind(cl.id).run();
  const T1b = as((await login(U.U1.email, "pw-" + U.U1.email)).token), b = await board(T1b); ok("another client's submitter: as before", !b.counts_only && b.rows.length === 6 && !!b.ledger.web_url && !(await T1b("subwork.mine", {})).on);
}

Date.now = realNow;
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
