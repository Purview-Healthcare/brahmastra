/* Suite 238 (owner, 29 Dec 2026; server 2.255.0 / page 2.301.0): the Master Conso in two past ledgers, Conso Jan-Nov and Conso Dec, and a new inventory matched with the whole year. Made-up people only. */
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

const APPX = fs.readFileSync(path.join(REPO, "app", "app.jsx"), "utf8");
const N = (i) => String(46600000 + i), UID = (i, p) => N(i) + "-" + p + "-DOWNTOWN";
const M = (claims, more = {}) => Q("subledger.master", { client_id: cl.id, file: "Console.xlsx", rows_n: claims.length, last: true, claims, ...more });
const mc = (i, payer, type, status, day, note = "", more = {}) => ({ uid: UID(i, payer), claim_no: N(i), payer, type, status, day, note, by: "Uma", old: [], ...more });
const iv = (n, payer, type, more = {}) => ({ ...inv(n, payer), type, uid: UID(n, payer), ...more });
const book = (t) => { const it = [...OD.items.values()].find((x) => x.kind === "file" && x.name.includes(t)); return it && OD.books.get(it.id); };
const lines = (t) => (book(t) ? book(t).sheets.Ledger.slice(2).filter((r) => r && r.some((v) => v !== "" && v != null)) : []);
const g = (r, h) => r[col(h)];
const src = APPX.slice(APPX.indexOf("const SUB_COLS"), APPX.indexOf("function subFileRows"));
const read = new Function("parseDateAny", src + "\nreturn subMasterRead;")((v) => (/^\d{5}$/.test(String(v)) ? new Date(Date.UTC(1899, 11, 30) + v * 86400000).toISOString().slice(0, 10) : String(v || "")));
const H = ["UID", "Claim No", "Order No", "Service Date", "Patient Name", "Insurance", "InsReceivable", "Location", "Type", "Allocation Date", "Allocation", "DOW", "Worked by", "Inventory Status", "Comment"];
const R = (i, p, st, day, cm = "", dos = "46180") => [UID(i, p), N(i), "O" + i, dos, "Testpatient Inv" + i, p, 100 + i, loc, "Vision", day, "Uma", day, "Uma", st, cm];
const D = (iso) => Math.round(Date.parse(iso + "T00:00:00Z") / 86400000) + 25569;
const CONSO = [H, R(1, "EYEMED", "Submitted", D("2026-06-15"), "Sent in June"), R(2, "AETNA", "AR Assistance", D("2026-08-10"), "Ask AR"), R(3, "EYEMED", "Client Responsibility", D("2026-11-30"), "ID needed"), R(4, "EYEMED", "Untouched", D("2026-09-01")),
  R(5, "EYEMED", "EV Assistance", D("2026-12-03"), "Check plan"), R(6, "EYEMED", "Pending", D("2026-07-01"), "First"), R(6, "EYEMED", "Submitted", D("2026-12-20"), "Then sent"), R(7, "EYEMED", "Submitted", D("2026-12-21"), "Twice"), R(7, "EYEMED", "Submitted", D("2026-12-21"), "Twice")];
const load = async (rows1) => { const r = read([{ name: "Sheet1", rows: rows1 }], { code: "NAEC", name: "North" }); await M(r.claims, { rows_n: r.rows }); return { r, w: await Q("subledger.consoRows", { client_id: cl.id, file: "Conso.xlsx", rows: r.lines }) }; };
S("1. The conso goes into Conso Jan-Nov and Conso Dec");
{
  ok("a submitter who is not a backup cannot", (await T(() => U.U1.as("subledger.consoRows", { client_id: cl.id, rows: [{}] }))).ok === false);
  const { r, w } = await load(CONSO), by = Object.fromEntries(w.ledgers.map((l) => [l.title, l]));
  ok("the page sends every row; a DOS typed as a number is a date", r.lines.length === 9 && r.lines[0].dos === "2026-06-07", r.lines[0]);
  ok("June to 30 November: 5 rows; December: 4 rows", by["Conso Jan-Nov 2026"].added === 5 && by["Conso Dec 2026"].added === 4 && lines("Conso Jan-Nov 2026").length === 5 && lines("Conso Dec 2026").length === 4, w);
  const a = lines("Conso Jan-Nov 2026"), f = (i) => a.find((x) => String(g(x, "Claim # / Invoice")) === N(i));
  ok("status, comment and who", g(f(1), "Next step") === "Submitted - AR follow up" && g(f(2), "Next step") === "Need AR assistance" && g(f(3), "Next step") === "Need client assistance" && g(f(3), "Comment") === "Client Responsibility | ID needed | Worked by Uma" && /^Untouched/.test(g(f(4), "Comment")), a);
  ok("both are past ledgers in Test mode", (await rows("SELECT mode, history FROM ledgers WHERE month LIKE 'conso-2026%'")).every((x) => x.mode === "would" && x.history === 1));
  ok("the month's own ledger is not touched", !(await rows("SELECT id FROM ledgers WHERE month = '2026-12'")).length);
  const w2 = (await load(CONSO)).w; ok("the same file again adds nothing", w2.ledgers.every((l) => l.added === 0) && lines("Conso Dec 2026").length === 4, w2);
  const w3 = (await load([...CONSO, R(8, "EYEMED", "Submitted", D("2026-12-22"), "New")])).w; ok("a newer file adds only its new row", w3.ledgers.reduce((n, l) => n + l.added, 0) === 1 && lines("Conso Dec 2026").length === 5, w3);
  const bad1 = await Q("subledger.consoRows", { client_id: cl.id, rows: [{ claim_no: N(9), patient: "Testpatient X", payer: "X", day: "" }, { claim_no: "", patient: "Testpatient X", day: "2026-12-01" }] }); ok("no day or no claim number: left out and counted", bad1.unread === 2 && !bad1.ledgers.length, bad1);
}
const FILE = [1, 2, 3, 4, 5, 6, 7, 11].map((i) => iv(i, i === 2 ? "AETNA" : "EYEMED", ""));
S("2. A new inventory is matched with the whole year");
for (const l of await rows("SELECT id FROM ledgers WHERE month LIKE 'conso-2026%'")) await sync(l.id);
const want = "sent,ar,client,fresh,ev,sent,sent,fresh", gs = async () => { const c = await Q("subledger.check", pay(FILE)); return { c, s: FILE.map((x) => E(c, x.claim_no).g).join() }; };
{
  const n = (await rows("SELECT COUNT(*) AS n FROM ledger_rows r JOIN ledgers l ON l.id = r.ledger_id WHERE l.month LIKE 'conso-2026%'"))[0].n; ok("both were read: 10 rows", n === 10, n);
  const { c, s } = await gs(); ok("each claim has its last status, from June or from December", s === want, s);
  ok("worked in July and December: December says it", /Then sent/.test(E(c, N(6)).note) && E(c, N(6)).day === "2026-12-20", E(c, N(6)));
  await DB.prepare("DELETE FROM subled_master WHERE client_id = ?").bind(cl.id).run();
  const b = await gs(); ok("from the ledgers alone too (EV reads Unable to submit there)", b.s === want.replace("ev", "unable"), b.s);
}
S("3. A claim given, then its row cleared from the month's ledger");
{
  await load(CONSO);
  await Q("subledger.add", pay(FILE, { picks: { [FILE[1].row]: { u: U.U1.id, g: "ar" }, [FILE[7].row]: { u: U.U1.id, g: "fresh" } } }));
  const lg = (await rows("SELECT id FROM ledgers WHERE month = '2026-12'"))[0]; await sync(lg.id);
  ok("given now", E((await gs()).c, N(11)).g === "given" && E((await gs()).c, N(2)).g === "given");
  const L = book("- Dec 2026").sheets.Ledger; L.length = 2; await sync(lg.id); await sync(lg.id);
  const { c, s } = await gs(); ok("cleared: the old status shows again, a new claim is Fresh, not Unable to submit", s === want, s);
  ok("and both can be given again", E(c, N(2)).can && E(c, N(11)).can);
  const r = await Q("subledger.add", pay(FILE, { picks: { [FILE[1].row]: { u: U.U3.id, g: "ar" }, [FILE[7].row]: { u: U.U3.id, g: "fresh" } } })); ok("given again: two rows", r.add === 2, r);
}

Date.now = realNow;
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
