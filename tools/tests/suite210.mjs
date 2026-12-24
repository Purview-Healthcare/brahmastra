/* Suite 210 (2.225.0 / page 2.258.0; owner, 24 Dec 2026: "fix all" the client box gaps): the client box on Live for EV, Payment posting
   and Submission and on Manage › Team, and on top of the cards on Claims, Escalation tracker and TFL / AFL. Made-up people only. */
import vm from "vm"; import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care";
const p = (emp_id, name, department, reports_to, position = "Agent", project = SUN) => P({ emp_id, name, department, reports_to, position, project, email: name.split(" ")[0].toLowerCase() + "@purview-healthcare.com" });
const LAKE = "Lakeview Dental Group";
const both = (o) => ({ ...o, also_on_projects: LAKE });   // the leads work both clients
const feed = [
  p("M1", "Mona Manager", "AR", "", "Manager"),
  both(p("S0", "Sela Lead", "Submission", "Mona Manager", "Team Lead")), p("S1", "Sam Sender", "Submission", "Sela Lead"), p("S2", "Suri Sender", "Submission", "Sela Lead", "Agent", LAKE),
  both(p("P0", "Pia Lead", "Posting", "Mona Manager", "Team Lead")), p("P1", "Pat Poster", "Posting", "Pia Lead"), p("P2", "Pim Poster", "Posting", "Pia Lead", "Agent", LAKE),
  both(p("E0", "Evan Lead", "Eligibility Verification", "Mona Manager", "Team Lead")), p("V1", "Vic Verifier", "Eligibility Verification", "Evan Lead"), p("V2", "Vera Verifier", "Eligibility Verification", "Evan Lead", "Agent", LAKE),
];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const fetchMock = async (url) => { if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed }); return J({ ok: false, error: "not here" }, 404); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, tryOp, sha, app } = rig; const T = (fn) => tryOp(fn);
const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
const row1 = async (q, ...a) => (await rows(q, ...a))[0];
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users; const U = (n) => { const u = users.find((x) => x.name === n); if (!u) throw new Error("no user " + n); return u; };
const firstIn = async (name) => { const u = U(name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); return as((await login(u.email, "pw-" + u.email)).token); };
const sun = (await A("clients.list")).clients.find((c) => c.name === SUN);
const lake = (await A("clients.list")).clients.find((c) => c.name === LAKE);
const SE = await firstIn("Sela Lead"), PI = await firstIn("Pia Lead"), EV = await firstIn("Evan Lead");
const day = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), names = (l) => l.rows.map((r) => r.name).sort().join();
let hn = 0; const hand = (dept, client, who, late) => sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, assigned_to, created_at, due_at) VALUES (?,?,?,?,'assigned',?,?,?)", "h" + ++hn, "c" + hn, client.id, dept, U(who).id, Date.now() - 1000, Date.now() + (late ? -1 : 1) * 3600000);
await hand("submission", sun, "Sam Sender"); await hand("submission", sun, "Sam Sender", true); await hand("submission", lake, "Suri Sender");
await hand("posting", sun, "Pat Poster"); await hand("posting", lake, "Pim Poster", true);
const evRow = (id, c, emp, who) => sql("INSERT INTO dentalev_rows (id, client_id, month, day, emp_id, verifier, user_id, patient, form_type, status, at) VALUES (?,?,?,?,?,?,?,'Test Patient','Full Form','Eligible',1)", id, c.id, day.slice(0, 7), day, emp, who, U(who).id);
await evRow("ev1", sun, "V1", "Vic Verifier"); await evRow("ev2", lake, "V1", "Vic Verifier"); await evRow("ev3", lake, "V2", "Vera Verifier");

S("1. Live, Submission");
{ const l = await SE("live.people", { scope: "submission" }); ok("all clients: both people, 3 open claims", names(l) === "Sam Sender,Suri Sender" && l.totals.open_now === 3 && l.rows[0].done_here === null, l.totals); }
{ const l = await SE("live.people", { scope: "submission", client_id: sun.id }); ok("one client: its person, its open claims, the cards follow", names(l) === "Sam Sender" && l.totals.people === 1 && l.totals.open_now === 2 && l.totals.past_now === 1, l); }

S("2. Live, Payment posting");
{ const l = await PI("pteam.live", {}); ok("all clients: both posters", names(l) === "Pat Poster,Pim Poster" && l.totals.open_now === 2, l.totals); }
{ const l = await PI("pteam.live", { client_id: lake.id }); ok("one client: its poster, open and late, dollars of that client", names(l) === "Pim Poster" && l.totals.people === 1 && l.totals.open_now === 1 && l.totals.past_now === 1 && l.totals.posted_today === 0 && l.rows[0].posted_here === 0, l); }

S("3. Live, Eligibility Verification");
{ const l = await EV("live.people", { scope: "ev" }), v = l.rows.find((r) => r.name === "Vic Verifier"); ok("all clients: Vic did 2", names(l) === "Vera Verifier,Vic Verifier" && v.done === 2, l.rows); }
{ const l = await EV("live.people", { scope: "ev", client_id: sun.id }), v = l.rows[0]; ok("one client: Vic, 1 there of the day's 2", names(l) === "Vic Verifier" && v.done === 2 && v.done_here === 1, l.rows); }
{ const l = await EV("live.people", { scope: "ev", client_id: lake.id }); ok("someone who only worked there is on it too", names(l) === "Vera Verifier,Vic Verifier", l.rows); }

S("4. Everyone, and clients that are not theirs");
{ const l = await A("live.people", { scope: "all", client_id: sun.id }), n = l.rows.map((r) => r.name); ok("all my people on one client", ["Sam Sender", "Pat Poster", "Vic Verifier"].every((x) => n.includes(x)) && !n.includes("Suri Sender") && !n.includes("Pim Poster"), n); }
{ for (const [who, op, x] of [["Submission lead", SE, "live.people"], ["posting lead", PI, "pteam.live"]]) { const r = await T(() => op(x, { client_id: "nope" })); ok(who + ": a client that is not theirs is refused", !r.ok, r); } }

S("5. Manage › Team targets");
{ const t = await SE("team.targets", { day }), by = Object.fromEntries(t.rows.map((r) => [r.name, r.clients])); ok("each person comes with their clients", by["Sam Sender"].includes(sun.id) && !by["Sam Sender"].includes(lake.id) && !(by["Suri Sender"] || []).includes(sun.id), by); }

S("6. The page");
{ const J2 = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), part = (a, b) => J2.slice(J2.indexOf(a), J2.indexOf(b, J2.indexOf(a)));
  const before = (src, a, b) => src.indexOf(a) > 0 && src.indexOf(a) < src.indexOf(b);
  ok("Claims: the client box is above the cards", before(part("function ClaimsView(", "\nfunction "), "<ClientPicker", "<ClaimCards"));
  const esc = part("function EscalationTrackerView(", "\nfunction "); ok("Escalation tracker: above the cards", before(esc, "<ClientPicker", "<Kpi"));
  const tfl = J2.slice(J2.indexOf("<h1>Insurance TFL / AFL</h1>")); ok("TFL / AFL: above the cards", before(tfl, "<ClientPicker", "<Kpi"));
  for (const fn of ["LivePeople", "PostFloorNow", "TeamTargets"]) ok(fn + ": has a client box above the cards", before(part("function " + fn + "(", "\nfunction "), "<ClientPicker", "<Kpi"));
  ok("Client 360: no old EV words", !/does not do EV/.test(J2)); }

const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
