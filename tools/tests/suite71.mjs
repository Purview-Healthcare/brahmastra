/* Suite 71: round 3 speed fixes (QA9). The Production export gives one page a call, as Brahmastra columns does; a person's request
   takes the hourly readings only when the hourly job has missed a run; Live status counts each person's numbers in the database
   instead of reading every claim and entry of the floor; taking many billers off a client writes each one's history lines in one
   statement and reads the clients and shares once; a person's open hand-offs are found by their own indexes. A stand-in for
   Purview Shastra's roster; made-up people and claims. */
import { makeRig } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 600))); };
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const mail = (n) => n.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com";
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "09:00-18:00", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care", LAKE = "Lakeview Dental Group";
const AG = (emp_id, name, lead, project) => P({ emp_id, name, project, reports_to: lead, email: mail(name) });
const FEED = [
  P({ emp_id: "M1", name: "Mona Manager", position: "Manager", email: mail("Mona Manager") }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, reports_to: "Mona Manager", email: mail("Tina Lead") }),
  P({ emp_id: "T2", name: "Leo Lead", position: "Team Lead", project: LAKE, reports_to: "Mona Manager", email: mail("Leo Lead") }),
  AG("A4", "Dev Agent", "Leo Lead", LAKE),
];
for (let i = 1; i <= 30; i++) FEED.push(AG("B" + i, "Biller Number" + String(i).padStart(2, "0"), "Tina Lead", SUN));
const fetchMock = async (url) => {
  if (url.includes("brahmastra_roster")) return J({ ok: true, rows: FEED });
  if (url.includes("brahmastra_live")) return J({ code: "PGRST202", message: "not set up" }, 404);
  if (url.includes("brahmastra_floor") || url.includes("brahmastra_wfm")) return J({ ok: true, rows: [] });
  return new Response("nope", { status: 500 });
};
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, sha } = rig; const app = rig.app;
const DB = rig.backend.env.DB; const q = async (s, ...a) => (await DB.prepare(s).bind(...a).all()).results;
const q1 = async (s, ...a) => (await q(s, ...a))[0];
const sql = (s, ...a) => DB.prepare(s).bind(...a).run();
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users; const U = (n) => users.find((u) => u.name === n).id;
const TOK = {};
for (const f of FEED.slice(0, 4)) { await as(null)("auth.firstPassword", { user_id: U(f.name), passHash: await sha("pw-" + f.email) }); TOK[f.name] = (await login(f.email, "pw-" + f.email)).token; }
const TI = as(TOK["Tina Lead"]);
const sun = (await A("clients.list")).clients.find((c) => c.name === SUN);
const billers = users.filter((u) => /^Biller Number/.test(u.name));
const istToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const T = async (fn) => { try { return { ok: true, r: await fn() }; } catch (e) { return { ok: false, e: e.message }; } };
// every statement the server runs, with how many rows it gave back and what it was bound to
const proto = Object.getPrototypeOf(DB.prepare("SELECT 1"));
const realExec = proto._exec; let seen = null;
proto._exec = function () { const r = realExec.call(this); if (seen) seen.push({ sql: this.sql.replace(/\s+/g, " ").trim(), params: this.params, rows: (r.results || []).length }); return r; };
const watch = async (fn) => { seen = []; let out; try { await fn(); } finally { out = seen; seen = null; } return out; };
let n = 0;
const claim = async (o) => { n++; const id = "s71-" + n;
  await sql(`INSERT INTO claims (id, client_id, match_key, claim_no, patient, payer, dos, balance, priority, tier, status_class, state, assigned_to, assigned_at, last_worked_by, completed_at, handoff_status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    id, sun.id, "claim:s71-" + n, "S71-" + n, "Testpatient, S" + n, "Aetna", "2026-09-03", 100, 50, o.tier || "Medium", "denied", o.state || "assigned", o.to || null, o.at || null, o.by || null, o.done || null, o.posted ? "posted" : "", Date.now(), Date.now());
  return id; };

S("The Production export gives one page a call (QA9-07)");
{
  for (let i = 0; i < 620; i++) await claim({ state: "open" });
  const p = { client_id: sun.id, state: "workable" };
  let r; const st = await watch(async () => { r = await TI("reports.claimsProduction", p); });
  const lists = st.filter((x) => /LIMIT \? OFFSET \?$/.test(x.sql) && /FROM claims c/.test(x.sql)).length;
  ok("asked without a page: the first 500 rows and the whole total, from one read of the list", r.rows.length === 500 && r.total >= 620 && lists === 1, { rows: r.rows.length, total: r.total, lists });
  const two = await TI("reports.claimsProduction", { ...p, page: 2 });
  ok("page 2 goes on from Sr. No 501", two.rows.length === r.total - 500 && two.rows[0][0] === 501, [two.rows.length, two.rows[0] && two.rows[0][0]]);
  const all = await app.rpcAllPages("reports.claimsProduction", p);
  ok("the page's Download CSV still has every row, each once, in order", all.rows.length === r.total && all.rows.every((x, i) => x[0] === i + 1), all.rows.length);
  await sql("DELETE FROM claims WHERE id LIKE 's71-%'");
}

S("A person's request takes the hourly readings only when the hourly job missed a run (QA9-09)");
{
  rig.liveEnv.DEMO = false;
  const snapAt = async (v) => sql("INSERT INTO settings (key, value_json) VALUES ('snap_at', ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json", JSON.stringify(v));
  const took = async () => (await watch(() => TI("portfolio.overview", { today: istToday }))).some((x) => /client_snapshots/.test(x.sql) && /^INSERT/.test(x.sql));
  await snapAt(Date.now() - 70 * 60000);
  ok("the job's last reading 70 minutes ago (it starts a little late now and then): the Dashboard does not read every client's claims for it", !(await took()));
  await snapAt(Date.now() - 3 * 3600000);
  ok("three hours with none (the job missed a run): the Dashboard takes them, as before", await took());
  rig.liveEnv.DEMO = true;
  await snapAt(Date.now() - 70 * 60000);
  ok("the demo, which has no hourly job, still takes them after an hour", await took());
}

S("Live status counts each person's numbers in the database (QA9-12)");
{
  const now = Date.now(), b0 = billers[0].id, b1 = billers[1].id;
  // every biller holds five claims and has five entries today; the first one also has a claim open and two it closed
  for (const b of billers) for (let k = 0; k < 5; k++) { const id = await claim({ to: b.id, at: now - 3 * 86400000, tier: k < 2 ? "High" : "Medium" });
    await sql("INSERT INTO notes (id, claim_id, user_id, kind, created_at) VALUES (?,?,?,?,?)", "s71n-" + id, id, b.id, k === 4 ? "skip" : "work", now - k * 1000); }
  const open = await claim({ to: b0, at: now - 3600000, state: "in_progress" });
  await sql("UPDATE claims SET started_at = ? WHERE id = ?", now - 60000, open);
  for (let k = 0; k < 2; k++) await claim({ state: "closed", by: b0, done: now - 1000, posted: true });
  let h; const st = await watch(async () => { h = await TI("team.huddle", { today: istToday }); });
  const fromClaims = st.filter((x) => /FROM (claims|notes)/.test(x.sql)), most = Math.max(...fromClaims.map((x) => x.rows)), floor = h.rows.length;
  ok("no query of the claims or entries behind it gives back a row a claim or an entry: at most one a person", fromClaims.length >= 4 && most <= floor + 5, { most, people: floor, big: fromClaims.filter((x) => x.rows > floor + 5).map((x) => x.sql.slice(0, 160)) });
  const r0 = h.rows.find((r) => r.name === billers[0].name), r1 = h.rows.find((r) => r.name === billers[1].name);
  ok("a biller's numbers are as before: on the list, left over, high priority, worked, skipped, closed", r0 && r0.on_desk === 6 && r0.untouched === 5 && r0.carried === 5 && r0.left_high === 2 && r0.left_other === 3
    && r0.worked === 4 && r0.skips === 1 && r0.closed === 2, r0);
  ok("with the claim open now and when the day's first and last entries were", r0.current && /^S71-/.test(r0.current.claim_no) && r0.current.minutes === 1 && r0.first === now - 4000 && r0.last === now, r0 && [r0.current, r0.first, r0.last]);
  ok("another biller with nothing open and nothing closed", r1 && r1.on_desk === 5 && !r1.current && r1.closed === 0 && r1.worked === 4, r1);
  ok("the floor's totals add up", h.totals.on_desk === h.rows.reduce((t, r) => t + r.on_desk, 0) && h.totals.on_desk >= billers.length * 5 + 1, h.totals);
  void b1;
}

S("Taking many billers off a client at once (QA9-14)");
{
  const team = (await TI("clients.list")).clients.find((c) => c.id === sun.id).team.map((t) => t.id || t);
  const held = await q1("SELECT COUNT(*) AS n FROM claims WHERE client_id = ? AND assigned_to IN (SELECT value FROM json_each(?)) AND state IN ('assigned','in_progress')", sun.id, JSON.stringify(team));
  const st = await watch(() => TI("clients.saveTeam", { client_id: sun.id, base: team, team: [] }));
  const lines = await q1("SELECT COUNT(*) AS n FROM claim_events WHERE kind = 'unassigned' AND claim_id LIKE 's71-%'");
  const events = st.filter((x) => /INTO claim_events/.test(x.sql)).length, reads = st.filter((x) => /FROM client_access/.test(x.sql) || /^SELECT \* FROM users WHERE id = \?$/.test(x.sql)).length;
  ok(team.length + " billers taken off: every claim they held went back to the pool, each with its history line", held.n >= 150 && lines.n === held.n && (await q1("SELECT COUNT(*) AS n FROM claims WHERE id LIKE 's71-%' AND state = 'open' AND assigned_to IS NULL")).n >= held.n, { held: held.n, lines: lines.n });
  ok("the history lines: one statement a person, not one a claim", events <= team.length, { events, claims: held.n, people: team.length });
  ok("the shares and the people read once, not once a person", reads <= 3, reads);
  ok("the whole save is a few statements a person (was over 5,000 for 59 billers with 80 claims each)", st.length < team.length * 8, { statements: st.length, people: team.length });
  const bell = await as(TOK["Mona Manager"])("notify.list", {});
  void bell;
  const told = await q("SELECT user_id FROM user_notices WHERE user_id IN (SELECT value FROM json_each(?)) AND text LIKE '%took you off%'", JSON.stringify(team));
  ok("each of them is told in the bell", new Set(told.map((x) => x.user_id)).size === team.length, told.length);
}

S("A person's open hand-offs are found by their own indexes (QA9-08)");
{
  const st = await watch(async () => { await TI("handoffs.count", {}); await TI("notify.list", { today: istToday }); });
  const mine = st.filter((x) => /FROM handoffs/.test(x.sql) && /lead_id = \?/.test(x.sql));
  const plans = [];
  for (const x of mine) plans.push({ sql: x.sql.slice(0, 120), plan: (await q("EXPLAIN QUERY PLAN " + x.sql, ...x.params)).map((r) => r.detail).join(" | ") });
  const viaStatus = plans.filter((p) => /USING INDEX idx_handoffs_status/.test(p.plan) || /SCAN handoffs(?! USING)/.test(p.plan));
  ok("the bell's hand-off questions read the person's own hand-offs, never every open one", mine.length >= 3 && viaStatus.length === 0 && plans.every((p) => /idx_handoffs_(lead|backup|assigned)/.test(p.plan)), viaStatus.length ? viaStatus : plans);
}

proto._exec = realExec;
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
for (const f of failed) console.log("FAILED: [" + f.section + "] " + f.name);
process.exit(failed.length ? 1 : 0);
