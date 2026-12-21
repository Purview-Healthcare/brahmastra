/* Suite 170 (owner, 17 Dec 2026): Submission routing (REC). Vision to one submission user, Medical to another, a payer
   (Meridian) to a third, by the file's Type column, the Vision payer list when Type is empty, BCBS held for its Type. For AR
   resubmissions and new submission claims (desk.subUpload). Made-up people and claims only. */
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
const SIA = await firstIn("Sia Vision"), PETE = await firstIn("Pete Medical");
const RULES = { on: true, vision: U("Sia Vision").id, medical: U("Pete Medical").id, payers: [{ match: "Meridian", to: U("Avi Meridian").id }],
  vision_list: ["VSP", "March Vision", "Davis Vision", "Spectera", "Superior Vision"], either_list: ["BCBS"] };

await part("Routing rules on the client profile", async () => {
  const r0 = await T(() => AR("clients.subRoutes", { client_id: sun.id, rules: RULES }));
  ok("a biller cannot set the routing", !r0.ok, r0);
  const r = await TI("clients.subRoutes", { client_id: sun.id, rules: RULES });
  ok("the team lead saves it: on, Vision, Medical, Meridian", r.rules.on && r.rules.vision === U("Sia Vision").id && r.rules.medical === U("Pete Medical").id && r.rules.payers[0].match === "Meridian", r.rules);
  ok("default payer lists offered", r.defaults.vision_list.includes("VSP") && r.defaults.either_list.includes("BCBS"));
  const bad = await T(() => TI("clients.subRoutes", { client_id: sun.id, rules: { ...RULES, vision: "nobody-like-this" } }));
  ok("an unknown person is refused", !bad.ok, bad);
});

let ids = [];
await part("AR resubmissions follow the routing (Submission desk only)", async () => {
  ids = await give("Arun Agent", 8);
  const plan = [["VSP", "Vision"], ["Meridian Health Plan", "Medical"], ["UHC", null], ["BCBS", null], ["BCBS of Illinois", "Vision"], ["Davis Vision", null], ["Aetna", "Medical"]];
  for (let i = 0; i < plan.length; i++) await setPayer(ids[i], ...plan[i]);
  for (let i = 0; i < plan.length; i++) await save(AR, ids[i], SAAG.resub);
  const h = []; for (let i = 0; i < plan.length; i++) h.push(await openH(ids[i]));
  ok("VSP, Type Vision: Sia (assigned)", h[0] && h[0].status === "assigned" && h[0].assigned_to === U("Sia Vision").id && /Type Vision/.test(h[0].route_why), h[0]);
  ok("Meridian: Avi, whatever the Type", h[1] && h[1].assigned_to === U("Avi Meridian").id && /Meridian/.test(h[1].route_why), h[1]);
  ok("UHC, Type empty: Pete (Medical payer)", h[2] && h[2].assigned_to === U("Pete Medical").id && h[2].route_type === "Medical", h[2]);
  ok("BCBS, Type empty: held for the Submission person (pending, Quin)", h[3] && h[3].status === "pending" && !h[3].assigned_to && h[3].lead_id === U("Quin Submit").id && /Type needed/.test(h[3].route_why), h[3]);
  ok("BCBS, Type Vision: Sia", h[4] && h[4].assigned_to === U("Sia Vision").id, h[4]);
  ok("Davis Vision, Type empty: Sia (Vision list)", h[5] && h[5].assigned_to === U("Sia Vision").id && /Vision payer/.test(h[5].route_why), h[5]);
  ok("Aetna, Type Medical: Pete", h[6] && h[6].assigned_to === U("Pete Medical").id, h[6]);
  ok("the biller stays the claim's biller on the hand-off", h[0].biller_id === U("Arun Agent").id);
  const tl = await rows("SELECT kind, text, data_json FROM claim_events WHERE claim_id = ? AND kind = 'handoff_routed'", ids[0]).catch(() => []);
  ok("the claim history says who and why", tl.length === 1 && tl[0].text === "Sia Vision", tl);
  // a rejected claim goes to Rejections first: never routed
  await setPayer(ids[7], "VSP", "Vision"); await save(AR, ids[7], SAAG.rej);
  const rj = await openH(ids[7], "rejection");
  ok("Claim Rejected: Rejections person as before, no routing", rj && rj.lead_id === U("Rex Reject").id && !rj.route_why, rj);
});

await part("Each person sees their own; the held one gets its Type", async () => {
  const l = await call(SIA, "handoffs.list", { dept: "submission" });
  const mine = l.rows.filter((r) => [ids[0], ids[4], ids[5]].includes(r.claim_id));
  ok("Sia lists her 3 routed claims, with why", mine.length === 3 && mine.every((r) => r.route_why && r.can_close), l.rows.map((r) => [r.claim_id, r.route_why]));
  const lp = await call(PETE, "handoffs.list", { dept: "submission" });
  ok("Pete does not see Sia's", !lp.rows.some((r) => r.claim_id === ids[0]));
  const held = await openH(ids[3]);
  const no = await T(() => AR("handoffs.setType", { id: held.id, type: "Vision" }));
  ok("a biller cannot pick the Type", !no.ok, no);
  const r = await QU("handoffs.setType", { id: held.id, type: "Medical" });
  const h2 = await openH(ids[3]);
  ok("Quin picks Medical: given to Pete at once", r.to === U("Pete Medical").id && h2.status === "assigned" && h2.assigned_to === U("Pete Medical").id && h2.route_type === "Medical", h2);
  ok("the claim keeps the Type", JSON.parse((await claim(ids[3])).raw_json).Type === "Medical");
});

await part("Switched off person, routing off", async () => {
  await sql("UPDATE users SET active = 0 WHERE id = ?", U("Sia Vision").id);
  const more = await give("Arun Agent", 2);
  await setPayer(more[0], "VSP", "Vision"); await save(AR, more[0], SAAG.resub);
  const h = await openH(more[0]);
  ok("Sia switched off: the Submission person has it (pending), why says so", h && h.status === "pending" && h.lead_id === U("Quin Submit").id && /switched off/.test(h.route_why), h);
  await sql("UPDATE users SET active = 1 WHERE id = ?", U("Sia Vision").id);
  await TI("clients.subRoutes", { client_id: sun.id, rules: { ...RULES, on: false } });
  await setPayer(more[1], "VSP", "Vision"); await save(AR, more[1], SAAG.resub);
  const h2 = await openH(more[1]);
  ok("routing off: as before (pending with Quin, no why)", h2 && h2.status === "pending" && !h2.assigned_to && !h2.route_why, h2);
  await TI("clients.subRoutes", { client_id: sun.id, rules: RULES });
});

await part("Upload new submission claims", async () => {
  const ex = await claim(ids[0]);
  const file = [
    { row: 2, claim_no: "NS-90001", patient: "Test Patient One", dos: "2026-11-20", payer: "VSP", plan: "VSP Choice", type: "Vision", balance: "120.00" },
    { row: 3, claim_no: "NS-90002", patient: "Test Patient Two", dos: "2026-11-21", payer: "Meridian", plan: "Meridian Medicaid", type: "Medical", balance: "88" },
    { row: 4, claim_no: "NS-90003", patient: "Test Patient Three", dos: "2026-11-22", payer: "BCBS", plan: "BCBS PPO", type: "", balance: "50" },
    { row: 5, claim_no: "NS-90004", patient: "Test Patient Four", dos: "2026-11-22", payer: "Humana", plan: "Humana Gold", type: "Medical", balance: "75" },
    { row: 6, claim_no: "NS-90001", patient: "Test Patient One", dos: "2026-11-20", payer: "VSP", type: "Vision" },
    { row: 7, claim_no: ex.claim_no, patient: ex.patient, dos: ex.dos, payer: "VSP", type: "Vision" },
    { row: 8, claim_no: "", patient: "", dos: "", payer: "VSP", type: "Vision" }];
  const no = await T(() => AR("desk.subUpload", { client_id: sun.id, rows: file }));
  ok("a biller cannot upload", !no.ok, no);
  const pv = await QU("desk.subUpload", { client_id: sun.id, rows: file });
  ok("preview: 4 new, 3 skipped (twice, already in, no claim #)", pv.preview && pv.counts.new === 4 && pv.counts.skipped === 3, pv.counts);
  ok("preview: who gets what", pv.counts.per["Sia Vision"] === 1 && pv.counts.per["Avi Meridian"] === 1 && pv.counts.per["Pete Medical"] === 1 && pv.counts.held === 1, pv.counts);
  ok("preview changes nothing", !(await row1("SELECT id FROM claims WHERE claim_no = 'NS-90001'")));
  const r = await QU("desk.subUpload", { client_id: sun.id, rows: file, apply: true });
  const c1 = await row1("SELECT * FROM claims WHERE claim_no = 'NS-90001'"), h1 = c1 && await openH(c1.id);
  ok("added: In process at Submission, given to Sia", c1 && c1.state === "in_process" && h1 && h1.assigned_to === U("Sia Vision").id, { c1: c1 && c1.state, h1 });
  ok("no AR biller on a new submission claim", h1 && h1.biller_id == null, h1);
  ok("the file's Type is kept on the claim", JSON.parse(c1.raw_json).Type === "Vision" && JSON.parse(c1.raw_json).Source === "Submission file");
  const c3 = await row1("SELECT * FROM claims WHERE claim_no = 'NS-90003'"), h3 = await openH(c3.id);
  ok("BCBS with no Type: held for Quin", h3 && h3.status === "pending" && h3.lead_id === U("Quin Submit").id, h3);
  ok("the existing claim is untouched", (await claim(ids[0])).state === ex.state && (await hos(ids[0])).length === (await hos(ids[0])).length);
  ok("counts after", r.counts.new === 4 && r.routed === 4, r.counts);
  const done = await T(() => SIA("handoffs.close", { id: h1.id, outcome: "complete", proof: { date: nowIso(), ref: "BATCH-T170", inv_status: "Submitted", bucket: "Payer", claim_type: "Original", files: [] }, reason: "", note: "", seen: h1.status }));
  const c1b = await claim(c1.id);
  ok("Sia submits it: the claim goes to AR for follow-up (no biller: the pool after its follow-up)", done.ok && !["in_process"].includes(c1b.state), { done, state: c1b.state, fu: c1b.follow_up_on, a: c1b.assigned_to });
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
  ok("page: routing box, upload, Type picker, history line", /SubRoutesBox/.test(src) && /SubUploadBox/.test(src) && /handoffs\.setType/.test(src) && /handoff_routed/.test(src) && /ReviewFileBox/.test(src) && /claims\.reviewFile/.test(src));
  ok("server: routing only for Submission (not Rejections)", /dept === "submission" && mode === "person" && lead (&& !opt.noRoute )?\? subRoutesOf\(cl\)/.test(WK));
  ok("the rules say it", /## Submission routing/.test(rules));
}
const fails = results.filter((r) => !r.pass);
console.log(`\n==== suite180: ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
