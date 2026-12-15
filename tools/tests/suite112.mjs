/* Suite 112 (owner, 14 Dec 2026, 2.145.0): claims a desk (or the admin) sent back to AR leave the team lead's "To review" once
   the team lead gives them out with Reassign (held claims are given too, first on the list), and leave the Sent back list once
   the client's own AR file shows them worked on a later day. Made-up people and claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care", LAKE = "Lakeview Dental Group";
const feed = [
  P({ emp_id: "M1", name: "Mona Manager", position: "Manager", project: SUN, also_on_projects: LAKE, email: "mona@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, reports_to: "Mona Manager", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "T2", name: "Lara Lead", position: "Team Lead", project: LAKE, reports_to: "Mona Manager", email: "lara@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: SUN, reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "A3", name: "Cyra Agent", project: LAKE, reports_to: "Lara Lead", email: "cyra@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Pia Poster", department: "Posting", project: SUN, reports_to: "Mona Manager", email: "pia@purview-healthcare.com" }),
  P({ emp_id: "D4", name: "Quin Submit", department: "Submission", project: SUN, reports_to: "Mona Manager", email: "quin@purview-healthcare.com" }),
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
const adminTok = (await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token, A = as(adminTok);
await A("roster.syncShastra");
const users = (await A("users.list")).users; const U = (n) => { const u = users.find((x) => x.name === n); if (!u) throw new Error("no user " + n); return u; };
const firstIn = async (name) => { const u = U(name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); return as((await login(u.email, "pw-" + u.email)).token); };
const clients = (await A("clients.list")).clients; const sun = clients.find((c) => c.name === SUN), lake = clients.find((c) => c.name === LAKE);
for (const [cl, dept, lead] of [[sun, "posting", "Pia Poster"], [sun, "submission", "Quin Submit"]]) await A("clients.saveResponsibility", { client_id: cl.id, dept, mode: "person", lead: U(lead).id, backup: null });
const AR = await firstIn("Arun Agent"), CY = await firstIn("Cyra Agent"), TI = await firstIn("Tina Lead"), LA = await firstIn("Lara Lead");
const PI = await firstIn("Pia Poster"), QU = await firstIn("Quin Submit");
const claim = (id) => row1("SELECT * FROM claims WHERE id = ?", id);
const openH = async (id, dept) => (await rows("SELECT * FROM handoffs WHERE claim_id = ? AND dept = ? AND status IN ('pending','assigned','client') ORDER BY created_at DESC, rowid DESC", id, dept))[0];
const todayIso = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const PDF = Buffer.from("%PDF-1.4 made-up eob\n%%EOF").toString("base64");
const SAAG_POST = { status: "Claim Paid", sub_status: "EOB Available", action: "Need to Post/Posting Correction", bucket: "Closed", effective: "AR Closed-Pending Posting" };
const give = async (name, n, client) => { const pool = (await A("claims.list", { client_id: client.id, state: "open", page_size: 300 })).rows.filter((c) => !c.assigned_to).slice(0, n);
  await A("alloc.apply", { client_id: client.id, assignments: pool.map((c) => ({ id: c.id, user_id: U(name).id })) }); return pool.map((c) => c.id); };

S("The admin returns the Submission desk; the team lead gives out with Reassign");
let ids = [];
{
  const SAAG_SUB = { status: "Claim Not On File", sub_status: "Never Filed", action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" };
  ids = await give("Arun Agent", 4, sun);
  for (const id of ids) { await AR("queue.open", { id }); await AR("queue.complete", { id, saag: SAAG_SUB, note: { source: "Portal", findings: "Payer has no claim on file, made-up note" }, desk: true }); }
  const r = await A("handoffs.returnAll", { dept: "submission", client_id: sun.id, note: "Some claims reached Submission without a full entry, AR to review" });
  ok("4 sent back by the admin", r.total === 4, r);
  let fd = (await TI("attention.fromDesks")).rows.filter((x) => ids.includes(x.claim_id));
  ok("all 4 waiting in To review", fd.length === 4 && fd.every((x) => !x.reviewed), fd.map((x) => x.reviewed));
  const n0 = (await TI("attention.count", {})).from_desks;
  // the team lead gives one back to the same biller with Reassign (it was held In process for the team lead)
  const g = await TI("alloc.reassign", { ids: [ids[0]], user_id: U("Arun Agent").id, today: todayIso });
  const c0 = await claim(ids[0]);
  ok("Reassign gives a held claim out: on Arun's list, first", c0.state === "assigned" && c0.assigned_to === U("Arun Agent").id && c0.first_up === 1, [g, c0.state, c0.first_up]);
  fd = (await TI("attention.fromDesks")).rows.filter((x) => ids.includes(x.claim_id));
  const f0 = fd.find((x) => x.claim_id === ids[0]);
  ok("given out: it shows as reviewed (out of To review), with who it went to", f0 && f0.reviewed && /given to Arun Agent/.test(f0.reviewed_by_name), f0 && [f0.reviewed, f0.reviewed_by_name]);
  ok("the other 3 still wait", fd.filter((x) => x.claim_id !== ids[0]).every((x) => !x.reviewed));
  const q = (await AR("queue.list", {})).rows || (await AR("queue.list", {})).claims || [];
  ok("Arun sees it on his list", JSON.stringify(q).includes(ids[0]));
  // the client's own AR file shows one worked on a later day (NAEC billers work in the file): it leaves the list
  const tomorrow = new Date(Date.now() + 330 * 60000 + 86400000).toISOString().slice(0, 10);
  await sql("UPDATE claims SET last_worked_on = ? WHERE id = ?", tomorrow, ids[1]);
  await sql("UPDATE claims SET last_worked_on = ? WHERE id = ?", todayIso, ids[2]);
  fd = (await TI("attention.fromDesks")).rows.filter((x) => ids.includes(x.claim_id));
  ok("worked in the file on a later day: gone from Sent back", !fd.some((x) => x.claim_id === ids[1]), fd.map((x) => x.claim_no));
  ok("worked in the file the same day it came back: still there (it may be the work from before)", fd.some((x) => x.claim_id === ids[2]));
  const n1 = (await TI("attention.count", {})).from_desks;
  // 2.146.0 (owner): the number counts only the ones still to review: given out and worked-in-the-file both leave it
  ok("the Needs attention count drops by the one given out and the one worked in the file", n1 === n0 - 2, [n0, n1]);
  // a claim with a desk still holding it is not given by Reassign
  const SAAG_SUB2 = SAAG_SUB;
  const more = await give("Arun Agent", 1, sun);
  await AR("queue.open", { id: more[0] }); await AR("queue.complete", { id: more[0], saag: SAAG_SUB2, note: { source: "Portal", findings: "Payer has no claim on file, made-up note" }, desk: true });
  const before = await claim(more[0]);
  await TI("alloc.reassign", { ids: [more[0]], user_id: U("Arun Agent").id, today: todayIso }).catch(() => {});
  const after = await claim(more[0]);
  ok("a claim open with Submission is not touched by Reassign", after.state === before.state && after.handoff_status === before.handoff_status, [before.state, after.state, after.handoff_status]);
}

S("Claims at Submission by mistake go back to AR by themselves (every hour)");
{
  const SAAG_SUB = { status: "Claim Not On File", sub_status: "Never Filed", action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" };
  const two = await give("Arun Agent", 2, sun);
  for (const id of two) { await AR("queue.open", { id }); await AR("queue.complete", { id, saag: SAAG_SUB, note: { source: "Portal", findings: "Payer has no claim on file, made-up note" }, desk: true }); }
  const hs = await Promise.all(two.map((id) => openH(id, "submission")));
  await sql("UPDATE handoffs SET saag_action = 'Need to allow some time' WHERE id = ?", hs[0].id);   // a follow-up that reached Submission (the old way)
  const ps = []; await rig.worker.default.scheduled({ cron: "17 * * * *" }, rig.backend.env, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps);
  const h0 = await row1("SELECT * FROM handoffs WHERE id = ?", hs[0].id), h1 = await row1("SELECT * FROM handoffs WHERE id = ?", hs[1].id), c0 = await claim(two[0]);
  ok("the follow-up one is back with AR (Sent back by Submission), reason on it", h0.status === "back" && /by mistake/.test(h0.reason) && h0.done_by_name === "Brahmastra" && c0.handoff_status === "submission_back", [h0.status, h0.reason, c0.handoff_status]);
  ok("the Need to Resubmit one stays at Submission", ["pending", "assigned"].includes(h1.status), h1.status);
  const fd = (await TI("attention.fromDesks")).rows;
  ok("the team lead sees it in Needs attention › Sent back", fd.some((x) => x.claim_id === two[0] && x.dept === "submission"));
  ok("the team lead gets a bell line with the count (no patient)", (await rows("SELECT text FROM user_notices WHERE user_id = ?", U("Tina Lead").id)).some((x) => /1 claim of Sunrise Eye Care came back to AR from Submission \(not Need to submit \/ Need to Resubmit\)/.test(x.text)));
  ok("the timeline says so", !!(await row1("SELECT 1 AS x FROM claim_events WHERE claim_id = ? AND kind = 'handoff_back'", two[0])));
}

S("Rules");
{
  const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
  ok("the rules say it", /gives out with Reassign/.test(rules) && /worked on a later day/.test(rules) && /go back to AR by themselves/.test(rules));
}

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
