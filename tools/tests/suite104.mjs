/* Suite 104 (owner, 14 Dec 2026, 2.137.0): who gets the emails. To the Accountable person of each desk (the desk's team lead),
   CC their backups and the client's Consulted (manager) and Informed (VP and one more), nobody else; one email per client for
   the late-claim reminders and the Monday digest. The task reminder CCs the C and I of the clients in the tasks. Made-up people. */
import fs from "fs"; import path from "path";
import { makeRig, REPO, giveArNotes } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 400))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", exit_date: null, email: "" }, o);
const feed = [
  P({ emp_id: "V1", name: "Sasha Vice", position: "Vice President", email: "sasha@purview-healthcare.com" }),
  P({ emp_id: "M1", name: "Joseph Manager", position: "Manager", project: "Sunrise Eye Care", reports_to: "Sasha Vice", email: "joseph@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: "Sunrise Eye Care", reports_to: "Joseph Manager", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "S1", name: "Sima Expert", position: "SME", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "sima@purview-healthcare.com" }),
  P({ emp_id: "T2", name: "Paula PostLead", position: "Team Lead", department: "Posting", project: "Sunrise Eye Care", reports_to: "Joseph Manager", email: "paula@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Pia Poster", department: "Posting", project: "Sunrise Eye Care", reports_to: "Paula PostLead", email: "pia@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "arun@purview-healthcare.com" })];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const mails = [];
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48), EMAIL_PROVIDER: "webhook", EMAIL_WEBHOOK_URL: "https://mail-hook.test/send", EMAIL_API_KEY: "x".repeat(40) },
  fetchMock: async (url, init) => { if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed }); if (url.includes("brahmastra_holidays")) return J({ ok: true, holidays: [] }); if (url.includes("mail-hook.test")) { mails.push(JSON.parse(init.body)); return new Response("ok"); } return J({ ok: false }, 404); } });
const { as, sha, app } = rig; const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
await app.seedDemo(() => {});
const A = as((await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users, U = (n) => users.find((u) => u.name === n);
const sun = (await A("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
await sql("UPDATE clients SET scope_json = ?, ar_mode = 'person', ar_lead = ?, ar_backup = NULL, ar_backup2 = NULL WHERE id = ?", JSON.stringify(["ar", "posting"]), U("Tina Lead").id, sun.id);
await A("clients.saveResponsibility", { client_id: sun.id, dept: "posting", mode: "person", lead: U("Paula PostLead").id, backup: U("Pia Poster").id });
await A("raci.save", { client_id: sun.id, r: [], a: [U("Tina Lead").id], c: [U("Joseph Manager").id], i: [U("Sasha Vice").id] });
const IST = (y, mo, d, h, mi = 0) => Date.UTC(y, mo - 1, d, h, mi) - 330 * 60000;
const at = async (ms, fn) => { const real = Date.now; Date.now = () => ms; try { return await fn(); } finally { Date.now = real; } };
const runJob = (ms, cron = "17 * * * *") => at(ms, async () => { const ps = []; await giveArNotes(rig.backend.env.DB); await rig.worker.default.scheduled({ cron }, { ...rig.backend.env, ...rig.liveEnv, DEMO: false, DB }, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); });
const pool = (await A("claims.list", { client_id: sun.id, state: "open", page_size: 5 })).rows;
await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, due_at, lead_id) VALUES ('h104', ?, ?, 'posting', 'pending', ?, 'Arun Agent', ?, ?)", pool[0].id, sun.id, IST(2026, 12, 8, 10), IST(2026, 12, 9, 10), U("Paula PostLead").id);
await sql("UPDATE claims SET state = 'in_process' WHERE id = ?", pool[0].id);
await sql("UPDATE claims SET escalated = 1, escalated_at = ?, escalated_by = ? WHERE id = ?", IST(2026, 12, 8, 10), U("Arun Agent").id, pool[1].id);
const emails = (m) => ({ to: String(m.to || "").split(",").filter(Boolean).sort().join(), cc: String(m.cc || "").split(",").filter(Boolean).sort().join() });

S("08:30: Posting past TAT, one email for the client");
mails.length = 0; await runJob(IST(2026, 12, 14, 8, 30), "0 3,13 * * MON-FRI");
let sunM = mails.filter((m) => /past TAT/.test(m.subject) && /Sunrise/.test(m.subject));
ok("one email for Sunrise, the client named in the subject", sunM.length === 1, mails.map((m) => m.subject));
let e = sunM[0] ? emails(sunM[0]) : {};
ok("To the posting team lead (accountable)", e.to === "paula@purview-healthcare.com", e);
ok("CC: her backup, the manager (consulted) and the VP (informed), nobody else", e.cc === "joseph@purview-healthcare.com,pia@purview-healthcare.com,sasha@purview-healthcare.com", e);
ok("the SME, the AR team lead and the admin do not get it", !mails.some((m) => /sima|supervisor@|tina/.test(String(m.to) + String(m.cc))), mails.map((m) => [m.to, m.cc]));
mails.length = 0; await runJob(IST(2026, 12, 14, 8, 47));
ok("not sent twice", !mails.some((m) => /past TAT/.test(m.subject)));

S("18:30: AR past TAT");
mails.length = 0; await runJob(IST(2026, 12, 14, 18, 30), "0 3,13 * * MON-FRI");
sunM = mails.filter((m) => /past TAT/.test(m.subject) && /Sunrise/.test(m.subject)); e = sunM[0] ? emails(sunM[0]) : {};
ok("To the AR team lead, CC the manager and the VP", sunM.length === 1 && e.to === "tina@purview-healthcare.com" && e.cc === "joseph@purview-healthcare.com,sasha@purview-healthcare.com", [sunM.length, e]);

S("End of day summary");
const ds = await A("daysum.get", { client_id: sun.id });
const nm = (xs) => xs.map((p) => p.name).sort().join(", ");
ok("To the team lead of each desk (AR and posting)", nm(ds.people.to) === "Paula PostLead, Tina Lead", ds.people.to);
ok("CC the posting backup, the manager and the VP", nm(ds.people.cc) === "Joseph Manager, Pia Poster, Sasha Vice", ds.people.cc);

S("Daily task reminder");
await sql("INSERT INTO team_tasks (id, client_id, scope, title, description, due_at, count_total, created_by, created_by_name, created_at, status, updated_at) VALUES ('t104', ?, 'AR follow-up', 'Made-up task', '', ?, 2, ?, 'Tina Lead', ?, 'open', ?)", sun.id, IST(2026, 12, 13, 18), U("Tina Lead").id, IST(2026, 12, 10, 10), IST(2026, 12, 10, 10));
await sql("INSERT INTO team_task_people (id, task_id, user_id, share, done_n, status) VALUES ('tp104', 't104', ?, 2, 0, 'in_progress')", U("Arun Agent").id);
mails.length = 0; await runJob(IST(2026, 12, 15, 10, 0), "* * * * *");
const tm = mails.find((m) => /Your tasks today/.test(m.subject) && /tina@/.test(m.to)); e = tm ? emails(tm) : {};
ok("To Tina, CC the C and I of the client in her tasks (manager and VP)", tm && e.to === "tina@purview-healthcare.com" && e.cc === "joseph@purview-healthcare.com,sasha@purview-healthcare.com", e);

S("Monday digest: one email per client");
mails.length = 0;
const dr = await rig.tryOp(() => at(IST(2026, 12, 14, 9, 0), () => A("digest.sendNow", { span: "span:" + U("Joseph Manager").id }))); if (!dr.ok) console.log("digest", dr.e);
const dg = mails.filter((m) => !/past TAT|Your tasks/.test(m.subject));
const dsun = dg.find((m) => /Sunrise/.test(m.subject) || /Sunrise/.test(m.html || "")); e = dsun ? emails(dsun) : {};
ok("Sunrise's digest: To its team leads, CC backup, manager and VP", dsun && e.to === "paula@purview-healthcare.com,tina@purview-healthcare.com" && e.cc === "joseph@purview-healthcare.com,pia@purview-healthcare.com,sasha@purview-healthcare.com", dg.map((m) => [m.subject, m.to, m.cc]));

S("Docs");
{ const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8"), md = fs.readFileSync(path.join(REPO, "docs/rules/05-tasks-escalations-digest-wfm.md"), "utf8");
  ok("one helper decides it for every email", (W.match(/raciMailPeople\(/g) || []).length >= 5);
  ok("docs: To the Accountable, CC backups, Consulted and Informed", /To the Accountable/.test(md)); }
const failed = results.filter((x) => !x.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
