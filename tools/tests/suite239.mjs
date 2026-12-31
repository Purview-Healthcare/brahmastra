/* Suite 239 (owner, 29 Dec 2026; server 2.260.0): a claim the team closed stays closed when a later inventory file still lists it, and the
   ones an earlier upload had opened again can be closed again. Made-up people and claims only. */
import { makeRig } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 700))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "Sunrise Eye Care", also_on_projects: "", reports_to: "", shift: "09:00-18:00", location: "Pune", doj: "2026-01-05", email: "" }, o);
const feed = [P({ emp_id: "M1", name: "Manager Cs", position: "Manager", project: "", email: "cs-mgr@purview-healthcare.com" }),
  P({ emp_id: "L1", name: "Lead Cs", position: "Team Lead", reports_to: "Manager Cs", email: "cs-lead@purview-healthcare.com" }),
  P({ emp_id: "B1", name: "Biller Cs", reports_to: "Lead Cs", email: "cs-b1@purview-healthcare.com" })];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const rig = await makeRig({ clockAt: Date.UTC(2026, 10, 25, 4, 30), envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) },
  fetchMock: async (url) => (url.includes("brahmastra_roster") ? J({ ok: true, rows: feed }) : new Response("nope", { status: 500 })) });
const { as, tryOp, sha } = rig, T = (fn) => tryOp(fn), DB = rig.backend.env.DB;
const q = async (s, ...a) => (await DB.prepare(s).bind(...a).all()).results, sql = (s, ...a) => DB.prepare(s).bind(...a).run();
await rig.app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users, U = (n) => users.find((u) => u.name === n).id;
const firstIn = async (name, email) => { await as(null)("auth.firstPassword", { user_id: U(name), passHash: await sha("pw-" + email) }); return as((await login(email, "pw-" + email)).token); };
const L = await firstIn("Lead Cs", "cs-lead@purview-healthcare.com"), B = await firstIn("Biller Cs", "cs-b1@purview-healthcare.com");
const sun = (await A("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
await A("clients.saveTeam", { client_id: sun.id, team: [U("Biller Cs")] });
const COLS = "id, match_key, claim_no, account_no, patient, payer, dos, balance, billed, cpt, provider, location_id";
const pool = await q(`SELECT ${COLS} FROM claims WHERE client_id = ? AND state = 'open' AND assigned_to IS NULL ORDER BY priority DESC LIMIT 12`, sun.id);
const claim = async (id) => (await q("SELECT * FROM claims WHERE id = ?", id))[0];
const upload = (rows, extra = {}, kind = "fresh") => L("inventory.upload", { client_id: sun.id, location_id: rows[0].location_id, kind, file_name: "next-day.xlsx", rows_read: rows.length, final: true, summary: {},
  claims: rows.map((c) => ({ match_key: c.match_key, claim_no: c.claim_no, account_no: c.account_no, patient: c.patient, payer: c.payer, dos: c.dos, balance: 0, billed: c.billed, cpt: c.cpt, provider: c.provider, status_class: "awaiting", tier: "Low", priority: 10, ...extra })) });
const CLOSE = { status: "Claim Paid", sub_status: "Paid", action: "Close", bucket: "Closed", effective: "Processing-Closed" };
const give = (c) => L("alloc.apply", { client_id: sun.id, strategy: "smart", assignments: [{ id: c.id, user_id: U("Biller Cs"), priority: 50, tier: "Medium" }] });
const closeIt = async (c) => { await give(c); await B("queue.open", { id: c.id });
  return B("queue.complete", { id: c.id, saag: CLOSE, note: { source: "Portal", findings: "Claim is paid in full per the payer portal, nothing left", action: "close" } }); };
const onList = async (id) => ((await B("queue.list", {})).rows || []).find((r) => r.id === id && r.state !== "closed");
const back = async () => (await L("inventory.cameBack", { client_id: sun.id })).rows;
const [a, b, c, d, e, f, g, h] = pool;

S("1. A claim the team closed stays closed");
await closeIt(a);
const was = await claim(a.id);
ok("the biller closed it", was.state === "closed" && /^Closed: /.test(was.state_reason), was.state_reason);
let r = await upload([a]); let x = await claim(a.id);
ok("the next file lists it: still closed, own reason and closing day kept, counted", r.kept_closed === 1 && r.reopened === 0 && r.updated === 1 && x.state === "closed" && x.state_reason === was.state_reason && x.closed_at === was.closed_at && x.assigned_to === was.assigned_to, { r, s: x.state });
await L("claims.setState", { ids: [b.id], state: "closed" });
r = await upload([b]); ok("closed by the team lead: stays closed", r.kept_closed === 1 && (await claim(b.id)).state === "closed", r);
r = await upload([a], { last_worked_on: "2026-11-20", follow_up_on: "2026-11-24" }, "worked"); ok("a worked file with a follow-up leaves it closed too", (await claim(a.id)).state === "closed" && r.kept_closed === 1, r);
await upload([a], { exclude_reason: "closed", file_status: "Paid" }); r = await upload([a]);
ok("a file that says closed and then one that lists it: still the team's closing", (await claim(a.id)).state === "closed" && (await claim(a.id)).state_reason === was.state_reason, r);
r = await upload([a], { assign_to: "B1" }); ok("a file that names a biller does not give it out", (await claim(a.id)).state === "closed" && !(await onList(a.id)), r);
await L("claims.setState", { ids: [a.id], state: "open" }); ok("a team lead can still Reopen it", (await claim(a.id)).state === "open");

S("2. What a file still opens");
await sql("UPDATE claims SET state = 'closed', state_reason = 'Closed in fresh file: Paid' WHERE id = ?", c.id);
r = await upload([c]); ok("a claim only a file had closed", r.reopened === 1 && (await claim(c.id)).state === "open", r);
await sql("UPDATE claims SET state = 'closed', handoff_status = 'posted', state_reason = 'Posted', last_bucket = 'Closed', last_status_code = 'Claim Paid' WHERE id = ?", d.id);
r = await upload([d]); ok("not one Posting completed: audit only, it stays closed", r.reopened === 0 && r.kept_closed === 1 && (await claim(d.id)).state === "closed", r);

S("3. The ones already back are closed again");
// as an upload before 2.260.0 left them: open, given out, the history says closed to open
const reopenOld = async (cl) => { await sql("INSERT INTO claim_events (id, claim_id, at, user_id, user_name, kind, text, data_json) VALUES (?,?,?,?,?,?,?,?)", "ev-" + cl.id, cl.id, Date.now(), U("Lead Cs"), "Lead Cs", "refreshed", "old-upload.xlsx", JSON.stringify({ changes: { state: ["closed", "open"] } }));
  await sql("UPDATE claims SET state = 'open', assigned_to = NULL, assigned_at = NULL, state_reason = 'Reopened by fresh upload' WHERE id = ?", cl.id); };
for (const cl of [e, f, g]) await closeIt(cl);
const eDay = (await claim(e.id)).completed_at;
await new Promise((y) => setTimeout(y, 5));
for (const cl of [e, f, g]) { await reopenOld(cl); await give(cl); }
ok("they are on the biller's list", !!(await onList(e.id)) && !!(await onList(g.id)));
await B("queue.open", { id: g.id });
await B("queue.complete", { id: g.id, saag: { status: "Claim In Process", sub_status: "Recently Billed", action: "Need to allow some time", bucket: "Payer", effective: "Pending-Collectible Insurance" }, note: { source: "Portal", findings: "Claim is in process per the payer portal, check again later", action: "follow up" } });
let ids = (await back()).map((y) => y.id);
ok("the team lead sees the two nobody worked since; not the one worked again, the file-closed one or the posted one still closed", ids.length === 2 && ids.includes(e.id) && ids.includes(f.id), ids.length);
let t = await T(() => B("inventory.cameBack", { client_id: sun.id, close: true, ids })); ok("a biller cannot", !t.ok, t);
await L("inventory.cameBack", { client_id: sun.id, close: true, ids: [e.id, g.id, d.id] });
x = await claim(e.id);
ok("closed again, off the list, on the closer's name, on its first closing day", x.state === "closed" && !(await onList(e.id)) && x.assigned_to === U("Biller Cs") && x.closed_at === eDay, { s: x.state, c: x.closed_at, eDay });
ok("claims not on the list of the ones that came back are left alone", (await claim(g.id)).state === "completed" && (await claim(d.id)).state === "closed");
ok("one is left", (await back()).map((y) => y.id).join() === f.id);
ok("the biller is told", (await q("SELECT text FROM user_notices WHERE user_id = ? AND text LIKE '%closed claim%'", U("Biller Cs"))).length === 1);
r = await upload([e]); ok("and the next file leaves it closed", r.kept_closed === 1 && (await claim(e.id)).state === "closed", r);
// 31 Dec 2026 (NAEC): the insurance name Brahmastra corrected by itself is not work on the claim
await sql("INSERT INTO claim_events (id, claim_id, at, user_name, kind, text) VALUES ('ev-ins', ?, ?, 'Brahmastra', 'insurance', 'Insurance as in the PMS')", f.id, Date.now() + 5);
ok("an insurance name corrected by itself does not hide it", (await back()).some((y) => y.id === f.id));
await closeIt(h); await reopenOld(h); await L("claims.setState", { ids: [h.id], state: "closed" }); await L("claims.setState", { ids: [h.id], state: "open" });
ok("one a team lead opened by hand is not listed", !(await back()).some((y) => y.id === h.id));

S("4. A claim Payment posting completed is for audit only");
const inPool = async (id) => (await L("claims.eligible", { client_id: sun.id })).claims.some((y) => y.id === id);
const [m, n, o] = pool.slice(8);
const old = async (cl, ev) => { await sql("UPDATE claims SET state = 'open', assigned_to = NULL, handoff_status = 'posted', state_reason = ? WHERE id = ?", ev, cl.id); };
// left open for AR by a ledger row before 2.260.0
await old(m, "Posted: AR to review and close");
await sql("INSERT INTO ledger_reviews (claim_id, client_id, kind, ledger_id, ledger_kind, title, rid, row_no, code, reason, note, at, by_name) VALUES (?,?,'posted','x','posting','Dec 2026','R1',3,'','','',?,'Poster')", m.id, sun.id, Date.now());
ok("one a ledger had left open for AR is not in the pool", !(await inPool(m.id)));
// opened by an upload before 2.260.0, then given out
await sql("INSERT INTO claim_events (id, claim_id, at, user_id, user_name, kind, text, data_json) VALUES ('ev-n', ?, ?, NULL, 'Lead Cs', 'refreshed', 'old-upload.xlsx', ?)", n.id, Date.now(), JSON.stringify({ changes: { state: ["closed", "open"] }, posted_closed: true }));
await old(n, "Reopened by fresh upload"); await give(n);
let bk = await back();
ok("the team lead sees both, marked posted", [m, n].every((y) => bk.some((w) => w.id === y.id && w.posted === 1)), bk.map((w) => [w.id, w.posted]));
await L("inventory.cameBack", { client_id: sun.id, close: true, ids: [m.id, n.id] });
for (const y of [m, n]) { x = await claim(y.id); ok("closed as posted, on nobody's list", x.state === "closed" && x.handoff_status === "posted" && x.last_bucket === "Closed" && !(await onList(y.id)), [x.state, x.handoff_status]); }
// the desk completes a posting while the claim is back on a biller's list
await give(o);
await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by, created_by_name, saag_action, due_at, lead_id) VALUES ('ho-o', ?, ?, 'posting', 'pending', ?, NULL, 'Biller Cs', 'Need to Post', ?, ?)", o.id, sun.id, Date.now(), Date.now() + 86400000, U("Lead Cs"));
await sql("UPDATE claims SET balance = 180 WHERE id = ?", o.id);
t = await T(() => A("handoffs.close", { id: "ho-o", outcome: "complete", seen: "pending", proof: { date: "2026-11-25", ref: "CHK-9", allowed: "150", paid: "150", adjustment: "30" } }));
x = await claim(o.id);
ok("posting completed: closed there too, off the biller's list, not in the pool", t.ok && x.state === "closed" && x.handoff_status === "posted" && !(await onList(o.id)) && !(await inPool(o.id)), [t.e, x.state]);
r = await upload([o]); ok("the next file does not bring it back", r.kept_closed === 1 && (await claim(o.id)).state === "closed", r);
t = await T(() => L("claims.setState", { ids: [o.id], state: "open" })); ok("Reopen is refused: audit only", !t.ok, t);

const p = results.filter((y) => y.pass).length; console.log("\n==== " + p + " passed, " + (results.length - p) + " failed of " + results.length); process.exit(0);
