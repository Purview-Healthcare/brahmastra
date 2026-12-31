/* Suite 281 (server 2.297.0 / page 2.347.0; owner, 30 Dec 2026): a client's own way. A paid claim closes in the PMS with no payment posting, and
   every resubmission goes to one person; set once by itself for the client the owner named. Made-up people and patients only. */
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
const DE = await firstIn("Dev Agent"), LA = await firstIn("Lara Lead"), PAT = await firstIn("Pat Postlead");
const ASSIST = async (who, hid, outcome, extra = {}) => T(() => call(who, "handoffs.close", { id: hid, outcome, ...extra }));

const cl = (id) => row1("SELECT * FROM clients WHERE id = ?", id), way = (who, client_id, p) => T(() => call(who, "clients.saveWay", { client_id, ...p }));
const cron = async () => { const ps = []; await rig.worker.default.scheduled({ cron: "* * * * *" }, { ...rig.backend.env, ...rig.liveEnv, DEMO: false, DB }, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); };
const paid = async (who, id, extra = {}) => { await call(who, "queue.open", { id }); return T(() => call(who, "queue.complete", { id, saag: SAAG.post, note: { ...NOTE(), ...extra }, desk: true })); };
let pid, rid, eid;
await part("1: set on a client with the desks: what is open moves at once", async () => {
  setNow(IST(2026, 11, 10, 10, 0));
  [pid, rid, eid] = await give("Arun Agent", 3);
  await call(AR, "attachments.add", { claim_id: pid, name: "eob.pdf", type: "application/pdf", data: PDF });
  await save(AR, pid, SAAG.post, {}).catch(async () => { await call(AR, "queue.complete", { id: pid, saag: SAAG.post, note: { ...NOTE(), remit: { mode: "eob" } }, desk: true }); });
  await save(AR, rid, SAAG.resub); await save(AR, eid, SAAG.rej);
  ok("before: Posting, Submission and Rejections have one each", !!(await openH(pid, "posting")) && !!(await openH(rid, "submission")) && !!(await openH(eid, "rejection")));
  ok("a biller cannot change it", !(await way(AR, sun.id, { pay_close: "pms" })).ok); ok("someone who is not there is refused", !(await way(TI, sun.id, { resub_person: "nobody" })).ok);
  const r = await way(TI, sun.id, { pay_close: "pms", resub_person: U("Bela Agent").id }); ok("the team lead saves it: 2 moved, 1 back from Posting", r.ok && r.r.moved === 2 && r.r.back === 1, r);
  const c = await cl(sun.id); ok("Payment posting is off the scope", !JSON.parse(c.scope_json).includes("posting") && c.posting_mode === "client" && !c.posting_lead, c.scope_json);
  ok("the claim with Posting is back on the biller's list, first, not closed", (await claim(pid)).state === "assigned" && (await claim(pid)).first_up === 1, await brief(pid));
  ok("both open resubmissions are the one person's", (await openH(rid, "submission")).assigned_to === U("Bela Agent").id && (await openH(eid, "rejection")).assigned_to === U("Bela Agent").id);
  ok("that person is told once, with the count", (await rows("SELECT text FROM user_notices WHERE user_id = ? AND text LIKE 'Every %resubmission%'", U("Bela Agent").id)).map((x) => /2 open now/.test(x.text)).join() === "true");
  const h = (await call(TI, "clients.history", { client_id: sun.id })).rows.map((x) => x.detail).join(" "); ok("the change history says both", /closed in the PMS/.test(h) && /Resubmissions go to: Bela Agent/.test(h), h.slice(0, 500));
});
await part("2: a paid claim: only the tick, closed here too, never Posting", async () => {
  const a = await paid(AR, pid); ok("without the tick it is not saved, in words", !a.ok && /I closed this account in the PMS/.test(a.e), a);
  const b = await paid(AR, pid, { pms_closed: true }), c = await claim(pid); ok("with the tick it closes: no EOB, no remittance asked", b.ok && b.r.closed && !b.r.handoff, b); ok("closed, Payment-Cash In Bank, bucket Closed, no follow-up", c.state === "closed" && c.last_effective === "Payment-Cash In Bank" && c.last_bucket === "Closed" && !c.follow_up_on && /closed in the PMS/.test(c.state_reason), await brief(pid));
  ok("nothing with Posting, no line asking for a poster", !(await openH(pid, "posting")) && !(await rows("SELECT 1 FROM claim_events WHERE claim_id = ? AND kind = 'handoff_none'", pid)).length);
  const n = await row1("SELECT * FROM notes WHERE claim_id = ? AND kind = 'work' ORDER BY created_at DESC LIMIT 1", pid); ok("the note says it", /PMS: account closed, payment received/.test(n.comment), n.comment);
  const e = await T(() => call(AR, "notes.update", { id: n.id, saag: SAAG.post, note: { ...NOTE("Paid, the account is closed now"), pms_closed: true } })); ok("editing the entry keeps it closed", e.ok && (await claim(pid)).state === "closed" && !(await openH(pid, "posting")), e);
  const [x] = await give("Arun Agent", 1); await save(AR, x, SAAG.fu); const xn = await row1("SELECT * FROM notes WHERE claim_id = ? AND kind = 'work'", x);
  const no = await T(() => call(AR, "notes.update", { id: xn.id, saag: SAAG.post, note: NOTE() })), yes = await T(() => call(AR, "notes.update", { id: xn.id, saag: SAAG.post, note: { ...NOTE(), pms_closed: true } })); ok("an entry edited to paid: the tick, then closed", !no.ok && yes.ok && (await claim(x)).state === "closed" && !(await openH(x, "posting")), [no, yes, await brief(x)]);
  const g = (await call(AR, "claims.get", { id: x })).claim; ok("the page is told", g.pay_close === "pms" && g.resub_to === "Bela Agent" && !g.desk_posting && g.desk_submission, [g.pay_close, g.resub_to]);
});
await part("3: every resubmission to the one person", async () => {
  const [a, b, c] = await give("Arun Agent", 3); const r = await save(AR, a, SAAG.resub); await save(AR, b, SAAG.rej);
  ok("saved: it says who has it", r.handoff && r.handoff.to === "Bela Agent" && r.handoff.mode === "person", r.handoff);
  ok("Submission and Rejections: with them at once", (await openH(a, "submission")).assigned_to === U("Bela Agent").id && (await openH(b, "rejection")).assigned_to === U("Bela Agent").id);
  const l = (await call(BE, "handoffs.list", { client_id: sun.id, view: "open" })).rows.map((h) => h.claim_id); ok("they see all of them on their list", [rid, eid, a, b].every((x) => l.includes(x)), l.length);
  await submitIt(BE, a); ok("they send it again, AR follows up", (await claim(a)).handoff_status === "submitted", await brief(a));
  // one that nobody was given (as after a review or a rejected recheck): the every-minute job gives it to them, not to the desk
  await save(AR, c, SAAG.resub); await sql("UPDATE handoffs SET assigned_to = NULL, status = 'pending' WHERE claim_id = ?", c); await cron(); ok("the every-minute job gives them the rest", (await openH(c, "submission")).assigned_to === U("Bela Agent").id, await openH(c, "submission"));
  const hc = await openH(c, "submission"), u = await T(() => call(QU, "handoffs.assign", { id: hc.id, user_id: U("Quin Submit").id })); ok("the Submission lead can still move one by hand", u.ok, u); await cron(); ok("and it stays there", (await openH(c, "submission")).assigned_to === U("Quin Submit").id);
});
await part("4: a client with no Submission desk; the person leaves; taken off again", async () => {
  await sql("UPDATE clients SET scope_json = '[\"ar\"]', posting_mode = '', posting_lead = NULL, submission_mode = '', submission_lead = NULL, rejection_mode = '', rejection_lead = NULL WHERE id = ?", lake.id);
  const off = await T(() => call(BE, "claims.list", { client_id: lake.id })); const r = await way(LA, lake.id, { pay_close: "pms", resub_person: U("Bela Agent").id }); ok("saved on an AR only client", r.ok, r);
  const BE2 = as((await login("bela@purview-healthcare.com", "pw-bela@purview-healthcare.com")).token), [a, b] = await give("Cyra Agent", 2, lake); await save(CY, a, SAAG.resub); await save(CY, b, SAAG.resub);
  ok("the resubmission is theirs with nobody on Submission", (await openH(a, "submission") || {}).assigned_to === U("Bela Agent").id, await hos(a));
  const g = await T(() => call(BE2, "claims.get", { id: a })); ok("they can open the claim of a client they were not on", g.ok, [off.ok, g.e]); await submitIt(BE2, a); ok("and finish it", (await claim(a)).handoff_status === "submitted", await brief(a));
  const no = await way(LA, lake.id, { resub_person: "" }); ok("taking them off with one open and nobody else: refused, says why", !no.ok && /1 resubmission is open/.test(no.e), no);
  await submitIt(BE2, b); const y = await way(LA, lake.id, { resub_person: "" }); ok("with none open it is taken off", y.ok && !(await cl(lake.id)).resub_person && (await cl(lake.id)).pay_close === "pms", y);
  await sql("UPDATE users SET active = 0 WHERE id = ?", U("Bela Agent").id); const [x] = await give("Arun Agent", 1); const s = await save(AR, x, SAAG.resub); ok("the person is no longer active: the usual Submission person", s.handoff.to === "Quin Submit", s.handoff);
  const c = (await A("clients.list")).clients.find((z) => z.id === sun.id); ok("the client card says it", c.profile_gaps.some((t) => /resubmissions go to/.test(t)), c.profile_gaps); await sql("UPDATE users SET active = 1 WHERE id = ?", U("Bela Agent").id);
  const w = await way(TI, sun.id, { resub_person: "" }); ok("taken off where Submission has people: theirs go back to the desk", w.ok && !(await rows("SELECT 1 FROM handoffs WHERE client_id = ? AND assigned_to = ? AND status IN ('pending','assigned')", sun.id, U("Bela Agent").id)).length, w);
});
await part("5: once, by itself, for the client the owner named", async () => {
  await sql("DELETE FROM settings WHERE key IN ('hagion_way','hagion_way_result')"); await sql("UPDATE clients SET name = 'Hagion', pay_close = '', resub_person = NULL WHERE id = ?", lake.id); await sql("UPDATE users SET name = 'Madhukar Test' WHERE id = ?", U("Dev Agent").id);
  const other = JSON.stringify(await cl(sun.id)); await cron(); const c = await cl(lake.id); ok("both are set", c.pay_close === "pms" && c.resub_person === U("Dev Agent").id, [c.pay_close, c.resub_person]); ok("no other client is touched", JSON.stringify(await cl(sun.id)) === other);
  await sql("UPDATE clients SET pay_close = '' WHERE id = ?", lake.id); await cron(); ok("only once: a later change stays", (await cl(lake.id)).pay_close === "");
  await sql("DELETE FROM settings WHERE key IN ('hagion_way','hagion_way_result')"); await sql("UPDATE clients SET resub_person = NULL WHERE id = ?", lake.id); await sql("UPDATE users SET name = 'Madhukar Two' WHERE id = ?", U("Eli Agent").id); await cron();
  const d = await cl(lake.id); ok("two people with the name: nobody is picked, the admins are told", d.pay_close === "pms" && !d.resub_person && (await rows("SELECT 1 FROM user_notices WHERE text LIKE 'Hagion workflow: which Madhukar (2 people)%'")).length > 0, d.resub_person);
  const again = async (ex = "") => { await sql("DELETE FROM settings WHERE key = 'hagion_person'"); await sql("UPDATE clients SET pay_close = '', resub_person = ? WHERE id = ?", ex || null, lake.id); await cron(); return cl(lake.id); };
  let e = await again(); ok("once more, two people with the name: still nobody", !e.resub_person, e.resub_person);
  await sql("UPDATE users SET name = 'Testname Madhukar' WHERE id = ?", U("Dev Agent").id); await sql("UPDATE users SET name = 'Eli Agent' WHERE id = ?", U("Eli Agent").id);
  e = await again(U("Bela Agent").id); ok("a person picked by hand stays", e.resub_person === U("Bela Agent").id, e.resub_person);
  e = await again(); ok("the surname first: the person is found, nothing else changes", e.resub_person === U("Dev Agent").id && e.pay_close === "", [e.resub_person, e.pay_close]);
  await sql("UPDATE clients SET resub_person = NULL WHERE id = ?", lake.id); await cron(); ok("only once: taken off by hand stays off", !(await cl(lake.id)).resub_person);
});
await part("6: Payment posting ticked in the scope again: the usual way", async () => {
  const c = (await A("clients.list")).clients.find((z) => z.id === sun.id), resp = Object.fromEntries(["ar", "submission", "rejection"].map((k) => [k, { mode: "person", lead: c[k + "_lead"] || U("Tina Lead").id }]));
  const r = await T(() => A("clients.save", { id: sun.id, name: c.name, profile: { scope: ["ar", "posting", "submission", "rejection"], targets: { ar: c.targets.ar || 25 }, target_why: "same target as it was", tat: { posting: 24, submission: 24 }, resp: { ...resp, posting: { mode: "person", lead: U("Pia Poster").id } } } }));
  ok("the PMS way is off", r.ok && (await cl(sun.id)).pay_close === "", r); const [x] = await give("Arun Agent", 1); await call(AR, "attachments.add", { claim_id: x, name: "eob.pdf", type: "application/pdf", data: PDF });
  const p = await paid(AR, x, { remit: { mode: "eob" } }); ok("a paid claim goes to Posting again", p.ok && !!(await openH(x, "posting")), p);
});
const bad = results.filter((r) => !r.pass); console.log(`\n==== ${results.length} checks, ${bad.length} failed ====`); process.exit(bad.length ? 1 : 0);
