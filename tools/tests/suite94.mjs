/* Suite 94 (2.134.0): the daily task reminder for supervisors (owner, 11 Dec 2026). 10:00 IST on a working day, one email to each
   supervisor with their open team tasks (given and given to them) and, for a Payment posting / Submission team lead, the claims AR
   sent to their desk. To the supervisor; CC only their managers (not the VP, not billers, nobody else). Never a task's name or
   description. Made-up people, clients and tasks only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO, giveArNotes } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 600))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", exit_date: null, email: "" }, o);
const feed = [
  P({ emp_id: "V1", name: "Sasha Vice", position: "Vice President", email: "sasha@purview-healthcare.com" }),
  P({ emp_id: "M1", name: "Joseph Manager", position: "Manager", project: "Sunrise Eye Care", also_on_projects: "Lakeview Dental Group", reports_to: "Sasha Vice", email: "joseph@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: "Sunrise Eye Care", reports_to: "Joseph Manager", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "T2", name: "Paula PostLead", position: "Team Lead", department: "Posting", project: "Sunrise Eye Care", reports_to: "Joseph Manager", email: "paula@purview-healthcare.com" }),
  P({ emp_id: "T3", name: "Quiet Lead", position: "Team Lead", project: "Lakeview Dental Group", reports_to: "Joseph Manager", email: "quiet@purview-healthcare.com" }),
  P({ emp_id: "T4", name: "Evi EvLead", position: "Team Lead", department: "Eligibility Verification", project: "Sunrise Eye Care", reports_to: "Joseph Manager", email: "evi@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "A2", name: "Cara Agent", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "cara@purview-healthcare.com" })];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const mails = [];
const fetchMock = async (url, init) => {
  if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed });
  if (url.includes("brahmastra_holidays")) return J({ ok: true, today: "2026-12-14", holidays: [{ date: "2026-12-25", name: "Christmas" }] });
  if (url.includes("mail-hook.test")) { mails.push(JSON.parse(init.body)); return new Response("ok"); }
  return J({ ok: false, error: "not here" }, 404);
};
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48), EMAIL_PROVIDER: "webhook", EMAIL_WEBHOOK_URL: "https://mail-hook.test/send", EMAIL_API_KEY: "x".repeat(40) }, fetchMock });
const { as, sha, tryOp } = rig;
const DB = rig.backend.env.DB, sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await rig.app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users, U = (n) => users.find((u) => u.name === n);
const firstIn = async (name, email) => { await as(null)("auth.firstPassword", { user_id: U(name).id, passHash: await sha("pw-" + email) }); return as((await login(email, "pw-" + email)).token); };
const TI = await firstIn("Tina Lead", "tina@purview-healthcare.com"), AR = await firstIn("Arun Agent", "arun@purview-healthcare.com");
await sql("UPDATE sessions SET expires_at = expires_at + ?", 60 * 86400000);
const cl = (await A("clients.list")).clients, sun = cl.find((c) => /Sunrise/.test(c.name));
const IST = (y, mo, d, h, mi = 0) => Date.UTC(y, mo - 1, d, h, mi) - 330 * 60000;
const at = async (ms, fn) => { const real = Date.now; Date.now = () => ms; try { return await fn(); } finally { Date.now = real; } };
const runJob = (ms, cron = "17 * * * *") => at(ms, async () => { const ps = []; await giveArNotes(rig.backend.env.DB); await rig.worker.default.scheduled({ cron }, { ...rig.backend.env, ...rig.liveEnv, DEMO: false, DB: rig.backend.env.DB }, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); });
const mon10 = IST(2026, 12, 14, 10, 5);   // a Monday, 10:05 IST
let n = 0;
const task = async ({ by, client, scope = "AR follow-up", due, hold, people, title = "Secret task name 42", desc = "Secret description words" }) => {
  const id = "tt" + (++n), creator = U(by);
  await sql(`INSERT INTO team_tasks (id, client_id, scope, title, description, due_at, count_total, created_by, created_by_name, created_at, status, hold_until, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?, 'open', ?, ?)`,
    id, client || null, scope, title, desc, due, people.reduce((a, p) => a + p.share, 0), creator.id, creator.name, mon10 - 5 * 86400000, hold || null, mon10);
  for (const p of people) await sql("INSERT INTO team_task_people (id, task_id, user_id, share, done_n, status) VALUES (?,?,?,?,?,?)", id + p.name, id, U(p.name).id, p.share, p.done || 0, p.status || "in_progress");
  return id;
};
await task({ by: "Tina Lead", client: sun.id, scope: "Payment posting", due: IST(2026, 12, 11, 18), people: [{ name: "Arun Agent", share: 30, done: 20 }, { name: "Cara Agent", share: 30, done: 20 }] });   // past TAT
await task({ by: "Tina Lead", client: sun.id, scope: "Eligibility (EV)", due: IST(2026, 12, 14, 16), people: [{ name: "Cara Agent", share: 30, done: 12 }] });   // due today
await task({ by: "Tina Lead", client: null, scope: "Other", due: IST(2026, 12, 17, 18), people: [{ name: "Arun Agent", share: 5, status: "help" }] });   // later, needs help
await task({ by: "Tina Lead", client: sun.id, scope: "Rejections", due: IST(2026, 12, 10, 18), hold: "2026-12-20", people: [{ name: "Arun Agent", share: 4 }] });   // on hold
await task({ by: "Joseph Manager", client: sun.id, scope: "Submission", due: IST(2026, 12, 14, 18), people: [{ name: "Tina Lead", share: 10, done: 3 }] });   // given to Tina, due today
await task({ by: "Joseph Manager", client: sun.id, scope: "Other", due: IST(2026, 12, 11, 18), people: [{ name: "Evi EvLead", share: 3 }] });   // given to the EV lead: no email for EV
const closed = await task({ by: "Tina Lead", client: sun.id, due: IST(2026, 12, 12, 18), people: [{ name: "Arun Agent", share: 2 }] });
await sql("UPDATE team_tasks SET status = 'closed' WHERE id = ?", closed);
// a claim AR sent to the posting desk, past its TAT, and one in time
const pool = (await A("claims.list", { client_id: sun.id, state: "open", page_size: 10 })).rows;
const ho = async (i, created, due) => { const c = pool[i]; await sql(`INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, due_at) VALUES (?,?,?, 'posting', 'pending', ?, 'Arun Agent', ?)`, "h94-" + i, c.id, sun.id, created, due); await sql("UPDATE claims SET state = 'in_process' WHERE id = ?", c.id); };
await ho(0, IST(2026, 12, 10, 10), IST(2026, 12, 11, 10)); await ho(1, IST(2026, 12, 14, 9), IST(2026, 12, 15, 9));

S("The preview: what Tina gets and who is copied");
{
  const pv = await at(mon10, () => TI("tasks.reminderPreview"));
  ok("Tina gets it", pv.gets && pv.mail && pv.hour === 10, pv);
  ok("CC is her manager Joseph and the VP Sasha, nobody else (2.134.1)", pv.cc.map((m) => m.name).sort().join() === "Joseph Manager,Sasha Vice", pv.cc);
  const c = pv.mail.counts;
  ok("counts: 1 past TAT, 1 due today (given to her), 1 needing help, 1 on hold, 1 later; the closed task and the EV task left out", c.late === 1 && c.today === 1 && c.help === 1 && c.hold === 1 && c.later === 1 && c.gave === 3 && c.given === 1, c);
  ok("no Eligibility (EV) task in it (2.134.1)", !/Eligibility \(EV\)/.test(pv.mail.html + pv.mail.text));
  ok("an AR team lead has no desk section", c.desk === 0 && !/Claims AR sent to your desk/.test(pv.mail.html), c);
  ok("the subject has the counts", /^Your tasks today: 1 past TAT, 1 due today, 4 open/.test(pv.mail.subject), pv.mail.subject);
  ok("sections: Past TAT, Due today, Need help, On hold, Other open", ["Past TAT (1)", "Due today (1)", "Need help from you (1)", "On hold (1)", "Other open (1)"].every((x) => pv.mail.html.includes(x)), pv.mail.text);
  ok("client, scope, who and counts show (40 / 60 done by Arun Agent, Cara Agent)", /Payment posting/.test(pv.mail.html) && /Arun Agent, Cara Agent/.test(pv.mail.html) && /40 \/ 60/.test(pv.mail.html));
  ok("the task given to her shows who gave it and her own share", /From Joseph Manager/.test(pv.mail.html) && /3 \/ 10/.test(pv.mail.html));
  ok("never the task's name or description", !/Secret/.test(pv.mail.html + pv.mail.text + pv.mail.subject));
  const r = await tryOp(() => AR("tasks.reminderPreview"));
  ok("a biller cannot open the preview", !r.ok, r);
}

S("The posting team lead also gets the claims AR sent to the desk");
{
  const PA = await firstIn("Paula PostLead", "paula@purview-healthcare.com");
  await sql("UPDATE sessions SET expires_at = expires_at + ?", 60 * 86400000);
  const pv = await at(mon10, () => PA("tasks.reminderPreview"));
  ok("Paula gets it with no task of her own, for the desk claims", pv.mail && pv.mail.counts.desk === 2 && pv.mail.counts.desk_late === 1, pv.mail && pv.mail.counts);
  ok("the desk section: Sunrise · Payment posting, 2 open, 1 past TAT; no claim or patient detail", /Claims AR sent to your desk \(2\)/.test(pv.mail.html) && /Payment posting/.test(pv.mail.html) && !pool.slice(0, 2).some((c) => pv.mail.html.includes(c.patient)), pv.mail.text);
  ok("her CC is Joseph and Sasha too", pv.cc.map((m) => m.name).sort().join() === "Joseph Manager,Sasha Vice", pv.cc);
  const EV = await firstIn("Evi EvLead", "evi@purview-healthcare.com");
  await sql("UPDATE sessions SET expires_at = expires_at + ?", 60 * 86400000);
  const ev = await tryOp(() => at(mon10, () => EV("tasks.reminderPreview")));
  ok("an EV team lead gets no task reminder (2.134.1)", !ev.ok || (ev.ok && !ev.gets && !ev.mail), ev);
}

S("The 10:00 IST run sends it once, To the supervisor, CC the manager only");
{
  mails.length = 0;
  await runJob(IST(2026, 12, 14, 9, 5));
  ok("at 09:05 no task reminder yet", !mails.some((m) => /Your tasks today/.test(m.subject)), mails.map((m) => m.subject));
  await runJob(mon10);
  const tm = mails.filter((m) => /Your tasks today/.test(m.subject));
  const tina = tm.find((m) => m.to === "tina@purview-healthcare.com"), paula = tm.find((m) => m.to === "paula@purview-healthcare.com");
  const ccOf = (m) => String(m.cc || "").split(",").sort().join();
  ok("Tina's email: To Tina, CC Joseph and the VP only", tina && ccOf(tina) === "joseph@purview-healthcare.com,sasha@purview-healthcare.com", tina && { to: tina.to, cc: tina.cc });
  ok("Paula's email: To Paula, CC Joseph and the VP only", paula && ccOf(paula) === "joseph@purview-healthcare.com,sasha@purview-healthcare.com", paula && { to: paula.to, cc: paula.cc });
  ok("nobody else: no email to the VP, the manager, billers, the EV lead, or a lead with nothing open", tm.length === 2 && !tm.some((m) => /sasha|arun|cara|quiet|joseph|evi/.test(m.to)), tm.map((m) => m.to + " cc " + m.cc));
  ok("logged once each", (await rows("SELECT * FROM tat_mail_log WHERE kind = 'tasks' AND day = '2026-12-14' AND ok = 1")).length === 2);
  mails.length = 0;
  await runJob(IST(2026, 12, 14, 11, 5));
  ok("the 11:00 run does not send it again", !mails.some((m) => /Your tasks today/.test(m.subject)), mails.map((m) => m.subject));
  mails.length = 0;
  await runJob(IST(2026, 12, 13, 10, 5));
  ok("Sunday: no reminder", !mails.some((m) => /Your tasks today/.test(m.subject)));
  await runJob(IST(2026, 12, 25, 10, 5));
  ok("a Shastra holiday: no reminder", !mails.some((m) => /Your tasks today/.test(m.subject)));
}

S("On the dot: the every-minute run starts it at 10:00 IST (2.134.2)");
{
  mails.length = 0;
  await runJob(IST(2026, 12, 15, 9, 59), "* * * * *");
  ok("09:59 Tuesday: not yet", !mails.some((m) => /Your tasks today/.test(m.subject)));
  await runJob(IST(2026, 12, 15, 10, 0), "* * * * *");
  const tm = mails.filter((m) => /Your tasks today/.test(m.subject));
  ok("10:00 Tuesday: sent to Tina and Paula", tm.length === 2 && tm.some((m) => m.to === "tina@purview-healthcare.com"), tm.map((m) => m.to));
  await runJob(IST(2026, 12, 15, 10, 1), "* * * * *"); await runJob(IST(2026, 12, 15, 10, 47));
  ok("10:01 and the 10:47 hourly run: not again", mails.filter((m) => /Your tasks today/.test(m.subject)).length === 2);
  mails.length = 0;
  await runJob(IST(2026, 12, 15, 14, 0), "* * * * *");
  ok("14:00: the every-minute run does nothing", !mails.some((m) => /Your tasks today/.test(m.subject)));
}

S("The past-TAT reminder times (owner, 2.134.2)");
{
  const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8"), wr = fs.readFileSync(path.join(REPO, "wrangler.toml"), "utf8"), readme = readmeAll();
  ok("desks at 08:30 IST, AR at 18:30 IST", /desks: \{ hour: 8\.5, at: "08:30"/.test(W) && /ar: \{ hour: 18\.5, at: "18:30"/.test(W));
  ok("the schedule fires at 03:00 and 13:00 UTC (08:30 and 18:30 IST)", /"0 3,13 \* \* MON-FRI"/.test(wr) && !/"30 3,13/.test(wr));
  ok("docs: 08:30 and 18:30", /Rejections go out at 08:30 IST; AR \(Needs attention\) at 18:30 IST/.test(readme));
}

S("Source and docs");
{
  const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8"), readme = readmeAll();
  ok("the hourly job sends it", /await sendTaskReminders\(env\)/.test(W) && /const TASK_MAIL_HOUR = 10;/.test(W));
  ok("docs: daily task reminder, CC managers and the VP only, not for EV", /daily task reminder/i.test(readme) && /CC only their managers and the VP/.test(readme) && /Not for EV/.test(readme));
  ok("versions", (/const VERSION = "2\.[2-9]\d\d\.\d+"/.test(W) || /const VERSION = "2\.1(?:3[4-9]|[4-9]\d)\.\d+"/.test(W)));
}

const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
