/* Suite 255 (server 2.274.0; owner, 30 Dec 2026): the claims AR sends to Submission and Payment posting go to the client card's Responsible
   people by themselves, the same number each. The every-minute job itself is run. Made-up people only. */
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
const SE = await firstIn("Sela Lead"), H = 3600000;
const J1 = async () => { const ps = []; await rig.worker.default.scheduled({ cron: "* * * * *" }, { ...rig.backend.env, DEMO: "" }, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); };
await A("clients.saveResponsibility", { client_id: sun.id, dept: "submission", mode: "person", lead: U("Sela Lead").id }); await A("clients.saveResponsibility", { client_id: sun.id, dept: "posting", mode: "person", lead: U("Pia Lead").id });
const team = (o) => sql("UPDATE clients SET resp_team_json = ? WHERE id = ?", JSON.stringify(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.map((n) => U(n).id)]))), sun.id);
await sql("DELETE FROM handoffs"); await sql("DELETE FROM attendance");
const cs = await rows("SELECT id FROM claims WHERE client_id = ? LIMIT 60", sun.id); let k = 0;
const hand = async (dept, o = {}) => { const id = "h" + ++k; await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, assigned_to, lead_id, created_at, created_by_name, saag_action, due_at, biller_id) VALUES (?,?,?,?,?,?,?,?,'Bea Biller',?,?,?)",
  id, cs[k % cs.length].id, o.client || sun.id, dept, o.st || (o.who ? "assigned" : "pending"), o.who ? U(o.who).id : null, U("Sela Lead").id, Date.now() - 50 * H, o.action || "Need to Resubmit", Date.now() + k * H, o.fresh ? null : U("Mona Manager").id); return id; };
const who = async (d) => { const m = {}; for (const r of await rows("SELECT COALESCE(u.name, '-') AS n, COUNT(*) AS c FROM handoffs h LEFT JOIN users u ON u.id = h.assigned_to WHERE h.dept = ? AND h.status IN ('pending','assigned','client') GROUP BY 1", d)) m[r.n] = r.c; return m; };

S("1. One Responsible: all of them go to that person");
await team({ submission: ["Sam Sender"], posting: ["Pat Poster"] });
for (let i = 0; i < 7; i++) await hand("submission"); for (let i = 0; i < 3; i++) await hand("posting"); await hand("rejection"); const cw = await hand("submission", { st: "client" });
const other = await hand("submission", { who: "Suri Sender" }), fresh = await hand("submission", { fresh: true, action: "Need to submit" });
await J1();
ok("Submission: 8 to Sam; the other person's claim stays; the inventory's new claim is left", JSON.stringify(await who("submission")) === JSON.stringify({ "-": 1, "Sam Sender": 8, "Suri Sender": 1 }), await who("submission"));
ok("Payment posting and Rejections too", (await who("posting"))["Pat Poster"] === 3 && (await who("rejection"))["Sam Sender"] === 1, [await who("posting"), await who("rejection")]);
ok("one waiting on the client keeps its state", (await row1("SELECT status FROM handoffs WHERE id = ?", cw)).status === "client");
ok("the claim's history says who gave it", !!(await row1("SELECT 1 AS x FROM notes WHERE user_name = 'Brahmastra' LIMIT 1")) || !!(await row1("SELECT 1 AS x FROM claim_events WHERE user_name = 'Brahmastra' LIMIT 1").catch(() => null)));
const at = (await rows("SELECT id, assigned_at FROM handoffs WHERE assigned_to IS NOT NULL ORDER BY id")).map((r) => r.id + r.assigned_at).join(); await J1();
ok("a second run changes nothing", at === (await rows("SELECT id, assigned_at FROM handoffs WHERE assigned_to IS NOT NULL ORDER BY id")).map((r) => r.id + r.assigned_at).join());

S("2. Two Responsible: the same number each");
await sql("DELETE FROM handoffs"); await team({ submission: ["Sam Sender", "Suri Sender"], posting: ["Pat Poster", "Pim Poster"] });
for (let i = 0; i < 11; i++) await hand("submission"); for (let i = 0; i < 6; i++) await hand("posting"); await J1();
let w = await who("submission"), p2 = await who("posting"); ok("11 is 6 and 5; 6 is 3 and 3", Math.abs(w["Sam Sender"] - w["Suri Sender"]) === 1 && !w["-"] && p2["Pat Poster"] === 3 && p2["Pim Poster"] === 3, [w, p2]);
for (let i = 0; i < 3; i++) { await hand("submission"); await J1(); }
w = await who("submission"); ok("one at a time stays equal: 7 and 7", w["Sam Sender"] === 7 && w["Suri Sender"] === 7, w);
await sql("UPDATE handoffs SET status = 'complete', done_at = ? WHERE assigned_to = ? AND dept = 'submission'", Date.now(), U("Sam Sender").id); await hand("submission"); await hand("submission"); await J1();
w = await who("submission"); ok("who finished first does not get more", w["Sam Sender"] === 1 && w["Suri Sender"] === 8, w);

S("3. Out today, nobody Responsible, the team lead's own choice");
await sql("DELETE FROM handoffs"); await sql("INSERT INTO attendance (user_id, day, status, reason, by_name, at) VALUES (?,?,'out','Sick','Sela Lead',1)", U("Sam Sender").id, new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10));
for (let i = 0; i < 4; i++) await hand("submission"); await J1(); w = await who("submission"); ok("out today gets none", w["Suri Sender"] === 4 && !w["Sam Sender"], w);
await sql("DELETE FROM handoffs"); await team({ submission: ["Sam Sender"], posting: [] }); await hand("submission"); await hand("posting"); await J1();
ok("the only one is out: it still goes to them", (await who("submission"))["Sam Sender"] === 1, await who("submission")); ok("nobody Responsible: it waits for the team lead", (await who("posting"))["-"] === 1, await who("posting"));
const g = (await row1("SELECT id FROM handoffs WHERE dept = 'submission'")).id; await SE("handoffs.assign", { id: g, user_id: U("Suri Sender").id }); await J1();
ok("what the team lead gives to another person stays there", (await who("submission"))["Suri Sender"] === 1, await who("submission"));
const bad = results.filter((r) => !r.pass).length;
console.log(`\n==== ${results.length - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
