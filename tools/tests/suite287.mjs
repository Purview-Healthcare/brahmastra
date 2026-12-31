/* Suite 287 (owner, 31 Dec 2026, server 2.304.0 / page 2.352.0): "need to submit but by whom? By Purview team or by client", "bucket is must, depending
   on bucket claim will go", the same for payment posting. Purview goes to our desk, Client never reaches one; a claim already marked the client's, or submitted, says so before the biller saves.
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
const CNF = { status: "Claim Not On File", sub_status: "Exam & Material" };
const SAAG = { pur: { ...CNF, action: "Need to submit", bucket: "Purview", effective: "Pending-Submission" }, cli: { ...CNF, action: "Need to submit by client", bucket: "Purview", effective: "Pending-Submission" }, old: { ...CNF, action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" } };
const W = fs.readFileSync(new URL("../../lib/saag.js", import.meta.url), "utf8"), win = {}; new Function("window", W)(win); const M = win.SAAG;
S("The list");
const at = (a) => M.rows.filter((r) => M.actions[r[2]] === a).map((r) => r[0] + "|" + r[1]).sort().join(), eff = [...new Set(M.rows.filter((r) => M.actions[r[2]] === "Need to submit by client").map((r) => M.effective[r[3]]))];
ok("Need to submit by client is offered wherever Need to submit is", at("Need to submit") === at("Need to submit by client") && at("Need to submit").length > 0);
ok("and is always the client's", eff.join() === "Pending-Client Assistance", eff);
const last = (id) => row1("SELECT * FROM notes WHERE claim_id = ? AND kind = 'work' ORDER BY created_at DESC LIMIT 1", id);
const saveBy = (who, id, saag, by) => call(who, "queue.complete", { id, saag, note: { ...NOTE(), submit_by: by }, desk: true });
await part("Where it goes", async () => {
  const ids = await give("Arun Agent", 4); for (const id of ids) await call(AR, "queue.open", { id }).catch(() => {});
  const go = async (id, sg, by) => { await call(AR, "queue.open", { id }); await saveBy(AR, id, sg, by); return [await claim(id), await last(id)]; };
  const [, n0] = await go(ids[0], SAAG.pur, "Purview team"); ok("Purview team: at the Submission desk", !!(await openH(ids[0], "submission")), await brief(ids[0])); ok("the note says SUBMIT BY: Purview team", /\| SUBMIT BY: Purview team \| SAAG: /.test(n0.comment), n0.comment);
  const [c1, n1] = await go(ids[1], SAAG.cli, "Client");
  ok("Client: no desk at all", !(await hos(ids[1])).length, await hos(ids[1])); ok("Client: bucket Client, Pending-Client Assistance, with a follow-up date", c1.last_bucket === "Client" && c1.last_effective === "Pending-Client Assistance" && !!c1.follow_up_on, await brief(ids[1]));
  ok("the note says SUBMIT BY: Client", /SUBMIT BY: Client/.test(n1.comment), n1.comment);
  const q = (await call(QU, "handoffs.list", { client_id: sun.id, dept: "submission", view: "open" })).rows.map((h) => h.claim_id); ok("the submitter sees the Purview one, never the client's", q.includes(ids[0]) && !q.includes(ids[1]), q);
  const [, n2] = await go(ids[2], SAAG.old, undefined); ok("a page opened before the change still saves, to Submission", !!(await openH(ids[2], "submission")) && !/SUBMIT BY/.test(n2.comment));
  const [, n3] = await go(ids[3], SAAG.cli, "Purview team"); ok("the action decides: by client is never kept as Purview team", /SUBMIT BY: Client/.test(n3.comment));
  await call(TI, "notes.update", { id: n1.id, saag: SAAG.pur, note: { ...NOTE(), submit_by: "Purview team" } }).catch(async (e) => ok("edit op", false, e.message));
  ok("edited from Client to Purview team: goes to Submission", !!(await openH(ids[1], "submission")), await brief(ids[1]));
});
ok("Need to post by client is offered wherever Need to Post is, always the client's", at("Need to Post/Posting Correction") === at("Need to post by client") && M.rows.filter((r) => M.actions[r[2]] === "Need to post by client").every((r) => M.effective[r[3]] === "Pending-Client Assistance"));
await part("The bucket decides", async () => {
  const ids = await give("Arun Agent", 5), pay = (b, by) => ({ saag: { ...SAAG0.post, bucket: b }, note: { ...NOTE("Paid per the EOB, to post"), remit: { mode: "eob" }, ...(by ? { post_by: by } : {}) }, desk: true });
  const go = async (id, p) => { await call(AR, "queue.open", { id }); await call(AR, "attachments.add", { claim_id: id, name: "eob.pdf", type: "application/pdf", data: PDF }); await call(AR, "queue.complete", { id, ...p }); return [await claim(id), await last(id)]; };
  const [c0, n0] = await go(ids[0], pay("Client"));
  ok("Need to Post, bucket Client: no desk", !(await hos(ids[0])).length, await hos(ids[0]));
  ok("it stays open with AR: completed, bucket Client, a follow-up date", c0.state === "completed" && c0.last_bucket === "Client" && c0.last_effective === "Pending-Client Assistance" && !!c0.follow_up_on, await brief(ids[0]));
  ok("saved as Need to post by client, and the note says POST BY: Client", n0.action === "Need to post by client" && /\| POST BY: Client \| SAAG: /.test(n0.comment) && !/SUBMIT BY/.test(n0.comment), n0.comment);
  const [c1, n1] = await go(ids[1], pay("Purview", "Purview team")); ok("bucket Purview: at Payment posting", !!(await openH(ids[1], "posting")) && c1.last_bucket === "Purview" && /POST BY: Purview team/.test(n1.comment), n1.comment);
  const [, n2] = await go(ids[2], pay("Closed")); ok("a page opened before the change still saves, to Payment posting", !!(await openH(ids[2], "posting")) && !/POST BY/.test(n2.comment));
  await call(TI, "notes.update", { id: n0.id, saag: { ...SAAG0.post, bucket: "Purview" }, note: { ...NOTE("Paid per the EOB, to post"), remit: { mode: "eob" }, post_by: "Purview team" } });
  ok("edited from Client to Purview: goes to Payment posting", !!(await openH(ids[0], "posting")), await brief(ids[0]));
  await call(AR, "queue.open", { id: ids[3] }); await call(AR, "queue.complete", { id: ids[3], saag: { ...SAAG.old, bucket: "Client" }, note: NOTE(), desk: true }); const n3 = await last(ids[3]);
  ok("Need to Resubmit, bucket Client: no desk, saved as Need to submit by client", !(await hos(ids[3])).length && n3.action === "Need to submit by client" && /SUBMIT BY: Client/.test(n3.comment), n3.comment);
  await call(AR, "queue.open", { id: ids[4] }); await sql("UPDATE clients SET pay_close = 'pms' WHERE id = ?", sun.id);
  await call(AR, "queue.complete", { id: ids[4], saag: { ...SAAG0.post, bucket: "Client" }, note: { ...NOTE(), pms_closed: true }, desk: true }); const c4 = await claim(ids[4]), n4 = await last(ids[4]); await sql("UPDATE clients SET pay_close = '' WHERE id = ?", sun.id);
  ok("a client closed in the PMS: closes as before, no by whom", c4.state === "closed" && n4.action === "Need to Post/Posting Correction" && !/POST BY/.test(n4.comment), n4.comment);
});
await part("The warning", async () => {
  const ids = await give("Bela Agent", 5), cs = []; for (const id of ids) cs.push(await claim(id));
  const m = (c, status, day, payer = c.payer) => sql("INSERT INTO subled_master (client_id, uid, ckey, payer, ctype, status, note, by_name, day, at) VALUES (?,?,?,?,'Medical',?,?,?,?,1)", sun.id, c.claim_no + "-" + payer + day, "claim:" + String(c.claim_no).toLowerCase().replace(/\s+/g, ""), payer, status, "Glasses claim", "Test Submitter", day);
  const see = async (id) => (await call(BE, "queue.open", { id })).claim.submitted_before;
  await m(cs[0], "Client Responsibility", "2026-08-26"); await m(cs[1], "Submitted", "2026-10-28"); await m(cs[2], "Client Responsibility", "2026-08-26", "Zenith Other Plan"); await m(cs[3], "Untouched", "2026-08-26");
  const a = await see(ids[0]), b = await see(ids[1]);
  ok("marked the client's: says so, with the note, who and when", a && a.g === "client" && a.note === "Glasses claim" && a.by === "Test Submitter" && a.day === "2026-08-26", a); ok("submitted: says so", b && b.g === "sent" && b.day === "2026-10-28", b);
  ok("another insurance of the same claim number says nothing", !(await see(ids[2])), cs[2].payer); ok("a row nobody worked says nothing", !(await see(ids[3]))); ok("no record: nothing", !(await see(ids[4])));
  await sql("INSERT INTO ledgers (id, client_id, kind, month, title, drive_id, item_id, name, path, web_url, mode, history, active, created_at, created_by_name) VALUES ('L9',?,'submission','2026-08','Aug 2026','d','i','n','p','','would',1,1,1,'t')", sun.id);
  const led = (rid, c, st, resp, day) => sql("INSERT INTO ledger_rows (ledger_id, rid, claim_no, next_step, data_json, work_day, first_at, updated_at) VALUES ('L9',?,?,?,?,?,1,1)", rid, c.claim_no, st === "Submitted" ? "Submitted - AR follow up" : "Submission to check", JSON.stringify({ Payer: c.payer, Status: st, Responsibility: resp, Comment: "Glasses" }), day);
  await led("r1", cs[4], "Not submitted", "Office responsibility", "2026-11-01"); const e = await see(ids[4]); ok("ledger row with Office responsibility: the client's", e && e.g === "client" && /Aug 2026/.test(e.from), e);
  await led("r2", cs[0], "Submitted", "MBC responsibility", "2026-11-05"); const f = await see(ids[0]); ok("the one worked last says it", f && f.g === "sent" && f.day === "2026-11-05", f);
});
const src = fs.readFileSync(new URL("../../app/app.jsx", import.meta.url), "utf8");
S("The page"); ok("a must before saving", /if \(!saag\.bucket\) missing\.push\(ask \? `the bucket: Purview or Client/.test(src)); ok("the bucket is never filled in by itself for these", /isAsk\(a\) && !BY_CLIENT\.test\(a\) \? ""/.test(src));
const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
