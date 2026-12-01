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
const postIt = async (id) => call(PI, "handoffs.close", { id: (await openH(id, "posting")).id, outcome: "complete", proof: { date: nowIso(), ref: "CHK-1", allowed: "100", paid: "80", adjustment: "20" }, note: "Posted" });
const submitIt = async (who, id, dept = "submission") => call(who, "handoffs.close", { id: (await openH(id, dept)).id, outcome: "complete", proof: { date: nowIso(), ref: "B-1", mode: "Portal", ...(dept === "rejection" ? { code: "Taxonomy missing" } : {}) }, note: "Sent" });
await part("S1: applying one entry to the patient's other claims", async () => {
  setNow(IST(2026, 11, 10, 10, 0));
  const ids = await give("Arun Agent", 4);
  // make three claims one patient
  await sql("UPDATE claims SET patient = 'Testpatient, Sib1', account_no = 'ACC-SIB-1' WHERE id IN (?,?,?)", ids[0], ids[1], ids[2]);
  const g = await call(AR, "claims.get", { id: ids[0] });
  ok("the claim shows the patient's two other open claims", g.siblings.length === 2 && g.siblings.every((s) => [ids[1], ids[2]].includes(s.id)), g.siblings.length);
  await call(AR, "attachments.add", { claim_id: ids[0], name: "eob.pdf", type: "application/pdf", data: PDF });
  await call(AR, "queue.open", { id: ids[0] });
  const r = await T(() => call(AR, "queue.complete", { id: ids[0], saag: SAAG.post, note: NOTE("EOB shows the payment for all three visits"), sibling_ids: [ids[1], ids[2], ids[3]], desk: true }));
  ok("one posting entry applied to the two siblings (and not to a claim of another patient)", r.ok && r.r.completed === 3, r);
  const hs1 = await hos(ids[1]), hs2 = await hos(ids[2]), hs3 = await hos(ids[3]);
  ok("each of the three claims is At Payment posting; the other patient's is not", hs1.length === 1 && hs2.length === 1 && hs3.length === 0, [hs1.length, hs2.length, hs3.length]);
  const sibNotes = await rows("SELECT comment FROM notes WHERE claim_id = ? AND kind = 'work'", ids[1]);
  ok("the sibling's note says it was applied with the first claim, with its own claim number and DOS", sibNotes.length === 1 && /applied with claim/.test(sibNotes[0].comment) && sibNotes[0].comment.includes("CLM#: " + (await claim(ids[1])).claim_no), sibNotes);
  const sibAtt = await rows("SELECT COUNT(*) n FROM attachments WHERE claim_id = ?", ids[1]);
  ok("QUESTION: a sibling is sent to posting with no EOB attached to it (the entry's document rule is checked on the first claim only)", sibAtt[0].n > 0, sibAtt[0].n);
  // 2.116.4: the EOB attached to the first claim is linked to each sibling (QA3-Q2), not stored twice
  const link = await rows("SELECT id FROM attachments WHERE claim_id = ?", ids[1]), orig = await rows("SELECT id FROM attachments WHERE claim_id = ?", ids[0]);
  const gs = await T(() => call(AR, "attachments.get", { id: link[0] && link[0].id })), go = await T(() => call(AR, "attachments.get", { id: orig[0].id }));
  ok("the sibling's EOB opens, and it is the same file as the first claim's", gs.ok && go.ok && gs.r.data === go.r.data && gs.r.data.length > 0, [gs.ok, go.ok]);
  ok("...stored once: the sibling's copy holds no data of its own", (await rows("SELECT COUNT(*) n FROM attachment_parts WHERE attachment_id = ?", link[0] && link[0].id))[0].n === 0);
  const tm = await call(TI, "team.status", { from: "2026-11-10", to: "2026-11-10", today: "2026-11-10" });
  ok("worked counts every claim the entry was applied to (3)", tm.rows.find((x) => x.name === "Arun Agent").worked === 3, tm.rows.find((x) => x.name === "Arun Agent").worked);
  const q = await call(AR, "queue.summary", { today: "2026-11-10", day_from_ms: IST(2026, 11, 10, 0, 0), day_to_ms: IST(2026, 11, 10, 23, 59) });
  ok("My day agrees (3)", q.done_today.n === 3, q.done_today);
  // siblings of another biller are not touched
  const [bId] = await give("Bela Agent", 1);
  await sql("UPDATE claims SET patient = 'Testpatient, Sib1', account_no = 'ACC-SIB-1' WHERE id = ?", bId);
  const [aNew] = await give("Arun Agent", 1);
  await sql("UPDATE claims SET patient = 'Testpatient, Sib1', account_no = 'ACC-SIB-1' WHERE id = ?", aNew);
  await call(AR, "queue.open", { id: aNew });
  const r2 = await T(() => call(AR, "queue.complete", { id: aNew, saag: SAAG.fu, note: NOTE("Follow up on all of the patient's claims"), sibling_ids: [bId], desk: true }));
  ok("a claim on another biller's list is not touched by Arun's entry", r2.ok && r2.r.completed === 1 && (await claim(bId)).touches === 0, r2);
  const r3 = await T(() => call(AR, "queue.complete", { id: aNew, saag: SAAG.fu, note: NOTE("Follow up again"), sibling_ids: [aNew, aNew, ids[0]], rework: true }));
  ok("a list naming the claim itself or a claim at the desk applies to nothing extra", r3.ok && r3.r.completed === 1, r3);
  const r4 = await T(() => call(AR, "queue.complete", { id: ids[0], saag: SAAG.fu, note: NOTE("x".repeat(20) + " words"), sibling_ids: new Array(80).fill(ids[1]), rework: true }));
  ok("an entry on a claim that is at the desk is refused", !r4.ok, r4);
});
const p = results.filter((r) => r.pass).length; console.log("\n==== " + p + " passed, " + (results.length - p) + " failed of " + results.length); process.exit(0);
