/* Suite 173 (18 Dec 2026): the Dental EV quality board. One QA sheet for every dental client (Client column), checks marked 0/1
   become the error names, and the board lists every EV verifier with production, audits and QA score; production with no audit
   is "QA not done", never 0%. Made-up people and patients only (a fake Microsoft Graph). */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 900))); };
const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8"), src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), html = fs.readFileSync(path.join(REPO, "index.html"), "utf8");
// ---- a fake OneDrive: folders, files, sheets; share links resolve by the link ----
const OD = { items: new Map(), kids: new Map(), sheets: new Map(), csv: new Map(), calls: [] };
const item = (id, name, parent, extra = {}) => { const it = { id, name, webUrl: "https://od.example/" + id, parentReference: { driveId: "d1", id: parent }, ...extra }; OD.items.set(id, it);
  if (parent) OD.kids.set(parent, [...(OD.kids.get(parent) || []).filter((k) => k.id !== id), it]); return it; };
const folder = (id, name, parent) => item(id, name, parent, { folder: { childCount: 0 } });
const file = (id, name, parent, etag) => item(id, name, parent, { file: {}, eTag: etag || "e1" });
const unfile = (id) => { const it = OD.items.get(id); OD.items.delete(id); OD.kids.set(it.parentReference.id, (OD.kids.get(it.parentReference.id) || []).filter((k) => k.id !== id)); };
const linkOf = (id) => "https://purview-my.sharepoint.example/:f:/g/personal/x/" + id;
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const graph = async (url, init = {}) => {
  const u = new URL(url), m = (init.method || "GET").toUpperCase(), p = decodeURIComponent(u.pathname.replace(/^\/v1\.0/, ""));
  OD.calls.push(m + " " + p); let r;
  if ((r = p.match(/^\/shares\/u!([^/]+)\/driveItem$/))) {
    const link = Buffer.from(r[1].replace(/_/g, "/").replace(/-/g, "+"), "base64").toString("utf8"), id = link.split("/").pop();
    return OD.items.has(id) ? J(OD.items.get(id)) : J({ error: "nf" }, 404);
  }
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/children$/))) return J({ value: OD.kids.get(r[1]) || [] });
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/content$/))) return OD.csv.has(r[1]) ? new Response(OD.csv.get(r[1]), { status: 200 }) : J({ error: "nf" }, 404);
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets$/))) return J({ value: (OD.sheets.get(r[1]) || []).map((s) => ({ id: s.id, name: s.name, visibility: s.hidden ? "Hidden" : "Visible" })) });
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/usedRange\(valuesOnly=true\)$/))) { const s = (OD.sheets.get(r[1]) || []).find((x) => x.id === r[2]); return s ? J({ values: s.values }) : J({ error: "nf" }, 404); }
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)$/))) return OD.items.has(r[1]) ? J(OD.items.get(r[1])) : J({ error: "nf" }, 404);
  return J({ error: "not faked: " + m + " " + p }, 404);
};
const mails = [];
const fetchMock = async (url, init) => {
  if (url.includes("login.microsoftonline.com")) return J({ access_token: "t" });
  if (url.includes("graph.microsoft.com")) return graph(url, init);
  if (url.includes("api.resend.com") || url.includes("sendgrid") || url.includes("mail")) { mails.push(JSON.parse(init.body || "{}")); return J({ id: "m" + mails.length }); }
  return J({ ok: false }, 404);
};
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|OneDrive|5 PM|Ledger|QA|EV )/.test(String(a[0]))) return; _log(...a); };
const T0 = Date.UTC(2026, 11, 18, 4, 30);
Date.now = () => T0;
const rig = await makeRig({ envExtra: { MS_TENANT_ID: "t", MS_CLIENT_ID: "c", MS_CLIENT_SECRET: "s" }, fetchMock });
Date.now = () => T0;
const { as, tryOp, sha, app } = rig;
const DB = rig.backend.env.DB, sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
const me = (await A("auth.me")).user;
await A("users.save", { first_name: "Tara", last_name: "Lead", email: "tara.lead@purview-healthcare.com", designation: "Team Lead", role: "supervisor", capacity: 40, active: true });
const sup2 = (await A("users.list")).users.find((u) => u.name === "Tara Lead");
const pool = (await A("users.list")).users.filter((u) => u.active && u.role === "user").slice(0, 3);
const ids = ["EV801", "EV802", "EV803"];
for (let i = 0; i < 3; i++) await sql("UPDATE users SET emp_id = ?, department = 'Eligibility Verification', reports_to_name = 'Tara Lead' WHERE id = ?", ids[i], pool[i].id);

S("1. One QA sheet for every dental client");
const PROD_HEAD = ["Appointment Date", "Verifier's EMP ID", "Patient Name", "Primary Insurance", "Form Type", "Status"];
const QA_HEAD = ["Associate EMP ID", "Associate Name", "Manager", "Pt. Name", "Form Type", "Client", "Insurance", "Comments", "Date Worked", "Month", "Year", "Auditor EMP ID", "Auditor Name", "Audit Date",
  "Form Uploaded in PMS", "TAT Maintained", "Dual Coverage Verified", "Plan Details Correct", "Frequency Correct", "Notes Clear", "Fatal Error", "Non Fatal Error", "Total Error#", "Error% (DPO)", "Final Score %"];
const q = (emp, name, client, day, marks) => { const f = marks.slice(0, 3).reduce((a, b) => a + b, 0), n = marks.slice(3).reduce((a, b) => a + b, 0);
  return [emp, name, "Tara Lead", "Test Patient " + emp, "Full", client, "Test Payer", "", day, "Dec", 2026, "QA1", "Test Auditor", day, ...marks, f, n, f + n, (f + n) / 6, 1 - (f + n) / 6]; };
folder("root", "Dental Client", null); folder("pa", "Costa Dec", "root"); folder("pb", "Alpha Dec", "root"); folder("qa", "QA Dec", "root");
file("wa", "Great Fall Appointment_ 12-15-2026.xlsx", "pa"); file("wb", "Alpha Appointment 12-15-2026.xlsx", "pb"); file("wq", "Dental QA - December 2026.xlsx", "qa");
OD.sheets.set("wa", [{ id: "s1", name: "Sheet1", values: [PROD_HEAD, ...[1, 2, 3, 4].map((i) => ["2026-12-15", "EV801", "Costa Patient " + i, "Test Payer", "Full", "Done"]), ["2026-12-15", "EV802", "Costa Patient 9", "Test Payer", "Full", "Done"]] }]);
OD.sheets.set("wb", [{ id: "s1", name: "Sheet1", values: [PROD_HEAD, ["2026-12-15", "EV802", "Alpha Patient 1", "Test Payer", "Full", "Done"], ["2026-12-15", "EV802", "Alpha Patient 2", "Test Payer", "Full", "Done"]] }]);
OD.sheets.set("wq", [{ id: "s1", name: "Audit", values: [QA_HEAD,
  q("EV801", "x", "Costa - Great Falls", "2026-12-15", [0, 0, 0, 0, 0, 0]),
  q("EV801", "x", "Costa - Brambleton", "2026-12-15", [1, 0, 0, 0, 1, 0]),
  q("EV802", "x", "Alpha", "2026-12-15", [0, 0, 0, 0, 0, 0]),
  ["", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""]] }]);
const mk = async (name, code, pf, qf) => (await A("clients.save", { name, code, profile: { scope: ["ev"], targets: { ev: 25 }, tat: {}, resp: { ev: { lead: me.id, backup: sup2.id } } },
  ev_folders: [{ location: "", kind: "prod", link: linkOf(pf) }, { location: "", kind: "qa", link: linkOf(qf) }] })).client.id;
const costa = await mk("Costa Dental", "CST", "pa", "qa"), alpha = await mk("Alpha Dental", "ALP", "pb", "qa");
await A("evfolders.read", { client_id: costa, force: true }); await A("evfolders.read", { client_id: alpha, force: true });
const cq = await rows("SELECT * FROM dentalev_qa WHERE client_id = ? ORDER BY patient", costa), aq = await rows("SELECT * FROM dentalev_qa WHERE client_id = ?", alpha);
ok("Costa gets only its 2 rows (Great Falls and Brambleton), not Alpha's", cq.length === 2 && cq.every((r) => r.emp_id === "EV801"), cq.map((r) => r.patient));
ok("Alpha gets only its 1 row", aq.length === 1 && aq[0].emp_id === "EV802", aq);
const bad = cq.find((r) => r.score != null && r.score < 100);
ok("checks marked 1 are the error names", bad && bad.error === "Form Uploaded in PMS; Frequency Correct", bad && bad.error);
ok("fatal and non fatal counts kept", bad && JSON.parse(bad.row_json).fatal === 1 && JSON.parse(bad.row_json).nonfatal === 1, bad && bad.row_json);
ok("Final Score % is the score (66.7)", bad && Math.abs(bad.score - 66.7) < 0.2, bad && bad.score);
ok("a clean audit has no error and 100", cq.some((r) => r.error === "" && r.score === 100), cq.map((r) => [r.error, r.score]));
ok("the client name matcher is there (Costa - Great Falls is Costa Dental)", /function evSameClient/.test(W)
  && (() => { const m = W.match(/const EV_CLIENT_FILLER[\s\S]*?\n}\n/); return !!m; })());

S("2. The board");
const b = await A("dentalev.board", { month: "2026-12" });
const P = (e) => b.people.find((p) => p.emp_id === e);
ok("both dental clients are on it", b.clients.length >= 2 && b.clients.some((c) => c.id === costa) && b.clients.some((c) => c.id === alpha), b.clients);
ok("EV801: 4 made, 2 audited, QA 83.3", P("EV801") && P("EV801").prod === 4 && P("EV801").audits === 2 && Math.abs(P("EV801").qa - 83.35) < 0.2 && P("EV801").state === "ok", P("EV801"));
ok("EV801 top error and fatal count", P("EV801").fatal === 1 && P("EV801").nonfatal === 1 && P("EV801").top_error && P("EV801").top_error.count === 1);
ok("EV802: 3 made over two clients, 1 audit", P("EV802") && P("EV802").prod === 3 && P("EV802").audits === 1 && P("EV802").clients.length === 2, P("EV802"));
ok("EV803 has no rows yet but is still listed (no production)", P("EV803") && P("EV803").state === "none" && P("EV803").qa === null, P("EV803"));
await sql("DELETE FROM dentalev_qa WHERE emp_id = 'EV802'");
const b2 = await A("dentalev.board", { month: "2026-12" });
const p2 = b2.people.find((p) => p.emp_id === "EV802");
ok("production but no audit: QA not done, score null (never 0), listed first", p2.state === "noqa" && p2.qa === null && b2.people[0].state === "noqa" && b2.kpis.noqa >= 1, p2);
const qs = b.qa_sheets || [];
ok("the shared QA sheet is one direct link, with both clients on it", qs.length === 1 && qs[0].month === "2026-12" && qs[0].name === "Dental QA - December 2026" && qs[0].url === "https://od.example/qa/Dental%20QA%20-%20December%202026.xlsx" && qs[0].clients.length === 2, qs);
const nov = await A("dentalev.board", { month: "2026-11" }), oct = await A("dentalev.board", { month: "2026-10" });
ok("next month's sheet is offered too, a month further is not", nov.qa_sheets.length === 1 && nov.qa_sheets[0].month === "2026-12" && !oct.qa_sheets.length, [nov.qa_sheets, oct.qa_sheets]);
const one = await A("dentalev.board", { month: "2026-12", client_id: alpha });
ok("one client: only its production", one.people.find((p) => p.emp_id === "EV802").prod === 2 && !one.people.find((p) => p.emp_id === "EV801").prod, one.kpis);
ok("team lead is the reports-to name", P("EV801").team === "Tara Lead");
const tok = await login(pool[0].email, "brahmastra-demo");
if (tok && tok.token) { const e = await tryOp(() => as(tok.token)("dentalev.board", { month: "2026-12" })); ok("a verifier cannot open the board", !e.ok, e); }
else ok("a verifier cannot open the board (server check)", /"dentalev\.board"[\s\S]{0,120}user\.role !== "supervisor" && !user\.is_admin/.test(W));

S("3. The page");
ok("Audit has the dental EV board under Eligibility Verification (owner, 23 Dec 2026: the scope switch)", /s\.cur === "ev" \? <EvAudit/.test(src) && /<DentalEvBoard me=\{me\} \/>/.test(src));
ok("EV view: the board is part of Quality, no tab of its own (owner, 24 Dec 2026)", !/"Dental QA board"\]/.test(src) && /tab === "qa" \? <EvQa s=\{s\} board=/.test(src) && /rpc\("dentalev\.board"|useRpc\("dentalev\.board", \{ client_id: everyClient/.test(src));
ok("Audit shows the QA sheet link, opened in a new tab", /<QaSheetLinks d=\{d\} \/>/.test(src) && /function QaSheetLinks[\s\S]{0,900}target="_blank" rel="noopener noreferrer"/.test(src));
ok("no audit shows the red flag, not 0%", /QA not done · no quality score/.test(src) && /tr\.dq-noqa td/.test(html) && /\.dq-flag\{/.test(html));
ok("the page reads the same QA columns (client, fatal, non fatal)", /\["client", "Client"/.test(src) && /\["nonfatal", "Non fatal"/.test(src) && /\["fatal", "Fatal"/.test(src));

const failed = results.filter((r) => !r.pass);
console.log = _log;
if (failed.length) { console.log("\nFAILED:"); for (const f of failed) console.log(`  [${f.section}] ${f.name}`); }
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
