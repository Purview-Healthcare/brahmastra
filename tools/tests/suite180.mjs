/* Suite 180 (owner, 22 Dec 2026: "I don't want it in workflow, delete this from our logic"): the Vision / Medical / Meridian
   routing of Submission claims is gone; every Submission claim (AR resubmission, new submission file) goes to the client's
   Submission person. Also Upload new submission claims and Apply a review file. Made-up people and claims only. */
import fs from "fs";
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
  P({ emp_id: "D8", name: "Sia Vision", department: "Submission", project: SUN, reports_to: "Mona Manager", email: "sia@purview-healthcare.com" }),
  P({ emp_id: "D9", name: "Pete Medical", department: "Submission", project: SUN, reports_to: "Mona Manager", email: "pete@purview-healthcare.com" }),
  P({ emp_id: "D10", name: "Avi Meridian", department: "Submission", project: SUN, reports_to: "Mona Manager", email: "avi@purview-healthcare.com" }),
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
const AR = await firstIn("Arun Agent"), TI = await firstIn("Tina Lead"), QU = await firstIn("Quin Submit");

const SAAG = { resub: { status: "Claim Denied", sub_status: "Correction, Resubmission & Reprocessing", action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" },
  rej: { status: "Claim Rejected", sub_status: "Other rejection Reason", action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" } };
const NOTE = () => ({ source: "Portal", findings: "Checked the payer portal, claim needs a resubmission" });
const claim = (id) => row1("SELECT * FROM claims WHERE id = ?", id);
const hos = (id) => rows("SELECT * FROM handoffs WHERE claim_id = ? ORDER BY created_at, rowid", id);
const openH = async (id, dept = "submission") => (await hos(id)).filter((h) => h.dept === dept && ["pending", "assigned", "client"].includes(h.status)).slice(-1)[0];
const give = async (name, n) => { const pool = (await A("claims.list", { client_id: sun.id, state: "open", page_size: 300 })).rows.filter((c) => !c.assigned_to).slice(0, n);
  await A("alloc.apply", { client_id: sun.id, assignments: pool.map((c) => ({ id: c.id, user_id: U(name).id })) }); return pool.map((c) => c.id); };
const save = async (who, id, saag) => { await call(who, "queue.open", { id }); return call(who, "queue.complete", { id, saag, note: NOTE(), desk: true }); };
const setPayer = (id, payer, type) => sql("UPDATE claims SET payer = ?, carrier = '', plan = '', raw_json = ? WHERE id = ?", payer, JSON.stringify(type == null ? {} : { Type: type }), id);

let ids = [];
await part("No routing: every Submission claim goes to the client's Submission person", async () => {
  for (const op of ["clients.subRoutes", "handoffs.setType"]) { const r = await T(() => A(op, { client_id: sun.id, id: "x", type: "Vision", rules: { on: true, vision: U("Sia Vision").id } })); ok(op + " is gone", !r.ok, r); }
  ids = await give("Arun Agent", 5);
  const plan = [["VSP", "Vision"], ["Meridian Health Plan", "Medical"], ["UHC", null], ["BCBS", null]];
  for (let i = 0; i < plan.length; i++) { await setPayer(ids[i], ...plan[i]); await save(AR, ids[i], SAAG.resub); }
  const h = []; for (let i = 0; i < plan.length; i++) h.push(await openH(ids[i]));
  ok("Vision, Medical, Meridian, BCBS: all wait with Quin, given to nobody else", h.every((x) => x && x.status === "pending" && !x.assigned_to && x.lead_id === U("Quin Submit").id), h);
  ok("the biller stays the claim's biller on the hand-off", h[0].biller_id === U("Arun Agent").id);
  ok("no routing line in the history", (await rows("SELECT id FROM claim_events WHERE kind = 'handoff_routed'")).length === 0);
  await setPayer(ids[4], "VSP", "Vision"); await save(AR, ids[4], SAAG.rej);
  const rj = await openH(ids[4], "rejection");
  ok("Claim Rejected: Rejections person, as before", rj && rj.lead_id === U("Rex Reject").id, rj);
  const l = await call(QU, "handoffs.list", { dept: "submission" });
  ok("Quin sees all 4 and can close them", ids.slice(0, 4).every((id) => l.rows.some((r) => r.claim_id === id && r.can_close)));
});

await part("Upload new submission claims", async () => {
  const ex = await claim(ids[0]), exH = (await hos(ids[0])).length;
  const file = [
    { row: 2, claim_no: "NS-90001", patient: "Test Patient One", dos: "2026-11-20", payer: "VSP", plan: "VSP Choice", type: "Vision", balance: "120.00" },
    { row: 3, claim_no: "NS-90002", patient: "Test Patient Two", dos: "2026-11-21", payer: "Meridian", plan: "Meridian Medicaid", type: "Medical", balance: "88" },
    { row: 4, claim_no: "NS-90003", patient: "Test Patient Three", dos: "2026-11-22", payer: "BCBS", plan: "BCBS PPO", type: "", balance: "50" },
    { row: 5, claim_no: "NS-90001", patient: "Test Patient One", dos: "2026-11-20", payer: "VSP", type: "Vision" },
    { row: 6, claim_no: ex.claim_no, patient: ex.patient, dos: ex.dos, payer: "VSP", type: "Vision" },
    { row: 7, claim_no: "", patient: "", dos: "", payer: "VSP", type: "Vision" }];
  const no = await T(() => AR("desk.subUpload", { client_id: sun.id, rows: file }));
  ok("a biller cannot upload", !no.ok, no);
  const pv = await QU("desk.subUpload", { client_id: sun.id, rows: file });
  ok("preview: 3 new for Quin, 3 skipped (twice, already in, no claim #)", pv.preview && pv.counts.new === 3 && pv.counts.skipped === 3 && pv.to_name === "Quin Submit", pv);
  ok("preview changes nothing", !(await row1("SELECT id FROM claims WHERE claim_no = 'NS-90001'")));
  const r = await QU("desk.subUpload", { client_id: sun.id, rows: file, apply: true });
  const hs = []; for (const n of ["NS-90001", "NS-90002", "NS-90003"]) { const c = await row1("SELECT * FROM claims WHERE claim_no = ?", n); hs.push([c, c && await openH(c.id)]); }
  ok("added: In process at Submission, all with Quin, no AR biller", hs.every(([c, h]) => c && c.state === "in_process" && h && h.status === "pending" && !h.assigned_to && h.lead_id === U("Quin Submit").id && h.biller_id == null), hs);
  const raw = JSON.parse(hs[0][0].raw_json);
  ok("the file's Type is kept on the claim", raw.Type === "Vision" && raw.Source === "Submission file", raw);
  ok("the claim already in Brahmastra is untouched", (await claim(ids[0])).state === ex.state && (await hos(ids[0])).length === exH);
  ok("counts after", r.counts.new === 3 && r.counts.skipped === 3, r.counts);
  const done = await T(() => QU("handoffs.close", { id: hs[0][1].id, outcome: "complete", proof: { date: nowIso(), ref: "BATCH-T180", inv_status: "Submitted", bucket: "Payer", claim_type: "Original", files: [] }, reason: "", note: "", seen: hs[0][1].status }));
  ok("Quin submits it: the claim goes to AR", done.ok && (await claim(hs[0][0].id)).state !== "in_process", done);
  const again = await QU("desk.subUpload", { client_id: sun.id, rows: file.slice(0, 1), apply: true });
  ok("the same file again: skipped (already in)", again.counts.new === 0 && again.counts.skipped === 1);
});

await part("Apply a review file (exclude closed, add missing)", async () => {
  const free = (await A("claims.list", { client_id: sun.id, state: "open", page_size: 300 })).rows.filter((c) => !c.assigned_to).slice(0, 2);
  const c0 = await claim(free[0].id), c1 = await claim(free[1].id), atDesk = await claim(ids[0]);
  const file = [
    { row: 2, do: "exclude", claim_no: c0.claim_no, patient: c0.patient, dos: c0.dos },
    { row: 3, do: "exclude", claim_no: "", patient: c1.patient, dos: c1.dos },
    { row: 4, do: "exclude", claim_no: "RV-NOT-THERE-1", patient: "Test Nobody", dos: "2026-02-01" },
    { row: 5, do: "add", claim_no: "RV-77001", patient: "Test Patient Added", dos: "2026-03-23", payer: "Medicare", balance: "140" },
    { row: 6, do: "add", claim_no: c0.claim_no, patient: c0.patient, dos: c0.dos },
    { row: 7, do: "", claim_no: "RV-77002", patient: "Test Skip", dos: "2026-03-01" },
    { row: 8, do: "exclude", claim_no: atDesk.claim_no, patient: atDesk.patient, dos: atDesk.dos }];
  const no = await T(() => AR("claims.reviewFile", { client_id: sun.id, rows: file }));
  ok("a biller cannot apply a review file", !no.ok, no);
  const pv = await TI("claims.reviewFile", { client_id: sun.id, rows: file });
  ok("preview: 3 to exclude (claim #, patient + DOS, one at a desk), 1 to add, 1 not in Brahmastra, 2 skipped (twice, no action)", pv.counts.exclude === 3 && pv.counts.add === 1 && pv.counts.none === 1 && pv.counts.skipped === 2, pv.counts);
  ok("preview changes nothing", (await claim(c0.id)).state === c0.state && !(await row1("SELECT id FROM claims WHERE claim_no = 'RV-77001'")));
  const r = await TI("claims.reviewFile", { client_id: sun.id, rows: file, apply: true, reason: "Closed by the previous supervisor, not in the inventory" });
  const a0 = await claim(c0.id), a1 = await claim(c1.id), ad = await claim(atDesk.id);
  ok("excluded with the reason (claim # and patient + DOS)", a0.state === "excluded" && a1.state === "excluded" && /previous supervisor/.test(a0.state_reason), [a0.state, a1.state, a0.state_reason]);
  ok("a claim with the Submission desk stays as it is", ad.state === atDesk.state && r.counts.kept === 1, { st: ad.state, kept: r.counts.kept });
  const nw = await row1("SELECT * FROM claims WHERE claim_no = 'RV-77001' AND client_id = ?", sun.id);
  ok("the missing one is added, open, in the pool", nw && nw.state === "open" && !nw.assigned_to && nw.payer === "Medicare" && JSON.parse(nw.raw_json).Source === "Review file", nw && { st: nw.state, a: nw.assigned_to });
  ok("counts after: 2 excluded, 1 added", r.counts.excluded === 2 && r.counts.add === 1, r.counts);
});

S("The page and the rules");
{
  const src = fs.readFileSync(new URL("../../app/app.jsx", import.meta.url), "utf8"), WK = fs.readFileSync(new URL("../../worker.js", import.meta.url), "utf8");
  const rules = fs.readdirSync(new URL("../../docs/rules/", import.meta.url)).map((f) => fs.readFileSync(new URL("../../docs/rules/" + f, import.meta.url), "utf8")).join("\n");
  ok("page: review file stays; no upload button for new submission claims (owner, 24 Dec 2026), no routing box or Type picker", !/SubUploadBox|Upload new submission claims<\/button>/.test(src) && /ReviewFileBox/.test(src) && !/SubRoutesBox/.test(src) && !/handoffs\.setType/.test(src));
  ok("server: no routing left", !/subRoutesOf|subRouteFor|sub_routes_json|route_why/.test(WK));
  ok("the rules say it was removed", /Submission routing: removed/.test(rules));
}
const fails = results.filter((r) => !r.pass);
console.log(`\n==== suite180: ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
