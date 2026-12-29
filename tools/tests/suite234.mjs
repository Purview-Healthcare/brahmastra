/* Suite 234 (owner, 29 Dec 2026; server 2.250.0): NAEC submission inventory: where each claim stands, the supervisor picks who gets which, the old notes go along. Made-up people only. */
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


const pay = (r, more = {}) => ({ client_id: cl.id, file: "Inventory.xlsx", pick: true, rows: r, ...more });
const E = (c, cn) => c.every.find((x) => x.claim_no === String(cn));
const nos = Object.fromEntries(["fresh", "ar", "client", "unable", "sent", "closed", "other"].map((k, i) => [k, 46600001 + i]));
const FILE = [1, 2, 3, 4, 5, 6, 7].map((n) => inv(n, n === 2 ? "AETNA" : "EYEMED"));
S("1. The old status of each claim");
{
  const claim = (cn, payer, o) => DB.prepare(`INSERT INTO claims (id, client_id, match_key, claim_no, patient, payer, dos, billed, balance, state, last_bucket, last_note, last_status_code, last_worked_on, last_worked_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,1)`)
    .bind("c" + cn, cl.id, "claim:" + cn, String(cn), "Testpatient X", payer, "2026-12-11", 100, 100, o.state || "open", o.bucket || "", o.note || "", "", o.day || "", U.B1.id).run();
  await claim(nos.ar, "AETNA", { note: "Called payer, waiting for the EOB", day: "2026-12-10" });
  await claim(nos.closed, "EYEMED", { state: "closed", note: "Paid in full", day: "2026-12-12" });
  await claim(nos.other, "MEDICARE", { note: "Medicare note", day: "2026-12-12" });
  await DB.prepare("INSERT INTO ledgers (id, client_id, kind, month, title, drive_id, item_id, name, path, web_url, mode, history, created_at, created_by_name) VALUES ('past1', ?, 'submission', '2026-01~x', 'Jan-Dec 2026', 'd1', '', 'past.xlsx', '', 'https://od.example/past', 'would', 1, ?, 'x')").bind(cl.id, NOW).run();
  const past = (i, cn, next, why, cmt) => DB.prepare("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_no, next_step, status, result, work_day, emp_id, emp_name, first_at, updated_at) VALUES ('past1',?,?,?,?,?,'kept','Kept',?,'U1','Uma Submitter',?,?)")
    .bind("P" + i, i, JSON.stringify({ Payer: "EYEMED", Reason: why, Comment: cmt }), String(cn), next, "2026-11-20", NOW, NOW).run();
  await past(1, nos.client, "Need client assistance", "Need corrected demographics / insurance", "Asked for the member ID");
  await past(2, nos.unable, "Rejected - fix and resubmit", "Subscriber / member ID invalid", "Portal rejected it");
  await past(3, nos.sent, "Submitted - AR follow up", "", "Sent on portal");
  const c = await Q("subledger.check", pay(FILE));
  ok("fresh", E(c, nos.fresh).g === "fresh" && E(c, nos.fresh).can, E(c, nos.fresh));
  ok("pending with AR, with AR's note, who and when", E(c, nos.ar).g === "ar" && /waiting for the EOB/.test(E(c, nos.ar).note) && E(c, nos.ar).by === "Bea Biller" && E(c, nos.ar).day === "2026-12-10", E(c, nos.ar));
  ok("pending with client, with the ledger's note", E(c, nos.client).g === "client" && /Asked for the member ID/.test(E(c, nos.client).note), E(c, nos.client));
  ok("unable to submit, with why", E(c, nos.unable).g === "unable" && /member ID invalid.*Portal rejected/.test(E(c, nos.unable).note), E(c, nos.unable));
  ok("submitted and closed", E(c, nos.sent).g === "sent" && E(c, nos.closed).g === "closed", [E(c, nos.sent), E(c, nos.closed)]);
  ok("same claim number with another insurance in AR: fresh, and said", E(c, nos.other).g === "fresh" && /Other insurance: MEDICARE/.test(E(c, nos.other).note), E(c, nos.other));
  ok("a unique ID each: claim # and insurance", E(c, nos.ar).uid === nos.ar + "-AETNA" && new Set(c.every.map((x) => x.uid)).size === 7);
  ok("counts by status", c.groups.fresh === 2 && c.groups.ar === 1 && c.groups.client === 1 && c.groups.unable === 1 && c.groups.sent === 1 && c.groups.closed === 1, c.groups);
  ok("nothing is given to anyone by itself, nothing written", !c.people.length && !bookOf() && c.team.length >= 3, c.people);
  ok("a submitter who is not a backup cannot upload", (await T(() => U.U1.as("subledger.check", pay(FILE)))).ok === false);
}
S("2. The supervisor gives the picked claims to a person");
const pk = (o) => Object.fromEntries(Object.entries(o).map(([cn, [e, g]]) => [Number(cn) - 46600000 + 1, { u: U[e].id, g }]));
{
  ok("nothing picked: refused", (await T(() => Q("subledger.add", pay(FILE)))).ok === false);
  ok("a person not on Submission: refused, nothing written", (await T(() => Q("subledger.add", pay(FILE, { picks: pk({ [nos.fresh]: ["X1", "fresh"] }) })))).ok === false && !bookOf());
  const r = await Q("subledger.add", pay(FILE, { picks: pk({ [nos.fresh]: ["U1", "fresh"], [nos.ar]: ["U1", "ar"], [nos.unable]: ["U3", "unable"], [nos.client]: ["U3", "ar"] }) }));
  ok("only the 3 picked are added; one whose status is not as shown is left out and said", r.add === 3 && ledgerRows().length === 3 && r.changed.length === 1 && r.changed[0].claim_no === String(nos.client), r);
  ok("each has the person's Emp ID", cell(nos.fresh, "Submitted by (Emp ID)") === "U1" && cell(nos.unable, "Submitted by (Emp ID)") === "U3");
  ok("the old status and notes are in Comment", /^Inventory 12\/22\/2026 · Vision · Before: Rejected - fix and resubmit \(11\/20\/2026, U1\) · .*Portal rejected it: to work$/.test(cell(nos.unable, "Comment")), cell(nos.unable, "Comment"));
  ok("AR's note too", /Before: Pending with AR.*waiting for the EOB: to work$/.test(cell(nos.ar, "Comment")), cell(nos.ar, "Comment"));
  const n = (await U.U1.as("notify.list")).items.find((x) => /2 claims to submit/.test(x.text));
  ok("the person is told, and it opens the ledger on the client", n && n.view === "handoffs" && n.params && n.params.board === "ledger" && n.params.client_id === cl.id, n);
  const again = await Q("subledger.check", pay(FILE));
  ok("just added: in the ledger, not to be picked until it is read", E(again, nos.fresh).g === "given" && E(again, nos.fresh).can === false, E(again, nos.fresh));
}
S("3. The submitter's own claims, with the earlier work");
{
  const all = (await A("ledger.list", { client_id: cl.id })).ledgers; LG = all.find((l) => l.kind === "submission" && !l.history); await sync(LG.id);
  const b = await board(U.U1.as), mine = b.rows.filter((r) => r.mine).map((r) => r.claim_no).sort();
  ok("mine: the two given to me", mine.join() === [nos.fresh, nos.ar].join() && b.can_assign === false, mine);
  const row = (await board(U.U3.as)).rows.find((r) => r.mine), h = await U.U3.as("ledger.lineHistory", { id: LG.id, rid: row.rid });
  ok("Earlier work: the past ledger's row with its notes", h.earlier.length === 1 && /Portal rejected it/.test(h.earlier[0].text) && /Rejected/.test(h.earlier[0].title), h.earlier);
}
S("4. Give a claim nobody worked to someone else; the fresh ones with nobody");
{
  const c = await Q("subledger.check", pay(FILE));
  ok("read: not worked yet, with who has it", E(c, nos.fresh).g === "given" && E(c, nos.fresh).can && E(c, nos.fresh).by === "U1", E(c, nos.fresh));
  const r = await Q("subledger.add", pay(FILE, { rest: true, picks: pk({ [nos.fresh]: ["U3", "given"] }) }));
  ok("moved in its own row, no second row; the other fresh claim goes in with nobody", r.moved === 1 && r.add === 1 && r.nobody === 1 && ledgerRows().filter((x) => String(x[0]) === String(nos.fresh)).length === 1 && cell(nos.fresh, "Submitted by (Emp ID)") === "U3" && !cell(nos.other, "Submitted by (Emp ID)"), [r.moved, r.add, r.nobody]);
  await sync(LG.id); const l = await lrow(nos.other);
  ok("with nobody: to work, no problem, and can be assigned on the Ledger page", l.status === "todo" && !l.problem && l.can_work, l);
  const m = await Q("subledger.add", pay(FILE, { picks: pk({ [nos.fresh]: ["U1", "given"] }) }));
  ok("only a move: done, no new row", m.ok && m.moved === 1 && ledgerRows().length === 4 && cell(nos.fresh, "Submitted by (Emp ID)") === "U1", m);
}
S("5. A claim worked in this month's ledger comes back in the next file");
{
  const b = bookOf(), i = b.sheets.Ledger.findIndex((x) => x && String(x[0]) === String(nos.fresh)), today = 46378;
  Object.assign(b.sheets.Ledger[i], { [col("Next step")]: "Need client assistance", [col("Reason")]: "Need signature or documents", [col("Date worked")]: today - 1 });
  await sync(LG.id);
  const c = await Q("subledger.check", pay(FILE)); ok("pending with client", E(c, nos.fresh).g === "client", E(c, nos.fresh));
  const r = await Q("subledger.add", pay(FILE, { rest: true, picks: {} })).catch((e) => ({ e: e.message }));
  ok("not picked: it stays out", ledgerRows().length === 4, r);
  await Q("subledger.add", pay(FILE, { picks: pk({ [nos.fresh]: ["U3", "client"] }) }));
  ok("picked: a new row for the new person, the old row stays", ledgerRows().filter((x) => String(x[0]) === String(nos.fresh)).length === 2);
  const twice = await Q("subledger.add", pay(FILE, { picks: pk({ [nos.fresh]: ["U3", "client"] }) })).catch((e) => ({ e: e.message }));
  ok("pressed twice: not doubled", ledgerRows().filter((x) => String(x[0]) === String(nos.fresh)).length === 2, twice);
}

Date.now = realNow;
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
