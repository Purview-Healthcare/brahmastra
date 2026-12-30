/* Suite 277 (server 2.298.0, REC item 5, owner 30 Dec 2026): "after review, claims are not going back to selected scope". A claim a team
   lead sends to a desk on purpose (Needs attention › Review › Back to the department, Return to biller › Posting / Submission) also goes
   on that desk's ledger this month, as a biller's entry does; before, only the desk item was made and desks that work from their ledger
   never saw it. Made-up people and claims only. */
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
const pre = await give("Arun Agent", 8); const next1 = () => pre.shift();
const adminBack = async () => {
  const id = next1();
  await save(AR, id, SAAG.resub);
  ok("setup: at the Submission desk", !!(await openH(id, "submission")), await brief(id));
  await A("handoffs.returnAll", { dept: "submission", client_id: sun.id, note: "Every open Submission claim back to AR for a check made-up" });
  ok("setup: back to AR by the admin", !(await openH(id, "submission")) && (await claim(id)).handoff_status === "submission_back", await brief(id));
  return id;
};
const W = fs.readFileSync(new URL("../../worker.js", import.meta.url), "utf8");
const rules = fs.readdirSync(new URL("../../docs/rules/", import.meta.url)).map((f) => fs.readFileSync(new URL("../../docs/rules/" + f, import.meta.url), "utf8")).join("\n");
const month = () => nowIso().slice(0, 7);
await sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, item_id, active, created_at) VALUES ('lg277p', ?, 'posting', ?, 'Posting', 'live', 'item-p', 1, ?)", sun.id, month(), Date.now());
await sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, item_id, active, created_at) VALUES ('lg277s', ?, 'submission', ?, 'Submission', 'live', 'item-s', 1, ?)", sun.id, month(), Date.now());
const outs = (id, lg) => rows("SELECT * FROM ledger_out WHERE claim_id = ? AND ledger_id = ?", id, lg);

await part("1. Review › Back to Submission: on the Submission desk and its ledger", async () => {
  const id = await adminBack();
  const before = (await outs(id, "lg277s")).length;
  const r = await A("attention.review", { id, ...RV, route: "dept", dept: "submission", today: nowIso() });
  ok("it goes to Submission", r.to === "Submission", r);
  ok("the Submission desk sees it", (await call(QU, "handoffs.list", { dept: "submission" })).rows.some((x) => x.claim_id === id));
  const o = await outs(id, "lg277s");
  ok("a new row for it on the Submission ledger this month", o.length === before + 1, o.length);
  ok("the row says it came from the review, with the next action", /From review \(.+\): Submit the claim to the payer today/.test(o[o.length - 1].note), o[o.length - 1]);
  ok("nothing on the Posting ledger", !(await outs(id, "lg277p")).length);
});
await part("2. Review › Back to Posting: on the Posting ledger", async () => {
  const id = await adminBack();
  await A("attention.review", { id, ...RV, route: "dept", dept: "posting", today: nowIso() });
  ok("on the Posting desk", !!(await openH(id, "posting")));
  ok("a row on the Posting ledger", (await outs(id, "lg277p")).length === 1);
});
await part("3. Review › Back to Rejections: on the Submission ledger (Rejections share it)", async () => {
  const id = await adminBack();
  const before = (await outs(id, "lg277s")).length;
  await A("attention.review", { id, ...RV, route: "dept", dept: "rejection", today: nowIso() });
  ok("on the Rejections desk", !!(await openH(id, "rejection")));
  ok("a row on the Submission ledger", (await outs(id, "lg277s")).length === before + 1);
});
await part("4. Review to a biller: no ledger row", async () => {
  const id = await adminBack();
  const n0 = (await outs(id, "lg277s")).length + (await outs(id, "lg277p")).length;
  await A("attention.review", { id, ...RV, route: "other", user_id: U("Bela Agent").id, today: nowIso() });
  ok("no new ledger row when it goes to a biller", (await outs(id, "lg277s")).length + (await outs(id, "lg277p")).length === n0);
});
await part("5. Return to biller › Posting: on the Posting ledger", async () => {
  const id = next1() || (await give("Arun Agent", 1))[0];
  const r = await A("attention.returnToBiller", { id, where: "posting", reason: "Posting missed the payment made-up", todo: "Post the payment from the EOB today", today: nowIso() });
  ok("it goes to Posting", r.to === "Payment Posting" || /Posting/.test(r.to), r);
  const o = await outs(id, "lg277p");
  ok("a row on the Posting ledger, saying who returned it and what to do", o.length === 1 && /Returned by .+: Post the payment from the EOB today/.test(o[0].note), o);
});
await part("6. No ledger this month: the send still works", async () => {
  await sql("UPDATE ledgers SET active = 0 WHERE id IN ('lg277p','lg277s')");
  const id = await adminBack();
  const r = await T(() => A("attention.review", { id, ...RV, route: "dept", dept: "submission", today: nowIso() }));
  ok("the review goes through", r.ok && !!(await openH(id, "submission")), r);
  ok("no ledger row (no live ledger)", !(await outs(id, "lg277s")).length);
  await sql("UPDATE ledgers SET active = 1 WHERE id IN ('lg277p','lg277s')");
});
await part("7. Code, rules, version", async () => {
  ok("one helper, used by the review and Return to biller", /async function reviewLedger\(env, c, dept, note\)/.test(W) && /if \(route === "dept"\) await reviewLedger\(env, c, payload\.dept,/.test(W) && /await reviewLedger\(env, c, dept, `Returned by/.test(W));
  ok("version 2.268.0 or later", /const VERSION = "2\.(26[89]|2[7-9]\d|[3-9]\d\d)\.\d+"/.test(W));
  ok("the rules say it", /REC item 5/.test(rules) && /ledger this month/i.test(rules));
});
console.log = _log;
const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
