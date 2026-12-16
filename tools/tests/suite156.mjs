/* Suite 156 (owner, 16 Dec 2026, 2.161.0 / page 2.174.0): a claim the Posting ledger sends to AR (Need AR / client assistance).
   The claim's timeline says it waits with the AR team lead (not "on the biller's list") when nobody has it, and a claim that was
   not in AR inventory says it was added by Payment posting, not "Loaded from inventory". Made-up claims only. */
import { makeRig } from "./rig.mjs";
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

console.log(`\n==== ${results.filter((x) => x.pass).length} passed, ${results.filter((x) => !x.pass).length} failed of ${results.length}`);
process.exit(results.every((x) => x.pass) ? 0 : 1);
