/* Suite 114 (owner, 14 Dec 2026, 2.148.0 / page 2.162.0): one team page and compare. The Stack report is the team tab (Team status
   only for those who cannot open it; its suggestions and roster checks on Live status); breaks and idle count together toward the
   60-minute limit; PKT % typed. Inventory status compares with last week, last month or a date from the daily snapshots. Compare
   people: each person this period against the one before, every measure, with a read and a next step; a biller sees only
   themselves. Made-up people and claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const part = async (name, fn) => { S(name); try { await fn(); } catch (e) { ok(name.split(":")[0] + ": the section ran to its end", false, String((e && e.stack) || e).slice(0, 700)); } finally { setNow(null); } };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care", LAKE = "Lakeview Dental Group";
const feed = [
  P({ emp_id: "M1", name: "Mona Manager", position: "Manager", project: SUN, also_on_projects: LAKE, email: "mona@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, reports_to: "Mona Manager", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "T2", name: "Lara Lead", position: "Team Lead", project: LAKE, reports_to: "Mona Manager", email: "lara@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: SUN, reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "A2", name: "Bela Agent", project: SUN, reports_to: "Tina Lead", email: "bela@purview-healthcare.com" }),
  P({ emp_id: "A4", name: "Dev Agent", project: SUN, reports_to: "Tina Lead", email: "dev@purview-healthcare.com" }),
  P({ emp_id: "A3", name: "Cyra Agent", project: LAKE, reports_to: "Lara Lead", email: "cyra@purview-healthcare.com" }),
  P({ emp_id: "A5", name: "Eli Agent", project: LAKE, reports_to: "Lara Lead", email: "eli@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Pia Poster", department: "Posting", project: SUN, reports_to: "Pat Postlead", email: "pia@purview-healthcare.com" }),
  P({ emp_id: "D2", name: "Otto Poster", department: "Posting", project: SUN, reports_to: "Pat Postlead", email: "otto@purview-healthcare.com" }),
  P({ emp_id: "D3", name: "Pat Postlead", position: "Team Lead", department: "Posting", project: SUN, reports_to: "Mona Manager", email: "pat@purview-healthcare.com" }),
  P({ emp_id: "D4", name: "Quin Submit", department: "Submission", project: SUN, reports_to: "Mona Manager", email: "quin@purview-healthcare.com" }),
  P({ emp_id: "D5", name: "Rex Reject", department: "Submission", project: SUN, reports_to: "Mona Manager", email: "rex@purview-healthcare.com" }),
  P({ emp_id: "D6", name: "Lex Lakepost", department: "Posting", project: LAKE, reports_to: "Mona Manager", email: "lex@purview-healthcare.com" }),
  P({ emp_id: "D7", name: "Sam Submitlake", department: "Submission", project: LAKE, reports_to: "Mona Manager", email: "sam@purview-healthcare.com" }),
];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const HOLS = [];
// Purview Shastra's floor feed: Arun (A1) Dec 1 45m break + 25m idle (70: over), Dec 2 50m + 5m (55: under), Dec 3 40m + 0 (40)
const FLOOR = [["2026-12-01", 45, 25], ["2026-12-02", 50, 5], ["2026-12-03", 40, 0]].map(([date, b, i]) => ({ emp_id: "A1", email: "", date, status: "present", open: false, tof_min: 470, logged_min: 470 + b, break_min: b, guard: true, idle_min: i, locked_min: 0 }));
const fetchMock = async (url, init) => {
  const body = init && init.body ? JSON.parse(init.body) : {};
  if (url.includes("brahmastra_floor")) return J({ ok: true, rows: FLOOR.filter((x) => x.date >= body.p_from && x.date <= body.p_to) });
  if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed });
  if (url.includes("brahmastra_holidays")) return J({ ok: true, today: "2026-11-08", holidays: HOLS.map((d) => ({ date: d, name: "Holiday " + d })) });
  if (url.includes("brahmastra_wfm") || url.includes("brahmastra_live") || url.includes("brahmastra_floor")) return J({ ok: false, error: "not here" }, 404);
  return new Response("nope", { status: 500 });
};
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, tryOp, sha } = rig; const T = (fn) => tryOp(fn);
const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
const row1 = async (q, ...a) => (await rows(q, ...a))[0];
await rig.app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users; const U = (n) => { const u = users.find((x) => x.name === n); if (!u) throw new Error("no user " + n); return u; };
await sql("UPDATE sessions SET expires_at = expires_at + ?", 400 * 86400000);
const firstIn = async (name) => { const u = U(name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); const tok = (await login(u.email, "pw-" + u.email)).token;
  await sql("UPDATE sessions SET expires_at = expires_at + ? WHERE token = ?", 400 * 86400000, await sha("session:" + tok)); return as(tok); };
const clients = (await A("clients.list")).clients; const sun = clients.find((c) => /Sunrise/.test(c.name)), lake = clients.find((c) => /Lakeview/.test(c.name));
// the clock: IST wall time; every read ticks 1 ms so two steps never share a millisecond (as on a real server)
const IST = (y, mo, d, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h, mi) - 330 * 60000;
const real = Date.now; let tick = 0;
const setNow = (ms) => { if (ms == null) { Date.now = real; return; } tick = ms; Date.now = () => tick++; };
const nowIso = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const call = (Pf, op, p = {}) => Pf(op, { today: nowIso(), ...p });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const [dept, lead, backup] of [["posting", "Pia Poster", "Otto Poster"], ["submission", "Quin Submit", null], ["rejection", "Rex Reject", null]]) {
  const r = await T(() => A("clients.saveResponsibility", { client_id: sun.id, dept, mode: "person", lead: U(lead).id, backup: backup ? U(backup).id : null })); if (!r.ok) console.log("responsibility", dept, r.e);
}
const AR = await firstIn("Arun Agent"), BE = await firstIn("Bela Agent"), CY = await firstIn("Cyra Agent"), TI = await firstIn("Tina Lead");
const app = rig.app;
setNow(IST(2026, 12, 15, 10, 0));
const TODAY = "2026-12-15";

await part("Stack report: breaks + idle count together", async () => {
  const st = await TI("stack.month", { month: "2026-12" });
  const r = st.rows.find((x) => x.name === "Arun Agent");
  ok("Shastra's floor feed is read for Arun", r && r.shastra === "ok", r && r.shastra);
  {
    ok("Dec 1 (45m break + 25m idle = 70m) is a day over; Dec 2 (55m) is not", r.brk === 1 && r.brk_days[0][0] === "2026-12-01" && r.brk_days[0][1] === 70 && r.brk_days[0][2] === 45 && r.brk_days[0][3] === 25, r.brk_days);
    ok("a day on average: break and idle shown apart", Math.round(r.brk_avg) === 55 && Math.round(r.brk_break_avg) === 45 && Math.round(r.brk_idle_avg) === 10, [r.brk_avg, r.brk_break_avg, r.brk_idle_avg]);
  }
  const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
  ok("the rule: break + idle over the limit is a day over", /if \(bk \+ idl > STACK_BREAK_LIMIT_MIN\) brkDays\.push\(\[d, bk \+ idl, bk, idl\]\)/.test(W));
});

// owner, 16 Dec 2026 (2.166.0 / page 2.180.0): the compare is on People - Stack Rank (stack.compare), not a tab of its own
await part("Stack report › Compare with", async () => {
  setNow(IST(2026, 12, 15, 10, 0));   // "after today" is checked against Dec 15 (part() puts the real clock back after each section)
  const c = await TI("stack.compare", { a: { from: "2026-12-01", to: "2026-12-03" }, b: { from: "2026-11-01", to: "2026-11-03" } });
  const ra = c.a.rows.find((x) => x.name === "Arun Agent"), rb = c.b.rows.find((x) => x.name === "Arun Agent");
  ok("two date ranges: each side worked out for its own days", c.a.kind === "dates" && c.b.kind === "dates" && ra && rb && ra.brk === 1 && rb.brk === 0, [ra && ra.brk, rb && rb.brk]);
  ok("only the figures the compare needs: stack, total, %, rank", ra && ra.s && ra.s.stack != null && ra.s.total != null && ra.rank >= 1 && ra.brk_days === undefined);
  const span = (await TI("stack.month", { month: "2026-12" })).rows.map((x) => x.id).sort().join();
  ok("only the viewer's span, as on the report (not Lara's team)", c.a.rows.map((x) => x.id).sort().join() === span && !c.a.rows.some((x) => /Cyra|Eli/.test(x.name)), c.a.rows.map((x) => x.name));
  ok("a team lead gets no team lead rows", c.a.tls.length === 0 && c.manager === false);
  const one = await TI("stack.compare", { a: { from: "2026-12-02", to: "2026-12-03" }, b: { from: "2026-12-01", to: "2026-12-01" } });
  ok("the dates decide the days: Dec 2-3 has no day over, Dec 1 has one", one.a.rows.find((x) => x.name === "Arun Agent").brk === 0 && one.b.rows.find((x) => x.name === "Arun Agent").brk === 1);
  const m = await TI("stack.compare", { a: { month: "2026-12" }, b: { month: "2026-11" } });
  const st = await TI("stack.month", { month: "2026-12" });
  ok("a month side is the report as it stands (same stack and rank)", m.a.kind === "month" && m.a.label === "December 2026" && m.b.label === "November 2026"
    && st.rows.every((r) => { const x = m.a.rows.find((y) => y.id === r.id); return x && x.s.stack === r.s.stack && x.rank === r.rank; }));
  const bad = async (a, b) => (await T(() => TI("stack.compare", { a, b }))).ok === false;
  ok("refused: dates the wrong way round, after today, more than 92 days, a month not started", await bad({ from: "2026-12-03", to: "2026-12-01" }, { month: "2026-11" })
    && await bad({ from: "2026-12-01", to: "2026-12-20" }, { month: "2026-11" }) && await bad({ from: "2026-08-01", to: "2026-12-01" }, { month: "2026-11" }) && await bad({ month: "2027-01" }, { month: "2026-11" }));
  ok("a biller cannot open it", (await T(() => AR("stack.compare", { a: { month: "2026-12" }, b: { month: "2026-11" } }))).ok === false);
});

await part("Inventory status › Compare", async () => {
  const sun2 = sun.id;
  await sql("DELETE FROM client_snapshots WHERE client_id = ?", sun2);
  await sql("INSERT INTO client_snapshots (client_id, day, ar_balance, ar_claims, over90_balance, over90_claims, over120_balance, unassigned, unassigned_balance, at) VALUES (?, '2026-12-15', 180000, 302, 87480, 140, 0, 228, 112000, ?)", sun2, Date.now());
  await sql("INSERT INTO client_snapshots (client_id, day, ar_balance, ar_claims, over90_balance, over90_claims, over120_balance, unassigned, unassigned_balance, at) VALUES (?, '2026-12-07', 196000, 331, 100352, 160, 0, 190, 98000, ?)", sun2, Date.now());
  await sql("INSERT INTO client_snapshots (client_id, day, ar_balance, ar_claims, over90_balance, over90_claims, over120_balance, at) VALUES (?, '2026-11-30', 210000, 350, 110000, 170, 0, ?)", sun2, Date.now());
  const w = await TI("inventory.compare", { mode: "week", client_id: sun2, today: TODAY });
  const r = w.rows[0];
  ok("week: today against 7 days ago (Dec 8 reads the Dec 7 snapshot, up to 3 days before)", w.a === TODAY && w.b === "2026-12-08" && r.a.ar === 180000 && r.b.ar === 196000 && r.b.day === "2026-12-07", [w.a, w.b, r.a && r.a.ar, r.b && r.b.ar]);
  ok("unassigned now and before", r.a.unassigned === 228 && r.b.unassigned === 190);
  const m = await TI("inventory.compare", { mode: "month", client_id: sun2, today: TODAY });
  ok("month: today against the last month end (Nov 30)", m.b === "2026-11-30" && m.rows[0].b.ar === 210000 && m.rows[0].b.unassigned == null, [m.b, m.rows[0].b]);
  ok("a trend: the last 8 week ends (Sundays) then today", w.trend.length >= 8 && w.trend[w.trend.length - 1].day === TODAY, w.trend.map((x) => x.day));
  const dd = await TI("inventory.compare", { mode: "dates", a: "2026-12-07", b: "2026-12-15", client_id: sun2, today: TODAY });
  ok("two dates, in either order", dd.a === TODAY && dd.b === "2026-12-07");
  ok("added and closed in the period are counted", typeof r.fa.added === "number" && typeof r.fa.closed === "number");
  const bil = await T(() => AR("inventory.compare", { mode: "week" }));
  ok("a biller cannot read it (team leads and up)", !bil.ok, bil);
});

await part("Compare people", async () => {
  const a = ["2026-12-14", "2026-12-15"], b = ["2026-12-07", "2026-12-08"];
  const c = await TI("people.compare", { scope: "ar", a_from: a[0], a_to: a[1], b_from: b[0], b_to: b[1] });
  ok("every person in the team lead's team, both periods, with a read", c.rows.length >= 3 && c.rows.every((r) => "read" in r && "next" in r), c.rows.map((r) => r.name));
  const ar = c.rows.find((r) => r.name === "Arun Agent");
  ok("each period has claims worked, attainment, quality, errors, breaks + idle, late logins", ar && ar.a && ["worked", "attain", "late", "sent_back"].every((k) => k in ar.a), ar && ar.a);
  const own = await AR("people.compare", { scope: "ar", a_from: a[0], a_to: a[1], b_from: b[0], b_to: b[1] });
  ok("a biller sees only themselves", own.mine && own.rows.length === 1 && own.rows[0].name === "Arun Agent", own.rows.map((r) => r.name));
  const desk = await TI("people.compare", { scope: "posting", a_from: a[0], a_to: a[1], b_from: b[0], b_to: b[1] });
  ok("a desk scope: done, within TAT, sent back to AR", Array.isArray(desk.rows) && desk.rows.every((r) => !r.a || ("done" in r.a && "tat" in r.a && "sent_back" in r.a)));
  const badp = await T(() => TI("people.compare", { scope: "ar", a_from: "2026-12-15", a_to: "2026-12-01", b_from: b[0], b_to: b[1] }));
  ok("periods must be in order", !badp.ok, badp);
});

S("The page and the rules");
{
  const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
  const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
  ok("the Dashboard: Stack report first; Team status only for those who cannot open it", /const DASH_TABS = \[\["stack", "Stack report"\], \["team", "Team status"\]/.test(src) && /k === "team" \? !canStack\(me\)/.test(src));
  ok("Live status shows Team status's suggestions and roster checks", /\{canStack\(me\) && <TeamStatusTab ctx=\{ctx\} me=\{me\} go=\{go\} extras \/>\}/.test(src));
  ok("Stack: Breaks + idle column and the days-over box; PKT %", /Breaks \+ idle<small>a day: break \+ idle<\/small>/.test(src) && /label="Breaks \+ idle over 60 min"/.test(src) && />PKT %<\/th>/.test(src));
  // page 2.166.0 (owner): the team leads' compares moved to Reports › Compare (suite118); the Dashboard hub keeps its own
  ok("Inventory compare on Inventory status (the Dashboard hub and Live › Inventory)", /\{!props\.noCompare && <InventoryCompare clientId=\{clientId\} \/>\}/.test(src) && /<InventoryStatusTab \{\.\.\.props\} \/> :/.test(src) && /"Week vs last week"/.test(src));
  ok("Compare people on Submission's Team · compare and on a biller's My day; the team leads' compare is on the Stack report", /<PeopleCompare me=\{me\} own=\{me\.role === "user"\} scopeFixed="submission" startOn \/>/.test(src) && /<PeopleCompare me=\{me\} own scopeFixed="ar" \/>/.test(src) && /<StackCompare a=\{spec\.a\} b=\{spec\.b\}/.test(src));
  ok("the rules say it", /One team page/.test(rules) && /Breaks \+ idle/.test(rules) && /Compare people/.test(rules) && /Inventory status › Compare/.test(rules) && /Compare with/.test(rules));
}

setNow(null);
const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
