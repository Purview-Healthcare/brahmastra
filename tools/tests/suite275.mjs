/* Suite 275 (owner, 30 Dec 2026; server 2.293.0): "this closed claim still came to allocation, also within 15 days". A claim waiting for its
   follow-up date is never in the pool, and the closed claims an old upload had opened are closed again by themselves. Made-up data only. */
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

const inPool = async (id) => (await L("claims.eligible", { client_id: sun.id })).claims.some((y) => y.id === id);
const tick = async (cron) => { const w = []; await rig.worker.default.scheduled({ cron, scheduledTime: Date.now() }, rig.backend.env, { waitUntil: (p) => w.push(p) }); await Promise.all(w); };

S("1. A claim with a follow-up date to come is not in the pool");
await sql("UPDATE claims SET handoff_status = 'submitted', follow_up_on = '2026-12-10', last_bucket = 'Payer' WHERE id = ?", a.id);
ok("open, submitted, due Dec 10: not in the pool on Nov 25", !(await inPool(a.id)));
await give(a).catch(() => {}); ok("and the give refuses it too", (await claim(a.id)).state === "open" && !(await claim(a.id)).assigned_to);
await sql("UPDATE claims SET follow_up_on = '2026-11-25' WHERE id = ?", b.id); ok("due today: in the pool", await inPool(b.id));
ok("no date: in the pool", await inPool(c.id));
await L("claims.setState", { ids: [a.id], state: "open" }); ok("a team lead's Reopen puts it in the pool at once", (await inPool(a.id)) && !(await claim(a.id)).follow_up_on);

S("2. The first minute after this version");
const reopenOld = async (cl) => { await sql("INSERT INTO claim_events (id, claim_id, at, user_id, user_name, kind, text, data_json) VALUES (?,?,?,?,?,?,?,?)", "ev-" + cl.id + Math.random(), cl.id, Date.now(), U("Lead Cs"), "Lead Cs", "refreshed", "old-upload.xlsx", JSON.stringify({ changes: { state: ["closed", "open"] } }));
  await sql("UPDATE claims SET state = 'open', assigned_to = NULL, assigned_at = NULL, state_reason = 'Reopened by fresh upload' WHERE id = ?", cl.id); };
for (const cl of [d, e, f]) { await closeIt(cl); await new Promise((y) => setTimeout(y, 5)); await reopenOld(cl); }
await give(e);   // one is on a biller's list
await sql("UPDATE claims SET handoff_status = 'posting_back', last_bucket = 'Closed', last_effective = 'AR Closed-Pending Posting' WHERE id = ?", g.id);   // Posting asks AR for help: AR's work
await sql("UPDATE claims SET handoff_status = 'submitted', follow_up_on = '2026-12-10' WHERE id = ?", h.id);
await L("claims.setState", { ids: [f.id], state: "closed" }); await L("claims.setState", { ids: [f.id], state: "open" });   // opened by hand since
ok("they are out there before", (await inPool(d.id)) && !!(await onList(e.id)));
await tick("* * * * *");
ok("closed again by themselves, off the pool and off the list", (await claim(d.id)).state === "closed" && (await claim(e.id)).state === "closed" && !(await inPool(d.id)) && !(await onList(e.id)), [(await claim(d.id)).state, (await claim(e.id)).state]);
ok("one a team lead opened by hand is left open", (await claim(f.id)).state === "open");
ok("one Posting sent back for help stays AR's", (await claim(g.id)).state === "open" && await inPool(g.id));
let x = await claim(h.id); ok("a submitted one stands as waiting for its date", x.state === "completed" && x.follow_up_on === "2026-12-10" && !x.assigned_to && !(await inPool(h.id)), x.state);
await reopenOld(d); await tick("* * * * *"); ok("only once", (await claim(d.id)).state === "open");

S("3. A waiting claim returned to the pool waits on");
await sql("UPDATE claims SET state = 'assigned', assigned_to = ?, assigned_at = ?, follow_up_on = '2026-12-08' WHERE id = ?", U("Biller Cs"), Date.now(), c.id);
await L("alloc.unassign", { ids: [c.id] }); ok("not in the pool", !(await inPool(c.id)));
await tick("17 * * * *"); x = await claim(c.id); ok("Worked, on nobody's list, after the hourly run", x.state === "completed" && !x.assigned_to, x.state);

const p = results.filter((y) => y.pass).length; console.log("\n==== " + p + " passed, " + (results.length - p) + " failed of " + results.length); process.exit(0);
