/* Suite 168 (owner, 17 Dec 2026, 2.183.0): a claim the admin or a team lead sends to a desk on purpose stays there. Review › Back
   to the department and a rejected recheck sent to Submission are never "by mistake" or "no notes". Made-up people and claims only. */
import { makeRig } from "./rig.mjs";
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
const fetchMock = async (url, init) => {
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
const PI = await firstIn("Pia Poster"), OT = await firstIn("Otto Poster"), QU = await firstIn("Quin Submit"), RX = await firstIn("Rex Reject"), LX = await firstIn("Lex Lakepost");
let LLtok = null; const LL0 = () => LLtok;
const SAAG0 = {
  post: { status: "Claim Paid", sub_status: "EOB Available", action: "Need to Post/Posting Correction", bucket: "Closed", effective: "AR Closed-Pending Posting" },
  resub: { status: "Claim In Process", sub_status: "Need to allow some time", action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" },
  rej: { status: "Claim Rejected", sub_status: "Other rejection Reason", action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" },
  fu: { status: "Claim In Process", sub_status: "Need to allow some time", action: "EOB not Available/Requested EOB", bucket: "Payer", effective: "Pending-Collectible Insurance" },
};
const NOTE = (t = "Checked the payer portal, claim on file") => ({ source: "Portal", findings: t });
const PDF = Buffer.from("%PDF-1.4 made-up eob\n%%EOF").toString("base64");
const claim = (id) => row1("SELECT * FROM claims WHERE id = ?", id);
// the fields a failed check prints
const brief = async (id) => { const c = await claim(id); return c && { state: c.state, handoff_status: c.handoff_status, bucket: c.last_bucket, effective: c.last_effective, first_up: c.first_up, follow_up_on: c.follow_up_on, assigned_to: c.assigned_to, state_reason: c.state_reason }; };
const hos = (id) => rows("SELECT * FROM handoffs WHERE claim_id = ? ORDER BY created_at, rowid", id);
const openH = async (id, dept) => (await hos(id)).filter((h) => h.dept === dept && ["pending", "assigned", "client"].includes(h.status)).slice(-1)[0];
// open claims of a client given to a biller (a fresh set each time)
let used = 0;
const give = async (name, n, client = sun) => { const pool = (await A("claims.list", { client_id: client.id, state: "open", page_size: 300 })).rows.filter((c) => !c.assigned_to).slice(0, n);
  await A("alloc.apply", { client_id: client.id, assignments: pool.map((c) => ({ id: c.id, user_id: U(name).id })) }); used += n; return pool.map((c) => c.id); };
// a biller's entry from My day (open, then save)
import fs from "fs"; import path from "path";
const save = async (who, id, saag, extra = {}) => { await call(who, "queue.open", { id }); return call(who, "queue.complete", { id, saag, note: NOTE(extra.findings), desk: true, ...extra }); };

const hourly = async () => { const ps = []; await rig.worker.default.scheduled({ cron: "17 * * * *" }, rig.backend.env, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); };
const SAAG = { resub: { status: "Claim Denied", sub_status: "Correction, Resubmission & Reprocessing", action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" } };
const RV = { why: "Sent back by the admin", reviewed: "Claim history and the payer portal", findings: "Claim never reached the payer made-up", next: "Submit the claim to the payer today" };
// the admin sends every open Submission claim back to AR, then the team lead / admin reviews one and sends it back to Submission
const pre = await give("Arun Agent", 4); const next1 = () => pre.shift();
const adminBack = async () => {
  const id = next1();
  await save(AR, id, SAAG.resub);
  ok("setup: at the Submission desk", !!(await openH(id, "submission")), await brief(id));
  await A("handoffs.returnAll", { dept: "submission", client_id: sun.id, note: "Every open Submission claim back to AR for a check made-up" });
  ok("setup: back to AR by the admin", !(await openH(id, "submission")) && (await claim(id)).handoff_status === "submission_back", await brief(id));
  return id;
};
await part("Review › Back to Submission stays at Submission (owner, 17 Dec 2026)", async () => {
  const id = await adminBack();
  const r = await A("attention.review", { id, ...RV, route: "dept", dept: "submission", today: nowIso() });
  ok("the review sends it to Submission", r.to === "Submission", r);
  const h = await openH(id, "submission");
  ok("an open Submission hand-off, marked as the supervisor review", !!h && h.from_dept === "review", h);
  // what sent it back before: the team lead's look at Needs attention and the hourly runs (by mistake, no notes)
  await call(TI, "attention.count", {}); await A("attention.count", {}); await hourly();
  const h2 = (await hos(id)).find((x) => x.id === h.id);
  ok("still open at Submission after Needs attention and the hourly run", h2.status === "pending" || h2.status === "assigned", [h2.status, h2.reason]);
  ok("not listed in Sent back to AR", !(await call(TI, "attention.fromDesks", {})).rows.some((x) => x.claim_id === id));
  ok("the claim says With Submission", (await claim(id)).handoff_status === "with_submission", await brief(id));
  ok("the Submission desk sees it", (await call(QU, "handoffs.list", { dept: "submission" })).rows.some((x) => x.claim_id === id));
});
await part("Review › Back to Posting stays at Posting", async () => {
  const id = await adminBack();
  await A("attention.review", { id, ...RV, route: "dept", dept: "posting", today: nowIso() });
  const h = await openH(id, "posting");
  await call(TI, "attention.count", {}); await hourly();
  ok("still open at Posting after the hourly run (no EOB check for a team lead's review)", ["pending", "assigned"].includes((await hos(id)).find((x) => x.id === h.id).status));
});
await part("A rejected recheck sent to Submission stays there", async () => {
  // no Rejections person: a rejected recheck goes to Submission with "Rejected: <reason>"
  const id = next1();
  await save(AR, id, SAAG.resub);
  const hid = "hr-" + id.slice(0, 8);
  await sql(`INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by, created_by_name, saag_action, due_at, lead_id, from_dept) VALUES (?,?,?,'submission','pending',?,?,?,?,?,?,'subcheck')`,
    hid, id, sun.id, Date.now(), U("Quin Submit").id, "Quin Submit", "Rejected: Invalid member ID", Date.now() + 86400000, U("Quin Submit").id);
  await sql("UPDATE handoffs SET status = 'complete' WHERE claim_id = ? AND id <> ? AND status IN ('pending','assigned')", id, hid);
  await call(TI, "attention.count", {}); await hourly();
  ok("still open at Submission", ["pending", "assigned"].includes((await hos(id)).find((x) => x.id === hid).status));
  // an older one (made before 2.183.0, no from_dept) is read by its words
  await sql("UPDATE handoffs SET from_dept = '' WHERE id = ?", hid);
  await call(TI, "attention.count", {}); await hourly();
  ok("an older one with no mark also stays", ["pending", "assigned"].includes((await hos(id)).find((x) => x.id === hid).status));
});
await part("A real mistake still goes back", async () => {
  const id = next1();
  await save(AR, id, SAAG.resub);
  const h = await openH(id, "submission");
  await sql("UPDATE handoffs SET saag_action = 'Need to allow some time' WHERE id = ?", h.id);
  await call(TI, "attention.count", {});
  ok("a follow-up at Submission goes back to AR (By Submission)", (await hos(id)).find((x) => x.id === h.id).status === "back");
});
S("The code and the rules");
{
  const W = fs.readFileSync(new URL("../../worker.js", import.meta.url), "utf8");
  const rules = fs.readdirSync(new URL("../../docs/rules/", import.meta.url)).map((f) => fs.readFileSync(new URL("../../docs/rules/" + f, import.meta.url), "utf8")).join("\n");
  ok("one by-mistake rule (no copies)", (W.match(/NOT IN \('Need to submit', 'Need to Resubmit', ''\)/g) || []).length === 1);
  ok("version 2.182.0 or later", (/const VERSION = "2\.[2-9]\d\d\.\d+"/.test(W) || /const VERSION = "2\.(18[2-9]|19\d)\.\d+"/.test(W)));
  ok("the rules say it", /sent to a desk on purpose/i.test(rules));
}
const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }

