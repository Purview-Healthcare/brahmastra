/* Suite 237 (owner, 29 Dec 2026, REC; server 2.259.0 / page 2.305.0): one Submission ledger with two sheets, Fresh Claim Submission and
   AR Submission (AR's claims come with AR's notes), in place of the Fax entry ledger from January 2027. Made-up people and patients
   only (Testpatient; the fake Microsoft Graph of suite212). */
import XLSX from "xlsx"; import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 900))); };
const IST = 330 * 60000, atIST = (iso, hm) => Date.parse(iso + "T" + hm + ":00Z") - IST;
let NOW = atIST("2027-01-04", "10:00");
const realNow = Date.now; Date.now = () => ++NOW;
const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
const LAYOUT = JSON.parse(W.match(/const LEDGER_LAYOUT = (\{.*?\});\n/)[1]);
const REASONS = JSON.parse(W.match(/const LEDGER_LISTS = (\{.*?\});\n/)[1]).submission.reasons;
const TWO = JSON.parse(W.match(/const LEDGER_TWO = (\{.*?\});\n/)[1]), TPL2 = W.match(/two: "([^"]{40})/)[1];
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
  if (m === "PUT" && (r = pth.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+):\/content$/))) { if (child(r[1], r[2])) return J({}, 409); const it = mk(r[2], r[1], "file"); const bk = OD.books.get(it.id); bk.bytes = init.body;
    // the two-sheet template, known by its bytes: the two sheets, their headers in row 2
    if (Buffer.from(init.body).toString("base64").startsWith(TPL2) && bk.kind === "submission") { bk.two = true; bk.sheets = { [TWO.fresh.name]: [["group"], TWO.fresh.cols.map((c) => c.h + (c.need ? " *" : ""))], [TWO.ar.name]: [["group"], TWO.ar.cols.map((c) => c.h + (c.need ? " *" : ""))], Lists: [] }; } return J(out(it), 201); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+?):?$/))) { const it = child(r[1], r[2].replace(/:$/, "")); return it ? J(out(it)) : J({}, 404); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)$/))) { const it = OD.items.get(r[1]); return it ? J(out(it)) : J({}, 404); }
  const sheetOf = (id, nm) => { const b = OD.books.get(id); if (!b) return null; if (b.two && !b.sheets[nm]) return null; if (!b.sheets[nm]) b.sheets[nm] = []; return b.sheets[nm]; };
  if ((r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/protection\/(protect|unprotect)$/))) { OD.books.get(r[1]).protected = r[3] === "protect"; return J({}, 204); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/usedRange/))) {
    const rows = sheetOf(r[1], r[2]); if (!rows) return J({ error: { code: "ItemNotFound" } }, 404); let n = rows.length; while (n > 0 && !(rows[n - 1] || []).some((v) => v !== "" && v != null)) n--;
    const w = Math.max(1, ...rows.slice(0, n).map((x) => (x || []).length));
    return J({ rowCount: Math.max(1, n), address: r[2] + "!A1:" + colL(w) + Math.max(1, n), values: n ? rows.slice(0, n).map((x) => Array.from({ length: w }, (_, i) => (x && x[i] != null ? x[i] : ""))) : [[""]] }); }
  if (m === "PATCH" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/range\(address='([A-Z]+):([A-Z]+)'\)\/format\/protection$/))) {
    const b = OD.books.get(r[1]); if (b.protected) return J({ error: { message: "The sheet is protected" } }, 400); (b.locked = b.locked || new Set()).add(r[3]); return J({}); }
  if (m === "PATCH" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/range\(address='([A-Z]+)(\d+):[A-Z]+\d+'\)$/))) {
    const b = OD.books.get(r[1]); const rows = sheetOf(r[1], r[2]), at = Number(r[4]) - 1, c0 = colNum(r[3]) - 1, body = JSON.parse(init.body);
    // the Next step formula cells are never written; locked columns only while the sheet is unprotected
    if (b.two && r[2] !== "Lists") { const S0 = r[2] === TWO.ar.name ? TWO.ar : TWO.fresh, w = (body.values || body.formulas)[0].length, hit = S0.cols.slice(c0, c0 + w); if (hit.some((c) => c.kind === "next")) { OD.formulaHit = (OD.formulaHit || 0) + 1; }
      if (b.protected && hit.some((c) => c.g === "back" || c.g === "sup")) return J({ error: { message: "protected" } }, 400); }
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
await DB.prepare("UPDATE clients SET code = 'REC' WHERE id = ?").bind(cl.id).run(); cl.code = "REC";
const other = (await A("clients.list")).clients.find((c) => c.id !== cl.id && c.active !== 0 && c.active !== false);
const loc = (await rows("SELECT name FROM locations WHERE client_id = ? AND active = 1 ORDER BY name LIMIT 1", cl.id))[0].name;
const book = () => [...OD.books.values()].find((b) => b.two), sheet = (k) => book().sheets[TWO[k].name], at = (k, h) => TWO[k].cols.findIndex((c) => c.h === h);
const serial = (iso) => Math.round(Date.parse(iso + "T00:00:00Z") / 86400000) + 25569;
const put = (k, o) => { const S1 = sheet(k), r = []; for (const [h, v] of Object.entries(o)) { if (at(k, h) < 0) throw new Error("no column " + h); r[at(k, h)] = v; } S1.push(r); return r; };
const cell = (r, k, h) => (r[at(k, h)] == null ? "" : r[at(k, h)]);
let LG; const sync = async () => { NOW += 130000; return (await A("ledger.sync", { id: LG.id })).results[0]; };
const dbRow = async (r, k) => (await rows("SELECT * FROM ledger_rows WHERE ledger_id = ? AND rid = ?", LG.id, cell(r, k, "Row ID")))[0];
const fresh = (n, o = {}) => ({ "Entry Date": serial("2027-01-04"), "Fax Date": serial("2027-01-03"), "Entered By (Emp ID)": "U3", Type: "Vision", "File Name/Location": "Fax folder / fax" + n + ".pdf", "Page No.": "2", "Auth#": "AU" + n, "Primary Ins ID#": "INS" + n,
  "Patient name": "Testpatient Fax" + n, DOB: serial("1980-05-06"), DOS: serial("2026-12-2" + n), Location: loc, Payer: "VSP", Billed: 100 + n, ...o });
const pool = (await A("claims.list", { client_id: cl.id, state: "open", page_size: 300 })).rows.filter((c) => !c.assigned_to && c.claim_no).slice(0, 5);
await A("alloc.apply", { client_id: cl.id, assignments: pool.map((c) => ({ id: c.id, user_id: U.B1.id })) });
const RESUB = { status: "Claim In Process", sub_status: "Need to allow some time", action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" };
const send = async (c, findings) => { await U.B1.as("queue.open", { id: c.id }); return U.B1.as("queue.complete", { id: c.id, saag: RESUB, note: { source: "Portal", findings }, desk: true }); };

S("0. The template is what the sync reads");
{
  const wb = XLSX.read(Buffer.from(W.match(/two: "([A-Za-z0-9+/=]+)"/)[1], "base64"), { type: "buffer" });
  for (const k of ["fresh", "ar"]) { const head = XLSX.utils.sheet_to_json(wb.Sheets[TWO[k].name], { header: 1 })[1].map((h) => String(h).replace(/ \*$/, "")); ok(TWO[k].name + ": the same headers", JSON.stringify(head) === JSON.stringify(TWO[k].cols.map((c) => c.h)), head);
    const asked = ["Entry Date", "Fax Date", "Entered By (Emp ID)", "Type", "File Name/Location", "Page No.", "Auth#", "Primary Ins ID#", "DOB", "Submission Mode", "Status", "Submission Comments"];
    ok(TWO[k].name + ": the owner's columns, no Responsibility, Claim kind or Submission type", asked.every((h) => head.filter((x) => x === h).length === 1) && !["Responsibility", "Claim kind", "Submission type", "Mode"].some((h) => head.includes(h)), head); }
  ok("AR Notes only on AR Submission", TWO.ar.cols.some((c) => c.h === "AR Notes") && !TWO.fresh.cols.some((c) => c.h === "AR Notes"));
}

S("1. The ledger is made with the two sheets, the empty Fax entry ledger goes");
{
  // a January Fax entry ledger made in December, nobody typed in it
  await DB.prepare("INSERT INTO ledgers (id, client_id, kind, month, title, name, path, item_id, drive_id, web_url, mode, history, active, created_at) VALUES ('fx1', ?, 'fax', '2027-01', 'Jan 2027', 'f.xlsx', 'p', 'nofile', 'd1', '', 'live', 0, 1, ?)").bind(cl.id, NOW).run();
  const m = await A("ledger.create", { client_id: cl.id, kind: "submission" });
  LG = (await rows("SELECT * FROM ledgers WHERE client_id = ? AND kind = 'submission' AND month = '2027-01'", cl.id))[0];
  ok("made, with the two-sheet template", m.ledgers[0].made && LG.layout === "two" && book() && sheet("fresh").length === 2, LG);
  ok("the empty Fax entry ledger is off", (await rows("SELECT active FROM ledgers WHERE id = 'fx1'"))[0].active === 0);
  const f = await T(() => A("ledger.create", { client_id: cl.id, kind: "fax" }));
  ok("a new Fax entry ledger is refused, and it says why", !f.ok && /Fresh Claim Submission/.test(f.err || f.error || JSON.stringify(f)), f);
  const l = await A("ledger.list", { client_id: cl.id }); ok("the page knows: no fax button", l.no_fax === true && l.ledgers.find((x) => x.id === LG.id).two === true);
  if (other) { await A("ledger.create", { client_id: other.id, kind: "submission" }); ok("another client keeps the one-sheet ledger", (await rows("SELECT layout FROM ledgers WHERE client_id = ? AND kind = 'submission' AND month = '2027-01'", other.id))[0].layout === "" && (await A("ledger.list", { client_id: other.id })).no_fax === false); }
  await A("ledger.setMode", { id: LG.id, mode: "live", note: "go live for the test" });
}

S("2. Fresh claims typed, nobody worked them yet");
const r1 = put("fresh", fresh(1)), r2 = put("fresh", fresh(2, { "Entered By (Emp ID)": "", Type: "" })), r3 = put("fresh", fresh(3, { "Page No.": "" }));
{
  const s = await sync(); ok("read", s.ok && s.rows === 3, s);
  ok("a good row: new claim, to work", cell(r1, "fresh", "Brahmastra result") === "New claim: to work" && cell(r1, "fresh", "Problem") === "" && cell(r1, "fresh", "Row ID"), r1);
  ok("the hard ones missing: Needs fixing, named", cell(r2, "fresh", "Brahmastra result") === "Needs fixing" && /Entered By \(Emp ID\) missing; Type missing/.test(cell(r2, "fresh", "Problem")), cell(r2, "fresh", "Problem"));
  ok("page missing: a must too, said in Problem (2.291.0)", cell(r3, "fresh", "Brahmastra result") === "Needs fixing" && /Page No\. missing/.test(cell(r3, "fresh", "Problem")));
  const b = (await U.Q1.as("ledger.rows", { id: LG.id })).rows.find((x) => x.patient === "Testpatient Fax1");
  ok("on the board: the fax details, Regular submission, Vision", b.more["Primary Ins ID#"] === "INS1" && b.more.DOB === "05/06/1980" && b.more["Entered By (Emp ID)"] === "U3" && b.sheet_key === "fresh" && b.category === "Regular submission" && b.ctype === "Vision", b);
  await sync(); /* the submitter's Emp ID goes in */ const w = r1.slice(); const s2 = await sync(); ok("a second read changes nothing", s2.wrote === 0 && s2.changed === 0, s2);
  ok("the row stays as typed", JSON.stringify(w) === JSON.stringify(r1));
  // a fax detail corrected later is kept
  r1[at("fresh", "Auth#")] = "AU-NEW"; await sync(); ok("a corrected Auth# is read", JSON.parse((await dbRow(r1, "fresh")).data_json)["Auth#"] === "AU-NEW");
  const cnt = async (who) => (await who("ledger.faxBoard", { client_id: cl.id })).ledgers[0];
  const x = await cnt(U.Q1.as); ok("counts by Entered By on the Submission desk", x.two && x.rows === 3 && x.by_emp.find((p) => p.emp === "U3").entered === 2 && x.fix_n === 2, x);
}

S("3. The submitter picks the Status in the Excel");
{
  r1[at("fresh", "Submission date")] = serial("2027-01-04"); r1[at("fresh", "Submission Mode")] = "Electronic"; r1[at("fresh", "Status")] = "Submitted"; r1[at("fresh", "Submitted by (Emp ID)")] = "U1"; r1[at("fresh", "Submission Comments")] = "Sent in the morning batch";
  r3[at("fresh", "Status")] = "Not submitted"; r3[at("fresh", "Submitted by (Emp ID)")] = "U1";
  const s = await sync();
  const c = (await rows("SELECT * FROM claims WHERE client_id = ? AND patient = 'Testpatient Fax1'", cl.id));
  ok("Submitted: added to AR as submitted, with its follow-up", c.length === 1 && c[0].handoff_status === "submitted" && c[0].follow_up_on, [s, c, cell(r1, "fresh", "Problem")]);
  const raw = JSON.parse((c[0] || {}).raw_json || "{}"); ok("the fax details are on the claim", raw["Primary Ins ID#"] === "INS1" && raw["File Name/Location"] === "Fax folder / fax1.pdf" && raw.DOB === "05/06/1980" && raw["Auth#"] === "AU-NEW", raw);
  ok("the sheet says it", /^Submitted/.test(cell(r1, "fresh", "Brahmastra result")), cell(r1, "fresh", "Brahmastra result"));
  ok("Not submitted without why: Needs fixing", /Submission Comments/.test(cell(r3, "fresh", "Problem")), cell(r3, "fresh", "Problem"));
  r3[at("fresh", "Submission Comments")] = "Page 2 of the fax cannot be read"; await sync(); ok("with a comment: Not submitted, kept", cell(r3, "fresh", "Brahmastra result") === "Not submitted" && cell(r3, "fresh", "Problem") === "", cell(r3, "fresh", "Problem"));
  const n = (await rows("SELECT COUNT(*) AS n FROM claims WHERE client_id = ?", cl.id))[0].n;
  r1[at("fresh", "Billed")] = 555; await sync(); const c5 = (await rows("SELECT billed, balance FROM claims WHERE id = ?", c[0].id))[0]; ok("Billed corrected after that: the claim's charge and balance follow (2.265.0)", c[0].balance > 0 && c5.billed === 555 && c5.balance === 555, c5);
  r1[at("fresh", "Page No.")] = "3"; await sync(); ok("a page corrected after that adds nothing twice", (await rows("SELECT COUNT(*) AS n FROM claims WHERE client_id = ?", cl.id))[0].n === n && /^Submitted/.test(cell(r1, "fresh", "Brahmastra result")));
}

S("4. Need AR assistance from the Fresh sheet");
{
  r3[at("fresh", "Status")] = "Need AR assistance"; r3[at("fresh", "Submission Comments")] = "Ask the office for a clear page"; await sync();
  const c = (await rows("SELECT * FROM claims WHERE client_id = ? AND patient = 'Testpatient Fax3'", cl.id))[0];
  ok("the claim goes to AR, no Reason needed", !!c && /Sent to AR team lead/.test(cell(r3, "fresh", "Brahmastra result")), [cell(r3, "fresh", "Brahmastra result"), cell(r3, "fresh", "Problem")]);
  ok("AR reads the submitter's comment and the sheet's name", c && (await rows("SELECT comment FROM notes WHERE claim_id = ?", c.id)).some((x) => /Ask the office for a clear page/.test(x.comment) && /Fresh Claim Submission sheet, row 5/.test(x.comment)), await rows("SELECT comment FROM notes WHERE claim_id = ?", c && c.id));
}

S("5. AR's claims come to AR Submission with AR's notes");
let a1;
{
  await DB.prepare("UPDATE claims SET raw_json = ? WHERE id = ?").bind(JSON.stringify({ DOB: "02/03/1975", "Auth#": "AUTH77", Type: "Medical" }), pool[0].id).run();
  await send(pool[0], "Payer says the modifier is wrong, resubmit with 25"); await sync();
  const list = sheet("ar").slice(2).filter((r) => r && cell(r, "ar", "Claim # / Invoice")); a1 = list[0];
  ok("one row on AR Submission, none on Fresh", list.length === 1 && String(cell(a1, "ar", "Claim # / Invoice")) === String(pool[0].claim_no) && sheet("fresh").length === 5, list);
  ok("with what AR wrote", /Need to Resubmit/.test(cell(a1, "ar", "AR Notes")) && /Bea Biller: .*modifier is wrong, resubmit with 25/.test(cell(a1, "ar", "AR Notes")), cell(a1, "ar", "AR Notes"));
  ok("the claim's own DOB, Auth# and Type", cell(a1, "ar", "DOB") === serial("1975-02-03") && cell(a1, "ar", "Auth#") === "AUTH77" && cell(a1, "ar", "Type") === "Medical", a1);
  ok("Submission Comments is left for the submitter", cell(a1, "ar", "Submission Comments") === "" && cell(a1, "ar", "Brahmastra result") === "From AR: to work");
  const b = (await U.Q1.as("ledger.rows", { id: LG.id })).rows.find((x) => x.sheet_key === "ar"); ok("on the board: AR submission with the notes", b.category === "AR submission" && /modifier is wrong/.test(b.more["AR Notes"]), b);
  const s2 = await sync(); ok("not twice", s2.from_ar === 0 && s2.rows === 4, s2);
}

S("6. Assigned and worked in Brahmastra");
{
  const rid = cell(a1, "ar", "Row ID");
  await U.Q1.as("ledger.assign", { id: LG.id, rids: [rid], user_id: U.U1.id }); await sync();
  ok("the Emp ID goes on the AR sheet", cell(a1, "ar", "Submitted by (Emp ID)") === "U1", a1);
  const r = await U.U1.as("ledger.work", { id: LG.id, rids: [rid], step: "submitted", mode: "Portal", sub_date: "2027-01-04", comment: "Resubmitted with modifier 25" });
  ok("saved with nothing to fix", r.done === 1 && r.waiting === 0 && !r.fix.length, r);
  ok("Status, Submission Mode and Submission Comments are in the sheet", cell(a1, "ar", "Status") === "Submitted" && cell(a1, "ar", "Submission Mode") === "Portal" && cell(a1, "ar", "Submission Comments") === "Resubmitted with modifier 25" && /^Submitted/.test(cell(a1, "ar", "Brahmastra result")), a1);
  ok("AR has it back as submitted", (await rows("SELECT handoff_status FROM claims WHERE id = ?", pool[0].id))[0].handoff_status === "submitted");
  { const c = (await rows("SELECT state, follow_up_on FROM claims WHERE id = ?", pool[0].id))[0]; ok("and waits for its follow-up date, not open for allocation (2.293.0)", c.state === "completed" && !!c.follow_up_on, c); }
  put("fresh", fresh(5)); await sync(); const r5 = sheet("fresh")[5];
  const h = await U.Q1.as("ledger.work", { id: LG.id, rids: [cell(r5, "fresh", "Row ID")], step: "client", reason: REASONS[0], comment: "Need the front of the card" }).catch((e) => ({ err: e.message }));
  ok("Need client assistance on a fresh claim", !h.err && cell(r5, "fresh", "Status") === "Need client assistance", h);
  ok("the Next step formula was never written over", !OD.formulaHit, OD.formulaHit);
}

S("6b. Claims go to the client card's Submission person by themselves; what they did counts");
{
  await DB.prepare("UPDATE clients SET submission_lead = ?, resp_team_json = ? WHERE id = ?").bind(U.U1.id, JSON.stringify({ submission: [U.U1.id] }), cl.id).run();
  const n0 = (await U.U1.as("ledger.list")).ledgers.find((l) => l.id === LG.id).mine_n;
  const a = put("fresh", fresh(6)), b = put("fresh", fresh(7, { "Submitted by (Emp ID)": "U3" })), c = put("fresh", fresh(8, { Payer: "" })); await sync();
  const mine = async (who, r) => (await who("ledger.rows", { id: LG.id })).rows.find((x) => x.rid === cell(r, "fresh", "Row ID"));
  ok("a new claim is the submitter's at the first read, before the sheet has the Emp ID", (await mine(U.U1.as, a)).mine === true && (await U.U1.as("ledger.list")).ledgers.find((l) => l.id === LG.id).mine_n === n0 + 2);
  await sync(); ok("then the Emp ID is in the sheet", cell(a, "fresh", "Submitted by (Emp ID)") === "U1");
  ok("a name typed in the sheet stays", cell(b, "fresh", "Submitted by (Emp ID)") === "U3" && (await mine(U.U3.as, b)).mine === true);
  ok("a row that needs fixing goes to the submitter too (2.287.0)", cell(c, "fresh", "Submitted by (Emp ID)") === "U1" && (await mine(U.U1.as, c)).mine === true && /Payer missing/.test(cell(c, "fresh", "Problem")), c);
  c[at("fresh", "Payer")] = "VSP"; await sync(); ok("fixed: still theirs", cell(c, "fresh", "Submitted by (Emp ID)") === "U1");
  // 2.287.0: the card's Responsible get them, not the team lead; two share
  const card0 = (await rows("SELECT submission_lead AS l, resp_team_json AS r FROM clients WHERE id = ?", cl.id))[0];
  const card = (lead, ids) => DB.prepare("UPDATE clients SET submission_lead = ?, resp_team_json = ? WHERE id = ?").bind(lead, JSON.stringify({ submission: ids }), cl.id).run();
  await card(U.Q1.id, [U.U2.id]); const d = put("fresh", fresh(16, { DOS: serial("2026-12-16") })), e = put("fresh", fresh(17, { DOS: serial("2026-12-17"), "Entered By (Emp ID)": "" })); await sync(); await sync();
  ok("the Responsible person gets it, not the team lead", cell(d, "fresh", "Submitted by (Emp ID)") === "U2", d);
  ok("Entered By missing: the Responsible person gets it too", cell(e, "fresh", "Submitted by (Emp ID)") === "U2" && /Entered By/.test(cell(e, "fresh", "Problem")), e);
  await card(U.Q1.id, [U.U2.id, U.U3.id]); const more = [18, 19, 20, 21, 22, 23].map((n) => put("fresh", fresh(n, { DOS: serial("2026-12-" + n) }))); await sync(); await sync();
  const got = more.map((r) => cell(r, "fresh", "Submitted by (Emp ID)")); ok("two Responsible: both get some, nobody else", got.every((x) => x === "U2" || x === "U3") && got.includes("U3") && got.includes("U2"), got);
  await card(U.Q1.id, []); const g = put("fresh", fresh(24, { DOS: serial("2026-12-24") })); await sync(); await sync(); ok("nobody Responsible: the team lead", cell(g, "fresh", "Submitted by (Emp ID)") === "Q1", g);
  await DB.prepare("UPDATE clients SET submission_lead = ?, resp_team_json = ? WHERE id = ?").bind(card0.l, card0.r, cl.id).run();
  a[at("fresh", "Submission Comments")] = "Called the office"; await sync(); let x = await mine(U.U1.as, a);
  ok("a comment and no Status: still theirs, and it says pick the Status", !x.next_step && x.mine && /Pick the Status/.test(x.problem), x);
  a[at("fresh", "Status")] = "Not submitted"; a[at("fresh", "Date worked")] = ""; await sync(); x = await mine(U.U1.as, a);
  ok("Status and comment: done, with today as the day worked", x.next_step === "Not submitted" && !x.mine && x.status === "hold" && x.work_day === "2027-01-04", x);
  NOW += 86400000; await sync(); ok("the day worked does not move the next day", (await mine(U.U1.as, a)).work_day === "2027-01-04");
  // AR's claim given to someone on the desk goes to them, any other to the submitter
  await send(pool[1], "Resubmit, wrong member ID"); await sync(); await sync(); const r2 = sheet("ar").find((r) => r && String(cell(r, "ar", "Claim # / Invoice")) === String(pool[1].claim_no));
  ok("AR's claim: the submitter's too", cell(r2, "ar", "Submitted by (Emp ID)") === "U1", r2);
  const au = await A("sqa.list", { client_id: cl.id, from: "2027-01-01", to: "2027-01-31" }); ok("both sheets' worked claims are in the Submission audit", au.rows.some((r) => r.rid === cell(a, "fresh", "Row ID")) && au.rows.some((r) => r.rid === cell(a1, "ar", "Row ID")), au.rows.map((r) => [r.claim_no, r.emp, r.work_day]));
  // the stack's number: Submitted 1, any other 0.5
  const w = (await rows("SELECT next_step, emp_id, work_day FROM ledger_rows WHERE ledger_id = ? AND gone = 0 AND next_step <> ''", LG.id)); ok("every worked row has an Emp ID and a day for the stack", w.length >= 4 && w.every((r) => r.emp_id && r.work_day), w);
}

S("6c. A status is for its own claim only (2.289.0, owner, 30 Dec 2026)");
{
  const same = { DOS: serial("2026-12-02") }, T = [1, 2, 3].map((n) => put("fresh", fresh(40 + n, { ...same, "Patient name": "Testpatient" + n, "Submitted by (Emp ID)": "U1" }))); await sync();
  const id = (r) => cell(r, "fresh", "Row ID"), of = async (r) => (await rows("SELECT rid, claim_id, claim_no, status, next_step, row_no FROM ledger_rows WHERE ledger_id = ? AND rid = ?", LG.id, id(r)))[0];
  await U.U1.as("ledger.work", { id: LG.id, rids: [id(T[0])], step: "ar", reason: REASONS[0], comment: "Please check the member ID" }); await sync(); await sync();
  const [r1, r2, r3] = [await of(T[0]), await of(T[1]), await of(T[2])]; ok("names that differ by a number: only the one row is sent to AR", r1.status === "sent" && !!r1.claim_id && !r2.claim_id && !r3.claim_id && r2.status === "todo" && r3.status === "todo", [r1, r2, r3]);
  const seen = (await U.U1.as("ledger.rows", { id: LG.id })).rows.filter((x) => [id(T[1]), id(T[2])].includes(x.rid)); ok("the others say nothing of it: no Worked before, no AR", seen.length === 2 && seen.every((x) => !x.before && !x.claim_id && !x.next_step), seen);
  await rows("UPDATE ledger_rows SET claim_id = ?, claim_no = ? WHERE ledger_id = ? AND rid = ?", r1.claim_id, r1.claim_no, LG.id, id(T[1])); await sync(); ok("a wrong tie made before goes at the next sync", !(await of(T[1])).claim_id && !(await of(T[1])).claim_no, await of(T[1]));
  // the same name and DOS: another DOB or Type is another claim
  const v = put("fresh", fresh(51, { DOS: serial("2026-12-03"), "Patient name": "Testpatient Twin", DOB: 29000, "Submitted by (Emp ID)": "U1" })); await sync();
  await U.U1.as("ledger.work", { id: LG.id, rids: [id(v)], step: "ar", reason: REASONS[0], comment: "Please check the member ID" }); await sync();
  const w = put("fresh", fresh(52, { DOS: serial("2026-12-03"), "Patient name": "Testpatient Twin", DOB: 29000, Type: "Medical", "Submitted by (Emp ID)": "U1" })), y = put("fresh", fresh(53, { DOS: serial("2026-12-03"), "Patient name": "Testpatient Twin", DOB: 31000, "Submitted by (Emp ID)": "U1" })); await sync();
  ok("another Type, another DOB: not tied to the claim sent", !!(await of(v)).claim_id && !(await of(w)).claim_id && !(await of(y)).claim_id, [await of(v), await of(w), await of(y)]);
  await U.U1.as("ledger.work", { id: LG.id, rids: [id(w)], step: "ar", reason: REASONS[0], comment: "Please check the member ID" }); await sync(); const cw = await of(w), cv = await of(v); ok("its own status is its own claim in AR, no Claim # asked (2.309.0); the other claim is left alone", cw.status === "sent" && !!cw.claim_id && cw.claim_id !== cv.claim_id && cv.status === "sent" && !cell(w, "fresh", "Problem"), [cw, cv, cell(w, "fresh", "Problem")]);
}
S("6d. Only a claim with no issue can be Submitted; the supervisor fixes the rest (2.290.0, owner, 30 Dec 2026)");
{
  const lead0 = (await rows("SELECT submission_lead AS l FROM clients WHERE id = ?", cl.id))[0].l; await DB.prepare("UPDATE clients SET submission_lead = ? WHERE id = ?").bind(U.Q1.id, cl.id).run();
  const id = (r) => cell(r, "fresh", "Row ID"), of = async (r) => (await rows("SELECT rid, claim_id, status, next_step, work_json FROM ledger_rows WHERE ledger_id = ? AND rid = ?", LG.id, id(r)))[0];
  const good = put("fresh", fresh(61, { DOS: serial("2026-12-04"), "Patient name": "Testpatient Clean", "Submitted by (Emp ID)": "U1" })), late = put("fresh", fresh(62, { DOS: serial("2027-06-01"), "Patient name": "Testpatient Future", "Submitted by (Emp ID)": "U1" })), noty = put("fresh", fresh(63, { DOS: serial("2026-12-04"), "Patient name": "Testpatient Notype", Type: "", "Submitted by (Emp ID)": "U1" })); await sync();
  const all3 = [good, late, noty].map(id), chk = await U.U1.as("ledger.workCheck", { id: LG.id, rids: all3 });
  ok("the check names what is wrong, a clean claim is not in it", !chk.issues[id(good)] && chk.issues[id(late)] === "DOS is in the future" && /Type missing/.test(chk.issues[id(noty)] || "") && chk.lead === false, chk);
  const sub = (rids) => T(() => U.U1.as("ledger.work", { id: LG.id, rids, step: "submitted", mode: "Portal", sub_date: "2027-01-04", comment: "Sent on the payer portal" }));
  const no = await sub(all3); ok("Submitted is refused, with the reason, and nothing is saved", !no.ok && /can't be submitted/.test(no.e || no.err || JSON.stringify(no)) && !(await of(good)).next_step && !(await of(good)).work_json && !(await of(late)).work_json, no);
  const yes = await sub([id(good)]); await sync(); ok("the clean one is submitted and goes to AR", yes.ok && !!(await of(good)).claim_id && (await of(good)).status !== "problem", [yes, await of(good)]);
  const is = (await U.Q1.as("ledger.issues")).ledgers.find((x) => x.id === LG.id), gr = (w) => is && is.groups.find((g) => g.why === w), rowNo = async (r) => (await rows("SELECT row_no FROM ledger_rows WHERE ledger_id = ? AND rid = ?", LG.id, id(r)))[0].row_no;
  ok("the supervisor's red box: what is wrong, how many, the Excel rows", !!is && is.n >= 2 && !!gr("DOS is in the future") && gr("DOS is in the future").hard && gr("DOS is in the future").rows.includes(String(await rowNo(late))) && gr("Type missing").rows.includes(String(await rowNo(noty))), is);
  ok("a submitter has no red box", !(await U.U1.as("ledger.issues")).ledgers.length);
  await U.U1.as("ledger.work", { id: LG.id, rids: [id(late)], step: "supervisor", comment: "Please fix, it can't be submitted: DOS is in the future" }); await sync(); const l = await of(late), is2 = (await U.Q1.as("ledger.issues")).ledgers.find((x) => x.id === LG.id); ok("it is under Sent to you by the team", is2.ask_n >= 1 && is2.ask_rows.includes(String(await rowNo(late))), is2); ok("the other waits for the supervisor", l.status === "check" && l.next_step === "Need supervisor assistance", l);
  const lead = await T(() => U.Q1.as("ledger.work", { id: LG.id, rids: [id(late)], step: "submitted", mode: "Portal", sub_date: "2027-01-04", comment: "Sent on the payer portal" })); ok("the supervisor cannot submit it either before it is fixed", !lead.ok, lead);
  late[at("fresh", "DOS")] = serial("2026-12-05"); await sync(); const done = await T(() => U.Q1.as("ledger.work", { id: LG.id, rids: [id(late)], step: "submitted", mode: "Portal", sub_date: "2027-01-04", comment: "DOS fixed, sent on the portal" })); await sync(); ok("fixed in the sheet: it can be submitted", done.ok && !!(await of(late)).claim_id, [done, await of(late)]);
  await DB.prepare("UPDATE clients SET submission_lead = ? WHERE id = ?").bind(lead0, cl.id).run();
}
S("6e. Missing details are typed in Brahmastra and go into the Excel (2.291.0, owner, 30 Dec 2026)");
{
  const lead0 = (await rows("SELECT submission_lead AS l FROM clients WHERE id = ?", cl.id))[0].l; await DB.prepare("UPDATE clients SET submission_lead = ? WHERE id = ?").bind(U.Q1.id, cl.id).run();
  const id = (r) => cell(r, "fresh", "Row ID"), of = async (r) => (await rows("SELECT * FROM ledger_rows WHERE ledger_id = ? AND rid = ?", LG.id, id(r)))[0], full = (n, o) => fresh(n, { DOS: serial("2026-12-03"), "Submitted by (Emp ID)": "U1", ...o });
  const a = put("fresh", full(71, { "Patient name": "Testpatient Nopage", "Page No.": "", DOB: "" })), b = put("fresh", full(72, { "Patient name": "Testpatient Nodob", DOB: "" })), c = put("fresh", full(73, { "Patient name": "Testpatient Typed", "Page No.": "", Status: "Submitted", "Submission date": serial("2027-01-04"), "Submission Mode": "Fax", "Submission Comments": "Sent by fax" })), e = put("fresh", full(74, { "Patient name": "Testpatient Race", "Page No.": "" })); await sync();
  const sub = (r, fix) => T(() => U.U1.as("ledger.work", { id: LG.id, rids: [id(r)], step: "submitted", mode: "Portal", sub_date: "2027-01-04", comment: "Sent on the payer portal", ...(fix ? { fix } : {}) }));
  const n1 = await sub(a); ok("Page No. and DOB missing: Submitted is refused and says so", !n1.ok && /DOB missing/.test(JSON.stringify(n1)) && /Page No\. missing/.test(JSON.stringify(n1)) && (await of(a)).status === "problem", [n1, await of(a)]);
  ok("typed as Submitted in the Excel with a detail missing: it waits, not in AR", (await of(c)).status === "problem" && !(await of(c)).claim_id && /Page No\. missing/.test((await of(c)).problem), await of(c));
  const det = await U.U1.as("ledger.details", { id: LG.id, rid: id(a) }), col = (h) => det.cols.find((x) => x.h === h);
  ok("the boxes: the missing ones marked, the rest with their value, no work column", col("DOB").bad.length === 1 && col("Page No.").bad.length === 1 && !col("DOS").bad.length && col("DOS").value === "2026-12-03" && col("Type").options.includes("Vision") && !col("Status") && !col("AR Notes") && !det.loose.length, det);
  const badv = async (fix) => T(() => U.U1.as("ledger.saveDetails", { id: LG.id, rid: id(a), fix })); ok("a wrong value is refused", !(await badv({ "Page No.": "abc" })).ok && !(await badv({ DOB: "2030-01-01" })).ok && !(await badv({ Type: "Dental" })).ok && !(await badv({ "Entered By (Emp ID)": "NOBODY9" })).ok && !(await badv({ Status: "Submitted" })).ok && !(await badv({})).ok && !(await of(a)).work_json);
  const oth = await T(() => U.U3.as("ledger.saveDetails", { id: LG.id, rid: id(a), fix: { "Page No.": "4" } })); ok("another submitter's claim is not theirs to edit", !oth.ok, oth);
  const s1 = await U.U1.as("ledger.saveDetails", { id: LG.id, rid: id(a), fix: { "Page No.": "4" } }); await sync(); ok("one detail saved: in the Excel, the status untouched, the other still asked", String(cell(a, "fresh", "Page No.")) === "4" && !cell(a, "fresh", "Status") && s1.left === "DOB missing" && (await of(a)).problem === "DOB missing" && !(await of(a)).work_json, [s1, await of(a)]);
  const s2 = await sub(a, { DOB: "1950-02-03" }); await sync(); ok("the last detail and Submitted in one save: both in the Excel, the claim in AR", s2.ok && cell(a, "fresh", "DOB") === serial("1950-02-03") && cell(a, "fresh", "Status") === "Submitted" && !!(await of(a)).claim_id && (await of(a)).status === "submitted", [s2, await of(a)]);
  await U.Q1.as("ledger.saveDetails", { id: LG.id, rid: id(b), fix: { DOB: "1961-05-06" } }); await sync(); ok("the supervisor adds it: the claim is clean and the submitter is told", (await of(b)).status === "todo" && !(await of(b)).problem && /can be submitted now/.test(JSON.stringify(await rows("SELECT text FROM user_notices WHERE user_id = ?", U.U1.id))), await of(b));
  await U.U1.as("ledger.saveDetails", { id: LG.id, rid: id(c), fix: { "Page No.": "7" } }); await sync(); ok("the Excel's own Submitted goes to AR once it is filled in", !!(await of(c)).claim_id && (await of(c)).status === "submitted", await of(c));
  await DB.prepare("UPDATE ledger_rows SET work_json = ? WHERE ledger_id = ? AND rid = ?").bind(JSON.stringify({ was: "", step: "", fix: true, set: { "Page No.": 5 }, had: { "Page No.": "" }, at: 1 }), LG.id, id(e)).run(); e[at("fresh", "Page No.")] = 8; await sync(); ok("typed in the Excel meanwhile: the Excel wins", cell(e, "fresh", "Page No.") === 8 && !(await of(e)).work_json, await of(e));
  const h = { hide_json: JSON.stringify(["Page No."]) }, g = put("fresh", full(75, { "Patient name": "Testpatient Offcol", "Page No.": "" })), had = await rows("SELECT * FROM client_columns WHERE client_id = ? AND file = 'submission'", cl.id);
  if (had.length) await rows("UPDATE client_columns SET hide_json = ? WHERE client_id = ? AND file = 'submission'", h.hide_json, cl.id); else await rows("INSERT INTO client_columns (client_id, file, v, hide_json, at) VALUES (?, 'submission', 1, ?, 1)", cl.id, h.hide_json);
  await sync(); ok("a column the lead took off is not asked for", (await of(g)).status === "todo", await of(g));
  if (had.length) await rows("UPDATE client_columns SET hide_json = ? WHERE client_id = ? AND file = 'submission'", had[0].hide_json, cl.id); else await rows("DELETE FROM client_columns WHERE client_id = ? AND file = 'submission'", cl.id);
  await DB.prepare("UPDATE clients SET submission_lead = ? WHERE id = ?").bind(lead0, cl.id).run(); await sync();
}
S("6f. The Claim # comes after the claim is submitted (2.309.0, owner, 31 Dec 2026)");
{
  const NO = "Claim # / Invoice", id = (r) => cell(r, "fresh", "Row ID"), of = async (r) => (await rows("SELECT * FROM ledger_rows WHERE ledger_id = ? AND rid = ?", LG.id, id(r)))[0], full = (n, o) => fresh(n, { DOS: serial("2026-12-06"), "Submitted by (Emp ID)": "U1", [NO]: "", ...o });
  const claim = async (c) => (await rows("SELECT id, claim_no, match_key, follow_up_on, state, handoff_status, assigned_to, updated_at FROM claims WHERE id = ?", c))[0], notes = async (c) => (await rows("SELECT COUNT(*) AS n FROM notes WHERE claim_id = ?", c))[0].n, nClaims = async () => (await rows("SELECT COUNT(*) AS n FROM claims WHERE client_id = ?", cl.id))[0].n;
  const sub = (r, u = "U1") => T(() => U[u].as("ledger.work", { id: LG.id, rids: [id(r)], step: "submitted", mode: "Portal", sub_date: "2027-01-04", comment: "Sent on the payer portal" })), add = (r, no, u = "U1", fix = {}) => T(() => U[u].as("ledger.saveDetails", { id: LG.id, rid: id(r), fix: { [NO]: no, ...fix } }));
  const row = async (r, u = "U1") => (await U[u].as("ledger.rows", { id: LG.id })).rows.find((x) => x.rid === id(r));
  const a = put("fresh", full(81, { "Patient name": "Testpatient Later" })), b = put("fresh", full(82, { "Patient name": "Testpatient Excelno" })), nop = put("fresh", full(83, { "Patient name": "" })), other = put("fresh", full(84, { "Patient name": "Testpatient Hasno", [NO]: "LATER-900" })), c = put("fresh", full(85, { "Patient name": "Testpatient Hasno Two" })); await sync();
  const chk = await U.U1.as("ledger.workCheck", { id: LG.id, rids: [a, nop].map(id) }), det0 = await U.U1.as("ledger.details", { id: LG.id, rid: id(a) }), box = det0.cols.find((x) => x.h === NO);
  ok("no Claim #: no issue, not red, a small hint", !chk.issues[id(a)] && box && !box.bad.length && /after the claim is submitted/.test(box.hint), [chk, box]);
  ok("a missing name is said by its name, the Claim # is never asked for", /Patient name missing/.test(chk.issues[id(nop)] || "") && !/Claim #/.test(chk.issues[id(nop)] || "") && (chk.issues[id(nop)].match(/Patient name/g) || []).length === 1, chk.issues);
  ok("not submitted yet: no Add Claim # button", !(await row(a)).can_no);
  const s = [await sub(a), await sub(b), await sub(other), await sub(c)]; await sync(); const a1 = await of(a), ca = await claim(a1.claim_id);
  ok("submitted with no Claim #: in AR", s.every((x) => x.ok) && a1.status === "submitted" && /^BR-/.test(ca.claim_no), [s, a1, ca]);
  // a biller has it already, its follow-up was moved
  await DB.prepare("UPDATE claims SET state = 'assigned', assigned_to = ?, follow_up_on = '2027-02-02' WHERE id = ?").bind(U.B1.id, ca.id).run();
  const n0 = await notes(ca.id), k0 = await nClaims(), only = await U.U1.as("ledger.details", { id: LG.id, rid: id(a) });
  ok("the submitted claim has the button, for its own person and the supervisor; only this box", (await row(a)).can_no && only.only_no && only.cols.length === 1 && only.cols[0].h === NO && !(await T(() => U.U3.as("ledger.details", { id: LG.id, rid: id(a) }))).ok, only);
  ok("no other detail can be changed on it", !(await add(a, "", "U1", { "Patient name": "Someone Else" })).ok && !(await of(a)).work_json);
  ok("a number without digits is refused", !(await add(a, "PENDING")).ok && !(await of(a)).work_json);
  const up = await add(a, "LATER-101"); await sync(); const a2 = await of(a), ca2 = await claim(ca.id);
  ok("the number is in the Excel and on the same claim in AR", up.ok && cell(a, "fresh", NO) === "LATER-101" && a2.claim_id === ca.id && ca2.claim_no === "LATER-101" && ca2.match_key === "claim:later-101" && a2.claim_no === "LATER-101" && (await nClaims()) === k0, [up, a2, ca2]);
  ok("nothing is done twice: no new note, the follow-up and the biller stay, the row stays Submitted", (await notes(ca.id)) === n0 && ca2.follow_up_on === "2027-02-02" && ca2.state === "assigned" && ca2.assigned_to === U.B1.id && a2.status === "submitted" && !a2.problem && a2.result === a1.result, [n0, await notes(ca.id), ca2, a2]);
  await sync(); ok("the next read changes nothing, the button is gone", (await notes(ca.id)) === n0 && (await claim(ca.id)).state === "assigned" && !(await row(a)).can_no);
  const cb = await claim((await of(b)).claim_id), nb = await notes(cb.id); b[at("fresh", NO)] = "LATER-202"; await sync(); await sync(); const cb2 = await claim(cb.id);
  ok("typed in the Excel: the same", cb2.claim_no === "LATER-202" && (await of(b)).claim_id === cb.id && (await of(b)).status === "submitted" && (await notes(cb.id)) === nb && (await nClaims()) === k0, [cb2, await of(b)]);
  // the ledger is hidden from the team (REC): yesterday's work is not shown, but the claim that still needs its Claim # is
  { const d0 = (await rows("SELECT files_show_json AS j, submission_lead AS l FROM clients WHERE id = ?", cl.id))[0]; await DB.prepare("UPDATE clients SET files_show_json = ?, submission_lead = ? WHERE id = ?").bind(JSON.stringify({ submission: "no" }), U.Q1.id, cl.id).run();
    await DB.prepare("UPDATE ledger_rows SET work_day = '2026-12-20' WHERE ledger_id = ? AND rid IN (?, ?)").bind(LG.id, id(a), id(c)).run(); const see = (await U.U1.as("ledger.rows", { id: LG.id })), has = (r) => see.rows.some((x) => x.rid === id(r));
    ok("ledger hidden: an earlier claim with no Claim # stays on its person's list, one that has it does not", see.ledger.locked && has(c) && !has(a) && see.rows.find((x) => x.rid === id(c)).can_no, [see.ledger.locked, has(c), has(a)]);
    ok("and not on another submitter's", !(await U.U3.as("ledger.rows", { id: LG.id })).rows.some((x) => x.rid === id(c))); await DB.prepare("UPDATE clients SET files_show_json = ?, submission_lead = ? WHERE id = ?").bind(d0.j, d0.l, cl.id).run(); }
  // AR's upload gave the claim its real number meanwhile
  const cc = await claim((await of(c)).claim_id); await DB.prepare("UPDATE claims SET claim_no = 'LATER-303', alt_key = 'later303', match_key = 'claim:later-303' WHERE id = ?").bind(cc.id).run(); await sync();
  const no1 = await add(c, "LATER-999"); ok("another number than AR's is refused, and says AR's", !no1.ok && /LATER-303/.test(JSON.stringify(no1)), no1);
  c[at("fresh", NO)] = "LATER-999"; await sync(); const c3 = await of(c); ok("typed in the Excel all the same: it needs fixing, never a second claim in AR", c3.status === "problem" && /not the one AR has/.test(c3.problem) && c3.claim_id === cc.id && (await claim(cc.id)).claim_no === "LATER-303" && (await nClaims()) === k0, c3);
  const nc = await notes(cc.id); c[at("fresh", NO)] = "LATER-303"; await sync(); const c4 = await of(c); ok("corrected: Submitted again, nothing done twice", c4.status === "submitted" && !c4.problem && c4.claim_id === cc.id && (await notes(cc.id)) === nc, c4);
  // Vision and Medical of one visit, both with no number
  const v = put("fresh", full(86, { "Patient name": "Testpatient Bothtypes", Type: "Vision" })), m = put("fresh", full(87, { "Patient name": "Testpatient Bothtypes", Type: "Medical" })); await sync();
  const two = await T(() => U.U1.as("ledger.work", { id: LG.id, rids: [id(v), id(m)], step: "submitted", mode: "Portal", sub_date: "2027-01-04", comment: "Sent on the payer portal" })); await sync(); const v1 = await of(v), m1 = await of(m), cv = await claim(v1.claim_id), cm = await claim(m1.claim_id);
  ok("Vision and Medical of one visit, no numbers: two claims in AR, each its own", two.ok && v1.status === "submitted" && m1.status === "submitted" && v1.claim_id !== m1.claim_id && cv.claim_no !== cm.claim_no, [two, v1, m1, cv, cm]);
  await sync(); await add(m, "LATER-404"); await sync(); await sync(); ok("each keeps its claim, the number goes on the right one", (await of(v)).claim_id === v1.claim_id && (await of(m)).claim_id === m1.claim_id && (await claim(cm.id)).claim_no === "LATER-404" && (await claim(cv.id)).claim_no === cv.claim_no, [await claim(cm.id), await claim(cv.id)]);
  const tk = await add(v, "LATER-404"); ok("the number of another claim, same insurance and DOS: refused", !tk.ok && /Another claim has/.test(JSON.stringify(tk)), tk);
}
S("6g. A location is the same in any spelling (2.309.0, owner, 31 Dec 2026: \"they both are same\")");
{
  const id = (r) => cell(r, "fresh", "Row ID"), of = async (r) => (await rows("SELECT * FROM ledger_rows WHERE ledger_id = ? AND rid = ?", LG.id, id(r)))[0];
  const l1 = (await A("locations.save", { client_id: cl.id, name: "St. Oakville" })).location, dup = async (n) => T(() => A("locations.save", { client_id: cl.id, name: n }));
  ok("ST.OAKVILLE and St Oakville are not added beside St. Oakville", !(await dup("ST.OAKVILLE")).ok && !(await dup("St Oakville")).ok && (await dup("Oakville")).ok);
  const x = put("fresh", fresh(91, { DOS: serial("2026-12-07"), "Patient name": "Testpatient Oak", Location: "ST.OAKVILLE", "Submitted by (Emp ID)": "U1" })); await sync(); const r = (await U.U1.as("ledger.rows", { id: LG.id })).rows.find((y) => y.rid === id(x));
  ok("typed the other way in the Excel: no issue, shown in the card's spelling", (await of(x)).status === "todo" && r.location === "St. Oakville", [await of(x), r.location]);
  await U.U1.as("ledger.work", { id: LG.id, rids: [id(x)], step: "submitted", mode: "Portal", sub_date: "2027-01-04", comment: "Sent on the payer portal" }); await sync(); ok("its claim is under that one location", (await rows("SELECT location_id FROM claims WHERE id = ?", (await of(x)).claim_id))[0].location_id === l1.id);
  // saved twice before this: the list has it once, in the better spelling
  await rows("INSERT INTO locations (id, client_id, name, active, created_at) VALUES ('dup-oak', ?, 'ST.OAKVILLE', 1, 1)", cl.id); const y = put("fresh", fresh(92, { DOS: serial("2026-12-07"), "Patient name": "Testpatient Oak Two", "Submitted by (Emp ID)": "U1" })); await sync();
  const o = (await U.U1.as("ledger.details", { id: LG.id, rid: id(y) })).cols.find((c) => c.h === "Location").options; ok("the list has it once", o.includes("St. Oakville") && !o.includes("ST.OAKVILLE"), o); await rows("DELETE FROM locations WHERE id = 'dup-oak'");
}
S("7. When something is wrong with the file");
{
  const keep = book().sheets[TWO.ar.name]; delete book().sheets[TWO.ar.name];
  const s = await sync(); ok("a sheet renamed or deleted: said by name, rows kept", s.ok === false && /AR Submission sheet is missing/.test(s.error) && (await rows("SELECT COUNT(*) AS n FROM ledger_rows WHERE ledger_id = ? AND gone = 1", LG.id))[0].n === 0, s);
  book().sheets[TWO.ar.name] = keep;
  const h = sheet("fresh")[1], was = h[at("fresh", "Auth#")]; h[at("fresh", "Auth#")] = "Authorization"; const s2 = await sync(); ok("a header renamed: said by name", s2.ok === false && /Fresh Claim Submission sheet is missing columns: Auth#/.test(s2.error), s2);
  h[at("fresh", "Auth#")] = was; const s3 = await sync(); ok("put back: reads again", s3.ok && s3.gone === 0, s3);
  const f = await T(() => A("ledger.fillEmp", { id: LG.id })); ok("Fill Emp IDs is refused", !f.ok);
}
S("8. A claim from a file standing at $0 takes data entry's amount");
{
  const z = pool[2], setAmt = (b, bal) => rows("UPDATE claims SET billed = ?, balance = ? WHERE id = ?", b, bal, z.id), now0 = async () => (await rows("SELECT billed, balance FROM claims WHERE id = ?", z.id))[0];
  await setAmt(null, 0); put("fresh", fresh(8, { "Patient name": z.patient, DOS: serial(z.dos), Billed: 321 })); const s = await sync();
  let c = await now0(); ok("it takes the amount typed", c.billed === 321 && c.balance === 321, [s, c]);
  await setAmt(900, 640); await sync(); c = await now0(); ok("one with its own balance keeps it", c.billed === 900 && c.balance === 640, c);
  await setAmt(null, 0); await rows("UPDATE claims SET state = 'closed' WHERE id = ?", z.id); await sync(); ok("a closed one stays at $0", (await now0()).balance === 0);
}
S("9. Every column typed is on the claim, and corrections follow (2.267.0)");
{
  const r = put("fresh", fresh(7, { "Submitted by (Emp ID)": "U1", Status: "Submitted", "Submission date": serial("2027-01-04"), "Submission Mode": "Fax", "Submission Comments": "Sent by fax", DOB: serial("1941-07-08") })); await sync();
  const get = async () => (await rows("SELECT * FROM claims WHERE client_id = ? AND id = ?", cl.id, (await dbRow(r, "fresh")).claim_id))[0];
  let c = await get(), raw = JSON.parse(c.raw_json); ok("all the typed columns, dates as dates", raw["Page No."] === "2" && raw.DOB === "07/08/1941" && raw.Payer === "VSP" && raw["Patient name"] === "Testpatient Fax7" && raw.Comment === "Sent by fax" && raw["Submitted by (Emp ID)"] === "U1", raw);
  const n = (await rows("SELECT COUNT(*) AS n FROM claims WHERE client_id = ?", cl.id))[0].n;
  r[at("fresh", "Patient name")] = "Testpatient Right"; r[at("fresh", "DOS")] = serial("2026-12-15"); r[at("fresh", "Page No.")] = "9"; r[at("fresh", "Payer")] = "EyeMed"; await sync();
  const c2 = await get(); raw = JSON.parse(c2.raw_json);
  ok("name, DOS, payer and page corrected on the same claim, none added", c2.id === c.id && c2.patient === "Testpatient Right" && c2.dos === "2026-12-15" && c2.payer === "EyeMed" && raw["Page No."] === "9" && (await rows("SELECT COUNT(*) AS n FROM claims WHERE client_id = ?", cl.id))[0].n === n, c2);
  const pos = TWO.fresh.cols.length + 1; sheet("fresh")[1][pos] = "Office note"; r[pos] = "Call before noon"; await sync(); ok("a column the team added is on the claim", JSON.parse((await get()).raw_json)["Office note"] === "Call before noon");
}
Date.now = realNow;
const bad = results.filter((r) => !r.pass); console.log(`\n==== ${results.length - bad.length} passed, ${bad.length} failed of ${results.length}`); for (const b of bad) console.log("FAILED: " + b.section + " / " + b.name);
process.exit(bad.length ? 1 : 0);
