/* Suite 213 (owner, 24 Dec 2026, "yes add all ... do this for payment posting as well"; server 2.229.0 / page 2.262.0): the Posting ledger
   works as the Submission one (assign, Emp ID in the sheet, AR posting / Regular posting), share evenly between the people in today, the
   working days a claim waits, the morning bell line, and the counts by Category in the stack reports. Made-up people and patients only. */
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
  P({ emp_id: "U1", name: "Uma Poster", department: "Posting", project: "Sunrise Eye Care", reports_to: "Pia Postlead", email: "uma@purview-healthcare.com" }),
  P({ emp_id: "U2", name: "Udit Poster", department: "Posting", project: "Sunrise Eye Care", reports_to: "Pia Postlead", email: "udit@purview-healthcare.com" }),
  P({ emp_id: "Q1", name: "Pia Postlead", position: "Team Lead", department: "Posting", project: "Sunrise Eye Care", email: "pia@purview-healthcare.com" }),
  P({ emp_id: "U3", name: "Usha Poster", department: "Posting", project: "Sunrise Eye Care", reports_to: "Pia Postlead", email: "usha@purview-healthcare.com" })];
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
await DB.prepare("UPDATE clients SET posting_mode = 'person', posting_lead = ?, posting_backup = ? WHERE id = ?").bind(U.Q1.id, U.U2.id, cl.id).run();
const setTeam = (ids) => A("clients.saveDeskTeam", { client_id: cl.id, dept: "posting", team: ids });
await setTeam([U.U1.id, U.U2.id, U.U3.id]);
const loc = (await rows("SELECT name FROM locations WHERE client_id = ? AND active = 1 ORDER BY name LIMIT 1", cl.id))[0].name;
const bookOf = () => [...OD.books.values()].find((b) => b.kind === "posting" && b.sheets);
const col = (h) => LAYOUT.posting.find((x) => x.h === h).col - 1;
const ledgerRows = () => bookOf().sheets.Ledger.slice(2).filter((r) => r && r.some((v) => v !== "" && v != null));
const at = (cn) => ledgerRows().find((x) => String(x[col("Claim # / Invoice")]) === String(cn)), cell = (cn, h) => (at(cn) || [])[col(h)];
const Q = U.Q1.as, sync = async (id) => { NOW += 130000; return (await A("ledger.sync", { id })).results[0]; };
const board = async (who = Q) => who("ledger.rows", { id: LG.id });
const lrow = async (cn) => (await board()).rows.find((r) => r.claim_no === String(cn));
const POST = { status: "Claim Paid", sub_status: "EOB Available", action: "Need to Post/Posting Correction", bucket: "Closed", effective: "AR Closed-Pending Posting" };
let LG;
const H = LAYOUT.posting.map((c) => c.h);
const typed = (n, o = {}) => { const r = H.map(() => ""); Object.entries({ "Claim # / Invoice": "47700" + n, "Patient name": "Testpatient P" + n, DOS: 46366, Payer: "AETNA", Billed: 100, ...o }).forEach(([k, v]) => { r[H.indexOf(k)] = v; }); bookOf().sheets.Ledger.push(r); };
const EMP = "Posted by (Emp ID)";
// a posted row that passes the checks (the claim is not in Brahmastra: recorded only)
const POSTED = { "Check / EFT #": "CHK1", "Check / EFT date": 46376, "Posted date": 46377, Paid: 100, "Next step": "Posted - closed", "Date worked": 46377 };

S("1. AR's claims are in the Posting ledger, with a Category");
const pool = (await A("claims.list", { client_id: cl.id, state: "open", page_size: 300 })).rows.filter((c) => !c.assigned_to && c.claim_no).slice(0, 4);
{
  // sent before the ledger was made: a hand-off with no ledger row
  const ho = (c, k) => DB.prepare("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by, created_by_name, saag_action, due_at, lead_id) VALUES (?,?,?,'posting','pending',?,?,'Bea Biller',?,?,?)")
    .bind("hp" + k, c.id, cl.id, atIST("2026-12-1" + (4 + k), "10:00"), U.B1.id, POST.action, atIST("2026-12-1" + (5 + k), "10:00"), U.Q1.id).run();
  await ho(pool[0], 0); await ho(pool[1], 1);
  await A("ledger.create", { client_id: cl.id });
  LG = (await rows("SELECT * FROM ledgers WHERE client_id = ? AND kind = 'posting' AND month = '2026-12'", cl.id))[0];
  const s = await sync(LG.id);
  ok("both are added", s.ok && s.from_ar === 2 && s.rows === 2 && /^From AR \(Need to Post/.test(cell(pool[0].claim_no, "Comment")), s);
  ok("not twice", (await sync(LG.id)).rows === 2);
  for (let n = 1; n <= 7; n++) typed(n);
  typed(8, { ...POSTED, [EMP]: "U1" });
  typed(9, { ...POSTED, "Next step": "", [EMP]: "U1" });
  await sync(LG.id);
  ok("AR posting / Regular posting in the sheet and on the board", cell(pool[0].claim_no, "Category") === "AR posting" && cell(477001, "Category") === "Regular posting" && (await lrow(477002)).category === "Regular posting");
}

S("2. The team lead assigns; the Emp ID goes into Posted by (Emp ID)");
{
  const d = await board(); ok("Pia can assign, posters listed", d.can_assign && ["U1", "U2", "U3"].every((e) => d.work_team.some((u) => u.emp_id === e)) && d.work_team.every((u) => !u.user), d.work_team);
  const a = await lrow(pool[0].claim_no), r = await Q("ledger.assign", { id: LG.id, rids: [a.rid], user_id: U.U3.id });
  ok("in the sheet at once", r.done === 1 && r.waiting === 0 && cell(pool[0].claim_no, EMP) === "U3", r);
  const h = (await rows("SELECT * FROM handoffs WHERE id = 'hp0'"))[0]; ok("theirs on the Payment posting desk too", h.status === "assigned" && h.assigned_to === U.U3.id, h);
  ok("the bell says to post", (await rows("SELECT text FROM user_notices WHERE user_id = ?", U.U3.id)).some((n) => /1 claim to post · Posting ledger/.test(n.text)));
  const w = await lrow(477008), p = await lrow(477009);
  ok("a posted row, and a poster's own row left without a Next step, are not to assign", !w.can_work && !p.can_work && p.status === "problem", p);
  await Q("handoffs.assign", { id: "hp1", user_id: U.U2.id }); await sync(LG.id); ok("assigned on the desk list: in the ledger too", cell(pool[1].claim_no, EMP) === "U2");
  const no = await T(() => U.U1.as("ledger.assign", { id: LG.id, rids: [a.rid], user_id: U.U1.id })); ok("a poster cannot assign", !no.ok);
}

S("3. Days waiting");
{
  const a = await lrow(pool[0].claim_no), g = await lrow(477001), w = await lrow(477008);
  ok("AR's claim: from the day AR sent it, weekend not counted, late", a.wait.late && a.wait.from === atIST("2026-12-14", "10:00") && a.wait.days === 6, a.wait);
  ok("a typed row: from the day it was read, not late", g.wait.days === 0 && !g.wait.late, g.wait);
  ok("a worked row does not wait", w.wait === null);
}

S("4. Share evenly");
{
  const rids = async (ns) => { const b = await board(); return ns.map((n) => b.rows.find((r) => r.claim_no === "47700" + n).rid); };
  await DB.prepare("INSERT INTO attendance (user_id, day, status, reason, by_name, at) VALUES (?, '2026-12-22', 'out', 'leave', 'x', 1)").bind(U.U2.id).run();
  const ids = await rids([1, 2, 3, 4, 5, 6, 7]);
  const dry = await Q("ledger.assign", { id: LG.id, rids: ids, share: true, dry: true });
  ok("the plan: 4 and 3; who is out gets none; the team lead gets none", dry.to.map((x) => x.n).sort().join() === "3,4" && dry.out.join() === "Udit Poster" && !dry.to.some((x) => x.id === U.Q1.id), dry);
  ok("who has fewer to work gets the odd one", dry.to.find((x) => x.n === 4).id === U.U1.id, dry);
  ok("the plan writes nothing", !cell(477001, EMP));
  const r = await Q("ledger.assign", { id: LG.id, rids: ids, share: true }), got = {}; for (let n = 1; n <= 7; n++) { const e = cell("47700" + n, EMP); got[e] = (got[e] || 0) + 1; }
  ok("shared, in the sheet", r.done === 7 && r.waiting === 0 && got.U1 === 4 && got.U3 === 3, [r, got]);
  ok("each gets one bell line", (await rows("SELECT text FROM user_notices WHERE user_id = ? AND text LIKE '%claims to post%'", U.U1.id)).length === 1);
  const bad1 = await T(async () => Q("ledger.assign", { id: LG.id, rids: [ids[0], (await lrow(477008)).rid], share: true })); ok("a worked row cannot be shared", !bad1.ok && /still to work/.test(bad1.e), bad1);
  await DB.prepare("INSERT INTO attendance (user_id, day, status, reason, by_name, at) SELECT id, '2026-12-22', 'out', 'leave', 'x', 1 FROM users WHERE id IN (?, ?)").bind(U.U1.id, U.U3.id).run();
  const nob = await T(() => Q("ledger.assign", { id: LG.id, rids: ids, share: true })); ok("nobody in: says so", !nob.ok && /Nobody on Payment posting/.test(nob.e), nob);
  await DB.prepare("DELETE FROM attendance").run();
}

S("5. One claim with more than one line");
{
  // two lines of AR's claim: one posted in the ledger ends the desk's hand-off, the other line is still to work
  typed(0, { "Claim # / Invoice": pool[1].claim_no, "Patient name": pool[1].patient, Comment: "From AR (Without EOB): typed by Bea Biller, line 2 of 2" }); await sync(LG.id);
  const two = (await board()).rows.filter((r) => r.claim_no === pool[1].claim_no); ok("two rows", two.length === 2 && two.every((r) => r.can_work), two);
  await Q("ledger.assign", { id: LG.id, rids: two.map((r) => r.rid), share: true });
  const emps = (await board()).rows.filter((r) => r.claim_no === pool[1].claim_no).map((r) => r.emp_id); ok("one claim's lines stay with one person", emps[0] && emps[0] === emps[1], emps);
  await DB.prepare("UPDATE ledger_rows SET acted_at = ?, next_step = 'Posted - closed' WHERE rid = ?").bind(NOW, two[0].rid).run(); await DB.prepare("UPDATE handoffs SET status = 'complete', done_at = ? WHERE id = 'hp1'").bind(NOW).run();
  const s = await sync(LG.id); const o = (await board()).rows.find((r) => r.rid === two[1].rid); ok("the other line is still to work", s.ok && o.can_work && o.status === "todo", o);
  await DB.prepare("UPDATE handoffs SET status = 'complete', done_at = ? WHERE id = 'hp0'").bind(NOW).run(); await sync(LG.id);
  const d = await lrow(pool[0].claim_no); ok("finished on the desk page: said so", d.result === "Done on the Payment posting desk" && !d.can_work, d);
}

S("6. The morning bell line");
{
  const env = { ...rig.backend.env, ...rig.liveEnv, DEMO: false, DB }, run = async (iso, hm) => { NOW = atIST(iso, hm); const ps = []; await rig.worker.default.scheduled({ cron: "17 * * * *" }, env, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); };
  const lines = () => rows("SELECT user_id, text FROM user_notices WHERE text LIKE '%Open the ledger to assign%' ORDER BY rowid");
  typed(20); typed(21); await sync(LG.id);
  await run("2026-12-23", "08:17"); ok("not before 9", (await lines()).length === 0);
  await run("2026-12-23", "09:17"); const l1 = await lines();
  const mine = l1.filter((x) => /Posting ledger/.test(x.text));
  ok("one line to the lead and one to the backup", mine.length === 2 && [U.Q1.id, U.U2.id].every((id) => mine.some((x) => x.user_id === id)), l1);
  ok("counts, no claim number or patient", mine.every((x) => /2 claims have nobody/.test(x.text) && !/47700|Testpatient/.test(x.text)), mine);
  await run("2026-12-23", "10:17"); ok("once a day", (await lines()).length === l1.length);
  await run("2026-12-26", "09:17"); ok("not on a Saturday", (await lines()).length === l1.length);
}

S("7. Counts by Category in the reports");
{
  NOW = atIST("2026-12-28", "11:00");
  const Q2 = as((await login(U.Q1.email, "pw-" + U.Q1.email)).token);   // a new day: signed in again
  const st = await Q2("pteam.status", { from: "2026-12-01", to: "2026-12-28" }), u = st.rows.find((r) => r.emp_id === "U1");
  ok("Posting team status: one Regular posting claim for Uma", u && u.by_cat && u.by_cat.reg === 1 && u.by_cat.ar === 0, u && u.by_cat);
  const ps = await Q2("pstack.month", { month: "2026-12" }), v = ps.rows.find((r) => r.emp_id === "U1"); ok("the posting stack too", v && v.by_cat && v.by_cat.reg === 1, v && v.by_cat);
}

S("8. Page and rules");
{
  const APP = fs.readFileSync(path.join(REPO, "app", "app.jsx"), "utf8"), R = fs.readFileSync(path.join(REPO, "docs", "rules", "04-desks-posting-submission-rejections.md"), "utf8");
  ok("share evenly, Waiting, the cards", /"Share evenly"/.test(APP) && /\["late", "Late to work"/.test(APP) && /\["arpost", "AR posting"/.test(APP));
  ok("the rule is written down", /Share evenly/.test(R) && /Morning bell line/.test(R));
}

Date.now = realNow;
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
