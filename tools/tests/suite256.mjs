/* Suite 256 (server 2.277.0; owner, 30 Dec 2026: "when some is removed then all the claims in his account will be moved to the currecnt
   accountable person's account", "this is for all the scopes"). Made-up people only. */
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
  both(p("S0", "Sela Lead", "Submission", "Mona Manager", "Team Lead")), p("S1", "Sam Sender", "Submission", "Sela Lead"), p("S2", "Suri Sender", "Submission", "Sela Lead"),
  both(p("S9", "Sona Newlead", "Submission", "Mona Manager", "Team Lead")), p("A0", "Arun Lead", "AR", "Mona Manager", "Team Lead"), p("A9", "Asha Newlead", "AR", "Mona Manager", "Team Lead"),
  both(p("P9", "Priya Newlead", "Posting", "Mona Manager", "Team Lead")), both(p("E9", "Esha Newlead", "Eligibility Verification", "Mona Manager", "Team Lead")),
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
const SE = await firstIn("Sela Lead"), H = 3600000, OPEN = "status IN ('pending','assigned','client')";
const cron = async () => { const ps = []; await rig.worker.default.scheduled({ cron: "* * * * *" }, { ...rig.backend.env, DEMO: "" }, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); };
const set = (dept, lead, backup) => A("clients.saveResponsibility", { client_id: sun.id, dept, mode: "person", lead: U(lead).id, backup: backup ? U(backup).id : "" });
const cs = await rows("SELECT id FROM claims WHERE client_id = ? LIMIT 60", sun.id); let k = 0;
const hand = async (dept, o = {}) => { const id = "h" + ++k; await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, assigned_to, lead_id, backup_id, created_at, created_by_name, saag_action, due_at, biller_id) VALUES (?,?,?,?,?,?,?,?,?,'Bea Biller',?,?,?)",
  id, cs[k % cs.length].id, o.client || sun.id, dept, o.st || (o.who ? "assigned" : "pending"), o.who ? U(o.who).id : null, o.lead ? U(o.lead).id : null, o.bk ? U(o.bk).id : null, Date.now() - 50 * H, "Need to Resubmit", Date.now() + k * H, U("Mona Manager").id); return id; };
const H1 = (id) => row1("SELECT h.*, a.name AS an, l.name AS ln, b.name AS bn FROM handoffs h LEFT JOIN users a ON a.id = h.assigned_to LEFT JOIN users l ON l.id = h.lead_id LEFT JOIN users b ON b.id = h.backup_id WHERE h.id = ?", id);
const with_ = async (n, c = sun.id) => (await row1(`SELECT COUNT(*) AS n FROM handoffs WHERE ${OPEN} AND client_id = ? AND ? IN (COALESCE(lead_id,''), COALESCE(backup_id,''), COALESCE(assigned_to,''))`, c, U(n).id)).n;
await sql("DELETE FROM handoffs"); await sql("DELETE FROM attendance");
await sql("UPDATE clients SET rejection_mode = '', rejection_lead = NULL, resp_team_json = ? WHERE id = ?", JSON.stringify({ submission: [U("Sam Sender").id], posting: [U("Pat Poster").id], rejection: [] }), sun.id);
await set("submission", "Sela Lead"); await set("subcheck", "Sela Lead"); await set("posting", "Pia Lead"); await set("ev", "Evan Lead").catch((e) => console.log(String(e.message)));

S("1. Submission: the accountable person is changed");
const a1 = await hand("submission", { who: "Sela Lead", lead: "Sela Lead" }), a2 = await hand("submission", { who: "Sam Sender", lead: "Sela Lead" }), a3 = await hand("subcheck", { who: "Sela Lead", lead: "Sela Lead" }),
  a4 = await hand("rejection", { who: "Sela Lead", lead: "Sela Lead" }), a5 = await hand("submission", { who: "Sela Lead", lead: "Sela Lead", st: "client" }), a6 = await hand("submission", { who: "Sela Lead", lead: "Sela Lead", client: lake.id }),
  a7 = await hand("submission", { who: "Sela Lead", lead: "Sela Lead", st: "complete" }), a8 = await hand("posting", { who: "Pat Poster", lead: "Pia Lead" });
let L = await SE("handoffs.list", { dept: "submission", client_id: sun.id, view: "openall" }); ok("before: she has them on her page", L.stats.openall_n === 5, L.stats);
await set("submission", "Sona Newlead");
for (const [n, id] of [["given to her", a1], ["the recheck", a3], ["the rejection", a4]]) { const h = await H1(id); ok(`${n}: now the new person's`, h.an === "Sona Newlead" && h.ln === "Sona Newlead" && h.status === "assigned", [h.an, h.ln, h.status]); }
let h = await H1(a5); ok("waiting on the client: moved, still waiting", h.an === "Sona Newlead" && h.status === "client", [h.an, h.status]);
h = await H1(a2); ok("a submitter keeps theirs, under the new person", h.an === "Sam Sender" && h.ln === "Sona Newlead", [h.an, h.ln]);
ok("nothing open of this client is hers", (await with_("Sela Lead")) === 0, await with_("Sela Lead"));
ok("her other client, the closed one and Posting stay", (await H1(a6)).an === "Sela Lead" && (await H1(a7)).an === "Sela Lead" && (await H1(a8)).an === "Pat Poster");
ok("rechecks still to come go to the new person", (await row1("SELECT submission_check_person AS x FROM clients WHERE id = ?", sun.id)).x === U("Sona Newlead").id);
L = await SE("handoffs.list", { dept: "submission", client_id: sun.id, view: "openall" }); ok("the client is off her Submission page, though it is in her Shastra projects", L.stats.openall_n === 0 || L.stats.openall_n == null, L.stats);
L = await SE("handoffs.list", { dept: "submission", client_id: lake.id, view: "openall" }); ok("her other client is still there", L.stats.openall_n === 1, L.stats);
const D = await SE("handoffs.dashboard", { dept: "submission", client_id: sun.id }); ok("and off her numbers", !JSON.stringify(D).includes('"open_now":5'), D.totals || Object.keys(D));
ok("the new person is told how many", !!(await row1("SELECT 1 AS x FROM user_notices WHERE user_id = ? AND text LIKE '4 open Submission claims%Sela Lead%'", U("Sona Newlead").id)), await rows("SELECT text FROM user_notices WHERE user_id = ?", U("Sona Newlead").id));
ok("the claim's history says it", !!(await row1("SELECT 1 AS x FROM claim_events WHERE user_name = 'Brahmastra' AND kind = 'handoff_assigned' AND text = 'Sona Newlead'")));

S("2. A backup, someone who stays on the card, and coming back");
await set("submission", "Sona Newlead", "Sela Lead"); const b1 = await hand("submission", { who: "Sela Lead", lead: "Sona Newlead", bk: "Sela Lead" });
L = await SE("handoffs.list", { dept: "submission", client_id: sun.id, view: "openall" }); ok("back on the card: the client is on her page again", L.stats.openall_n === 6, L.stats);
await set("submission", "Sela Lead", "Sona Newlead"); ok("person and backup change places: each keeps their claims", (await H1(b1)).an === "Sela Lead" && (await H1(a1)).an === "Sona Newlead");
await set("submission", "Sona Newlead"); h = await H1(b1); ok("off again: moved", h.an === "Sona Newlead" && h.bn == null, [h.an, h.bn]);

S("3. Payment posting and EV");
const c1 = await hand("posting", { who: "Pia Lead", lead: "Pia Lead" }); await set("posting", "Priya Newlead"); ok("posting moves", (await H1(c1)).an === "Priya Newlead" && (await with_("Pia Lead")) === 0);
const c2 = await hand("ev", { who: "Evan Lead", lead: "Evan Lead" }); await set("ev", "Esha Newlead"); ok("EV moves", (await H1(c2)).an === "Esha Newlead" && (await with_("Evan Lead")) === 0, await H1(c2));

S("4. AR");
await set("ar", "Arun Lead"); const biller = (await row1("SELECT assigned_to AS x FROM claims WHERE client_id = ? AND state = 'assigned' AND assigned_to IS NOT NULL LIMIT 1", sun.id)) || {};
await sql("UPDATE claims SET state = 'assigned', assigned_to = ? WHERE id IN (?, ?)", U("Arun Lead").id, cs[40].id, cs[41].id); await sql("UPDATE claims SET state = 'closed', assigned_to = ? WHERE id = ?", U("Arun Lead").id, cs[42].id);
await set("ar", "Asha Newlead"); const ar = await rows("SELECT u.name, c.state FROM claims c JOIN users u ON u.id = c.assigned_to WHERE c.id IN (?,?,?) ORDER BY c.state", cs[40].id, cs[41].id, cs[42].id);
ok("the claims on the AR person's own list move; a closed one stays", JSON.stringify(ar.map((r) => r.name)) === JSON.stringify(["Asha Newlead", "Asha Newlead", "Arun Lead"]), ar);

S("5. One who works the desk (Responsible) is taken off");
await sql("DELETE FROM handoffs"); const team = (dept, ns) => A("clients.saveDeskTeam", { client_id: sun.id, dept, team: ns.map((n) => U(n).id) });
await team("submission", ["Sam Sender", "Suri Sender"]); for (let i = 0; i < 4; i++) await hand("submission", { who: "Sam Sender", lead: "Sona Newlead" });
await team("submission", ["Suri Sender"]); await cron(); ok("the others who work it get them", (await with_("Sam Sender")) === 0 && (await with_("Suri Sender")) === 4, [await with_("Sam Sender"), await with_("Suri Sender")]);
await team("submission", []); ok("nobody else works it: the accountable person", (await row1("SELECT COUNT(*) AS n FROM handoffs WHERE assigned_to = ?", U("Sona Newlead").id)).n === 4);

S("6. Removed before this version; the whole profile saved; a ledger row");
await sql("DELETE FROM handoffs"); await sql("DELETE FROM role_left"); await sql("DELETE FROM settings WHERE key = 'role_left_filled'"); await sql("DELETE FROM user_notices");
const d1 = await hand("submission", { who: "Sela Lead", lead: "Sela Lead" }); await sql("INSERT INTO user_notices (id, user_id, at, text, view, client_id) VALUES ('n1', ?, ?, 'The Admin took you off Sunrise Eye Care (Submission person).', 'clients', ?)", U("Sela Lead").id, Date.now() - H, sun.id);
await cron(); ok("the job moves what was left behind", (await H1(d1)).an === "Sona Newlead", await H1(d1)); L = await SE("handoffs.list", { dept: "submission", client_id: sun.id, view: "openall" }); ok("and it is off her page", !L.stats.openall_n, L.stats);
await sql("INSERT INTO ledgers (id, client_id, kind, month, title, active, history, created_at) VALUES ('lx', ?, 'submission', '2026-12', 'December 2026', 1, 0, 1)", sun.id).catch((e) => ok("ledger row made", false, String(e.message)));
for (const [r, e, next] of [["r1", "S9", ""], ["r2", "S9", "Submitted"], ["r3", "S1", ""]]) await sql("INSERT INTO ledger_rows (ledger_id, rid, row_no, hash, data_json, emp_id, next_step, status, first_at, updated_at) VALUES ('lx', ?, 1, 'x', '{}', ?, ?, 'todo', 1, 1)", r, e, next).catch((x) => ok("ledger row made", false, String(x.message)));
const c = await row1("SELECT * FROM clients WHERE id = ?", sun.id);
await set("submission", "Sela Lead"); const er = await rows("SELECT rid, emp_set FROM ledger_rows WHERE ledger_id = 'lx' ORDER BY rid");
ok("Regular submissions: the rows still to work get the new Emp ID, worked ones and others' stay", JSON.stringify(er.map((r) => r.emp_set)) === JSON.stringify(["S0", "", ""]), er);
ok("and the AR claim came back to her", (await H1(d1)).an === "Sela Lead", await H1(d1));
const bad = results.filter((r) => !r.pass).length;
console.log(`\n==== ${results.length - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
