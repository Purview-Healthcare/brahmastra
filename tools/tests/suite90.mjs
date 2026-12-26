/* Suite 90 (2.132.0 / page 2.147.0): the day summary. Needs attention at the start of the day (the last summary) and now, each
   biller's production and QA against their own targets (98% QA by default, changed with a reason, never one's own), AR claims
   worked by status, the hand-offs, EV by verifier with and without Recently verified, and the email by 11 PM US Eastern on
   working days to the team lead and backups with managers, the VP and the RACI in Cc. Made-up people and claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 900))); };
const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8"), src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), readme = readmeAll();
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const mails = [];
const fetchMock = async (url, init) => { if (url.includes("mail-hook.test")) { mails.push(JSON.parse(init.body)); return J({ ok: true }); } return J({ ok: false }, 404); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|OneDrive|5 PM|Ledger|QA|EV |Day summary)/.test(String(a[0]))) return; _log(...a); };
// Wed 9 Dec 2026, 12:00 US Eastern (17:00 UTC)
const T0 = Date.UTC(2026, 11, 9, 17, 0);
const realNow = Date.now; Date.now = () => T0;
const rig = await makeRig({ envExtra: { EMAIL_PROVIDER: "webhook", EMAIL_WEBHOOK_URL: "https://mail-hook.test/send", EMAIL_API_KEY: "x".repeat(40), APP_URL: "https://brahmastra.example.test" }, fetchMock });
Date.now = () => T0;
const { as, tryOp, sha, app } = rig;
const DB = rig.backend.env.DB, sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
let A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
const relog = async () => { A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token); };
const mk = async (first, last, role, designation) => A("users.save", { first_name: first, last_name: last, email: first.toLowerCase() + ".day@purview-healthcare.com", designation, role, capacity: 40, active: true });
await mk("Vic", "Vee", "supervisor", "Vice President"); await mk("Mona", "Manager", "supervisor", "Manager"); await mk("Tara", "Lead", "supervisor", "Team Lead"); await mk("Bo", "Backup", "supervisor", "Team Lead");
await mk("Ana", "Acct", "supervisor", "Manager"); await mk("Cy", "Consult", "supervisor", "Manager"); await mk("Ida", "Inform", "supervisor", "Manager");
const users = (await A("users.list")).users, U = (n) => users.find((u) => u.name === n);
await sql("UPDATE users SET access_all = 1, designation = 'Vice President' WHERE id = ?", U("Vic Vee").id);
await sql("UPDATE users SET reports_to = ? WHERE id = ?", U("Vic Vee").id, U("Mona Manager").id);
await sql("UPDATE users SET reports_to = ? WHERE id = ?", U("Mona Manager").id, U("Tara Lead").id);
for (let k = 1; k <= 4; k++) await A("clients.save", { name: "Test Clinic " + k, code: "TDS" + k, locations: ["Main"], profile: { scope: ["ar"], targets: { ar: 30 }, resp: { ar: { lead: U("Tara Lead").id } } } });   // 6 clients: more than 3 a run
const cl = (await rows("SELECT id, name FROM clients WHERE name = 'Lakeview Dental Group'"))[0];
const aisha = U("Aisha Verma"), rohan = U("Rohan Mehta");
await sql("UPDATE clients SET scope_json = '[\"ar\"]', targets_json = '{\"ar\":40}', ar_mode = 'person', ar_lead = ?, ar_backup = ?, team_json = ? WHERE id = ?", U("Tara Lead").id, U("Bo Backup").id, JSON.stringify([aisha.id, rohan.id]), cl.id);
await sql("INSERT INTO raci (client_id, r_json, a_json, c_json, i_json, updated_at, updated_by, updated_by_name) VALUES (?,?,?,?,?,?,?,?)", cl.id, "[]",
  JSON.stringify([{ id: U("Ana Acct").id, name: "Ana Acct" }, { id: U("Tara Lead").id, name: "Tara Lead" }]), JSON.stringify([{ id: U("Cy Consult").id, name: "Cy Consult" }]), JSON.stringify([{ id: U("Ida Inform").id, name: "Ida Inform" }]), T0, "", "");
const claims = await rows("SELECT id, claim_no, patient FROM claims WHERE client_id = ? LIMIT 12", cl.id);
const note = (c, u, status, at) => sql("INSERT INTO notes (id, claim_id, user_id, user_name, kind, status, created_at) VALUES (?,?,?,?,?,?,?)", "n" + Math.random(), c.id, u.id, u.name, "work", status, at);
const tick = async (cr) => { const waits = []; await rig.worker.default.scheduled({ cron: cr }, rig.backend.env, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits); };
// the hourly run (first counts), then the every-minute run enough times to reach every client (3 a minute)
const cron = async () => { await tick("17 * * * *"); for (let i = 0; i < 8; i++) await tick("* * * * *"); };

S("1. The first count is taken by itself; nothing is sent before 10 PM US Eastern");
{
  const nAct = (await rows("SELECT COUNT(*) AS n FROM clients WHERE active = 1"))[0].n, nCnt = async () => (await rows("SELECT COUNT(*) AS n FROM day_counts"))[0].n;
  await tick("17 * * * *");
  ok("the hourly run takes at most 3 first counts (kept small for D1)", (await nCnt()) === Math.min(3, nAct), await nCnt());
  for (let i = 0; i < 10; i++) await tick("17 * * * *");
  ok("every client gets its first count (the start of its first day)", (await nCnt()) === nAct);
  for (let i = 0; i < 3; i++) await tick("* * * * *");
  ok("the minute run sends nothing outside 10 PM to midnight US Eastern", (await rows("SELECT COUNT(*) AS n FROM day_mails"))[0].n === 0);
  ok("no day summary email at noon", !mails.some((m) => /day summary/.test(m.subject)), mails.map((m) => m.subject));
}

S("2. Each biller's targets: 98% QA by default, changed only with a reason, never one's own");
{
  const t = await A("daysum.targets", { client_id: cl.id });
  ok("the client's billers with the default targets", t.rows.length === 2 && t.rows.every((r) => r.prod == null && r.qa == null && r.prod_default === 40) && t.qa_default === 98, t);
  const r0 = await tryOp(() => A("daysum.setTarget", { client_id: cl.id, user_id: aisha.id, prod: 30, qa: 95, reason: "" }));
  ok("no reason: refused", !r0.ok && /why/i.test(r0.e), r0);
  const r1 = await A("daysum.setTarget", { client_id: cl.id, user_id: aisha.id, prod: 30, qa: 95, reason: "OJT, first month" });
  ok("saved with a reason", r1.changed);
  const bad = await tryOp(() => A("daysum.setTarget", { client_id: cl.id, user_id: aisha.id, qa: 120, reason: "x" }));
  ok("a QA target over 100 is refused", !bad.ok && /50 to 100/.test(bad.e), bad);
  const me = (await A("auth.me")).user;
  const self = await tryOp(() => A("daysum.setTarget", { client_id: cl.id, user_id: me.id, qa: 90, reason: "mine" }));
  ok("nobody changes their own", !self.ok && /own target/.test(self.e), self);
  const B = as((await login("aisha@purview-healthcare.com", "brahmastra-demo")).token);
  const bb = await tryOp(() => B("daysum.setTarget", { client_id: cl.id, user_id: rohan.id, qa: 90, reason: "x" }));
  ok("a biller cannot change targets", !bb.ok, bb);
  const t2 = await A("daysum.targets", { client_id: cl.id });
  const a = t2.rows.find((r) => r.user_id === aisha.id);
  ok("the biller's own targets and who set them, why", a.prod === 30 && a.qa === 95 && a.reason === "OJT, first month" && !!a.by_name, a);
  ok("every change is kept: from, to, why", t2.log.length === 2 && t2.log.some((l) => l.what === "QA target" && l.from_v === "98% (default)" && l.to_v === "95%" && l.reason === "OJT, first month"), t2.log);
  ok("the change history says so", (await rows("SELECT detail FROM audit_log WHERE action = 'daysum.target'")).some((x) => /Aisha Verma: production a day client default → 30; QA target 98% \(default\) → 95% \(OJT, first month\)/.test(x.detail)));
}

S("3. The day so far: production vs target, QA, statuses, hand-offs");
{
  const at = T0 + 60000;
  for (let i = 0; i < 6; i++) await note(claims[i], aisha, i < 2 ? "Paid" : "Denied", at + i);
  await note(claims[0], aisha, "Paid", at + 100);   // the same claim twice counts once
  for (let i = 6; i < 10; i++) await note(claims[i], rohan, "In Process", at + i);
  await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, due_at) VALUES ('h1', ?, ?, 'posting', 'pending', ?, ?)", claims[0].id, cl.id, at, at - 1000);
  await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, due_at) VALUES ('h2', ?, ?, 'submission', 'pending', ?, ?)", claims[1].id, cl.id, at, at + 86400000);
  Date.now = () => T0 + 3 * 3600000; await relog();
  const s = await A("daysum.get", { client_id: cl.id });
  const a = s.ar.billers.find((b) => b.user_id === aisha.id), r = s.ar.billers.find((b) => b.user_id === rohan.id);
  ok("production since the start of day, claims counted once", a.production === 6 && r.production === 4, s.ar.billers);
  ok("against each one's own target (30) or the client's (40)", a.target === 30 && a.own_target && a.achieved === 20 && r.target === 40 && r.achieved === 10, [a, r]);
  ok("QA: in process until audited, target 95% (own) and 98% (default)", a.qa_score == null && a.qa_target === 95 && r.qa_target === 98 && a.qa_met == null);
  ok("team: target and production", s.ar.team.target === 70 && s.ar.team.production === 10);
  ok("claims worked by status", s.ar.statuses.find((x) => x.status === "Paid").n === 2 && s.ar.statuses.find((x) => x.status === "Denied").n === 4 && s.ar.statuses.find((x) => x.status === "In Process").n === 4, s.ar.statuses);
  ok("hand-offs: sent and pending with posting (one over TAT) and submission", s.ar.posting.sent === 1 && s.ar.posting.pending === 1 && s.ar.posting.late === 1 && s.ar.submission.pending === 1 && s.ar.submission.late === 0, [s.ar.posting, s.ar.submission]);
  ok("Needs attention: start (the first count) and now", s.attention.cats.length === 6 && s.attention.cats.every((x) => x.start != null && x.end != null), s.attention.cats);
  // owner, 14 Dec 2026 (2.137.0): To the desk team lead (Accountable); Cc the backups, Consulted and Informed
  ok("To: the desk team lead (accountable)", s.people.to.map((p) => p.name).join() === "Tara Lead", s.people.to);
  const cc = s.people.cc.map((p) => p.name + "|" + p.why);
  ok("Cc: the backup, the Consulted and the Informed (the VP is Informed)", ["Bo Backup|AR follow-up backup", "Cy Consult|consulted", "Vic Vee|informed (VP)", "Ida Inform|informed"].every((x) => cc.includes(x)) && cc.length === 4, cc);
  ok("nobody twice (the team lead is also on the RACI)", !s.people.cc.some((p) => p.name === "Tara Lead") && new Set(cc).size === cc.length);
  ok("no email addresses go to the page", !JSON.stringify(s.people).includes("@"));
  ok("the subject: client, day, production % and QA", s.subject === "Lakeview Dental Group · AR day summary · Wed 9 Dec 2026 · Production 14% · QA in process", s.subject);
  const pv = await A("daysum.preview", { client_id: cl.id });
  ok("the email preview", /Lakeview Dental Group · day summary/.test(pv.html) && /Aisha Verma/.test(pv.html) && /Open Needs attention/.test(pv.html) && !/tab=day/.test(pv.html));
  ok("no patient names in the email", !claims.some((c) => c.patient && pv.html.includes(c.patient)));
}

S("4. The email by 11 PM US Eastern, once a working day");
{
  rig.backend.env.DEMO = false;   // demo mode never sends email
  // Wed 9 Dec, 22:17 US Eastern = Thu 10 Dec 03:17 UTC
  Date.now = () => Date.UTC(2026, 11, 10, 3, 17);
  await tick("* * * * *");
  ok("the minute run sends at most 3 clients a minute (kept small for D1)", (await rows("SELECT COUNT(*) AS n FROM day_mails"))[0].n === Math.min(3, (await rows("SELECT COUNT(*) AS n FROM clients WHERE active = 1"))[0].n));
  await cron();
  const m = mails.find((x) => /Lakeview Dental Group/.test(x.subject));
  ok("sent at 22:17 US Eastern", !!m, mails.map((x) => x.subject));
  ok("to the team lead, the backup and the others in Cc", m && m.to === "tara.day@purview-healthcare.com" && ["bo.day", "vic.day", "cy.day", "ida.day"].every((k) => m.cc.includes(k + "@purview-healthcare.com")), m && [m.to, m.cc]);
  ok("the subject carries the day and the %", m && /^Lakeview Dental Group · AR day summary · Wed 9 Dec 2026 · Production \d+% · QA in process$/.test(m.subject), m && m.subject);
  const lv = () => mails.filter((x) => /^Lakeview Dental Group/.test(x.subject)).length;
  Date.now = () => Date.UTC(2026, 11, 10, 4, 17); await cron();
  ok("not sent twice the same day (23:17 only catches the rest)", lv() === 1, lv());
  const n1 = mails.length;
  ok("the summary's counts are the next day's start", (await rows("SELECT COUNT(*) AS n FROM day_counts WHERE client_id = ?", cl.id))[0].n === 2);
  // Sat 12 Dec 22:17 US Eastern
  Date.now = () => Date.UTC(2026, 11, 13, 3, 17); await cron();
  ok("no email on a Saturday", mails.length === n1);
  ok("the day sent is kept", (await rows("SELECT * FROM day_mails WHERE client_id = ? AND day = '2026-12-09'", cl.id))[0].sent === 5);
}

S("5. Eligibility Verification: each verifier with and without Recently verified");
let ev;
{
  Date.now = () => Date.UTC(2026, 11, 15, 20, 0); await relog();   // Tue 15 Dec, 3 PM US Eastern
  ev = (await rows("SELECT id FROM clients WHERE name <> 'Lakeview Dental Group' AND active = 1 LIMIT 1"))[0];
  await sql("UPDATE clients SET scope_json = '[\"ev\"]', targets_json = '{\"ev\":10}', ev_mode = 'person', ev_lead = ?, ev_backup = ? WHERE id = ?", U("Tara Lead").id, U("Bo Backup").id, ev.id);
  const add = (day, u, form, status) => sql("INSERT INTO dentalev_rows (id, client_id, month, day, emp_id, verifier, user_id, patient, form_type, status, issue, at) VALUES (?,?,?,?,?,?,?,?,?,?,'',?)", "r" + Math.random(), ev.id, day.slice(0, 7), day, "E1", u.name, u.id, "Test Patient", form, status, Date.now());
  for (let i = 0; i < 8; i++) await add("2026-12-15", aisha, "Full", "Done");
  for (let i = 0; i < 3; i++) await add("2026-12-15", aisha, "Recently Verified", "Done");
  await add("2026-12-15", aisha, "Limited", "");
  for (let i = 0; i < 6; i++) await add("2026-12-14", aisha, "Full", "Done");
  await sql("INSERT INTO dentalev_qa (id, client_id, month, day, emp_id, verifier, auditor, patient, issue, score, file, sheet, at, by_user) VALUES ('q1', ?, '2026-12', '2026-12-14', 'E1', 'Aisha Verma', 'QA', 'Test Patient', '', 99, '', '', ?, '')", ev.id, Date.now());
  const s = await A("daysum.get", { client_id: ev.id });
  const v = s.ev.verifiers[0];
  ok("form types today, RV in its own column", s.ev.forms.includes("Full") && s.ev.forms.includes("Limited") && s.ev.forms.at(-1) === "RV" && v.forms.Full === 8 && v.forms.RV === 3 && v.forms.Limited === 1, [s.ev.forms, v.forms]);
  ok("totals with and without RV", v.total_incl === 12 && v.total_excl === 9, v);
  ok("averages a day this month, with and without RV", v.avg_incl === 9 && v.avg_excl === 7.5, v);
  ok("achieved with and without RV against the EV target", v.target === 10 && v.achieved_incl === 120 && v.achieved_excl === 90, v);
  ok("QA score against the target", v.qa_score === 99 && v.qa_target === 98 && v.qa_met === true, v);
  ok("appointments, verified, left", s.ev.appointments === 12 && s.ev.verified === 11 && s.ev.left === 1, s.ev);
  ok("no AR part for an EV-only client", !s.ar);
  ok("EV subject: production without RV", s.subject === `${s.client.name} · EV day summary · Tue 15 Dec 2026 · Production 90% excl. RV · QA 99%`, s.subject);
  ok("the EV team lead gets it, the backup in Cc", s.people.to.map((p) => p.name).join() === "Tara Lead" && s.people.cc.some((p) => p.name === "Bo Backup"), s.people);
}

S("6. The page and the rules");
{
  ok("Needs attention has no Day summary tab (owner, 26 Dec 2026)", !/\["day", "Day summary"/.test(src) && !/DaySummaryView|attention\?tab=day/.test(src));
  ok("the EV screen has it on Production, no tab of its own (owner, 24 Dec 2026)", !/"Quality"\][^\n]*"Day summary"/.test(src) && /<EvToday clientId=\{clientId\}/.test(src) && /<DayEv s=\{s\} \/>/.test(src));
  ok("the client card: who gets it, preview, a test, RACI; each biller's targets", /function ClientDaySummary\(/.test(src) && /<ClientDaySummary c=\{c\} me=\{me\} \/>/.test(src) && /Targets for each biller/.test(src) && /Reason \(needed\)/.test(src));
  ok("a plain change-history label", /"daysum\.target": "Changed a biller's targets"/.test(src));
  ok("the email can carry Cc", /ccRecipients/.test(W) && /cc: ccL/.test(W));
  ok("the rules say it", /Day summary/.test(readme) && /11 PM US Eastern/.test(readme) && /98%/.test(readme) && /Accountable, Consulted and Informed/.test(readme));
}

Date.now = realNow;
const failed = results.filter((r) => !r.pass);
console.log = _log;
if (failed.length) { console.log("\nFAILED:"); for (const f of failed) console.log(`  [${f.section}] ${f.name}`); }
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
