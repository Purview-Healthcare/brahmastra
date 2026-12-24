/* Suite 208 (2.222.0 / page 2.253.0; owner, 24 Dec 2026: "give the team lead heads up ... may lead to observation, or his performance is
   dipping, move to PIP"): the heads up rules step by step (Store Room PL-08, WF-08, WF-09 and Sasha's Third Eye), then the box and the
   steps on a real team: the weeks, who sees whom, the bell, the stage, probation, and the weekly bell. Made-up people only. */
import vm from "vm"; import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
let n = 0, bad = 0; const ok = (name, c, x) => { n++; if (!c) bad++; console.log((c ? "  PASS " : "  FAIL ") + name + (c || x === undefined ? "" : "  -> " + (typeof x === "string" ? x : JSON.stringify(x)).slice(0, 700))); };
const src = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");

console.log("\n## 1. The rules");
{ const box = {}; vm.createContext(box); vm.runInContext(src.slice(src.indexOf("/* ---- heads up rules: begin"), src.indexOf("/* ---- heads up rules: end")) + "\nthis.H = headsUpOf;", box);
  const add0 = (d, k) => new Date(Date.parse(d) + k * 86400000).toISOString().slice(0, 10), gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
  const add = (d, k) => { let i = 0; while (i < k) { d = add0(d, 1); if (![0, 6].includes(new Date(d + "T12:00:00Z").getUTCDay())) i++; } return d; };
  const T = "2026-11-12", w = (prod, qa = null) => ({ prod, qa }), H = (o) => box.H({ weeks: [w(100, 99), w(100, 99), w(100, 99)], since: null, stage: "", roster: "Production", fresher: false, steps: {}, ramp: "", ...o }, T, add, gap, add0);
  const is = (name, x, to, act, lvl) => ok(name, x && x.to === to && x.act === act && (lvl == null || x.lvl === lvl), x);
  ok("meeting the mark: nothing", H({}) === null); ok("no figures: nothing", H({ weeks: [w(null), w(null), w(null)] }) === null); ok("95% is not low", H({ weeks: [w(95, 95), w(95, 95), w(95, 95)] }) === null);
  is("one low week: dipping, feedback in 2 working days", H({ weeks: [w(100), w(100), w(90)] }), "Dipping", "feedback", 1); ok("by 16 November (a weekend between)", H({ weeks: [w(100), w(100), w(90)] }).by === "2026-11-16", H({ weeks: [w(100), w(100), w(90)] }));
  is("low quality alone counts", H({ weeks: [w(100, 99), w(100, 99), w(100, 94.9)] }), "Dipping", "feedback"); is("two low weeks in a row: may go to Observation", H({ weeks: [w(100), w(90), w(80)] }), "May go to Observation", "feedback", 2);
  is("a week on leave does not break the run", H({ weeks: [w(90), w(null), w(90)] }), "May go to Observation", "feedback"); ok("recovered last week: nothing", H({ weeks: [w(80), w(80), w(99)] }) === null);
  const L = [w(100), w(90), w(80)];
  is("feedback given: 3 working days of watching", H({ weeks: L, steps: { feedback: "2026-11-11" } }), "May go to Observation", "", 2); is("still short after it: the one-on-one", H({ weeks: L, steps: { feedback: "2026-11-05" }, since: w(85) }), "May go to Observation", "one_to_one", 3);
  is("better after it: keep watching", H({ weeks: L, steps: { feedback: "2026-11-05" }, since: w(99) }), "Dipping", "production", 1); is("one-on-one done, still short: Observation", H({ weeks: L, steps: { feedback: "2026-11-02", one_to_one: "2026-11-09" }, since: w(85) }), "May go to Observation", "observation", 3);
  is("feedback from long ago starts again", H({ weeks: L, steps: { feedback: "2026-09-01" } }), "May go to Observation", "feedback");
  const O = { stage: "observation", weeks: L };
  is("on Observation and short: may go to PIP", H({ ...O, steps: { observation: "2026-11-10" }, since: w(80) }), "May go to PIP", "", 3); is("on Observation and fine", H({ ...O, steps: { observation: "2026-11-10" }, since: w(99) }), "On Observation", "", 2);
  is("5 working days over, short: PIP", H({ ...O, steps: { observation: "2026-11-05" }, since: w(80) }), "May go to PIP", "pip", 3); is("5 days over and fine: back to production", H({ ...O, steps: { observation: "2026-11-05" }, since: w(99) }), "On Observation", "production", 1);
  { const x = H({ ...O, fresher: true, steps: { observation: "2026-11-05" }, since: w(80) }); ok("on probation: never PIP, Senior Management", x.to === "On Observation" && x.act === "" && /Senior Management/.test(x.next) && !/PIP/.test(x.next), x); }
  const P = (day) => H({ stage: "pip", weeks: L, steps: { pip: day }, since: w(80) });
  ok("PIP week 1, week 2, over, past the extra week", /Day 3 of 14/.test(P("2026-11-10").next) && /Day 10 of 14/.test(P("2026-11-03").next) && /2 weeks are over/.test(P("2026-10-28").next) && /extra week is over/.test(P("2026-10-20").next), [P("2026-11-10"), P("2026-11-03"), P("2026-10-28"), P("2026-10-20")]);
  ok("a PIP set before today's records has no start", /start date is not known/.test(H({ stage: "pip" }).next));
  const J = (o) => H({ roster: "OJT", ramp: "2026-12-10", ...o });
  ok("OJT at 85% and 92%: fine", J({ weeks: [w(null), w(null), w(85, 92)] }) === null); is("OJT at 70%: short", J({ weeks: [w(null), w(null), w(70, 92)] }), "OJT", "feedback", 2);
  is("OJT past its day", J({ ramp: "2026-11-01" }), "OJT", "", 3); is("Training due in a week", J({ roster: "Training", ramp: "2026-11-16" }), "Training", "", 2); ok("Training is not judged on the work", J({ roster: "Training", weeks: [w(null), w(null), w(20)] }) === null); }

const F = (emp_id, name, department, reports_to, position = "Agent", status = "Working", doj = "2024-01-05") => ({ emp_id, name, position, function: "Operations", department, also_in_departments: "", status, project: "Sunrise Eye Care", also_on_projects: "", reports_to, shift: "", location: "Pune", doj, email: name.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com" });
const FEED = [F("M1", "Mona Manager", "AR", "", "Manager"), F("S0", "Suman Sublead", "Submission", "Mona Manager", "Team Lead"), F("S1", "Sue Submitter", "Submission", "Suman Sublead"), F("S2", "Sam Submitter", "Submission", "Suman Sublead"), F("S3", "Newt Submitter", "Submission", "Suman Sublead", "Agent", "Working", "2026-09-01"),
  F("P0", "Paula Postlead", "Posting", "Mona Manager", "Team Lead"), F("P1", "Percy Poster", "Posting", "Paula Postlead"), F("A0", "Lena Arlead", "AR", "Mona Manager", "Team Lead"), F("A1", "Arun Agent", "AR", "Lena Arlead"), F("A2", "Tara Trainee", "AR", "Lena Arlead", "Agent", "Training", "2026-09-01")];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const fetchMock = async (url) => (url.includes("brahmastra_roster") ? J({ ok: true, rows: FEED }) : url.includes("brahmastra_floor") ? J({ ok: true, rows: [] }) : url.includes("brahmastra_holidays") ? J({ ok: true, holidays: [] }) : J({}, 404));
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock }), { as, tryOp, sha, app } = rig, T = (fn) => tryOp(fn);
let at = Date.UTC(2026, 10, 12, 9); const VDate = vm.runInContext("Date", app); Date.now = () => at; VDate.now = () => at;   // Thursday 12 November 2026
const DB = rig.backend.env.DB, sql = (q, ...a) => DB.prepare(q).bind(...a).run(), rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token); await A("roster.syncShastra");
const users = (await A("users.list")).users, U = (x) => users.find((u) => u.name === x), id = (x) => U(x).id;
const firstIn = async (x) => { await as(null)("auth.firstPassword", { user_id: id(x), passHash: await sha("pw") }); return as((await login(U(x).email, "pw")).token); };
const SU = await firstIn("Suman Sublead"), S1 = await firstIn("Sue Submitter"), MO = await firstIn("Mona Manager"), PO = await firstIn("Paula Postlead"), LE = await firstIn("Lena Arlead");
const sun = (await rows("SELECT id FROM clients WHERE name = 'Sunrise Eye Care'"))[0].id;
await sql("UPDATE clients SET targets_json = ?, submission_lead = ? WHERE id = ?", JSON.stringify({ submission: 10, posting: 1000 }), id("Suman Sublead"), sun);
await sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at) VALUES ('lg', ?, 'submission', '2026-11', 'November', 'live', ?), ('lp', ?, 'posting', '2026-11', 'November', 'live', ?)", sun, at, sun, at);
let k = 0; const put = async (lg, emp, day, m, data = {}) => { for (let i = 0; i < m; i++) { k++; await sql("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_no, emp_id, next_step, status, first_at, updated_at, work_day) VALUES (?,?,?,?,?,?,'Submitted - AR follow up','closed',?,?,?)", lg, "r" + k, k, JSON.stringify(data), "T" + k, emp, at, at, day); } };
const week = (mon) => [0, 1, 2, 3, 4].map((i) => new Date(Date.parse(mon) + i * 86400000).toISOString().slice(0, 10));
for (const d of week("2026-10-26")) { await put("lg", "S1", d, 10); await put("lg", "S2", d, 8); await put("lg", "S3", d, 10); }
for (const d of week("2026-11-02")) { await put("lg", "S1", d, 9); await put("lg", "S2", d, 7); await put("lg", "S3", d, 10); await put("lp", "P1", d, 1, { Paid: 500 }); }

console.log("\n## 2. The box");
const R = (d, name) => d.rows.find((r) => r.name === name); let d = await SU("people.headsUp");
ok("three full weeks, Monday to Sunday", d.weeks.map((w) => w.from).join() === "2026-10-19,2026-10-26,2026-11-02" && d.weeks[2].to === "2026-11-08", d.weeks);
ok("Sue: one low week, dipping at 90%", R(d, "Sue Submitter") && R(d, "Sue Submitter").to === "Dipping" && R(d, "Sue Submitter").weeks[2].prod === 90, d.rows);
ok("Sam: two low weeks, may go to Observation, first on the list", d.rows[0].name === "Sam Submitter" && d.rows[0].to === "May go to Observation" && d.rows[0].weeks[1].prod === 80 && d.rows[0].weeks[2].prod === 70, d.rows[0]);
ok("Newt meets the mark: not there; nobody else's people", d.rows.length === 2, d.rows.map((r) => r.name));
d = await PO("people.headsUp"); ok("posting: the $ against the target", R(d, "Percy Poster") && R(d, "Percy Poster").weeks[2].prod === 50 && d.rows.length === 1, d.rows);
d = await LE("people.headsUp"); ok("AR: a trainee past the 6 weeks", R(d, "Tara Trainee") && R(d, "Tara Trainee").to === "Training" && R(d, "Tara Trainee").lvl === 3, d.rows);
d = await MO("people.headsUp"); ok("the manager sees all of them, every scope", ["Sue Submitter", "Sam Submitter", "Percy Poster", "Tara Trainee"].every((x) => R(d, x)), d.rows.map((r) => r.name));
let r = await T(() => S1("people.headsUp")); ok("a submitter does not", !r.ok && r.status === 403, r);

console.log("\n## 3. The steps");
const step = (X, name, kind, o = {}) => T(() => X("people.step", { user_id: id(name), kind, note: "Short on the target two weeks", ...o }));
r = await step(PO, "Sam Submitter", "feedback"); ok("not another team's people", !r.ok && r.status === 403, r); r = await step(S1, "Sam Submitter", "feedback"); ok("nor a submitter", !r.ok && r.status === 403, r); r = await step(SU, "Suman Sublead", "observation"); ok("nor their own", !r.ok && r.status === 403, r);
r = await step(SU, "Sam Submitter", "feedback", { note: "ok" }); ok("a message is a must", !r.ok, r); r = await step(SU, "Sam Submitter", "fly"); ok("only the known steps", !r.ok, r);
r = await step(SU, "Sam Submitter", "feedback"); const bell = await rows("SELECT text, view FROM user_notices WHERE user_id = ? AND kind = 'headsup'", id("Sam Submitter")), note = await rows("SELECT kind FROM coach_notes WHERE user_id = ?", id("Sam Submitter"));
ok("the heads up is in Sam's bell and on the coaching card", r.ok && bell.length === 1 && /Suman Sublead: Short/.test(bell[0].text) && note[0].kind === "concern", [r, bell, note]);
let s = R(await SU("people.headsUp"), "Sam Submitter"); ok("now watching for 3 working days", s.act === "" && s.by === "2026-11-17" && s.last_step.kind === "feedback", s);
for (const day of ["2026-11-12", "2026-11-13", "2026-11-16", "2026-11-17"]) await put("lg", "S2", day, 6); at += 6 * 86400000; const again = async (n) => as((await login(U(n).email, "pw")).token); let SU2 = await again("Suman Sublead");
s = R(await SU2("people.headsUp"), "Sam Submitter"); ok("watched, still short since the feedback (60%): the one-on-one", s.act === "one_to_one" && s.since.prod === 60, s);
await step(SU2, "Sam Submitter", "one_to_one"); for (const day of ["2026-11-18", "2026-11-19"]) await put("lg", "S2", day, 6); at += 2 * 86400000; SU2 = await again("Suman Sublead"); s = R(await SU2("people.headsUp"), "Sam Submitter"); ok("then Observation", s.act === "observation" && s.lvl === 3, s);
r = await step(SU2, "Sam Submitter", "observation"); ok("the stage is set, the audit samples by it", r.ok && (await rows("SELECT qa_stage FROM users WHERE id = ?", id("Sam Submitter")))[0].qa_stage === "observation", r);
for (const day of ["2026-11-20", "2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26"]) await put("lg", "S2", day, 6); at += 7 * 86400000; SU2 = await again("Suman Sublead"); s = R(await SU2("people.headsUp"), "Sam Submitter"); ok("5 working days over, still short: PIP", s.to === "May go to PIP" && s.act === "pip", s);
r = await step(SU2, "Sam Submitter", "pip"); ok("PIP asks for the steps", !r.ok && /Tick/.test(JSON.stringify(r)), r); r = await step(SU2, "Newt Submitter", "pip", { steps: true }); ok("never on probation", !r.ok && /probation/.test(JSON.stringify(r)), r);
r = await step(SU2, "Sam Submitter", "pip", { steps: true }); s = R(await SU2("people.headsUp"), "Sam Submitter"); ok("on PIP, day 1 of 14", r.ok && s.to === "On PIP" && /Day 1 of 14/.test(s.next), s);
await step(SU2, "Sam Submitter", "production"); s = R(await SU2("people.headsUp"), "Sam Submitter"); ok("back to production starts the steps again", (await rows("SELECT qa_stage FROM users WHERE id = ?", id("Sam Submitter")))[0].qa_stage === "" && (!s || s.act === "feedback"), s);

console.log("\n## 4. The weekly bell");
const run = async () => { const ps = [], a = (await rows("SELECT COUNT(*) AS n FROM user_notices WHERE kind = 'headsup' AND text LIKE 'Heads up: %'"))[0].n; await rig.worker.default.scheduled({ cron: "17 * * * *" }, { ...rig.backend.env, DEMO: false }, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps);
  return { sent: (await rows("SELECT COUNT(*) AS n FROM user_notices WHERE kind = 'headsup' AND text LIKE 'Heads up: %'"))[0].n - a }; }; at = Date.UTC(2026, 10, 30, 3); ok("not before 10:00 IST", (await run()).sent === 0); at = Date.UTC(2026, 10, 30, 6); const w1 = await run();
const lead = await rows("SELECT text FROM user_notices WHERE user_id = ? AND kind = 'headsup'", id("Lena Arlead")); ok("each team lead is told once, by name", w1.sent >= 2 && lead.length === 1 && /Tara Trainee: Training/.test(lead[0].text), [w1, lead]);
ok("once a week", (await run()).sent === 0); _log(`\n${n - bad} of ${n} passed`); process.exit(bad ? 1 : 0);
