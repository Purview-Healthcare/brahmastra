/* Suite 158 (owner, 16 Dec 2026, 2.164.0 / page 2.177.0): a claim the Posting ledger sends to AR (Need AR / client assistance).
   The claim's timeline says it waits with the AR team lead (not "on the biller's list") when nobody has it, and a claim that was
   not in AR inventory says it was added by Payment posting, not "Loaded from inventory". Made-up claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 700))); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({});
const { as, sha } = rig;
const DB = rig.backend.env.DB;
const row1 = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results[0];
await rig.app.seedDemo(() => {});
const A = as((await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
const sun = (await A("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
const open = await row1("SELECT * FROM claims WHERE client_id = ? AND state = 'open' AND assigned_to IS NULL AND claim_no <> '' AND handoff_status = '' LIMIT 1", sun.id);

S("Sent from the ledger: the timeline says where it waits");
const r = await A("desk.toAR", { client_id: sun.id, dept: "posting", claims: [
  { row: 1, claim_no: open.claim_no, match_key: open.match_key, reason: "Need client assistance: Need EOB / ERA from the client", note: "Posting ledger row 3: payer paid by check, no EOB. Client to send it." },
  { row: 2, claim_no: "LG-NEW-1", patient: "Testpatient Rao", dos: "2026-11-18", payer: "Aetna", billed: 180, balance: 180, reason: "Claim denied", note: "Posting ledger row 6: not in AR inventory, denied for no auth." }] });
ok("both claims went to the AR team lead (one added)", r.to_lead === 2 && r.added === 1, r);
const tl1 = (await A("claims.timeline", { id: open.id })).items;
const b1 = tl1.find((x) => x.kind === "handoff_back");
ok("the claim in AR: the hand-off line says to_lead", b1 && b1.data && b1.data.to_lead === true && !b1.data.added, b1 && b1.data);
const nw = await row1("SELECT id FROM claims WHERE client_id = ? AND claim_no = 'LG-NEW-1'", sun.id);
const tl2 = (await A("claims.timeline", { id: nw.id })).items;
const b2 = tl2.find((x) => x.kind === "handoff_back"), ld = tl2.find((x) => x.kind === "loaded");
ok("the new claim: to_lead and added", b2 && b2.data.to_lead === true && b2.data.added === true, b2 && b2.data);
ok("the new claim's first line knows it came from Payment posting, not a file", ld && ld.data.no_file === true && ld.data.from_desk === "posting", ld && ld.data);
const ld1 = tl1.find((x) => x.kind === "loaded");
ok("a claim from an inventory file stays Loaded from inventory", ld1 && !ld1.data.no_file && !ld1.data.from_desk, ld1 && ld1.data);

S("Supervisor review (owner, 16 Dec 2026): posting rows sent to AR wait for the supervisor");
{
  const now = Date.now(), today = new Date(now + 330 * 60000).toISOString().slice(0, 10);
  const loc = (await DB.prepare("SELECT name FROM locations WHERE client_id = ? AND active = 1 LIMIT 1").bind(sun.id).all()).results[0].name;
  const cs = (await DB.prepare("SELECT * FROM claims WHERE client_id = ? AND state IN ('open','assigned') AND claim_no <> '' AND handoff_status = '' AND id <> ? ORDER BY claim_no LIMIT 3").bind(sun.id, open.id).all()).results;
  await DB.prepare("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at) VALUES ('lg-r', ?, 'posting', ?, 'Dec 2026', 'would', ?)").bind(sun.id, today.slice(0, 7), now).run();
  const base = (c, next, reason, comment) => ({ "Claim # / Invoice": c ? c.claim_no : "", "Patient name": c ? c.patient : "Testpatient Iyer", "DOS": c ? c.dos : "2026-11-20", "Location": loc, "Payer": c ? c.payer : "VSP",
    "Billed": c ? (c.billed != null ? c.billed : c.balance) : 95, "Next step": next, "Reason": reason, "Comment": comment });
  const recs = [base(cs[0], "Need client assistance", "Need EOB / ERA from the client", "No EOB in the portal, made-up"), base(cs[1], "Need AR assistance", "Underpayment", "Paid less than the fee schedule, made-up"),
    base(cs[2], "Need AR assistance", "Underpayment", "Looks fine after all, made-up"), base(null, "Need AR assistance", "Claim denied", "Not in AR, made-up")];
  for (let i = 0; i < recs.length; i++) await DB.prepare(`INSERT INTO ledger_rows (ledger_id, rid, row_no, hash, data_json, claim_id, claim_no, next_step, result, status, first_at, updated_at) VALUES ('lg-r', ?, ?, 'h', ?, ?, ?, ?, 'Supervisor review', 'review', ?, ?)`)
    .bind("RV" + i, i + 3, JSON.stringify(recs[i]), cs[i] ? cs[i].id : null, recs[i]["Claim # / Invoice"], recs[i]["Next step"], now, now).run();
  let r = await rig.tryOp(() => A("ledger.decide", { id: "lg-r", rows: [{ rid: "RV0", decision: "As the poster said", comment: "Client to send the EOB, made-up" }] }));
  ok("Would do mode: the supervisor's action is refused, nothing moves", !r.ok && r.status === 400, r);
  await DB.prepare("UPDATE ledgers SET mode = 'live' WHERE id = 'lg-r'").run();
  r = await A("ledger.decide", { id: "lg-r", comment: "Checked by the supervisor, made-up", rows: [{ rid: "RV0", decision: "As the poster said" }, { rid: "RV1", decision: "Send to client", comment: "Client must confirm the fee schedule, made-up" },
    { rid: "RV2", decision: "Close - with comment" }, { rid: "RV3", decision: "Close - with comment" }] });
  ok("each row its own action: 4 done", r.done === 4 && !r.skipped.length, r);
  const lr = async (rid) => (await DB.prepare("SELECT * FROM ledger_rows WHERE ledger_id = 'lg-r' AND rid = ?").bind(rid).all()).results[0];
  const k0 = await row1("SELECT * FROM claims WHERE id = ?", cs[0].id), k1 = await row1("SELECT * FROM claims WHERE id = ?", cs[1].id), k2 = await row1("SELECT * FROM claims WHERE id = ?", cs[2].id);
  ok("As the poster said (client): to the client through the AR team lead, the poster's reason kept", /^Supervisor: sent to client/.test((await lr("RV0")).result) && /_back$/.test(k0.handoff_status), [(await lr("RV0")).result, k0.handoff_status]);
  const h1 = await row1("SELECT * FROM handoffs WHERE claim_id = ? AND from_dept = 'to_ar'", cs[1].id);
  ok("Send to client on a row the poster sent to AR: reason says client, note has the poster's and the supervisor's words", /client/i.test(h1.reason) && /Paid less/.test(h1.note) && /Client must confirm/.test(h1.note), h1 && [h1.reason, h1.note]);
  ok("Close: no help needed: the claim waits for the AR biller to close (never closed by posting)", k2.state !== "closed" && k2.handoff_status === "posted", [k2.state, k2.handoff_status]);
  ok("Close on a claim not in AR: recorded only, nothing added to AR", /recorded only/.test((await lr("RV3")).result) && !(await row1("SELECT id FROM claims WHERE client_id = ? AND patient = 'Testpatient Iyer'", sun.id)), (await lr("RV3")).result);
  r = await A("ledger.decide", { id: "lg-r", rids: ["RV0"], decision: "Send to AR", comment: "Again, made-up" });
  ok("a decided row is not decided twice", r.done === 0 && r.skipped.length === 1, r);
  // owner, 16 Dec 2026: a claim Posting already closed opens again when the posting supervisor sends it to AR, with the posting details
  const pc = await row1("SELECT * FROM claims WHERE client_id = ? AND state IN ('open','assigned') AND claim_no <> '' AND handoff_status = '' AND id NOT IN (?,?,?,?) ORDER BY claim_no LIMIT 1", sun.id, open.id, cs[0].id, cs[1].id, cs[2].id);
  await DB.prepare("UPDATE claims SET state = 'closed', handoff_status = 'posted', assigned_to = NULL WHERE id = ?").bind(pc.id).run();
  const rec4 = { ...base(pc, "Need AR assistance", "Underpayment", "Paid $40 less than the fee schedule, made-up"), "Check / EFT #": "EFT55120", "Check / EFT date": "2026-12-02", "Paid": 100, "Allowed": 100, "Posted date": "2026-12-02" };
  await DB.prepare(`INSERT INTO ledger_rows (ledger_id, rid, row_no, hash, data_json, claim_id, claim_no, next_step, result, status, first_at, updated_at) VALUES ('lg-r', 'RV4', 7, 'h', ?, ?, ?, ?, 'Supervisor review', 'review', ?, ?)`)
    .bind(JSON.stringify(rec4), pc.id, pc.claim_no, "Need AR assistance", now, now).run();
  r = await A("ledger.decide", { id: "lg-r", rows: [{ rid: "RV4", decision: "Send to AR", comment: "Agree, fee schedule shows more, made-up" }] });
  const k4 = await row1("SELECT * FROM claims WHERE id = ?", pc.id), h4 = await row1("SELECT * FROM handoffs WHERE claim_id = ? AND from_dept = 'to_ar'", pc.id);
  ok("a Posting-closed claim opens again for the AR team lead (not skipped)", r.done === 1 && k4.state === "in_process" && /_back$/.test(k4.handoff_status) && /^Reopened by the Payment Posting supervisor/i.test(k4.state_reason), [r, k4.state, k4.state_reason]);
  ok("its note has the posting details, the poster's words and the supervisor's", /Posting details: Check \/ EFT EFT55120 \(12\/02\/2026\)/.test(h4.note) && /Paid \$100\.00/.test(h4.note) && /Paid \$40 less/.test(h4.note) && /fee schedule shows more/.test(h4.note), h4 && h4.note);
  const ev4 = await row1("SELECT data_json FROM claim_events WHERE claim_id = ? AND kind = 'handoff_back' ORDER BY at DESC LIMIT 1", pc.id);
  ok("the timeline line says it was reopened", /"reopened":true/.test(ev4.data_json), ev4);
  await DB.prepare("UPDATE claims SET state = 'closed', handoff_status = 'posted' WHERE id = ?").bind(cs[2].id).run();
  const r5 = await A("desk.toAR", { client_id: sun.id, dept: "posting", claims: [{ claim_no: cs[2].claim_no, reason: "Underpayment", note: "sent from the desk, not the ledger supervisor, made-up" }] });
  ok("sent any other way, a Posting-closed claim is still skipped", r5.skipped.length === 1 && /already closed it/.test(r5.skipped[0].why), r5);
  const wk = fs.readFileSync(path.join(REPO, "worker.js"), "utf8"), src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
  ok("the judge sends posting rows to Supervisor review (Need AR / client, Denial, Balance left, Credit)", /kind === "posting" && j.status === "sent" && j.act && j.act.type === "toAR"/.test(wk));
  ok("the board: tabs, an Action box on each row, Do each row's action", /LEDGER_TABS = \[/.test(src) && /Action \(supervisor\)/.test(src) && /Do each row's action/.test(src));
}

console.log(`\n==== ${results.filter((x) => x.pass).length} passed, ${results.filter((x) => !x.pass).length} failed of ${results.length}`);
process.exit(results.every((x) => x.pass) ? 0 : 1);
