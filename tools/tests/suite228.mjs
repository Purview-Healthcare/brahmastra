/* Suite 228 (server 2.244.0 / page 2.289.0; owner, 28 Dec 2026): the EV pages by a day or any dates, date by date, and by insurance and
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
  const M = (x) => A("dentalev.months", { client_id: one, month, months: 3, ...x }), tot = (b) => b.rows.reduce((t, r) => t + r.total_rv, 0);
  const keys = (x) => x.blocks.map((b) => b.key + ":" + tot(b)).join();
  ok("month wise, the newest first", keys(await M({})) === "2026-11:11,2026-10:3");
  const sp = { from: "2026-10-30", to: "2026-11-02" }, wk = await M({ ...sp, by: "week" });
  ok("day wise: a block a day with work", keys(await M({ ...sp, by: "day" })) === "2026-11-02:6,2026-10-30:3" && keys(await M({ by: "day", months: 1 })) === "2026-11-03:5,2026-11-02:6");
  ok("week wise: Monday to Sunday, cut to the dates picked", keys(wk) === "2026-11-02:6,2026-10-26:3" && wk.blocks[1].from === "2026-10-30" && wk.blocks[1].to === "2026-11-01" && wk.blocks[0].to === "2026-11-02", wk.blocks);
  ok("the days add up to the weeks and the months", (await Promise.all(["day", "week", "month"].map((by) => M({ by })))).every((x) => x.blocks.reduce((a, b) => a + tot(b), 0) === 14));
  // attendance on 3 days, work on 2 of them (one a half day): the third day is not in the average
  await sql("INSERT INTO floor_days (user_id, day, tof_min, status) VALUES (?, '2026-11-03', 400, 'Present'), (?, '2026-11-02', 200, 'Half day'), (?, '2026-11-10', 400, 'Present')", pool[0].id, pool[0].id, pool[0].id);
  const g = (await M({ months: 1 })).blocks[0].rows.find((r) => r.emp_id === "EV810"), h = of(await Q({}), 0);
  ok("present days are the days with work, not the month's attendance", g.present === 1.5 && g.avg_rv === 6 && h.present === 1.5 && h.avg_rv === 6 && h.tof === 600, [g, h.present, h.tof]);
}
S("3. Insurance and status filters");
{
  const p = await Q({ payer: "Payer B" }), t = await Q({ status: "Active" }); ok("the summary", p.total === 2 && t.total === 9 && p.payer_names.join() === "Payer A,Payer B" && t.status_names.join() === "Active,Inactive", [p.total, t.total]);
  ok("the breakdown", (await A("dentalev.months", { client_id: one, month, months: 1, status: "Inactive" })).blocks[0].rows.length === 1);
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
  ok("Production is two tables: each verifier, then the breakdown by day, week or month (owner)", (prod.match(/<table /g) || []).length === 2 && prod.indexOf("Verifier performance") < prod.indexOf("Production breakdown") && /"Day wise".*"Week wise".*"Month wise"/.test(prod));
  ok("time on floor, break, idle, production, target, achieved, quality score, done or not", ["Time on floor", "Break", "Idle time", "Production", "Target", "Achieved", "Quality score"].every((h) => prod.includes('"' + h + '", "r")')) && />Done</.test(prod) && />Not done</.test(prod));
  ok("no graph, cards, insights or stack rank there (owner)", !/EvDays|DevBars|DevInsights|<Kpi|<details/.test(prod) && !/EvStackCard|dentalev\.stack/.test(src));
  ok("with dates picked nobody is red for QA not done", (src.match(/p\.state === "noqa" \? \(d\.span \? "" : "dq-noqa"\)/g) || []).length === 2);
}
const failed = results.filter((r) => !r.pass);
if (failed.length) { console.log("\nFAILED:"); for (const f of failed) console.log(`  [${f.section}] ${f.name}`); }
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
