/* Suite 212 (owner, 24 Dec 2026; server 2.229.0 / page 2.262.0): the Submission team lead assigns Submission ledger claims and the
   person's Emp ID goes into the sheet; claims AR sent to Submission are in the ledger; Category says AR submission or Regular
   submission. Made-up people and patients only (Testpatient; the fake Microsoft Graph of suite201). */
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

S("1. A claim AR sent before the ledger was made is added to it");
const pool = (await A("claims.list", { client_id: cl.id, state: "open", page_size: 300 })).rows.filter((c) => !c.assigned_to && c.claim_no).slice(0, 5);
await A("alloc.apply", { client_id: cl.id, assignments: pool.map((c) => ({ id: c.id, user_id: U.B1.id })) });
const send = async (c) => { await U.B1.as("queue.open", { id: c.id }); return U.B1.as("queue.complete", { id: c.id, saag: RESUB, note: { source: "Portal", findings: "Checked the payer portal, claim on file" }, desk: true }); };
{
  await send(pool[0]); NOW += 200000;
  ok("it is on the Submission desk", (await rows("SELECT * FROM handoffs WHERE claim_id = ? AND dept = 'submission' AND status = 'pending'", pool[0].id)).length === 1);
  await A("subledger.add", { client_id: cl.id, file: "inv.xlsx", rows: [inv(1, "EYEMED"), inv(2, "EYEMED"), inv(3, "AETNA")] });
  LG = (await rows("SELECT * FROM ledgers WHERE client_id = ? AND kind = 'submission' AND month = '2026-12'", cl.id))[0];
  const s = await sync(LG.id);
  ok("one sync adds its row", s.ok && s.from_ar === 1 && s.rows === 4 && /^From AR \(Need to Resubmit\): Bea Biller/.test(cell(pool[0].claim_no, "Comment")), s);
  const s2 = await sync(LG.id); ok("not twice", s2.from_ar === 0 && s2.rows === 4, s2);
  await send(pool[1]); const s3 = await sync(LG.id), s4 = await sync(LG.id);
  ok("a claim AR sends now: one row", s3.from_ar === 1 && s4.from_ar === 0 && s4.rows === 5, [s3, s4]);
}

S("2. Category");
{
  ok("in the sheet: AR submission / Regular submission", cell(pool[0].claim_no, "Category") === "AR submission" && cell(46600001, "Category") === "Regular submission", [cell(pool[0].claim_no, "Category"), cell(46600001, "Category")]);
  ok("on the board", (await lrow(pool[1].claim_no)).category === "AR submission" && (await lrow(46600002)).category === "Regular submission");
  at(pool[0].claim_no)[col("Comment")] = "working on it"; await sync(LG.id);
  ok("AR stays AR when the team changes the Comment", (await lrow(pool[0].claim_no)).category === "AR submission");
  at(pool[0].claim_no)[col("Comment")] = "From AR (Need to Resubmit): Bea Biller"; await sync(LG.id);
  // a file made before 2.229.0 has no Category column
  const b = bookOf(), ci = col("Category"), cut = b.sheets.Ledger.map((r) => (r ? [...r.slice(0, ci), ...r.slice(ci + 1)].slice(0, LAYOUT.submission.length - 1) : r)), was = b.sheets.Ledger, wasL = LAYOUT.submission;
  b.sheets.Ledger = cut; LAYOUT.submission = wasL.filter((c) => c.h !== "Category");
  const s = await sync(LG.id), h = b.sheets.Ledger[1], cc = h.indexOf("Category");
  ok("an older file: Category is added after its last column, nothing else moves", s.ok && cc === wasL.length - 1 && h[cc - 1] === "Row ID" && b.sheets.Ledger.slice(2).every((r) => /^(AR|Regular) submission$/.test(r[cc])), [s, cc]);
  const n0 = OD.calls.filter((c) => /^PATCH/.test(c)).length; await sync(LG.id);
  ok("the next sync writes nothing", OD.calls.filter((c) => /^PATCH/.test(c)).length === n0);
  b.sheets.Ledger = was; LAYOUT.submission = wasL; await sync(LG.id);
}

S("3. The Submission team lead assigns");
{
  const d = await board();
  ok("the lead can assign; the people of the client's Submission with their Emp ID", d.can_assign && ["U1", "U2", "U3"].every((e) => d.work_team.some((u) => u.emp_id === e)) && !d.work_team.some((u) => u.emp_id === "B1"), d.work_team);
  const a = await lrow(pool[0].claim_no), g = await lrow(46600001);
  ok("rows still to work can be picked", a.can_work && g.can_work && a.emp_id === "");
  const r = await Q("ledger.assign", { id: LG.id, rids: [a.rid, g.rid], user_id: U.U3.id });
  ok("both given, no note needed", r.done === 2 && r.waiting === 0 && r.emp_id === "U3", r);
  ok("the Emp ID is in the sheet at once", cell(pool[0].claim_no, "Submitted by (Emp ID)") === "U3" && cell(46600001, "Submitted by (Emp ID)") === "U3");
  ok("still to work, no Needs fixing", (await lrow(46600001)).status === "todo" && (await lrow(pool[0].claim_no)).status === "todo" && bookOf().protected === true);
  const h = (await rows("SELECT * FROM handoffs WHERE claim_id = ? AND dept = 'submission'", pool[0].id))[0];
  ok("the AR claim is theirs on the desk too", h.status === "assigned" && h.assigned_to === U.U3.id, h);
  ok("a bell line, no patient name", (await rows("SELECT text FROM user_notices WHERE user_id = ?", U.U3.id)).some((n) => /2 claims to submit/.test(n.text) && !/Testpatient/.test(n.text)));
  ok("the line's history says it", (await Q("ledger.lineHistory", { id: LG.id, rid: g.rid })).ops.some((o) => o.title === "Assigned" && /Usha Submitter \(U3\)/.test(o.text)));
  const no = await T(() => Q("ledger.assign", { id: LG.id, rids: [g.rid], user_id: U.B1.id })); ok("not to an AR biller", !no.ok && /pick someone on Submission/.test(no.e), no);
  const nb = await T(() => U.U3.as("ledger.assign", { id: LG.id, rids: [g.rid], user_id: U.U1.id })); ok("a submitter cannot assign", !nb.ok, nb);
  const g2 = await lrow(46600002), bk = await T(() => U.U2.as("ledger.assign", { id: LG.id, rids: [g2.rid], user_id: U.U2.id })); ok("the card's backup can", bk.ok, bk);
}

S("3b. AR's Need to submit: the person's name, and off the list when the desk finished it (31 Dec 2026, NAEC)");
{
  const SUB = { status: "Claim Denied", sub_status: "Correction, Resubmission & Reprocessing", action: "Need to submit", bucket: "Purview", effective: "Pending-Submission" };
  const sub = async (c) => { await U.B1.as("queue.open", { id: c.id }); return U.B1.as("queue.complete", { id: c.id, saag: SUB, note: { source: "Portal", findings: "Denied, corrected, to be submitted again" }, desk: true }); };
  const ho = async (c) => (await rows("SELECT * FROM handoffs WHERE claim_id = ? AND dept = 'submission' ORDER BY created_at DESC", c.id))[0];
  const [, , x, y] = pool; await sub(x); await sub(y);
  // given on the desk page before the claim's row is in the sheet
  await Q("handoffs.assign", { id: (await ho(x)).id, user_id: U.U1.id }); await sync(LG.id); await sync(LG.id);
  const rx = await lrow(x.claim_no), ry = await lrow(y.claim_no);
  ok("the row has the name of the person the desk gave it to, in the sheet too", rx && rx.emp_id === "U1" && cell(x.claim_no, "Submitted by (Emp ID)") === "U1", rx);
  ok("with nobody on it at the desk, it stays free", ry && ry.emp_id === "" && ry.status === "todo", ry);
  ok("both are to work", rx.status === "todo" && rx.category === "Regular submission", rx);
  await U.U1.as("handoffs.close", { id: (await ho(x)).id, outcome: "complete", note: "Sent", proof: { date: "2026-12-22", mode: "Electronic" } }); await sync(LG.id);
  const dx = await lrow(x.claim_no); ok("submitted on the desk page: the row is done, not to work", dx.status === "recorded" && /^Done on the Submission desk/.test(dx.result), dx);
  ok("the other one is still to work", (await lrow(y.claim_no)).status === "todo");
}

S("4. The ledger is open in the Excel app: waits, then goes in");
{
  const g = await lrow(46600003), to = g.emp_id === "U2" ? "U1" : "U2"; OD.busy = true; NOW += 5000;
  const r = await T(() => Q("ledger.assign", { id: LG.id, rids: [g.rid], user_id: U[to].id })); const x = await lrow(46600003);
  ok("kept and shown, waiting for the sheet", r.ok && x.emp_id === to && x.emp_wait === true, [r, x]);
  OD.busy = false; await sync(LG.id); const y = await lrow(46600003);
  ok("in the sheet at the next sync", cell(46600003, "Submitted by (Emp ID)") === to && !y.emp_wait && y.emp_id === to, y);
}

S("5. Assigned on the desk list: the ledger shows it");
{
  const h = (await rows("SELECT id FROM handoffs WHERE claim_id = ? AND dept = 'submission'", pool[1].id))[0];
  await Q("handoffs.assign", { id: h.id, user_id: U.U2.id }); await sync(LG.id);
  ok("the Emp ID comes into the ledger", cell(pool[1].claim_no, "Submitted by (Emp ID)") === "U2", cell(pool[1].claim_no, "Submitted by (Emp ID)"));
}

S("6. Worked rows keep their person; finished on the desk is not to work");
{
  const g = await lrow(46600001); await DB.prepare("UPDATE ledger_rows SET emp_set = 'U1' WHERE ledger_id = ? AND rid = ?").bind(LG.id, g.rid).run();
  Object.assign(at(46600001), { [col("Next step")]: "On hold", [col("Reason")]: "Other", [col("Date worked")]: 46377 }); await sync(LG.id);
  const x = await lrow(46600001);
  ok("someone worked it meanwhile: their Emp ID stays", x.emp_id === "U3" && cell(46600001, "Submitted by (Emp ID)") === "U3" && !x.can_work, x);
  const n = await T(() => Q("ledger.assign", { id: LG.id, rids: [g.rid], user_id: U.U1.id })); ok("a worked row given back to fix still needs a note", !n.ok && /note/.test(n.e), n);
  await DB.prepare("UPDATE handoffs SET status = 'complete', done_at = ? WHERE claim_id = ?").bind(NOW, pool[1].id).run(); await sync(LG.id);
  const d = await lrow(pool[1].claim_no); ok("done on the Submission desk: said so, not to work", d.result === "Done on the Submission desk" && !d.can_work, d);
}

S("7. Page and rules");
{
  const APP = fs.readFileSync(path.join(REPO, "app", "app.jsx"), "utf8"), R = fs.readFileSync(path.join(REPO, "docs", "rules", "04-desks-posting-submission-rejections.md"), "utf8");
  ok("the assign box, the Category column and cards (its filter went, owner 28 Dec 2026: the cards do it)", /function LedgerWorkModal/.test(APP) && /<th>Category<\/th>/.test(APP) && /\["arsub", "AR submission"/.test(APP));
  ok("the rule is written down", /Assigning Submission ledger claims, and Category/.test(R));
}

Date.now = realNow;
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
