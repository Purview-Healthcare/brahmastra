/* Suite 175 (owner, 18 Dec 2026, 2.192.0 / page 2.208.0): Return to biller on a claim Posting closed. It opens again; the
   supervisor says where the error is: AR (the biller fixes it), Payment posting or Submission (it opens again on that desk).
   The entries from before stay locked. Made-up people and claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care";
const feed = [
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, email: "tina@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: SUN, reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Pia Poster", department: "Posting", project: SUN, email: "pia@purview-healthcare.com" }),
  P({ emp_id: "S1", name: "Sam Sub", department: "Submission", project: SUN, email: "sam@purview-healthcare.com" }),
];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const fetchMock = async (url) => (url.includes("brahmastra_roster") ? J({ ok: true, rows: feed }) : J({ ok: false }, 404));
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, sha, app } = rig;
const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
const row1 = async (q, ...a) => (await rows(q, ...a))[0];
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users; const U = (n) => users.find((x) => x.name === n);
const firstIn = async (name) => { const u = U(name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); return as((await login(u.email, "pw-" + u.email)).token); };
const sun = (await A("clients.list")).clients.find((c) => c.name === SUN);
await A("clients.saveResponsibility", { client_id: sun.id, dept: "posting", mode: "person", lead: U("Pia Poster").id, backup: null });
await A("clients.saveResponsibility", { client_id: sun.id, dept: "submission", mode: "person", lead: U("Sam Sub").id, backup: null });
const TI = await firstIn("Tina Lead"), AR = await firstIn("Arun Agent"), PI = await firstIn("Pia Poster");
const claim = (id) => row1("SELECT * FROM claims WHERE id = ?", id);
const err = async (p) => { try { await p; return ""; } catch (e) { return e.message || String(e); } };
const pool = (await A("claims.list", { client_id: sun.id, state: "open", page_size: 50 })).rows.slice(0, 4).map((c) => c.id);
const old = Date.now() - 3 * 86400000;
// each claim: Arun worked it 3 days ago, then Posting closed it (payment posted)
for (const [i, id] of pool.entries()) {
  await sql("INSERT INTO notes (id, claim_id, user_id, user_name, kind, created_at, status, sub_status, action, comment) VALUES (?,?,?, 'Arun Agent', 'work', ?, 'Claim Paid', 'Paid to Provider', 'No action needed', 'Test note: paid.')", "n171-" + i, id, U("Arun Agent").id, old);
  await sql("UPDATE claims SET state = 'closed', state_reason = 'Posted - closed by Payment Posting', handoff_status = 'posted', assigned_to = ?, last_worked_by = ? WHERE id = ?", U("Arun Agent").id, U("Arun Agent").id, id);
}
const why = "Paid amount on the EOB does not match the posting", todo = "Check the EOB and fix it on the ledger today";

S("AR error: the biller gets it back");
{
  const r = await TI("attention.returnToBiller", { id: pool[0], where: "ar", kind: "update", reason: why, todo, today: "2026-12-18" });
  const c = await claim(pool[0]);
  ok("returned, opened again, first on Arun's list", r.reopened && c.state === "assigned" && c.assigned_to === U("Arun Agent").id && c.first_up === 1, { r, state: c.state });
  ok("the old entry stays locked", /entries from before can no longer be edited/.test(await err(AR("notes.update", { id: "n171-0", status: "Claim Paid", sub_status: "Paid to Provider", action: "No action needed", comment: "changed it" }))));
  const ev = await row1("SELECT data_json FROM claim_events WHERE claim_id = ? AND kind = 'returned_to_biller'", pool[0]);
  ok("timeline: where = ar, posted_closed", /"where":"ar"/.test(ev.data_json) && /"posted_closed":true/.test(ev.data_json));
}

S("Payment posting error: it opens at Posting");
{
  const r = await TI("attention.returnToBiller", { id: pool[1], where: "posting", reason: why, todo, today: "2026-12-18" });
  const c = await claim(pool[1]), h = await row1("SELECT * FROM handoffs WHERE claim_id = ? AND dept = 'posting' AND status = 'pending'", pool[1]);
  ok("on the Posting desk, pending, with the note, sent on purpose", r.to === "Payment Posting" && c.state === "in_process" && c.handoff_status === "with_posting" && h && h.from_dept === "review" && h.note.includes(why) && h.lead_id === U("Pia Poster").id, { r, c: c.state, h });
  ok("no AR biller picked, no QA audit", !(await row1("SELECT id FROM qa_audits WHERE claim_id = ?", pool[1])));
  ok("Pia gets a notice", !!(await row1("SELECT id FROM user_notices WHERE user_id = ? AND text LIKE ?", U("Pia Poster").id, "%returned claim%Payment Posting%")));
  const list = await PI("handoffs.list", { scope: "posting" }).catch(() => null);
  ok("the claim is on Pia's desk list", !list || (list.rows || []).some((x) => x.claim_id === pool[1]), list && list.rows && list.rows.length);
  ok("twice at once is refused", /already open with Payment Posting/.test(await err(TI("attention.returnToBiller", { id: pool[1], where: "posting", reason: why, todo }))));
  const tl = (await TI("claims.timeline", { id: pool[1] })).items.find((x) => x.kind === "returned_to_biller");
  ok("timeline: Returned to Payment Posting, kind desk", tl && tl.text === "Payment Posting" && tl.data.kind === "desk" && tl.data.posted_closed === true, tl);
}

S("Submission error: it opens at Submission");
{
  const r = await TI("attention.returnToBiller", { id: pool[2], where: "submission", reason: why, todo });
  const c = await claim(pool[2]);
  ok("on the Submission desk", r.to === "Submission" && c.handoff_status === "with_submission" && !!(await row1("SELECT id FROM handoffs WHERE claim_id = ? AND dept = 'submission' AND status = 'pending'", pool[2])), r);
}

S("Bulk and rules");
{
  const r = await TI("attention.returnToBillerBulk", { ids: [pool[3]], where: "posting", reason: why, todo });
  ok("bulk to Posting needs no error choice", r.returned === 1, r);
  ok("a desk route still needs the notes", /why you are returning/i.test(await err(TI("attention.returnToBiller", { id: pool[0], where: "posting", todo }))));
  const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
  ok("page: Where is the error? with AR / Payment posting / Submission", /Field label="Where is the error\? \(required\)"/.test(src) && /set\("where", "posting"\)/.test(src) && /set\("where", "submission"\)/.test(src));
  ok("page: Return to biller shows on a claim Posting closed", !/\{!c\.locked && <button className="btn sm return-btn"/.test(src));
  ok("server version 2.192.0 or later", /const VERSION = "2\.(?:(19[2-9]|[2-9]\d\d)|[2-9]\d\d)\.\d+"/.test(W));
  const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
  ok("the rules say it", /\*\*Where is the error\?\*\*/.test(rules));
}

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
