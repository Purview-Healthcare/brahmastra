/* Suite 236 (owner, 29 Dec 2026; server 2.252.0): the submitter sets a ledger claim's status in Brahmastra (Submitted, Not submitted, Need AR, Need client, Need supervisor), with a comment; it goes into the sheet. Made-up people only. */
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
const N = (i) => 46600000 + i;
const W1 = (who, i, more) => who("ledger.work", { id: LG.id, rids: (Array.isArray(i) ? i : [i]).map((x) => RID.get(String(N(x)))), ...more });
let RID; const rids = async () => { RID = new Map((await board()).rows.map((r) => [r.claim_no, r.rid])); };
const S0 = 46378; // 2026-12-22 as an Excel day
S("1. The claims reach the person");
{
  const F = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => inv(n, "EYEMED"));
  await Q("subledger.add", pay(F, { picks: Object.fromEntries(F.map((x, i) => [x.row, { u: i < 7 ? U.U1.id : U.U3.id, g: "fresh" }])) }));
  LG = (await A("ledger.list", { client_id: cl.id })).ledgers.find((l) => l.kind === "submission" && !l.history); await DB.prepare("UPDATE ledgers SET mode = 'live' WHERE id = ?").bind(LG.id).run(); await sync(LG.id); await rids();
  const b = await board(U.U1.as);
  ok("their own claims can be updated, nobody else's", b.rows.filter((r) => r.can_set).length === 7 && b.rows.filter((r) => r.mine).length === 7, b.rows.map((r) => [r.claim_no, r.can_set, r.mine]));
  ok("the team lead can update any", (await board()).rows.every((r) => r.can_set));
}
S("2. What is needed");
{
  const no = async (n, i, m) => { const r = await T(() => W1(U.U1.as, i, m)); ok(n, r.ok === false, r); };
  await no("no status", 1, { comment: "Sent on the portal" });
  await no("no comment", 1, { step: "submitted", mode: "Portal" });
  await no("submitted without how", 1, { step: "submitted", comment: "Sent on the portal" });
  await no("a future submission date", 1, { step: "submitted", mode: "Portal", sub_date: "2026-12-30", comment: "Sent on the portal" });
  await no("need AR without a reason", 1, { step: "ar", comment: "Please check the plan" });
  await no("someone else's claim", 8, { step: "ar", reason: "Other", comment: "Please check the plan" });
  ok("a biller cannot", (await T(() => W1(U.B1.as, 1, { step: "supervisor", comment: "Please check the plan" }))).ok === false);
  ok("nothing was written", ledgerRows().every((r) => !r[col("Next step")]));
}
S("3. Each status goes into the sheet, and the ledger's checks act on it");
{
  const r = await W1(U.U1.as, 1, { step: "submitted", mode: "Portal", comment: "=Sent on the  portal, batch 5512" });
  ok("submitted: every column in the sheet", !r.waiting && !r.fix.length && cell(N(1), "Next step") === "Submitted - AR follow up" && cell(N(1), "Status") === "Submitted" && cell(N(1), "Mode") === "Portal" && cell(N(1), "Submission date") === S0 && cell(N(1), "Date worked") === S0
    && cell(N(1), "Submission type") === "Fresh claim" && cell(N(1), "Submitted by (Emp ID)") === "U1", [r, at(N(1))]);
  ok("a comment never starts as a formula", cell(N(1), "Comment") === "Sent on the portal, batch 5512", cell(N(1), "Comment"));
  const c = await rows("SELECT claim_no, handoff_status, follow_up_on FROM claims WHERE client_id = ? AND claim_no = ?", cl.id, String(N(1)));
  ok("AR has it as submitted, once, with a follow-up", c.length === 1 && c[0].handoff_status === "submitted" && c[0].follow_up_on > "2026-12-22", c);
  const ev0 = (await rows("SELECT COUNT(*) AS n FROM claim_events"))[0].n; await sync(LG.id); await sync(LG.id);
  ok("read again: nothing happens twice", (await rows("SELECT COUNT(*) AS n FROM claim_events"))[0].n === ev0);
  ok("it left My claims to work and cannot be changed", !(await board(U.U1.as)).rows.find((x) => x.claim_no === String(N(1))).can_set);
  await W1(U.U1.as, 2, { step: "ar", reason: "Missing claim data", comment: "Need AR to check the plan" });
  const a = await lrow(N(2)); ok("need AR: sent to the AR team lead with reason and comment", a.status === "sent" && a.next_step === "Need AR assistance" && cell(N(2), "Reason") === "Missing claim data" && cell(N(2), "Status") === "Not submitted", a);
  await W1(U.U1.as, 3, { step: "client", reason: "Need signature or documents", comment: "Client should send the form" });
  const k = await lrow(N(3)); ok("need client: sent, for the client", k.status === "sent" && /client/.test(k.result), k);
  const m = await W1(U.U1.as, [4, 5], { step: "supervisor", comment: "Which payer ID do we use" });
  const s4 = await lrow(N(4)); ok("many at once: need supervisor, waiting for the supervisor", m.done === 2 && s4.status === "check" && s4.result === "Waiting for the supervisor" && s4.next_step === "Need supervisor assistance" && (await lrow(N(5))).status === "check", s4);
  const n = (await Q("notify.list")).items.find((x) => /needs your help on 2 claims/.test(x.text)); ok("the supervisor is told, with the comment", n && /Which payer ID/.test(n.text), n);
}
{
  ok("not submitted without a reason: refused", (await T(() => W1(U.U1.as, 6, { step: "notsub", comment: "Portal is not opening" }))).ok === false);
  await W1(U.U1.as, 6, { step: "notsub", reason: "Authorization missing", comment: "No auth on file yet" });
  const x = await lrow(N(6)), e = (await Q("subledger.check", pay([inv(6, "EYEMED")]))).every[0];
  ok("not submitted: on hold with reason and comment, still theirs to change", x.status === "hold" && x.result === "Not submitted" && !x.problem && cell(N(6), "Status") === "Not submitted" && cell(N(6), "Reason") === "Authorization missing" && (await board(U.U1.as)).rows.find((r) => r.rid === x.rid).can_set, x);
  ok("in the next inventory: Unable to submit, with why", e.g === "unable" && /No auth on file/.test(e.note), e);
}
S("4. The supervisor answers; the submitter can change until then");
{
  await W1(U.U1.as, 5, { step: "submitted", mode: "Fax", comment: "Found it, sent by fax" });
  ok("changed by the submitter before the supervisor decided", (await lrow(N(5))).status === "submitted", await lrow(N(5)));
  const d = await Q("ledger.decide", { id: LG.id, rids: [RID.get(String(N(4)))], decision: "Send to AR", comment: "AR to give us the payer ID" });
  ok("the supervisor sends it to AR", d.done === 1 && (await lrow(N(4))).status === "decided", d);
  ok("then the submitter cannot change it", (await T(() => W1(U.U1.as, 4, { step: "supervisor", comment: "One more question here" }))).ok === false);
}
S("5. The file is open in Excel, or was changed there");
{
  OD.busy = true; const r = await W1(U.U1.as, 6, { step: "supervisor", comment: "Portal is not opening" }); const w = (await board(U.U1.as)).rows.find((x) => x.claim_no === String(N(6)));
  ok("saved in Brahmastra, waits for the sheet", r.waiting === 1 && w.work_wait && w.next_step === "Need supervisor assistance" && !w.mine && /going into the sheet/.test(w.result), [r, w]);
  OD.busy = false; await sync(LG.id); ok("written at the next read", cell(N(6), "Next step") === "Need supervisor assistance" && !(await lrow(N(6))).work_wait);
  OD.busy = true; await W1(U.U1.as, 7, { step: "supervisor", comment: "Portal is not opening" }); OD.busy = false;
  at(N(7))[col("Next step")] = "On hold"; at(N(7))[col("Reason")] = "Other"; await sync(LG.id);
  const h = await U.U1.as("ledger.lineHistory", { id: LG.id, rid: RID.get(String(N(7))) });
  ok("changed in the sheet meanwhile: the sheet stays, History says so", cell(N(7), "Next step") === "On hold" && !(await lrow(N(7))).work_wait && h.ops.some((e) => /Not saved: the Next step was changed/.test(e.text)), h.ops);
  const h1 = await U.U1.as("ledger.lineHistory", { id: LG.id, rid: RID.get(String(N(2))) }); ok("History: who set it, and the Comment before", h1.ops.some((e) => /Need AR assistance.*check the plan.*Comment before: Inventory/.test(e.text) && e.by === "Uma Submitter"), h1.ops);
  ok("the neighbours' cells did not change", !cell(N(8), "Next step") && /^Inventory/.test(cell(N(8), "Comment")) && cell(N(8), "Submitted by (Emp ID)") === "U3");
}
S("6. A claim worked before is given again (2.253.0): it says so, with the old status, DOW and note; counts and AR claims");
{
  const F = [inv(1, "EYEMED"), inv(6, "EYEMED"), inv(12, "EYEMED")], c = await Q("subledger.check", pay(F));
  ok("the upload box has the day it was last worked, none on a fresh claim", E(c, N(1)).day === "2026-12-22" && E(c, N(12)).day === "", c.every.map((x) => [x.claim_no, x.g, x.day]));
  await Q("subledger.add", pay(F, { picks: Object.fromEntries(F.map((x) => [x.row, { u: U.U3.id, g: E(c, x.claim_no).g }])) })); await sync(LG.id);
  const b = await board(U.U3.as), again = b.rows.filter((r) => r.claim_no === String(N(1)) && r.mine)[0], fresh = b.rows.find((r) => r.patient === "Testpatient Inv12");
  ok("worked before: status, DOW, who and note", again && again.before && again.before.day === "2026-12-22" && again.before.by === "Uma Submitter" && !!again.before.label && !!again.before.note && again.before.n === 1, again && again.before);
  ok("a fresh claim does not say it", fresh.mine && !fresh.before, fresh.before);
  ok("the first row of the claim does not count the new one", !b.rows.find((r) => r.claim_no === String(N(1)) && r.next_step).before);
  const other = await as((await login(U.U3.email, "pw-" + U.U3.email)).token)("ledger.list", {}), mineN = b.rows.filter((r) => r.mine && !/^AR /.test(r.category || "")).length;
  ok("the list has the person's own count for the tab", mineN > 0 && other.ledgers.find((l) => l.id === LG.id).mine_n === mineN, [mineN, other.ledgers.map((l) => l.mine_n)]);
  const k = (await rows("SELECT id FROM claims WHERE client_id = ? AND state = 'open' LIMIT 1", cl.id))[0].id, H = 3600000;
  for (const [id, st, done] of [["hb1", "complete", NOW - 60 * H], ["hb2", "assigned", null]]) await DB.prepare("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, saag_action, due_at, assigned_to, done_at, done_by_name, note) VALUES (?,?,?,'submission',?,?,'Bea Biller','Need to Resubmit',?,?,?,?,?)").bind(id, k, cl.id, st, NOW - (done ? 80 : 2) * H, NOW + 20 * H, U.U3.id, done, done ? "Uma Submitter" : "", done ? "Sent on the portal" : "").run();
  const d = (await U.U3.as("handoffs.list", { dept: "submission", view: "open" })).rows.find((r) => r.id === "hb2");
  ok("AR claims: what Submission did the last time", d && d.before && d.before.label === "Submitted" && d.before.by === "Uma Submitter" && /portal/.test(d.before.note) && d.before.n === 1, d && d.before);
  const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
  ok("the submitter's tabs have their own names; DOW filter in the upload box", /\["desk", "AR claims", openN\], \["ledger", DESK_REGULAR\[desk\]/.test(src) && /DESK_REGULAR = \{ submission: "Regular submissions"/.test(src) && /aria-label="DOW filter"/.test(src) && /dowMatch\(x\.day, dw\.k, dw\.a, dw\.b\)/.test(src));
}
S("7. Two claim numbers of one patient on the same DOS stay two claims (2.253.0)");
{
  const two = [30, 31].map((n) => ({ ...inv(n, "EYEMED"), patient: "Testpatient Twoclaims", dos: "2026-12-15", account_no: "65699999" }));
  await Q("subledger.add", pay([two[0]], { picks: { [two[0].row]: { u: U.U3.id, g: "fresh" } } })); await sync(LG.id); await rids();
  await W1(U.U3.as, 30, { step: "ar", reason: "Missing claim data", comment: "Need AR to check the plan" }); await sync(LG.id);
  const cid = async (i) => ((await rows("SELECT id FROM claims WHERE client_id = ? AND claim_no = ?", cl.id, String(N(i))))[0] || {}).id;
  const a = await cid(30); ok("the first number is in AR", !!a);
  await Q("subledger.add", pay([two[1]], { picks: { [two[1].row]: { u: U.U3.id, g: "fresh" } } })); await sync(LG.id); await rids();
  const x = await lrow(N(31)); ok("the second shows its own number, not tied to the first, not worked before", x && !x.claim_id && !x.before && (await lrow(N(30))).claim_id === a, x);
  // a tie made before this version goes at the next read; one already acted on stays
  await DB.prepare("UPDATE ledger_rows SET claim_id = ?, claim_no = ?, category = 'AR submission' WHERE ledger_id = ? AND rid = ?").bind(a, String(N(30)), LG.id, x.rid).run(); await sync(LG.id);
  const y = await lrow(N(31)); ok("an old wrong tie is put right by itself", y && !y.claim_id && y.category === "Regular submission", y);
  await W1(U.U3.as, 31, { step: "ar", reason: "Missing claim data", comment: "Need AR to check this one too" }); await sync(LG.id);
  const b2 = await cid(31); ok("sent to AR as its own claim", !!b2 && b2 !== a && (await lrow(N(31))).claim_id === b2, [a, b2]);
  const src = W.match(/const ledgerOtherNo = .*\n/)[0]; ok("a made-up number or the account number is not another number", /!isGeneratedNo\(c\)/.test(src) && /c\.account_no/.test(src));
}
S("8. The Submission stack counts what was set in Brahmastra (owner, 29 Dec 2026: \"stack of user? like we have for posting & ar\")");
{
  const L = (await rows("SELECT next_step FROM ledger_rows WHERE gone = 0 AND emp_id = 'U1' AND work_day = '2026-12-22' AND next_step <> ''")).map((r) => r.next_step), want = L.reduce((n, x) => n + (/^Submitted/.test(x) ? 1 : 0.5), 0);
  NOW += 24 * 3600000; const q = as((await login(U.Q1.email, "pw-" + U.Q1.email)).token);
  const uma = (await q("stack.month", { month: "2026-12", scope: "submission" })).rows.find((r) => r.name === "Uma Submitter");
  ok("a filed claim is 1, any other worked claim is a half", want > 2 && uma.achieved === want, [want, uma.achieved, L]);
}

Date.now = realNow;
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
