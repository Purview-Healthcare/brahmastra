/* Suite 120 (owner, 15 Dec 2026, 2.155.0): four new resubmission actions, no old one dropped. Need to submit goes to
   Submission (like Need to Resubmit), Client to refile is the client's (no desk), Sent to reprocess and Resubmission
   Completed by AR stay with AR (payer follow-up).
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
const W = fs.readFileSync(new URL("../../lib/saag.js", import.meta.url), "utf8"); const win = {}; new Function("window", W)(win); const M = win.SAAG;
const actsOf = (st, sub) => M.rows.filter((r) => M.statuses[r[0]] === st && M.subStatuses[r[1]] === sub).map((r) => M.actions[r[2]]);
const effOf = (st, sub, a) => { const r = M.rows.find((x) => M.statuses[x[0]] === st && M.subStatuses[x[1]] === sub && M.actions[x[2]] === a); return r ? M.effective[r[3]] : null; };
{
  const CRR = "Correction, Resubmission & Reprocessing";
  ok("the 4 actions are in the list", ["Need to submit", "Client to refile", "Sent to reprocess", "Resubmission Completed by AR"].every((a) => M.actions.includes(a)), M.actions);
  ok("no old action dropped: Need to Resubmit, REPROCESS, Need to Submit Paper Claim stay", ["Need to Resubmit", "REPROCESS", "Need to Submit Paper Claim"].every((a) => M.actions.includes(a)));
  for (const st of ["Claim Denied", "Claim Rejected", "Partially Paid", "Claim Paid"]) ok(st + " › " + CRR + ": all 4 offered", ["Need to submit", "Client to refile", "Sent to reprocess", "Resubmission Completed by AR"].every((a) => actsOf(st, CRR).includes(a)), actsOf(st, CRR));
  ok("Claim Not On File › Claim available in Clearing House: all 4 offered", ["Need to submit", "Client to refile", "Sent to reprocess", "Resubmission Completed by AR"].every((a) => actsOf("Claim Not On File", "Claim available in Clearing House").includes(a)), actsOf("Claim Not On File", "Claim available in Clearing House"));
  ok("Effective: Resubmission Completed by AR and Sent to reprocess = Pending-Collectible Insurance; Client to refile = Pending-Client Assistance",
    effOf("Claim Denied", CRR, "Resubmission Completed by AR") === "Pending-Collectible Insurance" && effOf("Claim Denied", CRR, "Sent to reprocess") === "Pending-Collectible Insurance" && effOf("Claim Denied", CRR, "Client to refile") === "Pending-Client Assistance");
  ok("Bill to Vision Plan takes only Need to Resubmit and Need to submit", JSON.stringify(actsOf("Claim Denied", "Bill to Vision Plan").sort()) === JSON.stringify(["Need to Resubmit", "Need to submit"]), actsOf("Claim Denied", "Bill to Vision Plan"));
}
const CRR = "Correction, Resubmission & Reprocessing";
const SAAG = {
  sub: { status: "Claim Denied", sub_status: CRR, action: "Need to submit", bucket: "Purview", effective: "Pending-Submission" },
  old: { status: "Claim Denied", sub_status: CRR, action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" },
  client: { status: "Claim Denied", sub_status: CRR, action: "Client to refile", bucket: "Purview", effective: "Pending-Purview internal review" },
  done: { status: "Claim Denied", sub_status: CRR, action: "Resubmission Completed by AR", bucket: "Payer", effective: "Pending-Collectible Insurance" },
  repro: { status: "Claim Denied", sub_status: CRR, action: "Sent to reprocess", bucket: "Payer", effective: "Pending-Collectible Insurance" },
};
await part("Where each action sends the claim", async () => {
  const ids = await give("Arun Agent", 5);
  await save(AR, ids[0], SAAG.sub); await save(AR, ids[1], SAAG.old); await save(AR, ids[2], SAAG.client); await save(AR, ids[3], SAAG.done); await save(AR, ids[4], SAAG.repro);
  ok("Need to submit: at the Submission desk", !!(await openH(ids[0], "submission")), await brief(ids[0]));
  ok("Need to Resubmit (old word): still at the Submission desk", !!(await openH(ids[1], "submission")), await brief(ids[1]));
  const c2 = await claim(ids[2]);
  ok("Client to refile: no desk; bucket Client, Pending-Client Assistance", !(await openH(ids[2], "submission")) && c2.last_bucket === "Client" && c2.last_effective === "Pending-Client Assistance", await brief(ids[2]));
  for (const [i, n] of [[3, "Resubmission Completed by AR"], [4, "Sent to reprocess"]]) {
    const c = await claim(ids[i]);
    ok(n + ": stays with AR (no desk), bucket Payer, with a follow-up date", !(await openH(ids[i], "submission")) && !(await openH(ids[i], "posting")) && c.last_bucket === "Payer" && !!c.follow_up_on, await brief(ids[i]));
  }
  const l = await call(TI, "handoffs.misrouted", {});
  ok("Need to submit and Need to Resubmit are not 'at Submission by mistake'", ![ids[0], ids[1]].some((id) => l.rows.some((r) => r.claim_id === id)));
});
S("The page and the rules");
{
  const src = fs.readFileSync(new URL("../../app/app.jsx", import.meta.url), "utf8"), WK = fs.readFileSync(new URL("../../worker.js", import.meta.url), "utf8");
  const rules = fs.readdirSync(new URL("../../docs/rules/", import.meta.url)).map((f) => fs.readFileSync(new URL("../../docs/rules/" + f, import.meta.url), "utf8")).join("\n");
  ok("client files: the new words read, the old ones keep theirs", /"client to refile": "Client to refile", "sent to reprocess": "Sent to reprocess"/.test(src) && /"sent back to reprocess": "REPROCESS"/.test(src));
  ok("misrouted check knows both words", /NOT IN \('Need to submit', 'Need to Resubmit', ''\)/.test(WK) && !/NOT IN \('Need to Resubmit', ''\)/.test(WK));
  ok("version 2.155.0 or later", (/const VERSION = "2\.[2-9]\d\d\.\d+"/.test(WK) || /const VERSION = "2\.(15[5-9]|1[6-9]\d)\.\d+"/.test(WK)));
  ok("the rules say it", /## Resubmission actions/.test(rules));
}
const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
