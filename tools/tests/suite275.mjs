/* Suite 275 (server 2.291.0 / page 2.341.0; owner, 30 Dec 2026): a note is never cut. Upload, the claim, its timeline, the latest note, the
   desk list, and the notes cut before are whole again. Made-up people and patients only. */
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
const postIt = async (id) => call(PI, "handoffs.close", { id: (await openH(id, "posting")).id, outcome: "complete", proof: { date: nowIso(), ref: "CHK-1", allowed: "80", paid: "80", adjustment: "20" }, note: "Posted" });
const submitIt = async (who, id, dept = "submission") => call(who, "handoffs.close", { id: (await openH(id, dept)).id, outcome: "complete", proof: { date: nowIso(), ref: "B-1", mode: "Portal", ...(dept === "rejection" ? { code: "Taxonomy missing" } : {}) }, note: "Sent" });
const LONG = (n, end) => ("DOS: 07/22/2026 As per review the claim was billed and later rejected. " + "Checked the payer portal and called the payer about it. ".repeat(Math.ceil(n / 55))).slice(0, n - end.length - 1) + " " + end;
const minute = async () => { const ps = []; await rig.worker.default.scheduled({ cron: "* * * * *" }, { ...rig.backend.env }, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); };
const N1 = LONG(1500, "END-OF-AR-COMMENT"), N2 = LONG(9000, "END-OF-COMMENT");
const load = (no, comment, ar, day) => A("inventory.upload", { client_id: sun.id, location_id: null, kind: "worked", file_name: "demo.xlsx", rows_read: 1, final: true, summary: {}, claims: [{ match_key: "claim:" + no.toLowerCase(), claim_no: no, patient: "Testpatient " + no, payer: "VSP", dos: "2026-07-22",
  balance: 50, billed: 90, lines: 1, lines_json: [], file_status: "Partially Paid", file_comments: comment, worked_before: 1, last_worked_on: day, follow_up_on: "2026-11-20", raw: { "Claim No": no, Comment: comment, "AR Comment": ar } }] });
const idOf = async (no) => (await row1("SELECT id FROM claims WHERE claim_no = ?", no)).id;
const other = (w) => ((w.other || []).find((o) => o.h === "AR Comment") || {}).v;
await part("1 a loaded note is whole", async () => {
  await load("WN-1", N2, N1, "2026-11-05"); const id = await idOf("WN-1"), c = (await A("claims.get", { id })).claim, w = c.earlier_work[0];
  ok("Comment of 9,000 letters, saved and shown", c.file_comments === N2 && w.comments === N2, [c.file_comments.length, w.comments.length]);
  ok("AR Comment of 1,500 letters", other(w) === N1, (other(w) || "").length);
  const tl = (await A("claims.timeline", { id })).items.filter((x) => x.kind === "file_work"); ok("the timeline too", tl.length === 1 && tl[0].data.comments === N2 && other(tl[0].data) === N1);
});
await part("2 notes cut before", async () => {
  await load("WN-2", "SUBMITTED", N1, "2026-11-05"); const id = await idOf("WN-2");
  for (const n of [200, 600]) { await sql("UPDATE claim_events SET data_json = json_set(data_json, '$.other', json(?)) WHERE claim_id = ? AND kind = 'file_work'", JSON.stringify([{ h: "AR Comment", v: N1.slice(0, n) }]), id);
    const c = (await A("claims.get", { id })).claim, tl = (await A("claims.timeline", { id })).items.find((x) => x.kind === "file_work"); ok("a copy cut at " + n + " shows the claim's whole note", other(c.earlier_work[0]) === N1 && other(tl.data) === N1, (other(c.earlier_work[0]) || "").length); }
  await sql("UPDATE claim_events SET data_json = json_set(data_json, '$.other', json(?)) WHERE claim_id = ? AND kind = 'file_work'", JSON.stringify([{ h: "AR Comment", v: "DOS: 07/22/2026" }]), id);
  ok("a short older note is left as it was", other((await A("claims.get", { id })).claim.earlier_work[0]) === "DOS: 07/22/2026");
  await sql("UPDATE claims SET file_comments = ?, raw_json = json_set(raw_json, '$.Comment', ?) WHERE id = ?", N2, N2.slice(0, 200), id);
  ok("All file columns: the cut Comment is whole from the claim's comment", (await A("claims.get", { id })).claim.raw.Comment === N2);
});
await part("3 the latest note", async () => {
  const [id] = await give("Arun Agent", 1), say = LONG(1400, "END-OF-FINDINGS"); await save(AR, id, SAAG.resub, { findings: say });
  const n = await row1("SELECT comment FROM notes WHERE claim_id = ? AND kind = 'work'", id), c = await claim(id); ok("a biller's note of 1,400 letters is the claim's latest note, whole", c.last_note === n.comment && /END-OF-FINDINGS/.test(c.last_note), c.last_note.length);
  ok("the Submission desk gets it whole", /END-OF-FINDINGS/.test((await call(QU, "handoffs.list", {})).rows.find((h) => h.claim_id === id).last_note));
  await sql("UPDATE claims SET last_note = ? WHERE id = ?", n.comment.slice(0, 600), id); await sql("DELETE FROM settings WHERE key = 'last_note_whole'"); await minute();
  ok("a latest note cut before is filled again, once", (await claim(id)).last_note === n.comment);
  await sql("UPDATE claims SET last_note = ? WHERE id = ?", n.comment.slice(0, 600), id); await minute(); ok("only once", (await claim(id)).last_note.length === 600);
});
await part("4 the page never cuts without a button", async () => {
  const src = (await import("fs")).readFileSync(new URL("../../app/app.jsx", import.meta.url), "utf8"), cut = src.match(/\b\w*(?:note|comments|AR Notes"\])\)?\.slice\(0, ?\d+\) ?\+ ?"…"/gi);
  ok("no cut note left in app.jsx", !cut, cut); ok("Show full note is there", src.includes("Show full note"));
});
const bad = results.filter((r) => !r.pass); console.log(`\n==== ${results.length - bad.length} passed, ${bad.length} failed of ${results.length}`); process.exit(bad.length ? 1 : 0);
