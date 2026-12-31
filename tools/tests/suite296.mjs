/* Suite 296 (owner, 31 Dec 2026, 2.310.0): "in Sent it to tab give option to send this to client assistance". Needs attention › Review ›
   Client assistance puts a claim a desk sent back in Client requests to send; the desk chases the client and works it after the answer.
   Made-up people and claims only. */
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
const NEED = "Need corrected demographics / insurance";
const back = async (id, dept) => { const h = await openH(id, dept); await call(dept === "posting" ? PI : QU, "handoffs.close", { id: h.id, outcome: "back", reason: "Missing claim data", note: "Patient name mismatch made-up" }); };
const review = (id, x = {}) => call(TI, "attention.review", { id, ...RV, route: "client", client_reason: NEED, ...x });
const asks = async (id) => (await call(TI, "attention.clientRequests", {})).rows.find((x) => x.claim_id === id);
const sentBack = async (id) => (await call(TI, "attention.fromDesks", {})).rows.find((x) => x.claim_id === id);
const [a, b, c, d] = await give("Arun Agent", 4);
await part("Submission: sent back, reviewed, client, answered, submitted", async () => {
  await save(AR, a, SAAG.resub); await back(a, "submission");
  ok("it is in Sent back to AR", !!(await sentBack(a)));
  const n = await T(() => review(a, { client_reason: "" })); ok("what is needed is a must", !n.ok && /needed from the client/.test(n.e), n);
  const n2 = await T(() => review(a, { client_reason: "Something else" })); ok("only a reason on the list", !n2.ok);
  ok("a refused review changes nothing", (await sentBack(a)).reviewed === false && !(await asks(a)));
  const r = await review(a); ok("saved", r.ok && r.to === "client assistance" && r.waits === "Submission", r);
  const q = await asks(a); ok("in Client requests to send, with the reason, the next action and who asked", q && !q.client_sent_at && q.reason === NEED && q.note === RV.next && q.asked_by === "Tina Lead" && q.dept === "submission", q);
  ok("off Sent back to AR", !(await sentBack(a)));
  const s = await claim(a); ok("the claim waits on the client", s.state === "in_process" && s.handoff_status === "submission_client" && s.last_bucket === "Client", await brief(a));
  ok("off the biller's list", !(await call(AR, "queue.mine", {}).catch(() => ({ rows: [] }))).rows?.some((x) => x.id === a));
  const n3 = await T(() => review(a)); ok("not twice", !n3.ok, n3);
  await call(TI, "attention.count", {}); await hourly(); ok("still waiting after the hourly run", (await openH(a, "submission")).status === "client");
  const ev = await row1("SELECT * FROM claim_events WHERE claim_id = ? AND kind = 'review_to_dept' ORDER BY at DESC LIMIT 1", a); ok("on the timeline", ev && JSON.parse(ev.data_json || ev.data || "{}").client === true, ev);
  await call(TI, "attention.clientSent", { id: q.id, how: "Email", note: "" }); ok("marked sent, chased in 3 working days", !!(await asks(a)).client_sent_at && !!(await asks(a)).chase_at);
  await call(QU, "handoffs.close", { id: q.id, outcome: "resume", note: "The client gave the name" });
  ok("the client answered: on the Submission desk", (await call(QU, "handoffs.list", { dept: "submission" })).rows.some((x) => x.claim_id === a) && (await claim(a)).handoff_status === "with_submission", await brief(a));
  await call(QU, "handoffs.close", { id: q.id, outcome: "complete", note: "Submitted made-up", proof: { date: nowIso(), ref: "B-1", mode: "Electronic" } }); ok("submitted", (await claim(a)).handoff_status === "submitted", await brief(a));
});
await part("Payment posting too, with its own reasons", async () => {
  await call(AR, "queue.open", { id: b }); await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by, created_by_name, saag_action, due_at, lead_id, reason, done_at, done_by_name) VALUES ('hp-b',?,?,'posting','assistance',?,?,?,'Need to Post/Posting Correction',?,?,'No EOB / ERA attached',?,'Pia Poster')", b, sun.id, Date.now() - 1000, U("Arun Agent").id, "Arun Agent", Date.now() + 86400000, U("Pia Poster").id, Date.now());
  const n = await T(() => review(b)); ok("a Submission reason is refused", !n.ok, n);
  await review(b, { client_reason: "Need EOB / ERA from the client" }); const q = await asks(b); ok("in Client requests to send for Payment posting", q && q.dept === "posting", q);
});
await part("A desk has it open again: that hand-off waits on the client, no second one", async () => {
  await save(AR, c, SAAG.resub); await back(c, "submission"); await sql("UPDATE claims SET escalated = 1, escalated_by = ?, escalated_at = ? WHERE id = ?", U("Arun Agent").id, Date.now(), c);
  await call(TI, "attention.review", { id: c, ...RV, route: "dept", dept: "submission" }); await sql("UPDATE claims SET escalated = 1, escalated_at = ? WHERE id = ?", Date.now(), c);
  const n0 = (await hos(c)).length; await review(c); ok("same hand-off, now with the client", (await hos(c)).length === n0 && (await openH(c, "submission")).status === "client" && !!(await asks(c)), await hos(c));
});
await part("Who and what cannot", async () => {
  await sql("UPDATE claims SET escalated = 1, escalated_by = ?, escalated_at = ? WHERE id = ?", U("Arun Agent").id, Date.now(), d);
  const n = await T(() => review(d)); ok("a biller's flag no desk sent back: refused in words", !n.ok && /sent back/.test(n.e), n);
  const m = await T(() => call(AR, "attention.review", { id: d, ...RV, route: "client", client_reason: NEED })); ok("a biller cannot", !m.ok);
});
await part("A ledger claim with no AR biller: the box names the desk's person, and it goes back to them (REC, 31 Dec 2026)", async () => {
  for (const [dept, P1, who] of [["submission", QU, "Quin Submit"], ["posting", PI, "Pia Poster"]]) {
    const r0 = await call(P1, "desk.toAR", { client_id: sun.id, dept, claims: [{ claim_no: "TST-" + dept, patient: "Testpatient " + dept, dos: nowIso(), payer: "VSP", balance: 100, reason: "Other", note: "Name mismatch made-up" }] });
    const x = (await call(TI, "attention.fromDesks", {})).rows.find((y) => y.claim_no === "TST-" + dept); ok(dept + ": in Sent back to AR", !!x, r0); if (!x) continue;
    ok(dept + ": no biller is named, the desk's person is", x.sent_by_id === null && x.desk_sender === who, [x.sent_by_id, x.sent_by_name, x.desk_sender]);
    const n = await T(() => call(TI, "attention.review", { id: x.claim_id, ...RV, route: "biller" })); ok(dept + ": the biller choice says why it cannot", !n.ok && /No active AR biller/.test(n.e), n);
    const r = await call(TI, "attention.review", { id: x.claim_id, ...RV, route: "sender" }), h = await openH(x.claim_id, dept);
    ok(dept + ": back with that person", r.to.startsWith(who) && h && h.assigned_to === U(who).id && h.status === "assigned", [r, h]);
    ok(dept + ": off Sent back to AR", !(await sentBack(x.claim_id)));
  }
  const y = await call(QU, "desk.toAR", { client_id: sun.id, dept: "submission", claims: [{ claim_no: "TST-C", patient: "Testpatient Client", dos: nowIso(), payer: "VSP", balance: 100, reason: "Other", note: "Name mismatch made-up" }] });
  const z = (await call(TI, "attention.fromDesks", {})).rows.find((q) => q.claim_no === "TST-C"); await review(z.claim_id); ok("such a claim can go to the client too", !!(await asks(z.claim_id)), y);
  await save(AR, d, SAAG.resub).catch(() => {}); const h = await openH(d, "submission"); if (h) await back(d, "submission"); const w = await sentBack(d); ok("a claim with a biller still names the biller", w && w.sent_by_name === "Arun Agent" && !w.desk_sender, w);
});
await part("The ledger gets its row only after the client answered", async () => {
  const W = fs.readFileSync(new URL("../../worker.js", import.meta.url), "utf8");
  ok("ledgerArFill leaves it out while it waits", W.includes("AND NOT (h.status = 'client' AND h.saag_action = '${REVIEW_TO_CLIENT}')"));
  const rules = fs.readFileSync(new URL("../../docs/rules/04-desks-posting-submission-rejections.md", import.meta.url), "utf8"); ok("the rules say it", /Client assistance from the review/.test(rules));
});
const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }

