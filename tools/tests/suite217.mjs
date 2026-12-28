/* Suite 217 (server 2.231.0, page 2.266.0; owner, 24 Dec 2026): the EV page's four tabs. Dental QA board merged into Quality with
   nothing dropped, Day summary on Production, Daily & conso and Files & targets inside Data issues. Made-up people only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 900))); };
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
const rig = await makeRig({}); const { as, tryOp, sha, app } = rig;
const DB = rig.backend.env.DB, sql = (q, ...a) => DB.prepare(q).bind(...a).run();
await app.seedDemo(() => {});
const A = as((await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
const me = (await A("auth.me")).user, pool = (await A("users.list")).users.filter((u) => u.active && u.role === "user").slice(0, 3);
for (let i = 0; i < 3; i++) await sql("UPDATE users SET emp_id = ?, department = 'Eligibility Verification', reports_to_name = ? WHERE id = ?", "EV81" + i, i === 2 ? "Other Lead" : "Tara Lead", pool[i].id);
const mk = async (name, code) => (await A("clients.save", { name, code, profile: { scope: ["ev"], targets: { ev: 25 }, tat: {}, resp: { ev: { lead: me.id } } } })).client.id;
const one = await mk("Sample Dental One", "SD1"), two = await mk("Sample Dental Two", "SD2"), month = "2026-11"; let n = 0;
const work = (cid, i, k, form, loc) => Promise.all(Array.from({ length: k }, () => sql("INSERT INTO dentalev_rows (id, client_id, month, day, emp_id, verifier, patient, form_type, status, location, issue, file, sheet, at, by_user) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?, '', 'f', 's', 1, '')", "r" + ++n, cid, month, month + "-10", "EV81" + i, pool[i].name, "Test " + n, form, loc)));
const audit = (cid, i, score, error, auditor, row = {}) => sql("INSERT INTO dentalev_qa (id, client_id, month, day, emp_id, verifier, auditor, patient, issue, score, error, row_json, file, sheet, at, by_user) VALUES (?, ?, ?, ?, ?, ?, ?, 'Test', '', ?, ?, ?, 'q', 's', 1, '')", "q" + ++n, cid, month, month + "-11", "EV81" + i, pool[i].name, auditor, score, error, JSON.stringify(row));
await work(one, 0, 40, "Full", "North"); await work(one, 0, 10, "Short", "South"); await work(one, 1, 30, "Full", "North"); await work(two, 2, 20, "Full", "East");
await audit(one, 0, 100, "", "Auditor A"); await audit(one, 0, 92, "Form Uploaded; Notes Clear", "Auditor B", { fatal: 1, nonfatal: 1 }); await audit(two, 2, 80, "Notes Clear", "Auditor A", { nonfatal: 1 });
const B = (x = {}) => A("dentalev.board", { month, ...x }), P = (b, i) => b.people.find((p) => p.emp_id === "EV81" + i);

S("1. One client: the board has everything Quality showed");
{
  const b = await B({ client_id: one }), s = await A("dentalev.summary", { client_id: one, month }), v = (i) => s.verifiers.find((x) => x.emp_id === "EV81" + i), p = P(b, 0);
  ok("the same production, audits, score and sampling plan as the summary", ["prod", "audits", "qa", "full100", "low95", "errors", "need"].every((k) => p[k] === v(0)[k] && P(b, 1)[k] === v(1)[k]), [p, v(0)]);
  ok("needed at 5% and still to audit", p.needed === 3 && p.need === 1 && P(b, 1).need === 2, p);
  ok("fatal, non fatal and top error kept", p.fatal === 1 && p.nonfatal === 1 && !!p.top_error);
  ok("the auditors and the spread are the summary's", JSON.stringify(b.auditors.map((a) => [a.auditor, a.audits, a.verifiers, a.qa, a.errors]).sort()) === JSON.stringify(s.auditors.map((a) => [a.auditor, a.audits, a.verifiers, a.qa, a.errors]).sort()) && JSON.stringify(b.buckets) === JSON.stringify(s.buckets), [b.auditors, s.auditors]);
  ok("errors by verifier: two errors on one audit count in both lines", b.errors.length === 2 && b.errors.every((e) => e.count === 1 && e.by[p.key] === 1), b.errors);
  ok("production with no audit is QA not done, no score", P(b, 1).state === "noqa" && P(b, 1).qa === null && b.kpis.noqa === 1, b.kpis);
  ok("the totals add up", b.kpis.audits === 2 && b.kpis.errors === 1 && b.kpis.low95 === 1 && b.kpis.full100 === 1 && b.kpis.need === 3, b.kpis);
}
S("2. Every EV client, and the page's filters");
{
  const b = await B(); ok("both clients in one list", P(b, 0) && P(b, 2).audits === 1 && b.clients.length >= 2 && b.errors[0].name === "Notes Clear" && b.errors[0].count === 2, b.errors);
  const f = await B({ client_id: one, form: "Short" }); ok("form type: only that work and its people", P(f, 0).prod === 10 && !P(f, 1) && f.kpis.prod === 10, f.kpis);
  const l = await B({ client_id: one, location: "South" }); ok("location", l.kpis.prod === 10 && l.people.length === 1, l.kpis);
  const t = await B({ team: "Other Lead" }); ok("team lead: people, totals, auditors and errors together", t.people.every((p) => p.team === "Other Lead") && t.kpis.audits === 1 && t.auditors.length === 1 && t.errors.length === 1 && t.teams.includes("Tara Lead"), t.kpis);
  const w = await B({ verifier: pool[0].name }); ok("verifier", w.people.length === 1 && w.kpis.audits === 2, w.kpis);
  const e = await tryOp(() => B({ client_id: "nobody" })); ok("a client that is not theirs is refused", !e.ok);
}
S("3. The page");
{
  const tabs = (src.match(/const TABS = \[\["prod", "Production"\][^\n]*/) || [""])[0];
  ok("Production, Quality, Data issues, and Upload appointments when the client has it", /"Quality"/.test(tabs) && /"Data issues"/.test(tabs) && /canUpload \? \[\["upload"/.test(tabs) && !/Dental QA board|Day summary|Daily & conso|Files & targets/.test(tabs), tabs);
  ok("Data issues has the rows to fix, the counted rows and the files", /"Rows to fix \("/.test(src) && /"Counted rows \("/.test(src) && /rowsOf === "files" \? <EvFiles /.test(src));
  ok("no Today on the EV page, Live has it (owner, 28 Dec 2026)", !/EvToday|function DayEv\(|No EV rows for today/.test(src));
  ok("Needs attention in red, for team leads, on this month only", /me\.role === "supervisor" && month === devThisMonth\(\) && <EvNeeds/.test(src) && /className="fold ev-needs"/.test(src));
  ok("the EV page keeps the day summary email; Needs attention has none (owner, 26 Dec 2026)", !/function DaySummaryView/.test(src) && /<DayAttention s=\{s\} \/>/.test(src) && /<DayMail s=\{s\} clientId=\{clientId\} \/>/.test(src));
}
const failed = results.filter((r) => !r.pass);
if (failed.length) { console.log("\nFAILED:"); for (const f of failed) console.log(`  [${f.section}] ${f.name}`); }
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
