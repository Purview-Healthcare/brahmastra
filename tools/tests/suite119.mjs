/* Suite 119 (owner, 15 Dec 2026, server 2.152.0 / page 2.166.0): Live shows each person's TOF, idle and break today, from
   Purview Shastra's floor feed (team.huddle rows[].floor). Idle only where Shastra Guard is on. Made-up people only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 500))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care", TODAY = "2026-12-15";
const feed = [
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, email: "tina@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: SUN, reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "A2", name: "Bela Agent", project: SUN, reports_to: "Tina Lead", email: "bela@purview-healthcare.com" }),
  P({ emp_id: "A4", name: "Dev Agent", project: SUN, reports_to: "Tina Lead", email: "dev@purview-healthcare.com" })];
const FLOOR = [
  { emp_id: "A1", email: "", date: TODAY, status: "present", open: true, tof_min: 300, logged_min: 375, break_min: 75, guard: true, idle_min: 32, locked_min: 0 },
  { emp_id: "A2", email: "", date: TODAY, status: "present", open: true, tof_min: 200, logged_min: 230, break_min: 30, guard: false, idle_min: 99, locked_min: 0 },
  { emp_id: "A1", email: "", date: "2026-12-14", status: "present", open: false, tof_min: 480, logged_min: 540, break_min: 60, guard: true, idle_min: 5, locked_min: 0 }];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const fetchMock = async (url, init) => {
  const body = init && init.body ? JSON.parse(init.body) : {};
  if (url.includes("brahmastra_floor")) return J({ ok: true, rows: FLOOR.filter((x) => x.date >= body.p_from && x.date <= body.p_to) });
  if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed });
  if (url.includes("brahmastra_holidays")) return J({ ok: true, today: TODAY, holidays: [] });
  return J({ ok: false, error: "not here" }, 404);
};
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|Day summary|5 PM)/.test(String(a[0]))) return; _log(...a); };
// noon IST on 15 Dec 2026, a Tuesday
const rig = await makeRig({ clockAt: Date.parse("2026-12-15T06:30:00Z"), envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, sha } = rig;
const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
await rig.app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users; const U = (n) => users.find((x) => x.name === n);
const firstIn = async (name) => { const u = U(name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); return as((await login(u.email, "pw-" + u.email)).token); };
const TI = await firstIn("Tina Lead");
const sun = (await A("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
await TI("clients.saveTeam", { client_id: sun.id, team: [U("Arun Agent").id, U("Bela Agent").id, U("Dev Agent").id] });

S("team.huddle: each person's floor today");
const h = await TI("team.huddle", { today: TODAY });
const r = (n) => h.rows.find((x) => x.name === n);
ok("the feed answered", h.floor_state === "ok", h.floor_state);
ok("Arun: TOF 300, idle 32, break 75 (today's, not yesterday's)", r("Arun Agent") && r("Arun Agent").floor && r("Arun Agent").floor.tof === 300 && r("Arun Agent").floor.idle === 32 && r("Arun Agent").floor.brk === 75, r("Arun Agent") && r("Arun Agent").floor);
ok("Bela: no Shastra Guard, so no idle; TOF and break shown", r("Bela Agent") && r("Bela Agent").floor && r("Bela Agent").floor.idle === null && r("Bela Agent").floor.tof === 200 && r("Bela Agent").floor.brk === 30, r("Bela Agent") && r("Bela Agent").floor);
ok("Dev: nothing in Shastra today, so no floor", r("Dev Agent") && r("Dev Agent").floor === null, r("Dev Agent") && r("Dev Agent").floor);
ok("the minutes since the last entry (idle_min) are kept apart", r("Arun Agent") && "idle_min" in r("Arun Agent"));

S("The page and the rules");
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
const rules = fs.readFileSync(path.join(REPO, "docs/rules/02-dashboard-and-sla.md"), "utf8");
ok("Live's table has TOF, Idle and Break after Shastra", /Shastra<\/th><th className="num"[^>]*>TOF<\/th><th className="num"[^>]*>Idle<\/th><th className="num"[^>]*>Break<\/th><th>Now<\/th>/.test(src) && /className="num live-tof"/.test(src) && /className="num live-brk"/.test(src));
ok("the rules say it", /TOF, idle and break/.test(rules));

const fails = results.filter((x) => !x.pass);
_log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { _log("FAILED:"); fails.forEach((f) => _log(" - [" + f.section + "] " + f.name)); process.exit(1); }
process.exit(0);
