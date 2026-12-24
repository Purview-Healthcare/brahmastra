/* Suite 201 (owner, 22 Dec 2026, NAEC; server 2.216.0 / page 2.242.0): the Submission team lead uploads the client's raw submission
   inventory; Brahmastra splits the new claims by Emp ID among the client card's Submission people and adds the rows to this month's Submission ledger,
   where the team works them. No doubles, an Assign To column wins, no patient names sent back, only the Submission person, backups,
   Submission team lead and admin. Made-up people and patients only (Testpatient; a fake Microsoft Graph). */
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
  P({ emp_id: "U1", name: "Uma Submitter", department: "Submission", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "uma@purview-healthcare.com" }),
  P({ emp_id: "U2", name: "Udit Submitter", department: "Submission", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "udit@purview-healthcare.com" }),
  P({ emp_id: "U3", name: "Usha Submitter", department: "Submission", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "usha@purview-healthcare.com" })];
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
await DB.prepare("UPDATE clients SET submission_mode = 'person', submission_lead = ?, submission_backup = ? WHERE id = ?").bind(U.U1.id, U.U2.id, cl.id).run();
const setTeam = (ids) => A("clients.saveDeskTeam", { client_id: cl.id, dept: "submission", team: ids });
await setTeam([U.U1.id, U.U2.id, U.U3.id]);
const loc = (await rows("SELECT name FROM locations WHERE client_id = ? AND active = 1 ORDER BY name LIMIT 1", cl.id))[0].name;
const bookOf = () => [...OD.books.values()].find((b) => b.kind === "submission" && b.sheets);
const col = (h) => LAYOUT.submission.find((x) => x.h === h).col - 1;
const ledgerRows = () => bookOf().sheets.Ledger.slice(2).filter((r) => r && r.some((v) => v !== "" && v != null));
// the raw inventory, as the page reads it (subFileRows)
const inv = (n, payer, o = {}) => ({ row: n + 1, claim_no: String(46600000 + n), account_no: String(65600000 + n), patient: "Testpatient Inv" + n, dos: "2026-12-1" + (n % 10), payer, plan: payer === "EYEMED" ? "EYEMED MANUAL PLAN" : payer,
  type: payer === "AETNA" ? "Medical" : "Vision", balance: String(100 + n), location: loc, office: "0000 - SAMPLE OPTOMETRY PC", assign: "", ...o });
const FILE = [inv(1, "EYEMED"), inv(2, "EYEMED"), inv(3, "AETNA"), inv(4, "AETNA"), inv(5, "DAVIS VISION"), inv(6, "DAVIS VISION")];
const pay = (r, more = {}) => ({ client_id: cl.id, file: "NAEC Inventory 12.22.2026.xlsx", rows: r, ...more });

S("1. Who may upload");
{
  const m = await A("subledger.meta", { client_id: cl.id });
  const emps = (x) => x.people.map((u) => u.emp_id).sort().join();
  ok("the admin can; the claims go to who works Submission on the client card", m.can && emps(m) === "U1,U2,U3" && !m.no_emp.length, m);
  await setTeam([]);
  ok("nobody works it on the card: its Submission person and backup", emps(await A("subledger.meta", { client_id: cl.id })) === "U1,U2");
  await setTeam([U.U1.id, U.U3.id]);
  ok("changed on the client card: the upload follows", emps(await A("subledger.meta", { client_id: cl.id })) === "U1,U3");
  await DB.prepare("UPDATE users SET emp_id = '' WHERE id = ?").bind(U.U3.id).run();
  const ne = await A("subledger.meta", { client_id: cl.id });
  ok("no Emp ID: left out and said", emps(ne) === "U1" && ne.no_emp.join() === "Usha Submitter", ne);
  await DB.prepare("UPDATE users SET emp_id = 'U3' WHERE id = ?").bind(U.U3.id).run();
  await setTeam([U.U1.id, U.U2.id, U.U3.id]);
  ok("no ledger yet: made on the first upload", !m.ledger.there && m.ledger.month === "2026-12");
  ok("the Submission person can", (await U.U1.as("subledger.meta", { client_id: cl.id })).can === true);
  const b = await U.B1.as("subledger.meta", { client_id: cl.id }), c = await T(() => U.B1.as("subledger.check", pay(FILE)));
  ok("an AR biller cannot (meta and check)", b.can === false && !c.ok && /Submission/.test(c.e), { b, c });
}

S("2. Check: the split, nothing written");
{
  const c = await A("subledger.check", pay(FILE));
  ok("6 new claims, 2 each", c.add === 6 && c.people.length === 3 && c.people.every((p) => p.n === 2), c.people);
  const by = (cn) => c.lines.find((x) => x.claim_no === cn).emp_id;
  ok("a payer's claims stay with one person", by("46600001") === by("46600002") && by("46600003") === by("46600004") && by("46600005") === by("46600006"), c.lines);
  ok("no patient names are sent back", !/Testpatient/i.test(JSON.stringify(c)));
  ok("nothing written by a check", !bookOf() && !(await rows("SELECT * FROM subled_claims")).length);
  const old = await A("subledger.check", pay(FILE, { people: [U.U1.id] }));
  ok("people sent by an old page are not read: the client card decides", old.people.length === 3, old.people);
  await setTeam([]); await DB.prepare("UPDATE clients SET submission_lead = NULL, submission_backup = NULL WHERE id = ?").bind(cl.id).run();
  const none = await T(() => A("subledger.check", pay(FILE)));
  ok("nobody on the client card: said, with where to set it", !none.ok && /Nobody is set to work Submission on .*client card/.test(none.e), none);
  await DB.prepare("UPDATE clients SET submission_lead = ?, submission_backup = ? WHERE id = ?").bind(U.U1.id, U.U2.id, cl.id).run(); await setTeam([U.U1.id, U.U2.id, U.U3.id]);
}

S("3. Add: the rows in this month's Submission ledger");
let LG;
{
  const r = await A("subledger.add", pay(FILE));
  LG = (await rows("SELECT * FROM ledgers WHERE client_id = ? AND kind = 'submission' AND month = '2026-12'", cl.id))[0];
  ok("the ledger is made and 6 rows added", r.ok && r.add === 6 && LG && r.ledger.there && /Submission Ledger/.test(r.ledger.name), r);
  const L = ledgerRows();
  ok("6 rows in the sheet", L.length === 6, L.length);
  const row1 = L.find((x) => x[col("Claim # / Invoice")] === "46600001");
  ok("filled: claim #, order no, patient, DOS, location, payer, billed", row1 && row1[col("Account # / MRN")] === "65600001" && row1[col("Patient name")] === "Testpatient Inv1" && typeof row1[col("DOS")] === "number"
    && row1[col("Location")] === loc && row1[col("Payer")] === "EYEMED" && row1[col("Billed")] === 101, row1);
  ok("Submitted by (Emp ID) is the person it went to; Fresh claim", ["U1", "U2", "U3"].includes(row1[col("Submitted by (Emp ID)")]) && row1[col("Submission type")] === "Fresh claim");
  ok("Comment: Inventory date, type and plan, to work", /^Inventory 12\/22\/2026 · Vision · Plan: EYEMED MANUAL PLAN: to work$/.test(row1[col("Comment")]), row1[col("Comment")]);
  ok("the team's Next step, status and date are left empty", !row1[col("Next step")] && !row1[col("Status")] && !row1[col("Submission date")]);
  ok("the sheet is protected again", bookOf().protected === true);
  const up = await rows("SELECT * FROM subled_uploads");
  ok("the upload is kept (counts and split, no patients)", up.length === 1 && up[0].added_n === 6 && !/Testpatient/.test(JSON.stringify(up)), up);
}

S("4. No doubles");
{
  const again = await A("subledger.add", pay(FILE));
  ok("the same file again adds nothing", again.add === 0 && again.already === 6 && ledgerRows().length === 6, again);
  ok("not read back yet: said so", again.in_ledger.length === 1 && again.in_ledger[0].status === "Just added, ledger not read yet" && again.in_ledger[0].n === 6, again.in_ledger);
  const twice = await A("subledger.check", pay([inv(7, "VSP"), inv(7, "VSP")]));
  ok("the same claim twice in a file: once", twice.add === 1 && twice.repeat === 1, twice);
  const bad = await A("subledger.check", pay([inv(8, "VSP", { claim_no: "", patient: "" })]));
  ok("no claim # and no patient: left out", bad.add === 0 && bad.unread === 1, bad);
}

S("5. An Assign To column wins");
{
  await setTeam([U.U1.id]);
  const r = await A("subledger.add", pay([inv(11, "VSP", { assign: "U3" }), inv(12, "VSP", { assign: "udit submitter" }), inv(13, "VSP", { assign: "Nobody Here" }), inv(14, "VSP")]));
  const to = (cn) => r.lines.find((x) => x.claim_no === cn).emp_id;
  ok("Emp ID and full name in the file give the claim to that person", to("46600011") === "U3" && to("46600012") === "U2", r.lines);
  ok("a name not on the team is split to the client card's person, and said", to("46600013") === "U1" && r.unknown_names.includes("Nobody Here"), r);
  ok("10 rows in the sheet now", ledgerRows().length === 10);
}

S("6. The ledger sync reads the rows as to work, not Needs fixing");
{
  NOW += 130000;
  const s = (await A("ledger.sync", { id: LG.id })).results[0];
  const res = ledgerRows().map((x) => x[col("Brahmastra result")]);
  ok("sync reads 10 rows", s.ok && s.rows === 10, s);
  ok("every row: New inventory: to work", res.every((x) => x === "New inventory: to work"), res);
  // the submitter works a row: Submitted - AR follow up
  const b = bookOf(), r0 = b.sheets.Ledger.findIndex((x) => x && x[col("Claim # / Invoice")] === "46600003");
  Object.assign(b.sheets.Ledger[r0], { [col("Submission date")]: 46377, [col("Mode")]: "Electronic", [col("Status")]: "Submitted", [col("Next step")]: "Submitted - AR follow up", [col("Date worked")]: 46377 });
  NOW += 130000; await A("ledger.sync", { id: LG.id });
  const after = b.sheets.Ledger[r0][col("Brahmastra result")];
  ok("a worked row is judged as any row (no longer to work)", after && after !== "New inventory: to work" && !/Needs fixing/.test(after), after);
  const c = await A("subledger.check", pay([...FILE, inv(20, "VSP")])), L = (cn) => c.lines.find((x) => x.claim_no === cn).inled;
  ok("left out as in a ledger already: its ledger status, ledger, person and day", c.add === 1 && L("46600003").status === "Submitted - AR follow up" && !!L("46600003").ledger && !!L("46600003").emp_id && /^2026-12-/.test(L("46600003").day), L("46600003"));
  ok("one nobody worked: New inventory: to work", L("46600001").status === "New inventory: to work" && !L("46600020"), L("46600001"));
  ok("counted by status; no patient names", c.in_ledger.reduce((t, x) => t + x.n, 0) === 6 && c.in_ledger.find((x) => x.status === "Submitted - AR follow up").n === 1 && !/Testpatient/.test(JSON.stringify(c)), c.in_ledger);
  b.sheets.Ledger[r0][col("Next step")] = ""; NOW += 130000; await A("ledger.sync", { id: LG.id });
  const c2 = await A("subledger.check", pay(FILE)); ok("no Next step: the sheet's Status", c2.lines.find((x) => x.claim_no === "46600003").inled.status === "Submitted", c2.in_ledger);
}

S("8. A claim that is only in a past ledger");
{
  const mkRow = async (lid, i, claim, next, st, payer, more = {}) => DB.prepare("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_no, next_step, status, result, work_day, first_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
    .bind(lid, "P" + i, i, JSON.stringify({ Status: st, Payer: payer, "Claim # / Invoice": Number(claim) }), more.ar || claim, next, "kept", "Kept open", "2026-08-15", NOW, NOW).run();
  await DB.prepare("INSERT INTO ledgers (id, client_id, kind, month, title, drive_id, item_id, name, path, web_url, mode, history, created_at, created_by_name) VALUES ('past1', ?, 'submission', '2026-01~x', 'Jan-Dec 2026', 'd1', '', 'past.xlsx', '', 'https://od.example/past', 'would', 1, ?, 'x')").bind(cl.id, NOW).run();
  await mkRow("past1", 1, "46600050", "Submitted - AR follow up", "Submitted", "Blue Cross Blue Sh");
  await mkRow("past1", 2, "46600051", "Submitted - AR follow up", "Submitted", "Blue Cross Blue Sh");
  await mkRow("past1", 3, "46600052", "Submission to check", "Not submitted", "Davis Visi");
  await mkRow("past1", 4, "46600001", "Submission to check", "Not submitted", "EYEMED");
  await mkRow("past1", 5, "46600053", "Submitted - AR follow up", "Submitted", "VSP", { ar: "99999999" });
  const F = [inv(50, "BCBS"), inv(51, "SUPERIOR VISION SERVICES"), inv(52, "DAVIS VISION"), inv(1, "EYEMED"), inv(53, "Vision Service Plan")];
  const c = await A("subledger.check", pay(F)), L = (cn) => c.lines.find((x) => x.claim_no === cn);
  ok("submitted to the same payer: left out, the past ledger named and linked", L("46600050").result === "skip" && L("46600050").inled.past && L("46600050").inled.ledger === "Jan-Dec 2026" && L("46600050").inled.url === "https://od.example/past", L("46600050"));
  ok("submitted, another payer now: added, said why", L("46600051").result === "add" && /^Other insurance: Blue Cross/.test(L("46600051").back), L("46600051"));
  ok("never submitted there: added, said why", L("46600052").result === "add" && /^Not submitted in the past ledger Jan-Dec 2026: Submission to check/.test(L("46600052").back), L("46600052"));
  ok("also in this month's ledger: left out, this month's status wins", L("46600001").result === "skip" && !L("46600001").inled.past, L("46600001"));
  ok("the sheet's own claim # is found when the AR claim has another number", L("46600053").result === "skip", L("46600053"));
  ok("counted", c.add === 2 && c.back === 2 && c.already === 3, c);
  const before = ledgerRows().length, r = await A("subledger.add", pay(F));
  ok("added once, with the reason in the comment", r.add === 2 && ledgerRows().length === before + 2 && ledgerRows().some((x) => /Other insurance: Blue Cross.*: to work$/.test(x[col("Comment")])));
  ok("the same file again adds nothing", (await A("subledger.add", pay(F))).add === 0);
  // one patient, more than one insurance: the same claim # under each is its own row
  const two = [inv(60, "AETNA"), inv(60, "EYEMED"), inv(60, "Aetna"), inv(3, "VSP")], t = await A("subledger.check", pay(two));
  ok("two insurances in the file: two rows; one insurance twice: once", t.lines.filter((x) => x.claim_no === "46600060" && x.result === "add").length === 2 && t.repeat === 1, t.lines);
  ok("in this month's ledger under another insurance: added, said which", t.lines.some((x) => x.claim_no === "46600003" && x.result === "add" && /^Other insurance: AETNA is in Dec 2026/.test(x.back)), t.lines);
  const n0 = ledgerRows().length; ok("three rows added", (await A("subledger.add", pay(two))).add === 3 && ledgerRows().length === n0 + 3);
  const z = await A("subledger.check", pay([...two, inv(60, "MEDICARE")])); ok("again, before the ledger is read: only a third insurance comes in", z.add === 1 && z.lines.find((x) => x.result === "add").payer === "MEDICARE", z.lines);
  NOW += 130000; await A("ledger.sync", { id: LG.id }); ok("again, after the ledger is read: nothing", (await A("subledger.check", pay(two))).add === 0);
  await DB.prepare("UPDATE subled_claims SET ckey = substr(ckey, 1, instr(ckey, '|ins:') - 1) WHERE ckey = 'claim:46600004|ins:aetna'").run();
  const o = await A("subledger.check", pay([inv(4, "AETNA"), inv(4, "VSP")])); ok("an upload from before (no insurance kept): the ledger row's insurance decides", o.add === 1 && o.lines.find((x) => x.result === "add").payer === "VSP", o.lines);
}

S("9. The same insurance, however it is written");
{
  const same = new Function(W.match(/const subledSamePayer = [\s\S]*?\n};/)[0] + "; return subledSamePayer;")();
  const S1 = [["BCBS", "Blue Cross Blue Sh"], ["Anthem BCBS Medica", "BCBS"], ["DAVIS VISION", "Davis Vision - Man"], ["Superior Vision Se", "SUPERIOR VISION SERVICES (DUP)"], ["UHC", "United Healthcare "], ["Medicare of New Yo", "Medicare"], ["Health First Healt", "HEALTHFIRST NY"], ["VSP", "Vision Service Plan"], ["", "AETNA"]];
  const D1 = [["Medicare", "AARP Medicare Supp"], ["Medicare", "Aetna Medicare"], ["Medicare", "Medicare Supplemen"], ["Medicare", "Medicaid of New Yo"], ["Blue Cross Blue Sh", "SUPERIOR VISION SERVICES"], ["Fidelis", "1199 Local Benefit"], ["NYC District Counc", "NYC EMPLOYEES PPO PLAN"], ["Humana Gold Plus", "EYEMED"]];
  ok("one insurance, two spellings: the same", S1.every(([a, b]) => same(a, b) && same(b, a)), S1.filter(([a, b]) => !same(a, b) || !same(b, a)));
  ok("two insurances: not the same (Medicare and its supplement too)", D1.every(([a, b]) => !same(a, b) && !same(b, a)), D1.filter(([a, b]) => same(a, b) || same(b, a)));
}

S("7. Page");
{
  const APP = fs.readFileSync(path.join(REPO, "app", "app.jsx"), "utf8");
  ok("the button on the Submission desk page", /Upload inventory to the ledger/.test(APP) && /function SubLedgerUploadBox/.test(APP));
  ok("only for NAEC: the button shows when the desk's client is NAEC, the box fixed to it", /const subLedClient = \(c\) => !!c && \/\\bNAEC\\b\/i/.test(APP) && /subLedClient\(ctx\.clients\.find\(\(c\) => c\.id === clientId\)\) && <button/.test(APP) && /<SubLedgerUploadBox ctx=\{ctx\} clientId=\{clientId\}/.test(APP));
  ok("no biller picker on the upload", !/Ticked to start/.test(APP) && !/const \[clientId, setClientId\][^\n]*\[pick, setPick\] = useState\(null\), \[pv/.test(APP) && /<b>Goes to:<\/b>/.test(APP));
  ok("the page reads Office and Assign To", /assign: \["assign to"/.test(APP) && /office: \["office"/.test(APP));
  ok("the done message and the ledger's place", /Claims added to this sheet\. Please start working\./.test(APP) && /OneDrive › \{done\.ledger\.path\}/.test(APP));
  const R = fs.readFileSync(path.join(REPO, "docs", "rules", "04-desks-posting-submission-rejections.md"), "utf8");
  ok("the rule is written down", /Submission inventory into the ledger/.test(R));
}

Date.now = realNow;
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
