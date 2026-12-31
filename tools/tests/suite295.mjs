/* Suite 295 (server 2.305.0; owner, 31 Dec 2026: "we'll be removing submission follow up workflow", "if claims are assigned to anyone for follow up,
   submission follow up after 48 hours, remove that", "in client card, do not add timeline for submission follow up ... just keep target of every
   scope"). Made-up people and claims only. */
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
  both(p("S9", "Sona Newlead", "Submission", "Mona Manager", "Team Lead")), p("A0", "Arun Lead", "AR", "Mona Manager", "Team Lead"), p("B1", "Bina Agent", "AR", "Arun Lead"), p("A9", "Asha Newlead", "AR", "Mona Manager", "Team Lead"),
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
await sql("UPDATE clients SET rejection_mode = '', rejection_lead = NULL, resp_team_json = ? WHERE id = ?", JSON.stringify({ submission: [U("Sam Sender").id], posting: [], rejection: [] }), sun.id);
await set("submission", "Sela Lead"); await set("rejection", "Sela Lead");
const SS = await firstIn("Sam Sender"), TL = await firstIn("Arun Lead"), BI = await firstIn("Bina Agent"), MM = await firstIn("Mona Manager");
const cl = (id) => row1("SELECT * FROM claims WHERE id = ?", id), ids = cs.map((c) => c.id), openOf = (id) => rows(`SELECT dept, status FROM handoffs WHERE claim_id = ? AND ${OPEN}`, id);
const workOf = async (X) => ((await X("workflow.mine")).clients || []).flatMap((c) => (c.mine || []).map((m) => m.key + ":" + m.as));
const VIEWS = ["open", "openall", "mine", "client", "late", "done", "closed"];

S("1. The claims already given for follow-up leave everyone's list");
// as the owner's picture: follow-ups in a submitter's name, their team lead's, one put on hold, one waiting on the client; next to real work
const old = []; for (const [n, st, who] of [[1, "assigned", "Sam Sender"], [2, "pending", ""], [3, "client", "Sam Sender"], [4, "assigned", "Sela Lead"], [5, "assigned", "Bina Agent"]]) {
  await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, assigned_to, lead_id, created_at, created_by_name, saag_action, due_at, available_at, biller_id) VALUES (?,?,?,'subcheck',?,?,?,?,'Sam Sender','Submitted B-1',?,?,?)",
    "old" + n, ids[n], sun.id, st, who ? U(who).id : null, U("Sela Lead").id, Date.now() - 90 * H, Date.now() - H, Date.now() - 40 * H, U("Bina Agent").id); old.push("old" + n); }
await sql(`UPDATE claims SET state = 'completed', assigned_to = ?, handoff_status = 'submitted', last_bucket = 'Payer', follow_up_on = '2027-01-10' WHERE id IN (?,?,?,?,?)`, U("Bina Agent").id, ...ids.slice(1, 6));
await sql("UPDATE claims SET handoff_status = 'submission_client', last_bucket = 'Client' WHERE id = ?", ids[3]);
await sql("INSERT INTO tat_holds (id, kind, ref_id, client_id, claim_id, since, reason, note, until, by_id, by_name, at) VALUES ('hold1', 'handoff', 'old1', ?, ?, ?, 'Waiting', '', '2027-02-01', ?, 'Sela Lead', ?)", sun.id, ids[1], Date.now(), U("Sela Lead").id, Date.now());
await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, saag_action, due_at, done_at, done_by, done_by_name) VALUES ('oldDone', ?, ?, 'subcheck', 'complete', ?, 'Sam Sender', 'Submitted B-0', ?, ?, ?, 'Bina Agent')", ids[8], sun.id, Date.now() - 200 * H, Date.now() - 100 * H, Date.now() - 100 * H, U("Bina Agent").id);
await sql("UPDATE claims SET state = 'in_process', handoff_status = 'with_submission', assigned_to = ? WHERE id = ?", U("Bina Agent").id, ids[6]);
await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, assigned_to, lead_id, created_at, created_by_name, saag_action, due_at, biller_id) VALUES ('real', ?, ?, 'submission', 'assigned', ?, ?, ?, 'Bina Agent', 'Need to Resubmit', ?, ?)", ids[6], sun.id, U("Sam Sender").id, U("Sela Lead").id, Date.now(), Date.now() + 9 * H, U("Bina Agent").id);
await cron();
ok("none is open any more", !(await rows(`SELECT id FROM handoffs WHERE dept = 'subcheck' AND ${OPEN}`)).length);
for (const [n, X] of [["the submitter", SS], ["the Submission team lead", SE], ["the AR team lead", TL], ["the biller", BI], ["the manager", MM], ["the admin", A]]) {
  const bad = []; for (const view of VIEWS) for (const dept of ["", "submission", "subcheck"]) { const r = await T(() => X("handoffs.list", { dept, client_id: sun.id, view })); if (r.ok && r.r.rows.some((h) => old.includes(h.id))) bad.push(view + " " + dept); }
  ok(`${n} sees none of them on any tab`, !bad.length, bad); }
ok("the submitter keeps their real claim, and the count says 1", (await SS("handoffs.list", { dept: "submission", view: "open" })).rows.map((h) => h.id).join() === "real" && (await SS("handoffs.count")).n === 1, await SS("handoffs.count"));
ok("the biller's count is 0, and no desk page for it", await (async () => { const c = await BI("handoffs.count"); return c.n === 0 && !c.depts.includes("subcheck"); })(), await BI("handoffs.count"));
ok("nothing is lost: each is kept as it was", (await rows("SELECT row_json FROM handoffs_off ORDER BY id")).map((r) => JSON.parse(r.row_json).id).join() === old.join());
ok("the one on hold is off hold", !!(await row1("SELECT cleared_at AS x FROM tat_holds WHERE id = 'hold1'")).x);
{ const c = await cl(ids[3]); ok("the one waiting on the client is Submitted again, with its AR follow-up date", c.handoff_status === "submitted" && c.last_bucket === "Payer" && c.follow_up_on === "2027-01-10" && c.state === "completed", c); }
{ const c = await cl(ids[1]); ok("the others stay Submitted, with the biller, same follow-up date", c.handoff_status === "submitted" && c.follow_up_on === "2027-01-10" && c.assigned_to === U("Bina Agent").id, c); }
ok("the real claim at Submission is not touched", (await cl(ids[6])).handoff_status === "with_submission" && (await openOf(ids[6])).length === 1);
ok("one finished before stays in the history", (await row1("SELECT status FROM handoffs WHERE id = 'oldDone'")).status === "complete");
await cron(); ok("a second run changes nothing", (await rows("SELECT id FROM handoffs_off")).length === 5 && (await rows("SELECT id FROM handoffs")).length === 2);

S("2. A claim submitted now makes no follow-up");
await SS("handoffs.close", { id: "real", outcome: "complete", proof: { date: "2026-12-31", ref: "B-9" } });
{ const c = await cl(ids[6]); ok("nothing is open for it", !(await openOf(ids[6])).length && !(await row1("SELECT id FROM handoffs WHERE claim_id = ? AND dept = 'subcheck'", ids[6])));
  ok("AR's own 15-day follow-up stays, with the biller", c.state === "completed" && c.handoff_status === "submitted" && !!c.follow_up_on && c.assigned_to === U("Bina Agent").id, [c.state, c.handoff_status, c.follow_up_on]); }
await sql("INSERT INTO claim_events (id, claim_id, at, user_name, kind, text) VALUES ('ev-old', ?, ?, 'Brahmastra', 'handoff_check', 'Submission follow-up')", ids[6], Date.now()).catch((e) => console.log(e.message));
ok("no follow-up line on the claim's timeline, also one from before", !/Submission follow-up|handoff_check|recheck/i.test(JSON.stringify(await TL("claims.timeline", { id: ids[6] }))));

S("3. The client card: targets only");
await sql("UPDATE clients SET submission_check_mode = 'person', submission_check_person = ?, subcheck_hours = 24 WHERE id = ?", U("Sela Lead").id, sun.id);
{ const c = (await A("clients.list")).clients.find((x) => x.id === sun.id);
  ok("no follow-up on the card the server gives, also when one was set before", !/recheck|Submission follow-up/i.test(JSON.stringify(c)), JSON.stringify(c).match(/.{40}(recheck|Submission follow-up).{40}/i));
  const n = (await workOf(SE)).filter((k) => /check/.test(k)); ok("nor a part of anyone's workflow page", !n.length, n); }
ok("nobody can be set for it", !(await T(() => A("clients.saveResponsibility", { client_id: sun.id, dept: "subcheck", mode: "person", lead: U("Sela Lead").id }))).ok);
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/.*$/gm, "$1");
ok("the page has no words for it", !/recheck to come|Recheck after submitting|working hours after submitting/i.test(code), (code.match(/.{60}(recheck to come|Recheck after submitting|working hours after submitting).{40}/i) || [])[0]);
ok("the card keeps the targets of every scope", /<ClientDeskTargets c=\{c\}/.test(src));

done_();
function done_() { const f = results.filter((r) => !r.pass).length; console.log(`\n==== ${results.length - f} passed, ${f} failed`); process.exit(f ? 1 : 0); }
