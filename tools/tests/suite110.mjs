/* Suite 110 (owner, 14 Dec 2026, 2.143.0): the SAAG fix. Need to allow some time is an action, Correction, Resubmission &
   Reprocessing a sub-status; only Need to Resubmit goes to the Submission desk; Need to Submit Paper Claim is the client's
   (bucket Client, no desk); claims at Submission by mistake go back to AR from a team lead list; spellings fixed, twins merged.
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
const SG = rig.app.SAAG || {};
S("The SAAG list");
{
  const W = fs.readFileSync(new URL("../../lib/saag.js", import.meta.url), "utf8"); const win = {}; new Function("window", W)(win); const M = win.SAAG;
  const subsOf = (st) => [...new Set(M.rows.filter((r) => M.statuses[r[0]] === st).map((r) => M.subStatuses[r[1]]))];
  const actsOf = (st, sub) => M.rows.filter((r) => M.statuses[r[0]] === st && M.subStatuses[r[1]] === sub).map((r) => M.actions[r[2]]);
  ok("Need to allow some time is an action, not a sub-status", M.actions.includes("Need to allow some time") && !M.subStatuses.includes("Need to allow some time"));
  ok("Claim In Process has sub-statuses: Recently Billed, Recently processed, Under review, Pending for Additional Info", ["Recently Billed", "Recently processed", "Under review", "Pending for Additional Info"].every((x) => subsOf("Claim In Process").includes(x)), subsOf("Claim In Process"));
  ok("…each with the action Need to allow some time", actsOf("Claim In Process", "Under review").includes("Need to allow some time"));
  ok("Correction, Resubmission & Reprocessing is a sub-status (Denied, Rejected, Partially Paid, Paid), not an action", M.subStatuses.includes("Correction, Resubmission & Reprocessing") && !M.actions.includes("Correction, Resubmission & Reprocessing")
    && actsOf("Claim Denied", "Correction, Resubmission & Reprocessing").includes("Need to submit"));
  ok("spellings fixed", !/Inconsistanat|Recentally|Mediciad|Avalable|Contarct|more then|toCountycare/.test(JSON.stringify(M)));
  ok("twins merged: one Max Benefit Reached/Unit Issue, one Incorrect Mem ID/DOB/Demo/Eligibility", !M.subStatuses.includes("Max Benefit Reached") && !M.subStatuses.includes("Incorrect Mem ID/DOB/Demo")
    && subsOf("Claim Rejected").includes("Max Benefit Reached/Unit Issue") && subsOf("Claim Rejected").includes("Incorrect Mem ID/DOB/Demo/Eligibility"));
}
const SAAG = {
  resub: { status: "Claim Denied", sub_status: "Correction, Resubmission & Reprocessing", action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" },
  paper: { status: "Claim Denied", sub_status: "Correction, Resubmission & Reprocessing", action: "Need to Submit Paper Claim", bucket: "Client", effective: "Pending-Client Assistance" },
  wait: { status: "Claim In Process", sub_status: "Under review", action: "Need to allow some time", bucket: "Payer", effective: "Pending-Collectible Insurance" },
};
await part("Only Need to Resubmit goes to Submission", async () => {
  const ids = await give("Arun Agent", 3);
  await save(AR, ids[0], SAAG.resub); await save(AR, ids[1], SAAG.paper); await save(AR, ids[2], SAAG.wait);
  ok("Need to Resubmit: at the Submission desk", !!(await openH(ids[0], "submission")), await brief(ids[0]));
  ok("Need to Submit Paper Claim: no desk; bucket Client, Pending-Client Assistance", !(await openH(ids[1], "submission")) && (await claim(ids[1])).last_bucket === "Client" && (await claim(ids[1])).last_effective === "Pending-Client Assistance", await brief(ids[1]));
  ok("Need to allow some time: stays with AR, no desk", !(await openH(ids[2], "submission")) && !(await openH(ids[2], "posting")), await brief(ids[2]));
  const [pid] = await give("Arun Agent", 1);
  await save(AR, pid, { ...SAAG.paper, bucket: "Purview", effective: "Pending-Purview internal review" });
  ok("a paper claim is the client's whatever bucket is sent (Client, no desk)", (await claim(pid)).last_bucket === "Client" && !(await openH(pid, "submission")), await brief(pid));
});
await part("Claims at Submission by mistake: the team lead returns them", async () => {
  const [id] = await give("Arun Agent", 1);
  await save(AR, id, SAAG.resub);
  const h = await openH(id, "submission");
  await sql("UPDATE handoffs SET saag_action = 'Correction, Resubmission & Reprocessing' WHERE id = ?", h.id);   // sent the old way
  const l = await call(TI, "handoffs.misrouted", {});
  ok("listed for the team lead", l.rows.some((r) => r.id === h.id));
  ok("a biller cannot see or return them", !(await T(() => call(AR, "handoffs.misrouted", {}))).ok && !(await T(() => call(AR, "handoffs.returnMisrouted", { ids: [h.id], note: "back to AR please" }))).ok);
  ok("a reason is needed", !(await T(() => call(TI, "handoffs.returnMisrouted", { ids: [h.id], note: "" }))).ok);
  // 2.171.0 (owner): no separate list; the team lead's Needs attention moves it into Sent back to AR › By Submission at once
  await call(TI, "attention.count", {});
  const h2 = (await hos(id)).find((x) => x.id === h.id), c = await claim(id);
  ok("the team lead's look returns it: Sent back by Submission, with the reason on the claim", h2.status === "back" && /by mistake/.test(h2.reason) && c.handoff_status === "submission_back", [h2.status, h2.reason, c.handoff_status]);
  ok("it shows in Sent back to AR (from desks)", (await call(TI, "attention.fromDesks", {})).rows.some((x) => x.claim_id === id));
  ok("no longer listed", !(await call(TI, "handoffs.misrouted", {})).rows.some((x) => x.id === h.id));
});
S("The page and the rules");
{
  const src = fs.readFileSync(new URL("../../app/app.jsx", import.meta.url), "utf8"), W = fs.readFileSync(new URL("../../worker.js", import.meta.url), "utf8");
  const rules = fs.readdirSync(new URL("../../docs/rules/", import.meta.url)).map((f) => fs.readFileSync(new URL("../../docs/rules/" + f, import.meta.url), "utf8")).join("\n");
  ok("routes: only Need to submit (old word Need to Resubmit) to Submission (server and page)", /\[\/\^\(Need to submit\|Need to Resubmit\)\$\/i, "submission"\]/.test(W) && /\/\^\(Need to submit\|Need to Resubmit\)\$\/i\.test\(action \|\| ""\) \? "Pending-Submission" : \/\^\(Client to refile\|Need to submit by client\|Need to post by client\|Need to Submit Paper Claim\)\$\/i\.test\(action \|\| ""\) \? "Pending-Client Assistance"/.test(src));
  ok("the bucket is locked for routed actions (paper claim: Client)", /disabled=\{!!ROUTED_EFFECTIVE\(saag\.action\)\}/.test(src) && /"Pending-Client Assistance": "Client"/.test(W));
  ok("Needs attention: no At Submission by mistake list (owner, 16 Dec 2026): a team lead's look moves them into Sent back to AR › By Submission", !/At Submission by mistake"\]/.test(src) && !/function MisroutedView\(/.test(src));
  ok("old words still read in client files", /"recentally billed": "Recently Billed"/.test(src));
  ok("version 2.143.0 or later", /const VERSION = "2\.(14[3-9]|1[5-9]\d|[2-9]\d\d)\.\d+"/.test(W));
  ok("the rules say it", /## SAAG fix/.test(rules));
}
const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
