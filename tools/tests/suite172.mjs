/* Suite 172 (owner, 18 Dec 2026, 2.189.0): EV as one more "send to". A desk asks EV (More > Need assistance from EV), a team
   lead's review sends a claim to EV, and EV's Done sends it back: to who sent it, the AR biller, Submission or Posting.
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
  P({ emp_id: "E1", name: "Eva Verifier", department: "EV", project: SUN, reports_to: "Mona Manager", email: "eva@purview-healthcare.com" }),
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


const SAAG = { resub: SAAG0.resub, post: SAAG0.post };
// EV is part of Sunrise's scope, with Eva as its EV person
{ const c = await row1("SELECT scope_json FROM clients WHERE id = ?", sun.id); const sc = [...new Set([...JSON.parse(c.scope_json || "[]"), "ev"])];
  await sql("UPDATE clients SET scope_json = ? WHERE id = ?", JSON.stringify(sc), sun.id); }
{ const r = await T(() => A("clients.saveResponsibility", { client_id: sun.id, dept: "ev", mode: "person", lead: U("Eva Verifier").id, backup: null })); if (!r.ok) { console.log("ev responsibility", r.e); await sql("UPDATE clients SET ev_mode = 'person', ev_lead = ? WHERE id = ?", U("Eva Verifier").id, sun.id); } }
const EV = await firstIn("Eva Verifier");
const pre = await give("Arun Agent", 6); const next1 = () => pre.shift();
const subOf = async () => { const id = next1(); await save(AR, id, SAAG.resub); const h = await openH(id, "submission"); ok("setup: at the Submission desk", !!h, await brief(id)); return { id, h }; };
const evList = async (who = EV, view = "open") => (await call(who, "handoffs.list", { dept: "ev", view })).rows;
const toEv = (hid) => T(() => call(QU, "handoffs.close", { id: hid, outcome: "ev", note: "Please verify active coverage on DOS and the member ID" }));
await part("Submission asks EV, EV sends it back to Submission (who sent it)", async () => {
  const { id, h } = await subOf();
  ok("no comment is refused", !(await T(() => call(QU, "handoffs.close", { id: h.id, outcome: "ev", note: "" }))).ok);
  const r = await toEv(h.id); ok("Quin sends it to EV", r.ok, r.e);
  const src = (await hos(id)).find((x) => x.id === h.id);
  ok("the Submission step stays open, With EV", ["pending", "assigned"].includes(src.status) && src.desk_state === "ev", src);
  ok("not twice", !(await toEv(h.id)).ok);
  const ev = (await hos(id)).find((x) => x.dept === "ev");
  ok("an EV step for Eva", ev && ev.status === "pending" && ev.lead_id === U("Eva Verifier").id && ev.from_dept === "submission", ev);
  const L = await evList();
  ok("Eva's list Claims from AR / Submission has it, with Done", L.some((x) => x.id === ev.id && x.can_close), L.map((x) => x.id));
  ok("Quin's Submission list does not show the EV step", !(await call(QU, "handoffs.list", { dept: "submission", view: "open" })).rows.some((x) => x.dept === "ev"));
  ok("Eva opens the claim (read only)", (await T(() => call(EV, "claims.get", { id }))).ok);
  ok("Eva's bell has it", (await rows("SELECT * FROM user_notices WHERE user_id = ? AND view = 'dentalev'", U("Eva Verifier").id)).length > 0);
  ok("a note with no words is refused", !(await T(() => call(EV, "handoffs.close", { id: ev.id, outcome: "complete", note: "" }))).ok);
  const d = await T(() => call(EV, "handoffs.close", { id: ev.id, outcome: "complete", to: "sender", note: "Verified on portal: active 01/01/2026 to 12/31/2026, primary. Ref E-55120" }));
  ok("Eva: Done, back to who sent it", d.ok && d.r.went === "submission", d);
  const src2 = (await hos(id)).find((x) => x.id === h.id);
  ok("back on Quin's list as EV answered, with EV's note", ["pending", "assigned"].includes(src2.status) && src2.desk_state === "ev_done" && /^EV: Verified/.test(src2.note), src2);
  ok("the claim's notes say it", (await rows("SELECT comment FROM notes WHERE claim_id = ?", id)).some((n) => /^EV: Verified on portal.*sent back to Submission/.test(n.comment)));
  ok("Quin can finish it as usual", (await T(() => call(QU, "handoffs.close", { id: h.id, outcome: "complete", proof: { date: nowIso(), ref: "B-1" }, note: "" }))).ok);
});
await part("EV sends it to the AR biller", async () => {
  const { id, h } = await subOf(); await toEv(h.id);
  const ev = (await hos(id)).find((x) => x.dept === "ev");
  const d = await T(() => call(EV, "handoffs.close", { id: ev.id, outcome: "complete", to: "ar", note: "Patient not eligible on DOS, plan termed 10/31. AR to bill the patient" }));
  ok("Done: to the AR biller", d.ok, d.e);
  const src = (await hos(id)).find((x) => x.id === h.id);
  ok("the Submission step closes as sent back (EV: needs AR)", src.status === "back" && src.reason === "EV: needs AR", src);
  const c = await claim(id);
  ok("the claim is first on Arun's list today", c.assigned_to === U("Arun Agent").id && c.state === "assigned" && c.first_up === 1, await brief(id));
});
await part("EV sends it on to Posting, or is refused while another desk has it", async () => {
  const { id, h } = await subOf(); await toEv(h.id);
  const ev = (await hos(id)).find((x) => x.dept === "ev");
  ok("to Posting while Submission still has it: refused", !(await T(() => call(EV, "handoffs.close", { id: ev.id, outcome: "complete", to: "posting", note: "Should go to posting, payment found" }))).ok);
  ok("to Submission (its own desk) works", (await T(() => call(EV, "handoffs.close", { id: ev.id, outcome: "complete", to: "submission", note: "Coverage active, member ID ok" }))).ok);
});
await part("A team lead's review sends a claim to EV; EV sends it back to the biller", async () => {
  const id = next1(); await save(AR, id, SAAG0.fu);
  await call(AR, "queue.escalate", { id, reason: "Need help", note: "Eligibility looks wrong, please check" }).catch(() => {});
  await sql("UPDATE claims SET escalated = 1, escalated_at = ?, escalated_by = ? WHERE id = ?", Date.now(), U("Arun Agent").id, id);
  const rv = await T(() => call(TI, "attention.review", { id, why: "Eligibility question", reviewed: "Checked the notes and the plan", findings: "The plan may have termed", next: "EV please verify eligibility on DOS", route: "dept", dept: "ev" }));
  ok("Review › Send it to EV", rv.ok && rv.r.to === "EV", rv.e || rv);
  const ev = (await hos(id)).find((x) => x.dept === "ev" && x.status === "pending");
  ok("an EV step from AR (review)", ev && ev.from_dept === "review", ev);
  ok("the claim waits With EV", (await claim(id)).handoff_status === "with_ev", await brief(id));
  const L = await evList(); ok("on Eva's list", L.some((x) => x.id === ev.id));
  const d = await T(() => call(EV, "handoffs.close", { id: ev.id, outcome: "complete", note: "Verified: active on DOS, member ID MER884213, primary" }));
  ok("Done (who sent it) goes to the AR biller", d.ok && d.r.went === "ar", d);
  const c = await claim(id); ok("first on Arun's list", c.assigned_to === U("Arun Agent").id && c.state === "assigned" && c.first_up === 1, await brief(id));
});
await part("Who may do what", async () => {
  const { id, h } = await subOf(); await toEv(h.id);
  const ev = (await hos(id)).find((x) => x.dept === "ev");
  ok("a biller cannot mark EV's step", !(await T(() => call(AR, "handoffs.close", { id: ev.id, outcome: "complete", note: "a biller trying it here" }))).ok);
  ok("Quin cannot mark EV's step", !(await T(() => call(QU, "handoffs.close", { id: ev.id, outcome: "complete", note: "submission trying it here" }))).ok);
  ok("EV cannot send its step to AR as 'back'", !(await T(() => call(EV, "handoffs.close", { id: ev.id, outcome: "back", reason: "x", note: "not a choice for EV" }))).ok);
  ok("Eva still cannot open claims not sent to EV", !(await T(() => call(EV, "claims.get", { id: next1() }))).ok);
  ok("Eva cannot read the claims list", !(await T(() => call(EV, "claims.list", { client_id: sun.id }))).ok);
  const cnt = await call(EV, "handoffs.count", {}); ok("Eva's count has ev_n, not the desk count", cnt.ev_n >= 1 && !(cnt.depts || []).includes("ev"), cnt);
});
S("The code and the rules");
{
  const W = fs.readFileSync(new URL("../../worker.js", import.meta.url), "utf8");
  const rules = fs.readdirSync(new URL("../../docs/rules/", import.meta.url)).map((f) => fs.readFileSync(new URL("../../docs/rules/" + f, import.meta.url), "utf8")).join("\n");
  ok("version 2.189.0 or later", (/const VERSION = "2\.[2-9]\d\d\.\d+"/.test(W) || /const VERSION = "2\.(189|19\d)\.\d+"/.test(W)));
  ok("the rules say it", /Need assistance from EV/.test(rules));
}
const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
