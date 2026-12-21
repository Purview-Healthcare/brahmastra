/* Suite 192 (owner, 21 Dec 2026, 2.197.0: "EOB of denial need to be uploaded in App by posting team"). On a Posting ledger, a
   Denial row needs its EOB uploaded in Brahmastra (Ledger board, EOB column) before the posting supervisor can act on it. The poster
   uploads it; the file goes with the claim (Attachments) so the AR biller has it, or waits on the row until the claim is added.
   Made-up people and claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 700))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care", LAKE = "Lakeview Dental Group";
const feed = [
  P({ emp_id: "M1", name: "Mona Manager", position: "Manager", project: SUN, also_on_projects: LAKE, email: "mona@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, reports_to: "Mona Manager", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: SUN, reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Pia Poster", department: "Posting", project: SUN, reports_to: "Pat Postlead", email: "pia@purview-healthcare.com" }),
  P({ emp_id: "D2", name: "Otto Poster", department: "Posting", project: SUN, reports_to: "Pat Postlead", email: "otto@purview-healthcare.com" }),
  P({ emp_id: "D3", name: "Pat Postlead", position: "Team Lead", department: "Posting", project: SUN, reports_to: "Mona Manager", email: "pat@purview-healthcare.com" }),
  P({ emp_id: "D4", name: "Quin Submit", department: "Submission", project: SUN, reports_to: "Mona Manager", email: "quin@purview-healthcare.com" }),
  P({ emp_id: "D6", name: "Lex Lakepost", department: "Posting", project: LAKE, reports_to: "Mona Manager", email: "lex@purview-healthcare.com" }),
];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const fetchMock = async (url) => {
  if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed });
  if (url.includes("brahmastra_holidays")) return J({ ok: true, today: "2026-12-21", holidays: [] });
  return J({ ok: false, error: "not here" }, 404);
};
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, tryOp, sha } = rig;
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
const clients = (await A("clients.list")).clients; const sun = clients.find((c) => /Sunrise/.test(c.name));
for (const [dept, lead, backup] of [["posting", "Pia Poster", "Otto Poster"], ["submission", "Quin Submit", null]]) {
  const r = await tryOp(() => A("clients.saveResponsibility", { client_id: sun.id, dept, mode: "person", lead: U(lead).id, backup: backup ? U(backup).id : null })); if (!r.ok) console.log("responsibility", dept, r.e);
}
const PI = await firstIn("Pia Poster"), OT = await firstIn("Otto Poster"), QU = await firstIn("Quin Submit"), LX = await firstIn("Lex Lakepost"), AR = await firstIn("Arun Agent");
const PDF = Buffer.from("%PDF-1.4 made-up denial eob\n%%EOF").toString("base64");

const now = Date.now(), today = new Date(now + 330 * 60000).toISOString().slice(0, 10);
const loc = (await row1("SELECT name FROM locations WHERE client_id = ? AND active = 1 LIMIT 1", sun.id)).name;
const cs = await rows("SELECT * FROM claims WHERE client_id = ? AND state IN ('open','assigned') AND claim_no <> '' AND handoff_status = '' ORDER BY claim_no LIMIT 3", sun.id);
await sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at) VALUES ('lg-e', ?, 'posting', ?, 'Dec 2026', 'live', ?)", sun.id, today.slice(0, 7), now);
const base = (c, next, reason, code, comment) => ({ "Claim # / Invoice": c ? c.claim_no : "", "Patient name": c ? c.patient : "Testpatient Kale", "DOS": c ? c.dos : "2026-11-21", "Location": loc,
  "Payer": c ? c.payer : "VSP", "Billed": c ? (c.billed != null ? c.billed : c.balance) : 120, "Next step": next, "Reason": reason, "Denial code (CARC / RARC)": code, "Comment": comment, "Posted by (Emp ID)": "D1" });
const recs = [base(cs[0], "Denial", "Claim denied", "CO-197", "Denied for no auth, made-up"), base(cs[1], "Need AR assistance", "Underpayment", "", "Paid less, made-up"),
  base(null, "Denial", "Claim denied", "CO-29", "Not in AR, timely filing, made-up"), base(cs[2], "Denial", "Claim denied", "CO-16", "Missing info, made-up")];
for (let i = 0; i < recs.length; i++) await sql(`INSERT INTO ledger_rows (ledger_id, rid, row_no, hash, data_json, claim_id, claim_no, emp_id, next_step, result, status, first_at, updated_at) VALUES ('lg-e', ?, ?, 'h', ?, ?, ?, 'D1', ?, 'Supervisor review: poster asks AR assistance', 'review', ?, ?)`,
  "E" + i, i + 3, JSON.stringify(recs[i]), cs[i] && i !== 2 ? cs[i].id : null, recs[i]["Claim # / Invoice"], recs[i]["Next step"], now, now);
const lr = (rid) => row1("SELECT * FROM ledger_rows WHERE ledger_id = 'lg-e' AND rid = ?", rid);

S("The judge: a Denial row with no EOB says so (and only Denial rows)");
{
  const src = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
  ok("the missing-EOB result is the server's", /LEDGER_EOB_MISSING = "Supervisor review: denial EOB missing/.test(src));
  ok("the sync knows which rows have an EOB (ledger_eobs)", /SELECT DISTINCT rid FROM ledger_eobs WHERE ledger_id = \?/.test(src) && /seenChecks: new Map\(\), eobs \}/.test(src));
}

S("Who sees it: the ledger rows carry the EOB list, the poster may upload");
{
  const v = await PI("ledger.rows", { id: "lg-e" });
  const e0 = v.rows.find((r) => r.rid === "E0"), e1 = v.rows.find((r) => r.rid === "E1");
  ok("the poster may upload EOBs on this ledger (can_eob)", v.can_eob === true, v.can_eob);
  ok("a Denial row needs an EOB, other rows do not", e0.eob_need === true && e1.eob_need === false && Array.isArray(e0.eobs) && !e0.eobs.length, [e0.eob_need, e1.eob_need]);
  const q = await tryOp(() => QU("ledger.eobAdd", { id: "lg-e", rid: "E0", name: "eob.pdf", type: "application/pdf", data: PDF }));
  ok("a Submission person cannot upload on the Posting ledger", !q.ok && q.status === 403, q);
  const l = await tryOp(() => LX("ledger.eobAdd", { id: "lg-e", rid: "E0", name: "eob.pdf", type: "application/pdf", data: PDF }));
  ok("a poster of another client cannot upload here", !l.ok && l.status === 403, l);
}

S("The supervisor cannot act on a Denial row until its EOB is uploaded");
{
  const r = await A("ledger.decide", { id: "lg-e", comment: "Checked, made-up", rows: [{ rid: "E0", decision: "As the poster said" }, { rid: "E1", decision: "As the poster said" }] });
  const sk = r.skipped.find((x) => x.rid === "E0");
  ok("the Denial row is skipped (EOB missing), the other row is done", r.done === 1 && sk && /denial EOB missing/.test(sk.why), r);
  ok("the Denial row still waits in Supervisor review", (await lr("E0")).status === "review");
}

S("The poster uploads the EOB: it is on the row and on the claim");
{
  await sql("UPDATE ledger_rows SET result = ? WHERE ledger_id = 'lg-e' AND rid = 'E0'", "Supervisor review: denial EOB missing (upload it in Brahmastra)");
  const r = await PI("ledger.eobAdd", { id: "lg-e", rid: "E0", name: "Denial EOB CO-197.pdf", type: "application/pdf", data: PDF });
  ok("uploaded, and it went with the claim", r.eob && r.eob.name === "Denial EOB CO-197.pdf" && r.on_claim === true, r);
  const att = await row1("SELECT * FROM attachments WHERE id = ?", r.eob.id);
  ok("the claim's Attachments have it (the AR biller sees it)", att && att.claim_id === cs[0].id && att.user_name === "Pia Poster", att);
  ok("the row now says the EOB is uploaded", (await lr("E0")).result === "Supervisor review: denial, EOB uploaded", (await lr("E0")).result);
  const v = await A("ledger.rows", { id: "lg-e" });
  ok("the board lists the file on the row", v.rows.find((x) => x.rid === "E0").eobs.length === 1);
  const g = await A("ledger.eobGet", { id: r.eob.id });
  ok("the supervisor opens it from the ledger", g.name === "Denial EOB CO-197.pdf" && g.data === PDF);
  const ag = await AR("attachments.get", { id: r.eob.id }).catch((e) => ({ err: e.message }));
  ok("it is a normal claim file (attachments.get works for AR when the claim is theirs, or is refused like any file)", ag && (ag.data === PDF || ag.err));
  const tl = await row1("SELECT * FROM claim_events WHERE claim_id = ? AND kind = 'ledger' ORDER BY at DESC LIMIT 1", cs[0].id);
  ok("the claim's history says the denial EOB was uploaded", tl && /Denial EOB uploaded by Payment posting/.test(tl.text), tl);
  const ev = await row1("SELECT * FROM ledger_events WHERE ledger_id = 'lg-e' AND rid = 'E0' AND kind = 'eob'");
  ok("the line history has it", ev && /EOB uploaded/.test(ev.text), ev);
  const bad = await tryOp(() => PI("ledger.eobAdd", { id: "lg-e", rid: "E0", name: "x.pdf", type: "application/pdf", data: "not base64!!" }));
  ok("a broken file is refused", !bad.ok && bad.status === 400, bad);
}

S("Now the supervisor acts: the note to AR names the EOB");
{
  const r = await A("ledger.decide", { id: "lg-e", rows: [{ rid: "E0", decision: "As the poster said", comment: "Denial checked, AR to appeal, made-up" }] });
  ok("done", r.done === 1 && !r.skipped.length, r);
  const h = await row1("SELECT * FROM handoffs WHERE claim_id = ? AND from_dept = 'to_ar' ORDER BY created_at DESC LIMIT 1", cs[0].id);
  ok("the claim's note says the EOB is in Brahmastra", h && /EOB in Brahmastra: Denial EOB CO-197\.pdf/.test(h.note), h && h.note);
  const e = await row1("SELECT attachment_id FROM ledger_eobs WHERE ledger_id = 'lg-e' AND rid = 'E0'");
  const d = await tryOp(() => PI("ledger.eobDelete", { id: e.attachment_id }));
  ok("after the supervisor acted, the EOB stays with the claim (cannot be removed from the ledger)", !d.ok && d.status === 400, d);
}

S("A Denial row whose claim is not in Brahmastra: the EOB waits on the row, then goes with the added claim");
{
  const r = await OT("ledger.eobAdd", { id: "lg-e", rid: "E2", name: "timely filing eob.pdf", type: "application/pdf", data: PDF });
  ok("the backup poster uploads it; not on a claim yet", r.on_claim === false, r);
  ok("kept under the row's key", (await row1("SELECT claim_id FROM attachments WHERE id = ?", r.eob.id)).claim_id === "ledger:lg-e:E2");
  const x = await A("ledger.decide", { id: "lg-e", rows: [{ rid: "E2", decision: "Send to AR", comment: "AR to check timely filing proof, made-up" }] });
  ok("sent to AR", x.done === 1, x);
  const nw = await row1("SELECT id FROM claims WHERE client_id = ? AND patient = 'Testpatient Kale'", sun.id);
  const att = await row1("SELECT claim_id FROM attachments WHERE id = ?", r.eob.id);
  ok("the new claim has the EOB in its Attachments", nw && att.claim_id === nw.id, [nw, att]);
}

S("Remove: the uploader within 24 hours, or the supervisor; not another poster");
{
  const r = await PI("ledger.eobAdd", { id: "lg-e", rid: "E3", name: "wrong file.pdf", type: "application/pdf", data: PDF });
  const o = await tryOp(() => OT("ledger.eobDelete", { id: r.eob.id }));
  ok("another poster cannot remove it", !o.ok && o.status === 403, o);
  await PI("ledger.eobDelete", { id: r.eob.id });
  ok("the uploader removes it: gone from the row and the claim", !(await row1("SELECT * FROM ledger_eobs WHERE attachment_id = ?", r.eob.id)) && !(await row1("SELECT * FROM attachments WHERE id = ?", r.eob.id)));
  const y = await A("ledger.decide", { id: "lg-e", rows: [{ rid: "E3", decision: "Send to AR", comment: "made-up" }] });
  ok("so the supervisor is blocked again on that Denial row", y.done === 0 && /denial EOB missing/.test(y.skipped[0].why), y);
}

S("The page");
{
  const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
  ok("the board has an EOB column with Upload EOB and a Denial EOB missing filter", /function LedgerEobCell/.test(src) && /Upload EOB/.test(src) && /Denial EOB missing: <b>/.test(src) && /ledger\.eobAdd/.test(src));
}

console.log(`\n==== ${results.filter((x) => x.pass).length} passed, ${results.filter((x) => !x.pass).length} failed of ${results.length}`);
process.exit(results.every((x) => x.pass) ? 0 : 1);
