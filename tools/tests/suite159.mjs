/* Suite 159 (owner, 16 Dec 2026, 2.170.0 / page 2.183.0): the desk list's filters (payer, provider, patient, claim #, location,
   AR status, sent by, assigned to, AR action, balance) and the bulk choices (each ticked claim saved with handoffs.close, the
   same call as one claim). The counts, pages and the Download CSV follow the filters. Made-up claims only. */
import { makeRig } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 700))); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({});
const { as, sha } = rig;
const DB = rig.backend.env.DB;
const x = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await rig.app.seedDemo(() => {});
const A = as((await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
const sun = (await A("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
const cs = await rows("SELECT * FROM claims WHERE client_id = ? AND claim_no <> '' AND handoff_status = '' ORDER BY claim_no LIMIT 6", sun.id);
const now = Date.now();
await x("DELETE FROM handoffs");
const payers = ["Testpayer Aetna", "Testpayer Aetna", "Testpayer VSP", "Testpayer VSP", "Testpayer EyeMed", "Testpayer EyeMed"];
for (let i = 0; i < cs.length; i++) {
  await x("UPDATE claims SET payer = ?, provider = ?, patient = ?, balance = ?, last_status_code = ? WHERE id = ?", payers[i], i < 3 ? "Dr Testone" : "Dr Testtwo", "Testpatient " + ["Rao", "Iyer", "Khan", "Das", "Roy", "Sen"][i], 100 * (i + 1), i === 5 ? "" : "Claim Rejected", cs[i].id);
  await x("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by, created_by_name, saag_action, due_at, assigned_to) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
    "hb" + i, cs[i].id, sun.id, "submission", i === 0 ? "assigned" : "pending", now - 3600000, "u-test-" + (i % 2), "Test Biller " + (i % 2), i % 2 ? "Need to submit" : "Need to Resubmit", now + 86400000, null);
}
const L = (f) => A("handoffs.list", { dept: "submission", view: "open", f });

S("Filters");
let r = await L(undefined);
ok("no filter: all 6", r.total === 6 && r.rows.length === 6, r.total);
ok("filter choices come with page 1: payers with counts", r.facets && r.facets.payer.length === 3 && r.facets.payer.every((p) => p.n === 2), r.facets && r.facets.payer);
ok("provider, sent by, AR action choices", r.facets.provider.length === 2 && r.facets.sent_by.length === 2 && r.facets.action.length === 2, [r.facets.provider, r.facets.sent_by, r.facets.action]);
ok("blank AR status offered as its own choice", r.facets.status.some((s) => s.v === "-"), r.facets.status);
r = await L({ payer: "Testpayer VSP" });
ok("payer: 2", r.total === 2 && r.rows.every((h) => h.payer === "Testpayer VSP"), r.rows.map((h) => h.payer));
ok("the counts on top follow the filter", r.stats.open_n === 2, r.stats);
ok("choices still list every payer (from the list before the filters)", r.facets.payer.length === 3, r.facets.payer);
r = await L({ provider: "Dr Testtwo" });
ok("provider: 3", r.total === 3, r.total);
r = await L({ payer: "Testpayer EyeMed", provider: "Dr Testtwo" });
ok("payer + provider together: 2", r.total === 2, r.total);
r = await L({ patient: "iyer" });
ok("patient contains (any case)", r.total === 1 && r.rows[0].patient === "Testpatient Iyer", r.rows.map((h) => h.patient));
r = await L({ claim_no: cs[3].claim_no });
ok("claim # contains", r.total >= 1 && r.rows.some((h) => h.claim_no === cs[3].claim_no), r.rows.map((h) => h.claim_no));
r = await L({ patient: "%" });
ok("a % typed is a plain character, not a wildcard", r.total === 0, r.total);
r = await L({ bal_min: 250, bal_max: 450 });
ok("balance from / to", r.total === 2 && r.rows.every((h) => h.balance >= 250 && h.balance <= 450), r.rows.map((h) => h.balance));
r = await L({ status: "-" });
ok("no SAAG from AR", r.total === 1, r.total);
r = await L({ sent_by: "u-test-1" });
ok("sent by", r.total === 3 && r.rows.every((h) => h.created_by === "u-test-1"), r.total);
r = await L({ action: "Need to submit" });
ok("AR action", r.total === 3, r.total);
r = await L({ assigned_to: "-" });
ok("not given to anyone", r.total === 6, r.total);
r = await L({ payer: "Nobody' OR 1=1 --" });
ok("odd input finds nothing, no error", r.total === 0, r.total);
const ex = await A("handoffs.export", { dept: "submission", view: "open", scope: "submission", f: { payer: "Testpayer VSP" } });
ok("Download CSV follows the filters", ex.total === 2 && ex.rows.length === 2, ex.total);

S("Bulk: each ticked claim saved with the same choice");
const tick = (await L({ payer: "Testpayer Aetna" })).rows;
let okN = 0;
for (const h of tick) { await A("handoffs.close", { id: h.id, outcome: "inprocess", proof: {}, reason: "", note: "Working these together, made-up", seen: h.status }); okN++; }
const after = await rows("SELECT id, desk_state FROM handoffs WHERE id IN ('hb0','hb1')");
ok("2 marked In process", okN === 2 && after.length === 2, after);
const sub = (await L({ payer: "Testpayer VSP" })).rows;
for (const h of sub) await A("handoffs.close", { id: h.id, outcome: "complete", proof: { date: new Date(now).toISOString().slice(0, 10), ref: "BATCH-T1", inv_status: "Submitted", bucket: "Payer", claim_type: "Resubmission", files: [] }, reason: "", note: "", seen: h.status });
r = await L(undefined);
ok("2 completed together: 4 left to submit (plus their 2 rechecks)", r.rows.filter((h) => h.dept === "submission").length === 4 && r.rows.filter((h) => h.dept === "subcheck").length === 2, r.rows.map((h) => h.dept));
const done = await rows("SELECT status, proof_json FROM handoffs WHERE id IN ('hb2','hb3')");
ok("each has the same batch ID", done.every((d) => d.status === "complete" && /BATCH-T1/.test(d.proof_json)), done);

const fail = results.filter((t) => !t.pass).length;
console.log(`\n==== suite159: ${results.length - fail} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
