/* Suite 207 (2.221.0 / page 2.252.0; owner, 23 Dec 2026, after the full bug test: "present days only from Shastra", "Verifiers",
   "add all"): Submission and EV count Expected on the days PRESENT from Shastra on the Team page and the coaching card, the same as
   the stack; Live and the targets count a submitter's desk claims with the ledger rows; an EV team lead's Claims cards in a
   verifier's words; the admin's Data health page. The clock: Thursday 12 November 2026. Made-up people only. */
import vm from "vm";
import { makeRig } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|Ledger|Posting audit)/.test(String(a[0]))) return; _log(...a); };
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", exit_date: null, email: "" }, o);
const SUN = "Sunrise Eye Care";
const p = (emp_id, name, department, reports_to, position = "Agent") => P({ emp_id, name, department, reports_to, position, project: SUN, email: name.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com" });
const FEED = [p("M1", "Mona Manager", "AR", "", "Manager"), p("T1", "Tess Lead", "AR", "Mona Manager", "Team Lead"), p("AR-1", "Arun Testperson", "AR", "Tess Lead"),
  p("T3", "Suman Sublead", "Submission", "Mona Manager", "Team Lead"), p("SB-1", "Sam Testperson", "Submission", "Suman Sublead"),
  p("T4", "Evan Evlead", "Eligibility Verification", "Mona Manager", "Team Lead"), p("EV-1", "Eva Testperson", "Eligibility Verification", "Evan Evlead")];
const D = (d) => `2026-11-${String(d).padStart(2, "0")}`, NOV = "2026-11", TOD = D(12);
const F = (emp, date, status, tof) => ({ emp_id: emp, email: "", date, status, open: false, tof_min: tof, logged_min: tof + 45, break_min: 45, guard: false, idle_min: 0, locked_min: 0 });
// Sam: 8 working days before the 12th; on leave the 5th, a half day the 6th = 6.5 days present. Eva: nothing from Shastra yet.
const FLOOR = [2, 3, 4, 5, 6, 9, 10, 11].map((d) => (d === 5 ? F("SB-1", D(d), "approved_leave", 0) : d === 6 ? F("SB-1", D(d), "half_day_lwp", 240) : F("SB-1", D(d), "present", 480)));
const fetchMock = async (url, init) => {
  const body = init && init.body ? JSON.parse(init.body) : {};
  if (url.includes("brahmastra_roster")) return J({ ok: true, rows: FEED });
  if (url.includes("brahmastra_holidays")) return J({ ok: true, holidays: [] });
  if (url.includes("brahmastra_floor")) return J({ ok: true, rows: FLOOR.filter((x) => x.date >= body.p_from && x.date <= body.p_to) });
  if (url.includes("supabase.co")) return J({ code: "PGRST202", message: "no such function" }, 404);
  return J({ error: "no outside calls in tests" }, 500);
};
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const IST = (y, mo, d, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h, mi) - 330 * 60000;
const VDate = vm.runInContext("Date", rig.app); const clock = (ms) => { Date.now = () => ms; VDate.now = () => ms; };
clock(IST(2026, 11, 12, 15));
const { as, tryOp, sha, app } = rig; const T = (fn) => tryOp(fn);
const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run(); const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const AD = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await AD("roster.syncShastra");
const users = (await AD("users.list")).users; const U = (n) => { const u = users.find((x) => x.name === n); if (!u) throw new Error("no user " + n); return u; };
const firstIn = async (name) => { const u = U(name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); return as((await login(u.email, "pw-" + u.email)).token); };
const sun = (await AD("clients.list")).clients.find((c) => c.name === SUN);
const SU = await firstIn("Suman Sublead"), EVL = await firstIn("Evan Evlead"), MO = await firstIn("Mona Manager"), TL = await firstIn("Tess Lead"), AR = await firstIn("Arun Testperson");
const sam = U("Sam Testperson").id, eva = U("Eva Testperson").id, now = Date.now();
const rowOf = (r, id) => r.rows.find((x) => x.id === id);
{ const j = (await rows("SELECT scope_json, targets_json FROM clients WHERE id = ?", sun.id))[0];
  await sql("UPDATE clients SET scope_json = ?, targets_json = ? WHERE id = ?", JSON.stringify([...new Set([...JSON.parse(j.scope_json || "[]"), "submission", "ev"])]), JSON.stringify({ ...JSON.parse(j.targets_json || "{}"), submission: 40, ev: 20 }), sun.id); }
const cl = (await rows("SELECT id, claim_no FROM claims WHERE client_id = ? ORDER BY claim_no LIMIT 6", sun.id));
await sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at, last_sync_at, sync_json) VALUES ('lg-sub', ?, 'submission', ?, 'November', 'live', ?, ?, ?)", sun.id, NOV, now, now, JSON.stringify({ ok: true, at: now }));
let rn = 0; const led = (emp, day, claim) => { rn++; return sql("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_id, claim_no, emp_id, emp_name, next_step, status, first_at, updated_at, work_day) VALUES ('lg-sub',?,?,'{}',?,?,?,'x','Submitted - AR follow up','closed',?,?,?)", "r" + rn, rn + 1, claim ? claim.id : null, claim ? claim.claim_no : "T-" + rn, emp, now, now, day); };
for (let i = 0; i < 40; i++) await led("SB-1", D(9)); for (let i = 0; i < 20; i++) await led("SB-1", D(10)); for (let i = 0; i < 14; i++) await led("SB-1", TOD);
await led("SB-1", TOD, cl[0]);   // the 15th row of today is a claim on file

S("1. Expected on the days present from Shastra (Team page, coaching card, stack)");
let v = rowOf(await SU("team.targets", {}), sam);
ok("Submission: 6.5 days present x 40 = 260, not the 2 days with work", v.month_done === 60 && v.month_present === 6.5 && v.month_expected === 260 && v.month_pct === 23.1, v);
// the card looks at 30 days: 13 working days of October (nothing from Shastra there: counted present) + November's 6.5
{ const c = await SU("people.coach", { user_id: sam }); ok("the coaching card: days present x target, the same rule", c.present_days === 19.5 && c.expected === 780 && c.done === 75, [c.present_days, c.expected, c.done, c.attain]);
  ok("its attainment is work before today over Expected", c.attain === 7.7, c.attain); }
let en = 0; const evr = async (d, n) => { for (let i = 0; i < n; i++) await sql("INSERT INTO dentalev_rows (id, client_id, month, day, emp_id, verifier, user_id, patient, form_type, status, at) VALUES (?,?,?,?,'EV-1','Eva Testperson',?,?,'Full Form','Eligible',1)", "ev" + (++en), sun.id, NOV, d, eva, "Test Patient " + en); };
await evr(D(9), 20); await evr(D(10), 10); await evr(TOD, 6);
v = rowOf(await EVL("team.targets", {}), eva);
ok("EV: the 2 DOW days x 20 = 40, not the 8 days present (owner, 29 Dec 2026)", v.month_done === 30 && v.month_present === 2 && v.month_expected === 40, v);
{ const c = await EVL("people.coach", { user_id: eva }), sk = async () => (await AD("stack.month", { month: NOV })).rows.find((x) => x.id === eva), s1 = await sk();
  ok("the coaching card and the stack count the same days", c.present_days === 2 && c.expected === 40 && c.attain === 75 && s1.achieved === 30 && s1.expected === 40 && s1.ev.days === 2 && s1.present === 8, [c.present_days, c.expected, c.attain, s1.achieved, s1.expected, s1.present]);
  await EVL("team.setTargets", { kind: "usual", day: D(2), reason: "her own target", rows: [{ user_id: eva, prod: 10, qa: null }] });
  const s2 = await sk(); ok("with a target set on Manage › Team too", s2.auto === true && s2.expected === 20 && s2.ev.target === 10, [s2.expected, s2.ev]);
  await sql("UPDATE dentalev_rows SET issue = 'no DOW' WHERE emp_id = 'EV-1'"); const s3 = await sk();
  ok("no work on any DOW: nothing expected and nothing to type", s3.expected === 0 && s3.pct === null && !s3.to_enter.includes("prod"), [s3.achieved, s3.expected, s3.to_enter]);
  await sql("UPDATE dentalev_rows SET issue = '' WHERE emp_id = 'EV-1'"); }
await SU("team.setTargets", { day: D(10), reason: "small inflow that day", rows: [{ user_id: sam, prod: 20, qa: null }] });
v = rowOf(await SU("team.targets", {}), sam); ok("a day's own target counts on that day: 5.5 x 40 + 20 = 240", v.month_expected === 240, v);
{ const sk = (await AD("stack.month", { month: NOV })).rows.find((x) => x.id === sam); ok("the stack has the same work and days present", sk && sk.auto === true && sk.achieved === 60 && sk.present === 6.5 && sk.expected === 240, sk && [sk.achieved, sk.expected, sk.present]); }

S("2. Live and the targets count a submitter's desk claims with the ledger rows");
const SM = await firstIn("Sam Testperson");
const ho = (id, claim, dept, status, at, by = sam) => sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, due_at, done_at, done_by, done_by_name) VALUES (?,?,?,?,?,?,?,?,?,'Sam Testperson')", id, claim.id, sun.id, dept, status, now - 3600000, now + 86400000, at, by);
const live = async () => (await SU("live.people", { scope: "submission" })).rows.find((x) => x.id === sam);
let l = await live(); ok("before: the 15 ledger rows of today", l.done === 15, l);
await ho("h1", cl[1], "submission", "complete", now); await ho("h2", cl[2], "rejection", "complete", now);
l = await live(); ok("two desk claims completed today: 17", l.done === 17, l && l.done);
await ho("h3", cl[0], "submission", "complete", now);
l = await live(); ok("a claim on the ledger and on the desk counts once", l.done === 17, l && l.done);
await ho("h4", cl[3], "subcheck", "complete", now); await ho("h5", cl[4], "submission", "pending", null, null); await ho("h6", cl[5], "submission", "returned", now);
l = await live(); ok("a recheck, an open one and one sent back are not counted", l.done === 17, l && l.done);
await ho("h7", cl[5], "posting", "complete", now);
l = await live(); ok("nor a Payment posting claim", l.done === 17, l && l.done);
v = rowOf(await SU("team.targets", {}), sam); ok("the Team page's Done today is the same 17", v.done === 17, v.done);
{ const m = await SM("pqa.mine").catch((e) => ({ e: e.message })); ok("the submitter's own page still opens", !m.e, m.e); }
{ const a = (await TL("live.people", { scope: "all" }).catch(() => ({ rows: [] }))).rows.find((x) => x.name === "Arun Testperson"); ok("an AR biller's Live count did not change", !a || a.done === 0, a && a.done); }

S("3. An EV team lead's Claims cards in a verifier's words");
const evh = (id, claim, status, o = {}) => sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, due_at, done_at, done_by, assigned_to) VALUES (?,?,?,'ev',?,?,?,?,?,?)", id, claim.id, sun.id, status, o.created || now - 3600000, o.due || now + 86400000, o.done || null, o.done ? eva : null, o.to || null);
await evh("e1", cl[0], "pending"); await evh("e2", cl[1], "assigned", { to: eva }); await evh("e3", cl[2], "complete", { done: now, created: now - 3 * 86400000 });
await evh("e4", cl[3], "pending", { created: now - 3 * 86400000, due: now - 86400000 });
let s = await EVL("claims.summary", {});
ok("the cards count the EV hand-offs", s.ev === true && s.total.n === 4 && s.assigned_today.n === 2 && s.worked_today.n === 1 && s.unassigned.n === 2 && s.follow_up.n === 1 && s.not_done.n === 1, s);
ok("waiting and answered add up to all sent", s.fresh.n === 3 && s.worked.n === 1, [s.fresh, s.worked]);
for (const [k, n] of [["assigned_today", 2], ["worked_today", 1], ["unassigned", 2], ["follow_up", 1], ["not_done", 1]]) { const r = await EVL("claims.list", { card: k }); ok("a click on " + k + " lists the same " + n, r.total === n, r.total); }
s = await TL("claims.summary", {}); ok("an AR team lead's cards did not change", !s.ev && s.total.n > 4, [s.ev, s.total]);
{ const cards = vm.runInContext("EV_CLAIM_CARDS", app), words = cards.map((x) => x.l).join(","); ok("the words: Sent to EV, Sent today, Answered today, No verifier yet, With verifiers, Late", words === "Sent to EV,Sent today,Answered today,No verifier yet,With verifiers,Late", words);
  ok("no biller words", !/biller|allocation|inventory/i.test(JSON.stringify(cards.map((x) => [x.l, x.t, String(x.sub)])))); }

S("4. Data health, for the admin");
await led("ZZ-9", TOD); await led("zz-9", TOD); await led("", TOD);
await sql("UPDATE ledger_rows SET status = 'problem' WHERE ledger_id = 'lg-sub' AND rid = 'r1'");
await sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at, last_sync_at, sync_json) VALUES ('lg-post', ?, 'posting', ?, 'November', 'live', ?, ?, ?)", sun.id, NOV, now, now, JSON.stringify({ ok: false, at: now, error: "The file could not be opened." }));
await sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, history, created_at, last_sync_at) VALUES ('lg-old', ?, 'posting', '2026-06', 'June', 'live', 1, ?, ?)", sun.id, now, now - 90 * 86400000);
await sql("INSERT INTO ev_folders (id, client_id, month, kind, item_id, name, set_at, read_at, read_error, files_n, rows_n, issues_n) VALUES ('f1', ?, ?, 'prod', 'it1', 'November sheets', ?, ?, '', 3, 120, 2)", sun.id, NOV, now, now);
await sql("INSERT INTO ev_folders (id, client_id, month, kind, item_id, name, set_at, read_at, read_error) VALUES ('f2', ?, ?, 'qa', 'it2', 'November QA', ?, ?, 'The folder link does not open.')", sun.id, NOV, now, now - 3 * 86400000);
let h = await AD("health.data", {}), hc = h.clients.find((c) => c.id === sun.id), L = (id) => hc.ledgers.find((x) => x.id === id);
ok("the client's ledgers and folders are listed", hc && hc.ledgers.length === 3 && hc.folders.length === 2, hc);
ok("unknown Emp IDs are counted, any case; a blank one on its own", L("lg-sub").unknown_emp === 2 && L("lg-sub").no_emp === 1 && L("lg-sub").problem === 1 && L("lg-sub").rows === rn, L("lg-sub"));
ok("a failed read shows its error", L("lg-post").error === "The file could not be opened." && L("lg-post").bad === true, L("lg-post"));
ok("a past ledger is not called old", L("lg-old").old === false && L("lg-old").bad === false, L("lg-old"));
ok("an EV folder: read today is fine, an error or no read in a day is not", hc.folders.find((f) => f.kind === "prod").bad === false && hc.folders.find((f) => f.kind === "qa").bad === true && hc.folders.find((f) => f.kind === "qa").old === true, hc.folders);
ok("the totals", h.totals.errors === 2 && h.totals.unknown_emp === 2 && h.totals.bad === 3 && hc.bad === 3, [h.totals, hc.bad]);
ok("no patient names in it", !/Test Patient/.test(JSON.stringify(h)));
for (const [n, X] of [["a manager", MO], ["a team lead", TL], ["an EV team lead", EVL], ["a biller", AR]]) { const r = await T(() => X("health.data", {})); ok(n + " is refused", !r.ok && r.status === 403, r); }
{ const navFor = vm.runInContext("navFor", app), items = vm.runInContext("navItems", app);
  const has = async (X) => { const me = (await X("auth.me")).user; return items(navFor(me, await X("handoffs.count"), null, null, null)).some(([k]) => k === "health"); };
  ok("Manage has Data health for the admin only", await has(AD) && !(await has(MO)) && !(await has(TL))); }

S("5. The rules say so");
{ const r = readmeAll(); ok("days present from Shastra", /days present/i.test(r) && /Data health/.test(r) && /No verifier yet/.test(r)); }

const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
for (const f of failed) console.log("FAILED: [" + f.section + "] " + f.name);
process.exit(failed.length ? 1 : 0);
