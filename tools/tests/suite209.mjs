/* Suite 209 (2.223.0 / page 2.254.0; owner, 24 Dec 2026: "what if someone is accountable for EV & AR how their dashboard will look"): a team
   lead over AR and EV people, and an AR team lead who is the EV supervisor on a client's card. Made-up people only. */
import vm from "vm"; import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care";
const p = (emp_id, name, department, reports_to, position = "Agent", project = SUN) => P({ emp_id, name, department, reports_to, position, project, email: name.split(" ")[0].toLowerCase() + "@purview-healthcare.com" });
const feed = [
  p("M1", "Mona Manager", "AR", "", "Manager"),
  p("T1", "Tina Lead", "AR", "Mona Manager", "Team Lead"), p("A1", "Arun Agent", "AR", "Tina Lead"), p("V1", "Vic Verifier", "Eligibility Verification", "Tina Lead"),
  p("T2", "Bela Lead", "AR", "Mona Manager", "Team Lead"), p("A2", "Bina Agent", "AR", "Bela Lead"),
  p("T3", "Cara Lead", "AR", "Mona Manager", "Team Lead"), p("A3", "Cyra Agent", "AR", "Cara Lead"),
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
const TI = await firstIn("Tina Lead"), BE = await firstIn("Bela Lead"), CA = await firstIn("Cara Lead");
const day = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
await sql("UPDATE clients SET scope_json = '[\"ar\",\"ev\"]', ev_mode = 'person', ev_lead = ? WHERE id = ?", U("Bela Lead").id, sun.id);
await sql("INSERT INTO dentalev_rows (id, client_id, month, day, emp_id, verifier, user_id, patient, form_type, status, at) VALUES ('ev1',?,?,?,'V1','Vic Verifier',?,'Test Patient','Full Form','Eligible',1)", sun.id, day.slice(0, 7), day, U("Vic Verifier").id);

S("1. AR and EV people report to them");
{ const s = await TI("people.scopes"); ok("both scopes counted, their own is AR", s.own === "ar" && s.n.ar >= 1 && s.n.ev === 1 && !s.n.posting && !s.n.submission, s); }
{ const m = await TI("stack.month", { scope: "arev" }), by = Object.fromEntries(m.rows.map((r) => [r.name, r.desk])); ok("one stack, each row knows AR or EV", by["Arun Agent"] === "ar" && by["Vic Verifier"] === "ev", by); }

S("2. EV supervisor on the client card only");
{ const s = await BE("people.scopes"); ok("EV counts for them, so Live has the EV switch", s.own === "ar" && s.n.ev === 1, s); }
{ const l = await BE("live.people", { scope: "ev" }); ok("Live shows the verifier", l.rows.map((r) => r.name).join() === "Vic Verifier", l.rows); }

S("3. No EV at all");
{ const s = await CA("people.scopes"); ok("an AR team lead who is on no EV card has no EV", s.own === "ar" && s.n.ev === 0, s); }

S("4. A verifier put on the client with no work yet (owner, 31 Dec 2026: 12 of 16 people on Live)");
{ feed.push(p("V2", "Vera Verifier", "Eligibility Verification", "Mona Manager"), p("V3", "Otto Verifier", "Eligibility Verification", "Mona Manager", "Agent", "Another Project"), p("V4", "Nora Verifier", "Eligibility Verification", "Mona Manager"));
  await A("roster.syncShastra"); const id = Object.fromEntries((await rows("SELECT id, name FROM users")).map((u) => [u.name, u.id]));
  await sql("UPDATE clients SET team_off_json = ? WHERE id = ?", JSON.stringify([id["Nora Verifier"]]), sun.id);
  const names = (l) => l.map((r) => r.name).sort().join();
  const l = await BE("live.people", { scope: "ev" }); ok("Live shows them; not one of another project, nor one taken off the client", names(l.rows) === "Vera Verifier,Vic Verifier", names(l.rows));
  const all = await BE("live.people", { scope: "all" }), n = all.rows.map((r) => r.name); ok("All my people too, each once, with the AR person", ["Bina Agent", "Vera Verifier", "Vic Verifier"].every((x) => n.filter((y) => y === x).length === 1), n);
  const t = await BE("team.targets", {}); ok("Manage > Team has the same people", names(t.rows.filter((r) => r.desk === "ev")) === "Vera Verifier,Vic Verifier", names(t.rows));
  const c = await CA("live.people", { scope: "ev" }); ok("a team lead on no EV card still sees none", c.rows.length === 0, names(c.rows)); }

const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
