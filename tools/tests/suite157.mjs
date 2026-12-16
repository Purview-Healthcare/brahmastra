/* Suite 157 (owner, 15 Dec 2026, server 2.163.0 / page 2.176.0): Claim Paid, With EOB or Without EOB. Every Claim Paid entry says
   which. With EOB: the EOB must be attached (any sub-status, any action). Without EOB: the biller types the remittance line by line
   (DOS, CPT, units, billed, allowed, co-pay, deductible, co-insurance, paid, adjustment), Check or EFT with its number, single or bulk
   (with the bulk amount). Paid + patient responsibility is never more than the allowed; what is left of the allowed is owed by the
   payer. Payloads send rule: true so the rig gives no default answer. Made-up data only. */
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
const SAAG = {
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
const save = async (who, id, saag, extra = {}) => { await call(who, "queue.open", { id }); return call(who, "queue.complete", { id, saag, note: NOTE(extra.findings), desk: true, ...extra }); };
const POST = SAAG.post, CLOSE = { status: "Claim Paid", sub_status: "Already Posted", action: "Moved To Closed/Non Workable", bucket: "Closed", effective: "Processing-Closed" };
const POST_NOEOB = { status: "Claim Paid", sub_status: "EOB Not Available", action: "Need to Post/Posting Correction", bucket: "Closed", effective: "AR Closed-Pending Posting" };
const L1 = { dos: "2026-11-02", cpt: "99214", units: "1", billed: "200", allowed: "150", copay: "20", ded: "", coins: "", paid: "100", adj: "50" };
const L2 = { dos: "2026-11-02", cpt: "92015", units: "1", billed: "100", allowed: "80", copay: "", ded: "10", coins: "0", paid: "70", adj: "20" };
const REM = (o = {}) => ({ mode: "no_eob", why: "Client update", pay_type: "EFT", pay_no: "EFT-778899", pay_date: "2026-12-10", check_kind: "single", lines: [L1, L2], ...o });
const go = (who, id, saag, remit, extra = {}) => T(() => call(who, "queue.complete", { id, saag, note: { ...NOTE("Payer rep gave the line details, no EOB"), ...(remit === undefined ? {} : { remit }) }, desk: true, rule: true, ...extra }));
await part("R1: Claim Paid needs With EOB or Without EOB", async () => {
  setNow(IST(2026, 12, 15, 10, 0));
  const ids = await give("Arun Agent", 12);
  await call(AR, "queue.open", { id: ids[0] });
  let r = await go(AR, ids[0], CLOSE);
  ok("no choice: not saved", !r.ok && /With EOB or Without EOB/.test(r.e), r);
  r = await go(AR, ids[0], CLOSE, { mode: "maybe" });
  ok("an unknown choice: not saved", !r.ok && /With EOB or Without EOB/.test(r.e), r);
  r = await T(() => call(AR, "queue.complete", { id: ids[0], saag: { status: "Claim In Process", sub_status: "Need to allow some time", action: "EOB not Available/Requested EOB", bucket: "Payer", effective: "Pending-Collectible Insurance" }, note: NOTE("Claim in process, allow time"), desk: true, rule: true }));
  ok("another status needs no choice", r.ok, r);
  // With EOB: the EOB attached, whatever the sub-status and action
  await call(AR, "queue.open", { id: ids[1] });
  r = await go(AR, ids[1], CLOSE, { mode: "eob" });
  ok("With EOB, nothing attached: not saved (any sub-status, any action)", !r.ok && /Claim Paid with EOB/.test(r.e), r);
  await call(AR, "attachments.add", { claim_id: ids[1], name: "eob.pdf", type: "application/pdf", data: PDF });
  r = await go(AR, ids[1], CLOSE, { mode: "eob" });
  ok("With EOB and the EOB attached: saved", r.ok, r);
  const n1 = await row1("SELECT comment, fields_json FROM notes WHERE claim_id = ? AND kind = 'work' ORDER BY created_at DESC LIMIT 1", ids[1]);
  ok("the note says With EOB", /REMIT: With EOB \(attached\)/.test(n1.comment) && JSON.parse(n1.fields_json).remit.mode === "eob", n1);
  // Without EOB is not offered when the sub-status says the EOB is there
  await call(AR, "queue.open", { id: ids[2] });
  r = await go(AR, ids[2], POST, REM());
  ok("Without EOB with sub-status EOB Available: not saved", !r.ok && /pick With EOB/.test(r.e), r);
  // Without EOB: the checks
  const bad = [
    ["no reason for no EOB", REM({ why: "" }), /why there is no EOB/],
    ["a reason not on the list", REM({ why: "Lost it" }), /why there is no EOB/],
    ["Other with nothing typed", REM({ why: "Other", why_other: " " }), /type why there is no EOB/],
    ["no service line", REM({ lines: [] }), /at least one service line/],
    ["no CPT", REM({ lines: [{ ...L1, cpt: "" }] }), /CPT/],
    ["no allowed", REM({ lines: [{ ...L1, allowed: "" }] }), /billed, allowed, paid and adjustment/],
    ["no adjustment", REM({ lines: [{ ...L1, adj: "" }] }), /billed, allowed, paid and adjustment/],
    ["allowed more than billed", REM({ lines: [{ ...L1, allowed: "250" }] }), /allowed is more than the billed/],
    ["paid + patient part more than allowed", REM({ lines: [{ ...L1, paid: "140" }] }), /more than the allowed/],
    ["paid + patient part + adjustment more than billed", REM({ lines: [{ ...L1, adj: "90" }] }), /more than the billed/],
    ["no check / EFT", REM({ pay_type: "" }), /Check or EFT/],
    ["no EFT number", REM({ pay_no: " " }), /EFT number/],
    ["no EFT date", REM({ pay_date: "" }), /EFT date/],
    ["an EFT date in the future", REM({ pay_date: "2027-01-20" }), /cannot be in the future/],
    ["no single / bulk", REM({ check_kind: "" }), /single or a bulk/],
    ["bulk with no amount", REM({ check_kind: "bulk", bulk_amt: "" }), /bulk payment amount/],
    ["bulk less than the paid total", REM({ check_kind: "bulk", bulk_amt: "100" }), /less than the paid total/],
    ["a negative amount", REM({ lines: [{ ...L1, copay: "-5" }] }), /0 or more/],
  ];
  // the client's Posting ledger this month (Without EOB lines go straight into it, owner 16 Dec 2026)
  const cl3 = (await row1("SELECT client_id FROM claims WHERE id = ?", ids[3])).client_id;
  await sql("INSERT OR IGNORE INTO ledgers (id, client_id, kind, month, item_id, created_at) VALUES ('lg-rem', ?, 'posting', ?, 'item-rem', ?)", cl3, nowIso().slice(0, 7), Date.now());
  await call(AR, "queue.open", { id: ids[3] });
  for (const [name, rem, re] of bad) { r = await go(AR, ids[3], POST_NOEOB, rem); ok("Without EOB, " + name + ": not saved", !r.ok && re.test(r.e), r); }
  // a good one: no EOB attached, to Posting with the typed remittance
  r = await go(AR, ids[3], POST_NOEOB, REM({ check_kind: "bulk", bulk_amt: "5,000.00" }));
  ok("Without EOB, all filled: saved with no file attached", r.ok, r);
  const n = await row1("SELECT comment, fields_json FROM notes WHERE claim_id = ? AND kind = 'work' ORDER BY created_at DESC LIMIT 1", ids[3]);
  const f = JSON.parse(n.fields_json);
  ok("the lines are kept as numbers, with the payment", f.remit.mode === "no_eob" && f.remit.lines.length === 2 && f.remit.lines[0].allowed === 150 && f.remit.lines[1].ded === 10 && f.remit.pay_type === "EFT" && f.remit.bulk_amt === 5000, f.remit);
  ok("the note line has the sums: patient responsibility 30, payer owes 30", /REMIT: Without EOB \(Client update\), 2 line\(s\), EFT EFT-778899 dated 12\/10\/2026 \(bulk \$5000\.00\), billed \$300\.00, allowed \$230\.00, paid \$170\.00, adj \$70\.00, PR \$30\.00, payer owes \$30\.00/.test(n.comment), n.comment);
  ok("the page writes the same line as the server", n.comment.includes(rig.app.remitText(f.remit)), rig.app.remitText(f.remit));
  const pc = rig.app.remitCheck(REM());
  ok("the page's sums: allowed = paid + patient responsibility + payer owes", pc.errors.length === 0 && pc.tot.allowed === 230 && pc.tot.paid + pc.tot.pr + pc.tot.payer === 230 && pc.tot.bal === 60, pc.tot);
  ok("the page flags an adjustment that is not billed - allowed", rig.app.remitCheck(REM({ lines: [{ ...L1, adj: "40" }] })).warns.length === 1);
  ok("the page blocks the same mistakes as the server", bad.every(([, rem]) => rig.app.remitCheck(rem).errors.length > 0), bad.filter(([, rem]) => !rig.app.remitCheck(rem).errors.length).map((x) => x[0]));
  const src = (await import("fs")).readFileSync(new URL("../../app/app.jsx", import.meta.url), "utf8");
  ok("Posting's amounts are filled from the typed lines (the entry that sent the claim)", /setFromRemit\(/.test(src) && /allowed: sum\("allowed"\), paid: sum\("paid"\), adjustment: sum\("adj"\)/.test(src) && /check_date: p0\.check_date \|\| r\.pay_date/.test(src));
  const ho = await openH(ids[3], "posting");
  ok("it went to the Payment posting desk", !!ho, await brief(ids[3]));
  const lo = await rows("SELECT note, rec_json FROM ledger_out WHERE claim_id = ? ORDER BY rowid", ids[3]);
  const lr = lo.map((x) => JSON.parse(x.rec_json || "{}"));
  ok("Posting ledger: one new row a typed line, nothing else for this claim", lo.length === 2, lo);
  ok("Posting ledger: each row has its line's DOS, CPT and amounts and the EFT", lr[0].CPT && lr[0].Paid != null && lr[0].Allowed === 150 && lr[1].Deductible === 10 && lr[0]["Check / EFT #"] === "EFT-778899" && lr[0]["Check / EFT date"] === "2026-12-10" && lr[0]["Payment type"] === "EFT", lr);
  ok("Posting ledger: the Comment names the AR biller who typed it, and the reason", lr.every((x, i) => /^From AR \(Without EOB: Client update, bulk \$5000\.00\): typed by Arun Agent, line \d of 2$/.test(x.Comment) && x.Comment.includes(`line ${i + 1} of 2`)), lr.map((x) => x.Comment));
  ok("Posting ledger: the poster's own columns are left empty", lr.every((x) => !x["Next step"] && !x["Posted date"] && !x["Posted by (Emp ID)"]));
  { const ps = []; await rig.worker.default.scheduled({ cron: "17 * * * *" }, rig.backend.env, { waitUntil: (x) => ps.push(x) }); await Promise.all(ps); }
  ok("the hourly No notes, no desk job keeps it at Posting (the typed lines stand in for the EOB)", !!(await openH(ids[3], "posting")), await hos(ids[3]));
  await call(AR, "queue.open", { id: ids[7] });
  r = await go(AR, ids[7], POST_NOEOB, REM({ why: "Other", why_other: "Payer IVR only, no EOB" }));
  const n7 = await row1("SELECT comment FROM notes WHERE claim_id = ? AND kind = 'work' ORDER BY created_at DESC LIMIT 1", ids[7]);
  ok("Other with the reason typed: saved, the reason in the note", r.ok && /REMIT: Without EOB \(Other: Payer IVR only, no EOB\)/.test(n7.comment), [r, n7]);
  // no payment (all to the deductible): no check number needed
  await call(AR, "queue.open", { id: ids[4] });
  r = await go(AR, ids[4], CLOSE, REM({ pay_no: "", pay_date: "", check_kind: "", lines: [{ ...L1, copay: "", ded: "150", paid: "0" }] }));
  ok("Without EOB, nothing paid (all deductible): no check number needed", r.ok, r);
  { const lo4 = await rows("SELECT rec_json FROM ledger_out WHERE claim_id = ?", ids[4]);
    ok("Without EOB that closes in AR (no Posting hand-off): its line still goes into the Posting ledger", lo4.length === 1 && /typed by Arun Agent$/.test(JSON.parse(lo4[0].rec_json).Comment), lo4); }
  // the patient's other claims: a typed remittance is for one claim only
  await sql("UPDATE claims SET patient = 'Testpatient, Rem1', account_no = 'ACC-REM-1' WHERE id IN (?,?)", ids[5], ids[6]);
  await call(AR, "queue.open", { id: ids[5] });
  r = await go(AR, ids[5], POST_NOEOB, REM(), { sibling_ids: [ids[6]] });
  ok("Without EOB on the patient's other claims too: not saved", !r.ok && /each of the patient's claims/.test(r.e), r);
  // editing an entry into Claim Paid asks the same
  const latest = await row1("SELECT id FROM notes WHERE claim_id = ? AND kind = 'work' ORDER BY created_at DESC LIMIT 1", ids[0]);
  r = await T(() => call(AR, "notes.update", { id: latest.id, saag: CLOSE, note: NOTE("Found the payment on the portal"), rule: true }));
  ok("edit into Claim Paid with no choice: not saved", !r.ok && /With EOB or Without EOB/.test(r.e), r);
  r = await T(() => call(AR, "notes.update", { id: latest.id, saag: CLOSE, note: { ...NOTE("Found the payment on the portal"), remit: REM() }, rule: true }));
  ok("edit into Claim Paid Without EOB: saved", r.ok, r);
});
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
if (failed.length) { console.log("FAILED:"); failed.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); }
process.exit(failed.length ? 1 : 0);
