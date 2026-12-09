/* Suite 79 (2.123.0 / page 2.137.0): desks send claims to AR, and the posting rule for a balance left.
   1) Payment posting and Submission people (and their supervisors) send claims that need AR's help, one by one or from their Excel
      (desk.toAR). A new or unassigned claim is held off the pool (In process) and lands in Needs attention › Sent back for the
      client's AR team leads and everyone the client is shared with; a claim on a biller's list goes first on that list.
   2) Posting a payment that leaves a balance needs a reason and a next action; "No action needed" only for "Claim already posted"
      (confirmed); Other needs a comment; more than the balance is a credit to review; negatives are refused; a balance changed by
      someone else is re-checked; the same check number twice warns. A balance left goes to the team lead and does not close.
   Made-up people and claims only. */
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
const todayIso = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const PDF = Buffer.from("%PDF-1.4 made-up eob\n%%EOF").toString("base64");
const SAAG_POST = { status: "Claim Paid", sub_status: "EOB Available", action: "Need to Post/Posting Correction", bucket: "Closed", effective: "AR Closed-Pending Posting" };
const give = async (name, n, client) => { const pool = (await A("claims.list", { client_id: client.id, state: "open", page_size: 300 })).rows.filter((c) => !c.assigned_to).slice(0, n);
  await A("alloc.apply", { client_id: client.id, assignments: pool.map((c) => ({ id: c.id, user_id: U(name).id })) }); return pool.map((c) => c.id); };
const save = async (who, id) => { await who("attachments.add", { claim_id: id, name: "eob.pdf", type: "application/pdf", data: PDF }); await who("queue.open", { id });
  return who("queue.complete", { id, saag: SAAG_POST, note: { source: "Portal", findings: "Checked the payer portal, made-up note" }, desk: true }); };
const openH = async (id, dept) => (await rows("SELECT * FROM handoffs WHERE claim_id = ? AND dept = ? AND status IN ('pending','assigned','client') ORDER BY created_at DESC, rowid DESC", id, dept))[0];
const claim = (id) => row1("SELECT * FROM claims WHERE id = ?", id);
const bells = async (name) => (await rows("SELECT text FROM user_notices WHERE user_id = ? ORDER BY at", U(name).id)).map((x) => x.text);
const W = "Need help from AR on this claim, made-up";


S("Who may send claims to AR");
{
  const one = { claim_no: "NEW-79001", patient: "Made Up One", dos: "2026-10-01", payer: "Made Up Payer", balance: 120 };
  let r = await T(() => AR("desk.toAR", { client_id: sun.id, dept: "posting", reason: "Eligibility issue", note: W, claims: [one] }));
  ok("an AR biller cannot send claims to AR", !r.ok && r.status === 403, r);
  r = await T(() => QU("desk.toAR", { client_id: sun.id, dept: "posting", reason: "Eligibility issue", note: W, claims: [one] }));
  ok("a Submission person cannot send as Payment posting", !r.ok && r.status === 403, r);
  r = await T(() => PI("desk.toAR", { client_id: sun.id, dept: "posting", reason: "Eligibility issue", note: W, claims: [] }));
  ok("an empty list is refused", !r.ok && r.status === 400, r);
}

let newId;
S("A fresh claim from Payment posting");
{
  const r = await T(() => PI("desk.toAR", { client_id: sun.id, dept: "posting", reason: "Eligibility issue", note: W, today: todayIso,
    claims: [{ claim_no: "NEW-79001", patient: "Made Up One", dos: "2026-10-01", payer: "Made Up Payer", balance: 120, row: 2 },
      { claim_no: "", patient: "", dos: "", row: 3 }, { claim_no: "NEW-79002", patient: "Made Up Two", dos: "2026-10-02", note: "x", row: 4 }] }));
  ok("sent: 1 added, 2 skipped with the row and why", r.ok && r.r.added === 1 && r.r.skipped.length === 2 && r.r.skipped.some((s) => s.row === 3) && r.r.skipped.some((s) => s.row === 4 && /few words/.test(s.why)), r);
  const c = await row1("SELECT * FROM claims WHERE client_id = ? AND claim_no = 'NEW-79001'", sun.id); newId = c && c.id;
  ok("the new claim is held: In process, nobody's, tagged Payment Posting needs assistance from AR", c && c.state === "in_process" && !c.assigned_to && c.handoff_status === "posting_back" && /needs assistance from AR/.test(c.state_reason), c);
  const pool = (await A("claims.list", { client_id: sun.id, state: "open", page_size: 500 })).rows;
  ok("it is not in the open pool (the 5 PM run skips it)", !pool.some((x) => x.id === newId));
  const tl = (await TI("attention.fromDesks")).rows;
  ok("the team lead sees it in Needs attention › Sent back", tl.some((x) => x.claim_id === newId), tl.map((x) => x.claim_no));
  ok("another client's team lead does not", !(await LA("attention.fromDesks")).rows.some((x) => x.claim_id === newId));
  // Sunrise shared with Lara (Lakeview's team lead), as a client is shared with more people: she sees and hears of the next ones
  await A("clients.accessSave", { client_id: sun.id, user_id: U("Lara Lead").id, level: "edit" });
  const r3 = await T(() => PI("desk.toAR", { client_id: sun.id, dept: "posting", reason: "Authorization issue", note: W, claims: [{ claim_no: "NEW-79003", patient: "Made Up Three", dos: "2026-10-03" }] }));
  const id3 = (await row1("SELECT id FROM claims WHERE client_id = ? AND claim_no = 'NEW-79003'", sun.id)).id;
  ok("once shared, that person sees the claims too", r3.ok && (await LA("attention.fromDesks")).rows.some((x) => x.claim_id === id3));
  const tb = await bells("Tina Lead"), lb = await bells("Lara Lead");
  ok("bell lines for the team lead and the shared person, claim numbers only (no patient)", tb.some((t) => /NEW-79001/.test(t)) && lb.some((t) => /NEW-79003/.test(t)) && ![...tb, ...lb].some((t) => /Made Up/.test(t)), [tb, lb]);
  ok("the sender gets no bell line of their own", !(await bells("Pia Poster")).some((t) => /NEW-79001/.test(t)));
  const h = await row1("SELECT * FROM handoffs WHERE claim_id = ? ORDER BY created_at DESC", newId);
  ok("a hand-off back from the desk, with the reason and the note", h && h.status === "back" && h.from_dept === "to_ar" && h.reason === "Eligibility issue" && /made-up/.test(h.note), h);
  const r2 = await T(() => PI("desk.toAR", { client_id: sun.id, dept: "posting", reason: "Eligibility issue", note: W, claims: [{ claim_no: "NEW-79001", patient: "Made Up One", dos: "2026-10-01" }] }));
  ok("sending the same claim again while it waits is skipped", r2.ok && r2.r.added === 0 && r2.r.skipped.length === 1, r2);
  const rv = await T(() => TI("attention.review", { id: newId, why: "Posting needs help", reviewed: "Read the desk's note on the claim", findings: "Eligibility needs a check with the payer", next: "Check eligibility and tell posting", route: "other", user_id: U("Arun Agent").id, today: todayIso }));
  const c2 = await claim(newId);
  const after = (await TI("attention.fromDesks")).rows.find((x) => x.claim_id === newId);
  ok("Review gives it to a biller, and Needs attention shows it reviewed", rv.ok && c2.assigned_to === U("Arun Agent").id && (!after || after.reviewed), [rv, c2 && c2.assigned_to, U("Arun Agent").id, after]);
}

S("A claim already on a biller's list, and one Posting closed");
{
  const [id1] = await give("Arun Agent", 1, sun); const c1 = await claim(id1);
  const r = await T(() => QU("desk.toAR", { client_id: sun.id, dept: "submission", reason: "Incorrect billing/coding", note: W, claims: [{ claim_no: c1.claim_no, patient: c1.patient, dos: c1.dos }] }));
  const c = await claim(id1);
  ok("goes first on the biller's own list", r.ok && r.r.to_biller === 1 && c.assigned_to === U("Arun Agent").id && c.first_up === 1, [r, c && c.first_up]);
  ok("the biller gets a bell line with the claim number", (await bells("Arun Agent")).some((t) => t.includes(c1.claim_no)));
  await sql("UPDATE claims SET state = 'closed', handoff_status = 'posted' WHERE id = ?", (await give("Arun Agent", 1, sun))[0]);
  const pc = await row1("SELECT * FROM claims WHERE client_id = ? AND handoff_status = 'posted' AND state = 'closed'", sun.id);
  const r2 = await T(() => QU("desk.toAR", { client_id: sun.id, dept: "submission", reason: "Incorrect billing/coding", note: W, claims: [{ claim_no: pc.claim_no, patient: pc.patient, dos: pc.dos }] }));
  ok("a claim Posting closed is skipped (read only)", r2.ok && r2.r.added === 0 && r2.r.skipped.length === 1, r2);
}

S("Posting rule: a balance left needs a reason and a next action");
{
  const ids = await give("Arun Agent", 6, sun);
  for (const id of ids) { await sql("UPDATE claims SET balance = 200 WHERE id = ?", id); await save(AR, id); }
  const close = async (i, proof, extra = {}) => { const h = await openH(ids[i], "posting"); return T(() => PI("handoffs.close", { id: h.id, outcome: "complete", today: todayIso, note: "Posted", rule: true, proof: { date: todayIso, ref: "CHK-79" + i, allowed: proof.paid, ...proof, ...extra } })); };
  let r = await close(0, { paid: "200" });
  ok("paid in full: closes with no reason", r.ok && (await claim(ids[0])).handoff_status === "posted", r);
  r = await close(1, { paid: "150" });
  ok("partial without a reason is refused, with the balance left", !r.ok && /\$50\.00 is left/.test(r.e), r);
  r = await close(1, { paid: "150" }, { post_reason: "Claim denied", post_action: "none" });
  ok("'No action needed' with Claim denied is refused", !r.ok && /only for "Claim already posted"/.test(r.e), r);
  r = await close(1, { paid: "150" }, { post_reason: "Partial payment received" });
  ok("a reason without an action is refused", !r.ok && /next action/.test(r.e), r);
  r = await close(1, { paid: "150" }, { post_reason: "Other", post_action: "ar" });
  ok("Other without a comment is refused", !r.ok && /comment/.test(r.e), r);
  r = await close(1, { paid: "150" }, { post_reason: "Claim already posted", post_action: "none" });
  ok("Claim already posted needs the confirm tick", !r.ok && /Confirm/.test(r.e), r);
  r = await close(1, { paid: "-5" });
  ok("a negative payment is refused", !r.ok && r.status === 400, r);
  r = await close(1, { paid: "250" });
  ok("more than the balance is refused unless ticked as a credit", !r.ok && /\$50\.00 over/.test(r.e), r);
  r = await close(1, { paid: "150" }, { post_reason: "Partial payment received", post_action: "ar", seen_balance: 180 });
  ok("a balance changed by someone else is re-checked (409)", !r.ok && r.status === 409, r);
  r = await close(1, { paid: "150" }, { post_reason: "Partial payment received", post_action: "ar", post_comment: "Secondary to bill, made-up", seen_balance: 200 });
  const c1 = await claim(ids[1]), hb = await row1("SELECT * FROM handoffs WHERE claim_id = ? AND from_dept = 'post_balance'", ids[1]);
  ok("a balance left with AR assistance does not close: In process, waiting for the team lead, balance now 50", r.ok && c1.state === "in_process" && c1.handoff_status === "posting_back" && Math.abs(c1.balance - 50) < 0.01 && /team lead/.test(c1.state_reason), c1);
  ok("it is a hand-off back with the reason, the action and the balance left", hb && hb.status === "back" && hb.reason === "Partial payment received" && /\$50\.00/.test(hb.note) && /AR/.test(hb.note), hb);
  ok("the team lead sees it in Needs attention › Sent back", (await TI("attention.fromDesks")).rows.some((x) => x.claim_id === ids[1]));
  const h1 = await row1("SELECT proof_json FROM handoffs WHERE claim_id = ? AND dept = 'posting' AND status = 'complete'", ids[1]);
  ok("the posting keeps the reason, action and balance after (audit)", h1 && JSON.parse(h1.proof_json).post.reason === "Partial payment received" && JSON.parse(h1.proof_json).post.after === 50, h1);
  r = await close(2, { paid: "250" }, { credit: true, post_comment: "Payer paid twice, made-up" });
  const c2 = await claim(ids[2]);
  ok("a ticked credit goes for review (not closed), balance shown negative", r.ok && c2.state === "in_process" && c2.balance < 0, c2);
  r = await close(3, { paid: "150" }, { post_reason: "Claim already posted", post_action: "none", confirm_posted: true });
  ok("Claim already posted, confirmed, closes with no action", r.ok && (await claim(ids[3])).handoff_status === "posted", r);
  r = await close(4, { paid: "200", ref: "CHK-790" });
  ok("the same check number already posted on this claim? another claim's ref is fine", r.ok, r);
  // the same claim posted again with the same reference: refused until "Post it again"
  await sql("UPDATE claims SET state = 'assigned', handoff_status = '' WHERE id = ?", ids[0]); await save(AR, ids[0]);
  r = await close(0, { paid: "200", ref: "CHK-790" });
  ok("the same claim posted again with the same check number is refused", !r.ok && /already posted with/.test(r.e), r);
  r = await close(0, { paid: "200", ref: "CHK-790" }, { dup_ok: true });
  ok("…unless 'Post it again' is ticked", r.ok, r);
}

S("The page and the README");
{
  const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), readme = readmeAll();
  ok("the page mirrors the rule (postRuleUI) and sends seen_balance", /function postRuleUI\(/.test(src) && /seen_balance: h\.balance/.test(src));
  ok("'No action needed' only with Claim already posted on the page", /none.*Claim already posted/s.test(src.slice(src.indexOf("function PostingBalanceRule"), src.indexOf("function PostingBalanceRule") + 4000)));
  // 2.139.0: the owner replaced Send claims to AR with the ledger (Need AR / client assistance rows go to the AR team lead through desk.toAR)
  ok("Send claims to AR is now the ledger: no button or form on the page, the ledger board and its help instead", !/function DeskToArModal\(/.test(src) && !/⤴ Send claims to AR/.test(src) && /function LedgerBoard\(/.test(src) && /OPS\["desk\.toAR"\]/.test(fs.readFileSync(path.join(REPO, "worker.js"), "utf8")));
  ok("the help bot explains the ledger and Money left on a claim", /id: "ledger"/.test(src) && /id: "balanceleft"/.test(src));
  ok("README: the posting rule", /\*\*Posting a balance left \(2\.123\.0\)\.\*\*/.test(readme));
  ok("README: desks send claims to AR", /\*\*Desks send claims to AR \(2\.123\.0\)\.\*\*/.test(readme));
}

const failed = results.filter((x) => !x.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
for (const f of failed) console.log("FAILED: [" + f.section + "] " + f.name);
process.exit(failed.length ? 1 : 0);
