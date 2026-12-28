/* Suite 229 (server 2.245.0 / page 2.291.0; owner, 28 Dec 2026): the EV pages by a day or any dates, date by date, and by insurance and
   appointment status. Made-up people only. */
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
const row = (cid, i, day, form = "Full", payer = "Payer A", status = "Active", issue = "") => sql("INSERT INTO dentalev_rows (id, client_id, month, day, emp_id, verifier, patient, payer, form_type, status, location, issue, file, sheet, at, by_user) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'North', ?, 'f', 's', 1, '')", "r" + ++n, cid, day.slice(0, 7), day, "EV81" + i, pool[i].name, "Test " + n, payer, form, status, issue);
const audit = (cid, i, day, score) => sql("INSERT INTO dentalev_qa (id, client_id, month, day, emp_id, verifier, auditor, patient, issue, score, error, row_json, file, sheet, at, by_user) VALUES (?, ?, ?, ?, ?, ?, 'Auditor A', 'Test', '', ?, '', '{}', 'q', 's', 1, '')", "q" + ++n, cid, day.slice(0, 7), day, "EV81" + i, pool[i].name, score);
const many = async (k, ...a) => { for (let i = 0; i < k; i++) await row(...a); };
await many(3, one, 0, "2026-10-30"); await many(4, one, 0, "2026-11-02"); await many(2, one, 1, "2026-11-02", "Short", "Payer B", "Inactive"); await many(5, one, 0, "2026-11-03"); await many(6, two, 2, "2026-11-03");
await many(1, one, 1, "2026-11-20", "Full", "Payer A", "Active", "not in Shastra");
await audit(one, 0, "2026-10-30", 100); await audit(one, 0, "2026-11-03", 90);
const Q = (x) => A("dentalev.summary", { client_id: one, month, ...x }), of = (s, i) => s.verifiers.find((v) => v.emp_id === "EV81" + i) || { prod: 0 };

S("1. The month as before, a day, and dates across two months");
{
  const m = await Q({}); ok("no dates: the whole month", m.total === 11 && m.span === null && m.audited === 1, [m.total, m.span]);
  const d = await Q({ from: "2026-11-02", to: "2026-11-02" }); ok("one day", d.total === 6 && of(d, 0).prod === 4 && of(d, 1).prod === 2 && d.audited === 0 && d.month_total === 6, d.total);
  ok("the data issues stay the month's", d.issues.total === m.issues.total && d.issues.total === 1, d.issues);
  const x = await Q({ from: "2026-10-30", to: "2026-11-02" }); ok("two months: work and audits of both, month is the last day's", x.total === 9 && x.audited === 1 && x.month === "2026-11" && of(x, 0).days === 2, [x.total, x.audited]);
  const r = await Q({ from: "2026-11-02", to: "2026-10-30" }); ok("dates typed the wrong way round are turned", r.total === 9 && r.span.from === "2026-10-30");
  const h = await Q({ from: "2026-11-03" }); ok("one date only is that day", h.total === 5);
  const e = await Q({ from: "2026-11-15", to: "2026-11-16" }); ok("days with no work: nothing, no crash", e.total === 0 && e.verifiers.length === 0);
  const b = await tryOp(() => Q({ from: "2024-01-01", to: "2026-11-02" })); ok("more than a year is refused in words", !b.ok && /one year/.test(b.error || b.message || JSON.stringify(b)), b);
}
S("2. Each day, and the breakdown");
{
  const m = await Q({}); ok("each person's work by day adds up", JSON.stringify(of(m, 0).daily) === '{"2026-11-02":4,"2026-11-03":5}' && m.days.map((d) => d.count).join() === "6,5", of(m, 0).daily);
  // attendance on 3 days, work on 2 of them (one a half day): the third day is not in the average
  await sql("INSERT INTO floor_days (user_id, day, tof_min, status) VALUES (?, '2026-11-03', 400, 'Present'), (?, '2026-11-02', 200, 'Half day'), (?, '2026-11-10', 400, 'Present')", pool[0].id, pool[0].id, pool[0].id);
  const h = of(await Q({}), 0), one1 = of(await Q({ from: "2026-11-02", to: "2026-11-02" }), 0);
  ok("present days and time are the days with work, not the month's attendance", h.present === 1.5 && h.avg_rv === 6 && h.tof === 600, [h.present, h.avg_rv, h.tof]);
  ok("one day: its own work, time and average", one1.total_rv === 4 && one1.present === 0.5 && one1.tof === 200 && one1.avg_rv === 8, one1);
}
S("3. Insurance and status filters");
{
  const p = await Q({ payer: "Payer B" }), t = await Q({ status: "Active" }); ok("the summary", p.total === 2 && t.total === 9 && p.payer_names.join() === "Payer A,Payer B" && t.status_names.join() === "Active,Inactive", [p.total, t.total]);
  ok("the board", (await A("dentalev.board", { client_id: one, month, payer: "Payer B" })).kpis.prod === 2);
  ok("the rows", (await A("dentalev.rows", { client_id: one, month, only: "ok", payer: "Payer B", status: "Inactive" })).rows.length === 2);
}
S("4. The rows and the board follow the dates");
{
  const sp = { from: "2026-10-30", to: "2026-11-02" };
  ok("counted rows", (await A("dentalev.rows", { client_id: one, month, only: "ok", ...sp })).rows.length === 9);
  ok("rows to fix stay the month's", (await A("dentalev.rows", { client_id: one, month, only: "issues", ...sp })).rows.length === 1);
  ok("QA rows", (await A("dentalev.qaRows", { client_id: one, month, only: "ok", ...sp })).rows.length === 1);
  const b = await A("dentalev.board", { month, from: "2026-11-03", to: "2026-11-03" }); ok("every client's board on one day", b.kpis.prod === 11 && b.kpis.audits === 1 && b.span.to === "2026-11-03", b.kpis);
}
S("5. The page");
{
  const prod = src.slice(src.indexOf("function EvProd("), src.indexOf("function evQaOf("));
  ok("the dates box is on both EV pages, once each", (src.match(/<EvWhen /g) || []).length === 2);
  ok("client and date on show, the rest under More filters", /Client<\/b>\s*<Combo value=\{clientId\}/.test(src) && /Date<\/b><EvWhen/.test(src) && /showMore && <>/.test(src));
  ok("Production is two tables: each verifier, then the breakdown (owner)", (prod.match(/<table /g) || []).length === 3 && /: appt \?\s*<div className="table-wrap mt"><table/.test(prod) && prod.indexOf("Verifier performance") < prod.indexOf("Production breakdown"));
  ok("day, week and month wise are in the Date box; no date rows or dates in the tables (owner)", /EV_WHEN = \[\["day", "Day wise"\], \["week", "Week wise"\], \["month", "Month wise"\]/.test(src) && !/ev-bd-m|<h3[^\n]*evPeriod/.test(prod));
  ok("time on floor, break, idle, production, target, achieved, quality score, done or not", ["Time on floor", "Break", "Idle time", "Production", "Target", "Achieved", "Quality score"].every((h) => prod.includes('"' + h + '", "r")')) && />Done</.test(prod) && />Not done</.test(prod));
  { const i = src.indexOf("const evDay = "), fn = new Function("todayISO", "addDaysISO", src.slice(i, src.indexOf("// what a page asks the server for", i)) + "return evWhenSpan;")(() => "2026-12-30", (d, k) => new Date(Date.parse(d) + k * 864e5).toISOString().slice(0, 10));
    ok("a week is Monday to Sunday, this week ends today", fn({ k: "week", day: "2026-12-30" }).join() === "2026-12-28,2026-12-30" && fn({ k: "week", day: "2026-12-06" }).join() === "2026-11-30,2026-12-06" && fn({ k: "day", day: "2026-12-06" }).join() === "2026-12-06,2026-12-06"); }
  ok("no graph, cards, insights or stack rank there (owner)", !/EvDays|DevBars|DevInsights|<Kpi|<details/.test(prod) && !/EvStackCard|dentalev\.stack/.test(src));
  ok("with dates picked nobody is red for QA not done", (src.match(/p\.state === "noqa" \? \(d\.span \? "" : "dq-noqa"\)/g) || []).length === 2);
}
const failed = results.filter((r) => !r.pass);
if (failed.length) { console.log("\nFAILED:"); for (const f of failed) console.log(`  [${f.section}] ${f.name}`); }
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
