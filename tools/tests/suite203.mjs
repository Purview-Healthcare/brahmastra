/* Suite 202 (owner, 23 Dec 2026: "give supervisor to set target of individual biller ... users target may change daily, depending
   upon the inflow"): Manage › Team › Targets (team.targets, team.setTargets, team.targetHistory) and every place that counts a
   target by the day: Team status, dates, Live, the Stack report, posting's Team status and stack, allocation, My day, the day
   summary. The made-up floor of suite166: October 2026 looked at on Thursday 12 November. Made-up people and checks only. */
import fs from "fs"; import path from "path"; import vm from "vm";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|Ledger|Posting audit)/.test(String(a[0]))) return; _log(...a); };
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const mail = (n) => n.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com";
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", exit_date: null, email: "" }, o);
const SUN = "Sunrise Eye Care";
const PO = (emp_id, name) => P({ emp_id, name, department: "Posting", project: SUN, reports_to: "Pia Postlead", email: mail(name) });
const FEED = [
  P({ emp_id: "M1", name: "Mona Manager", position: "Manager", project: SUN, email: mail("Mona Manager") }),
  P({ emp_id: "T1", name: "Tess Lead", position: "Team Lead", project: SUN, reports_to: "Mona Manager", email: mail("Tess Lead") }),
  P({ emp_id: "AR-1", name: "Arun Testperson", project: SUN, reports_to: "Tess Lead", email: mail("Arun Testperson") }),
  P({ emp_id: "M2", name: "Pam Postmanager", position: "Manager", department: "Posting", project: SUN, email: mail("Pam Postmanager") }),
  P({ emp_id: "T2", name: "Pia Postlead", position: "Team Lead", department: "Posting", project: SUN, reports_to: "Pam Postmanager", email: mail("Pia Postlead") }),
  PO("PT-1", "Asha Testperson"), PO("PT-2", "Bina Testperson"), PO("PT-3", "Chand Testperson"), PO("PT-4", "Dev Testperson"),
  P({ emp_id: "SB-1", name: "Sam Testperson", department: "Submission", project: SUN, reports_to: "Mona Manager", email: mail("Sam Testperson") }),
  P({ emp_id: "EL-1", name: "Evan Evlead", position: "Team Lead", department: "Eligibility Verification", project: SUN, email: mail("Evan Evlead") }),
  P({ emp_id: "EV-1", name: "Eva Testperson", department: "Eligibility Verification", project: SUN, reports_to: "Evan Evlead", email: mail("Eva Testperson") }),
];
const D = (m, d) => `2026-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const wk = (iso) => { const w = new Date(iso + "T12:00:00Z").getUTCDay(); return w !== 0 && w !== 6; };
const OCTW = Array.from({ length: 31 }, (_, i) => D(10, i + 1)).filter((d) => wk(d) && d !== D(10, 2));   // 21 working days (Oct 2 is a holiday)
const F = (emp, date, status, tof, brk = 45) => ({ emp_id: emp, email: "", date, status, open: false, tof_min: tof, logged_min: tof + brk, break_min: brk, guard: false, idle_min: 0, locked_min: 0 });
const per = (emp, fn) => OCTW.map((d) => F(emp, ...fn(d)));
const FLOOR = [
  // Asha: approved leave Oct 9 (20 days present), 8 h 06 on the floor a day
  ...per("PT-1", (d) => (d === D(10, 9) ? [d, "approved_leave", 0, 0] : [d, "present", 486, 50])),
  // Bina: late on Oct 14, 15 and 16; a half day without pay Oct 8 (20.5 days present)
  ...per("PT-2", (d) => ([D(10, 14), D(10, 15), D(10, 16)].includes(d) ? [d, "late", 470] : d === D(10, 8) ? [d, "half_day_lwp", 240] : [d, "present", 470])),
  ...per("PT-3", (d) => [d, "present", 455]), ...per("PT-4", (d) => [d, "present", 440]), ...per("AR-1", (d) => [d, "present", 480]),
];
const fetchMock = async (url, init) => {
  const body = init && init.body ? JSON.parse(init.body) : {};
  if (url.includes("brahmastra_roster")) return J({ ok: true, rows: FEED });
  if (url.includes("brahmastra_holidays")) return J({ ok: true, holidays: [{ date: D(10, 2), name: "Gandhi Jayanti" }] });
  if (url.includes("brahmastra_floor")) return J({ ok: true, rows: FLOOR.filter((x) => x.date >= body.p_from && x.date <= body.p_to) });
  if (url.includes("supabase.co")) return J({ code: "PGRST202", message: "no such function" }, 404);
  return J({ error: "no outside calls in tests" }, 500);
};
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const IST = (y, mo, d, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h, mi) - 330 * 60000;
const VDate = vm.runInContext("Date", rig.app);
const clock = (ms) => { Date.now = () => ms; VDate.now = () => ms; };
clock(IST(2026, 11, 12, 15));
const { as, tryOp, sha } = rig; const T = (fn) => tryOp(fn);
const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run(); const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await rig.app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const AD = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await AD("roster.syncShastra");
const users = (await AD("users.list")).users; const U = (n) => users.find((u) => u.name === n);
const firstIn = async (name) => { const email = mail(name); await as(null)("auth.firstPassword", { user_id: U(name).id, passHash: await sha("pw-" + email) }); return as((await login(email, "pw-" + email)).token); };
const MO = await firstIn("Mona Manager"), TE = await firstIn("Tess Lead"), ARUN = await firstIn("Arun Testperson"), PAM = await firstIn("Pam Postmanager"), PIA = await firstIn("Pia Postlead");
const ASHA = await firstIn("Asha Testperson"), BINA = await firstIn("Bina Testperson"), SAM = await firstIn("Sam Testperson");
const OCT = "2026-10";
// the clients: Sunrise's posting target is $4,000 a day a person, the second client's $2,000, the third has none
const supId = (await rows("SELECT id FROM users WHERE email = 'supervisor@purview-healthcare.com'"))[0].id;
await AD("clients.save", { name: "Test Clinic Three", code: "TC3", follow_up_days: 30, active: true, locations: ["Main"], profile: { scope: ["ar"], targets: { ar: 40 }, resp: { ar: { lead: supId } } } });
const cls = await rows("SELECT id, name, targets_json FROM clients WHERE active = 1 ORDER BY name");
const sun = cls.find((c) => c.name === SUN), c3 = cls.find((c) => c.name === "Test Clinic Three"), c2 = cls.find((c) => c.id !== sun.id && c.id !== c3.id);
const setTarget = (c, t) => sql("UPDATE clients SET targets_json = ? WHERE id = ?", JSON.stringify({ ...JSON.parse(c.targets_json || "{}"), posting: t }), c.id);
await setTarget(sun, 4000); await setTarget(c2, 2000); await setTarget(c3, null);
// the AR Stack report before anything of the posting stack is touched
const arBefore = JSON.stringify(await AD("stack.month", { month: OCT })), arTessBefore = JSON.stringify(await TE("stack.month", { month: OCT }));
// the posting ledgers of October, with made-up checks and patients
const now = IST(2026, 10, 30, 12); let rn = 0;
for (const [id, c] of [["lg-sun", sun], ["lg-c2", c2], ["lg-c3", c3]]) await sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at) VALUES (?, ?, 'posting', ?, 'October', 'live', ?)", id, c.id, OCT, now);
const post = (lg, emp, day, paid) => { const next = lg === "lg-sub" ? "Submitted - AR follow up" : "Posted - closed"; rn++; return sql("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_id, claim_no, emp_id, emp_name, next_step, status, first_at, updated_at, work_day) VALUES (?,?,?,?,NULL,?,?,?,?,'closed',?,?,?)",
  lg, "r" + rn, rn + 2, JSON.stringify({ "Check / EFT #": "CHK 9" + String(1000 + rn), Payer: "Test Payer", "Patient name": "Test Patient " + String(rn).padStart(2, "0"), Paid: paid, "Next step": next }), "T-" + rn, emp, "", next, now, now, day); };
// Asha: 20 days present × $4,000 = $80,000 expected; she posted $88,408 = 110.51%
await post("lg-sun", "PT-1", D(10, 5), 50000); await post("lg-sun", "pt-1", D(10, 6), 38408);
// Bina: 3 days on Sunrise ($4,000) and 1 on the second client ($2,000): $3,500 a day × 20.5 days = $71,750; $68,521.25 = 95.5%
await post("lg-sun", "PT-2", D(10, 5), 20000); await post("lg-sun", "PT-2", D(10, 6), 20000); await post("lg-sun", "PT-2", D(10, 7), 20000); await post("lg-c2", "PT-2", D(10, 12), 8521.25);
// Chand posted on the client with no target; Dev posted nothing; a November row does not count for October
await post("lg-c3", "PT-3", D(10, 5), 9000); await post("lg-sun", "PT-1", D(11, 3), 77777);
// the posting audit of October: 200 of Asha's lines, 1 error (99.5%)
for (let i = 0; i < 200; i++) await sql("INSERT INTO pqa_lines (id, audit_id, ledger_id, client_id, rid, check_no, poster_id, poster_emp, poster_name, status, submitted_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
  "pl" + i, "au1", "lg-sun", sun.id, "x" + i, "CHK 91001", U("Asha Testperson").id, "PT-1", "Asha Testperson", i === 0 ? "Error" : i === 1 ? "FYI" : "No Error", IST(2026, 10, 20, 11) + i);
await sql("INSERT INTO pqa_lines (id, audit_id, ledger_id, client_id, rid, check_no, poster_id, poster_emp, poster_name, status, submitted_at) VALUES ('pl-nov','au2','lg-sun',?,'y1','CHK 91002',?,'PT-1','Asha Testperson','Error',?)", sun.id, U("Asha Testperson").id, IST(2026, 11, 3, 11));


const asha = U("Asha Testperson").id, bina = U("Bina Testperson").id, chand = U("Chand Testperson").id, arun = U("Arun Testperson").id, NOV = "2026-11", TOD = D(11, 12);
const rowOf = (x, id) => x.rows.find((r) => r.id === id);
const day = (d, id, prod, more = {}) => ({ kind: "day", day: d, reason: "small inflow that day", rows: [{ user_id: id, prod }], ...more });
let r;

S("Who sees and sets whom");
let v = await PIA("team.targets", {});
ok("a posting team lead sees their own posters only, with Emp ID and status", v.rows.length === 4 && v.rows.every((x) => x.desk === "posting" && x.emp_id && x.status), v.rows.map((x) => x.name));
v = await TE("team.targets", {});
ok("an AR team lead sees their own billers only", v.rows.length === 1 && v.rows[0].id === arun && v.rows[0].usual === 35 && v.rows[0].qa === 98 && !v.rows[0].usual_set, v.rows);
v = await MO("team.targets", {});
ok("a manager sees everyone below, Submission too", v.rows.some((x) => x.id === arun) && v.rows.some((x) => x.name === "Sam Testperson" && x.desk === "submission" && x.qa === null) && v.others === 0, [v.rows.map((x) => x.name), v.others]);
r = await T(() => ASHA("team.targets", {})); ok("a poster does not", !r.ok && r.status === 403, r);
r = await T(() => ARUN("team.setTargets", day(TOD, arun, 5))); ok("a biller cannot set their own", !r.ok && r.status === 403, r);
r = await T(() => TE("team.setTargets", day(TOD, asha, 5000))); ok("another team's person cannot be set", !r.ok && r.status === 403, r);
for (const [n, p, re] of [["no comment", day(TOD, asha, 5000, { reason: "" }), /Write a comment/], ["a comment of one word", day(TOD, asha, 5000, { reason: "inflow" }), /Write a comment/], ["a negative number", day(TOD, asha, -1), /amount in \$/], ["a Saturday", day(D(11, 14), asha, 5000), /weekend/], ["dates the wrong way round", day(TOD, asha, 5000, { to: D(11, 10) }), /Pick the day/],
  ["a usual target left empty", { kind: "usual", day: TOD, reason: "test reason", rows: [{ user_id: asha, prod: "" }] }, /usual target/], ["QA 40%", { kind: "usual", day: TOD, reason: "test reason", rows: [{ user_id: asha, prod: 8000, qa: 40 }] }, /QA target/],
  ["two years ago", day("2024-01-02", asha, 5), /last month/], ["the same person twice", { ...day(TOD, asha, 5), rows: [{ user_id: asha, prod: 5 }, { user_id: asha, prod: 6 }] }, /twice/]]) { r = await T(() => PIA("team.setTargets", p)); ok("refused: " + n, !r.ok && re.test(r.e), r); }
r = await T(() => TE("team.setTargets", day(TOD, arun, 12.5))); ok("claims are whole numbers", !r.ok && /whole number/.test(r.e), r);
ok("nothing was written by a refused call", (await rows("SELECT COUNT(*) AS n FROM team_targets"))[0].n === 0);

S("Posting: a day's own target, October (20 days in, $4,000 a day)");
const ps = async (m = 10, to = 31) => rowOf(await PIA("pteam.status", { from: D(m, 1), to: D(m, to) }), asha), stk = async (mo = OCT) => rowOf(await AD("pstack.month", { month: mo }), asha);
let a0 = await ps(); ok("before: $80,000 expected", a0.expected_done === 80000 && a0.target === 4000, a0.expected_done);
await PIA("team.setTargets", day(D(10, 5), asha, 10000)); await PIA("team.setTargets", day(D(10, 6), asha, 1500));
let a1 = await ps(), k1 = await stk();
ok("a $10,000 day and a $1,500 day: 18 × 4,000 + 11,500 = $83,500", a1.expected_done === 83500, a1.expected_done);
ok("the stack counts the same Expected", k1.expected === 83500 && Math.abs(k1.pct - 88408 / 83500) < 1e-9, [k1.expected, k1.pct]);
await PIA("team.setTargets", day(D(10, 6), asha, null)); ok("empty goes back to the usual one", (await ps()).expected_done === 86000);
await PIA("team.setTargets", day(D(10, 6), asha, 0)); ok("0: nothing came in, nothing expected", (await ps()).expected_done === 82000);
ok("nobody else moved", (await rowOf(await PIA("pteam.status", { from: D(10, 1), to: D(10, 31) }), bina)).expected_done === 71750);

S("The usual target holds from its day; the days before keep theirs");
await PIA("team.setTargets", { kind: "usual", day: D(10, 19), reason: "senior poster now", rows: [{ user_id: asha, prod: 8000, qa: 99 }] });
v = rowOf(await PIA("team.targets", { day: D(10, 20) }), asha); ok("from 19 October it is $8,000, QA 99%", v.usual === 8000 && v.qa === 99 && v.usual_from === D(10, 19), v);
v = rowOf(await PIA("team.targets", { day: D(10, 16) }), asha); ok("on 16 October it is still the old one", v.usual !== 8000 && v.qa === 98, v);
const share = (await stk()); const days19 = (share.expected - 82000) / 4000;
ok("October: only the days from the 19th on went up", days19 > 0 && days19 <= 10 && Number.isInteger(days19 * 2) && (await ps()).expected_done === share.expected, [share.expected, days19]);
ok("the QA target shows on Team status and the stack", (await ps()).qa_target === 99 && share.qa_target === 99);
ok("the client with no target: a usual target fills the gap", await (async () => { await PIA("team.setTargets", { kind: "usual", day: D(10, 1), reason: "client target not set", rows: [{ user_id: chand, prod: 3000 }] }); const c = rowOf(await PIA("pteam.status", { from: D(10, 1), to: D(10, 31) }), chand); return c.target === 3000 && !c.target_missing.length && c.attain != null; })());
await PIA("pteam.setTarget", { user_id: asha, target: 9000, reason: "changed the old way" });
ok("a target set the older way is the usual one from today, October does not move", rowOf(await PIA("team.targets", {}), asha).usual === 9000 && (await stk()).expected === share.expected);

S("Today");
await sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at) VALUES ('lg-nov', ?, 'posting', ?, 'November', 'live', ?)", sun.id, NOV, now); await post("lg-nov", "PT-1", TOD, 4000);
await PIA("team.setTargets", { ...day(TOD, asha, 4000), rows: [{ user_id: asha, prod: 4000 }, { user_id: bina, prod: 6000 }], inflow: 10000 });
let t = rowOf(await PIA("pteam.status", { from: TOD, to: TOD }), asha);
ok("$4,000 came in and $4,000 was posted: 100%", t.expected_today === 4000 && t.attain === 100 && t.target_own.day === true, [t.expected_today, t.attain]);
ok("Floor now has the day's target", rowOf(await PIA("pteam.live", {}), asha).target === 4000);
v = rowOf(await PIA("team.targets", {}), asha); ok("the Team page: target, done and the reason", v.day_target === 4000 && v.done === 4000 && v.target === 4000 && v.day_reason === "small inflow that day", v);
const hist = (await PIA("team.targetHistory", { user_id: asha })).rows; ok("the history keeps every change, newest first, with the inflow", hist[0].prod === 4000 && hist[0].inflow === 10000 && hist[0].by_name === "Pia Postlead" && hist.length === 7, hist.length);
r = await T(() => TE("team.targetHistory", { user_id: asha })); ok("not for another team's lead", !r.ok && r.status === 403, r);
ok("in the audit trail", (await rows("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'team.target'"))[0].n >= 7);

S("AR");
const st = async (from, to) => rowOf(await TE("team.status", { from, to, today: TOD }), arun);
const s0 = await st(D(11, 2), D(11, 6)), perDay = 35;
await TE("team.setTargets", { kind: "day", day: D(11, 3), to: D(11, 4), reason: "small inflow", rows: [{ user_id: arun, prod: 15 }] });
const s1 = await st(D(11, 2), D(11, 6)); ok("two days at 15 instead of 35 take 40 off the week", s0.target_done - s1.target_done === 2 * (perDay - 15), [s0.target_done, s1.target_done]);
await TE("team.setTargets", { kind: "day", day: D(11, 6), to: D(11, 9), reason: "over a weekend", rows: [{ user_id: arun, prod: 50 }] });
ok("a run of days skips the weekend", (await rows("SELECT day FROM team_targets WHERE user_id = ? AND prod = 50 ORDER BY day", arun)).map((x) => x.day).join() === D(11, 6) + "," + D(11, 9));
await TE("team.setTargets", { kind: "usual", day: TOD, reason: "moved to production", rows: [{ user_id: arun, prod: 40, qa: 97 }] });
ok("the usual one shows as Claims per day, and a past week does not move", (await TE("users.list")).users.find((u) => u.id === arun).capacity === 40 && (await st(D(11, 2), D(11, 6))).target_done === s1.target_done + 15);
await TE("team.setTargets", day(TOD, arun, 60));
ok("Live and My day have today's 60", rowOf(await TE("team.huddle", { today: TOD, day_from_ms: IST(2026, 11, 12), day_to_ms: IST(2026, 11, 13) }), arun).capacity === 60 && (await ARUN("queue.summary", { today: TOD })).target.n === 60 && (await ARUN("auth.me")).user.capacity === 60);
const rg = async () => rowOf(await TE("team.range", { from: TOD, to: TOD, today: TOD }), arun); ok("and a range of dates", (await rg()).target === 60);
await sql("UPDATE clients SET team_json = ? WHERE id = ?", JSON.stringify([arun]), sun.id);
const tt = await AD("team.today", { client_id: sun.id }).catch((e) => ({ e: e.message })), people = JSON.stringify(tt);
ok("allocation gives up to the day's 60 and 10 more", /"cap":70/.test(people), people);
await AD("users.save", { id: arun, first_name: "Arun", last_name: "Testperson", capacity: 60 }); ok("saving the account without a change changes no target", (await rows("SELECT COUNT(*) AS n FROM team_targets WHERE user_id = ? AND kind = 'usual'", arun))[0].n === 1);
const ds = await AD("daysum.get", { client_id: sun.id }).catch((e) => ({ e: e.message })); const db = ds.ar && ds.ar.billers.find((x) => x.user_id === arun);
ok("the day summary uses the day's target and the QA target", db && db.qa_target === 97 && db.own_target === true && [40, 60, 35, 50].includes(db.target), db || ds.e);

S("Submission: the ledger's claims against the day's target, on the dashboard, My quality and the stack");
const sam = U("Sam Testperson").id, eva = U("Eva Testperson").id;
await sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at) VALUES ('lg-sub', ?, 'submission', ?, 'November', 'live', ?)", sun.id, NOV, now);
const subm = async (d, n) => { for (let i = 0; i < n; i++) await post("lg-sub", "SB-1", d, 0); };
await subm(D(11, 9), 40); await subm(D(11, 10), 20); await subm(TOD, 15);
await AD("clients.setDeskTarget", { client_id: sun.id, kind: "submission", target: 40 });
r = await T(() => AD("clients.setDeskTarget", { client_id: sun.id, kind: "submission", target: 45 })); ok("a client's target is not changed without a comment", !r.ok && /Write a comment/.test(r.e), r);
const deck = async () => (await AD("pqa.deck", { kind: "submission", period: "month" })).posters.find((x) => x.id === sam);
const stkS = async () => (await AD("stack.month", { month: NOV })).rows.find((x) => x.id === sam);
let dk = await deck(), sk = await stkS(); ok("before: the client's 40 a day, 75 of 120", dk.target === 40 && dk.pct === 62.5, dk); ok("no target of their own: the stack counts against the client's target (2.220.0)", sk && sk.auto === true && sk.expected > 0, sk && [sk.auto, sk.expected]);
// Expected counts the days present from Shastra (owner, 23 Dec 2026), the same as the stack: 8 working days before the 12th x 40
v = rowOf(await MO("team.targets", {}), sam); ok("the Team page shows the client's target and the days present", v.usual === 40 && v.done === 15 && v.month_done === 60 && v.month_expected === 320 && v.month_present === 8, v);
await MO("team.setTargets", day(D(11, 10), sam, 20)); await MO("team.setTargets", { ...day(TOD, sam, 30), reason: "big batch arrived today" });
dk = await deck(); ok("a 20 day and a 30 day: 75 of 90", dk.expected === 90 && dk.pct === 83.3 && dk.target === 30 && dk.today_pct === 50 && dk.why === "big batch arrived today", dk);
v = rowOf(await MO("team.targets", {}), sam); ok("the Team page: 60 of 300 up to yesterday (7 days x 40 + the 20 day)", v.month_expected === 300 && v.month_pct === 20 && v.day_target === 30, v);
sk = await stkS(); ok("the stack fills by itself: the days present x their targets", sk.auto === true && sk.achieved === 60 && sk.expected > 0 && (sk.expected - 20) % 40 === 0, [sk.achieved, sk.expected, sk.present]);
ok("the Team page and the stack have the same Expected up to yesterday", sk.expected === v.month_expected || sk.expected === v.month_expected + 30, [sk.expected, v.month_expected]);
{ const m = await SAM("pqa.mine").catch((e) => ({ e: e.message })); ok("the submitter sees the target and the comment", m.production && m.production.submission.target === 30 && m.production.submission.why === "big batch arrived today", m.e || m.production); }

S("Eligibility Verification: the EV sheets against the day's target");
const EVL = await firstIn("Evan Evlead");
for (const c of [sun, c2]) { const j = (await rows("SELECT scope_json, targets_json FROM clients WHERE id = ?", c.id))[0]; await sql("UPDATE clients SET scope_json = ?, targets_json = ? WHERE id = ?", JSON.stringify([...new Set([...JSON.parse(j.scope_json || "[]"), "ev"])]), JSON.stringify({ ...JSON.parse(j.targets_json || "{}"), ev: 20 }), c.id); }
let en = 0; const evr = async (c, d, n) => { for (let i = 0; i < n; i++) await sql("INSERT INTO dentalev_rows (id, client_id, month, day, emp_id, verifier, user_id, patient, form_type, status, at) VALUES (?,?,?,?,'EV-1','Eva Testperson',?,?,'Full Form','Eligible',1)", "ev" + (++en), c.id, NOV, d, eva, "Test Patient " + en); };
await evr(sun, D(11, 9), 20); await evr(sun, D(11, 10), 10); await evr(sun, TOD, 6); await evr(c2, TOD, 6);
const evs = async (c) => (await AD("dentalev.summary", { client_id: c.id, month: NOV })).verifiers.find((x) => x.emp_id === "EV-1");
let e0 = await evs(sun); ok("before: the client's 20 a day", e0.target === 20 && !e0.target_by_day && e0.achieved === 0.6 && e0.on_team === true, e0);
v = await EVL("team.targets", {}); ok("an EV team lead opens the Team page, their own verifiers only", v.rows.length === 1 && v.rows[0].id === eva && v.rows[0].desk === "ev" && v.rows[0].usual === 20 && v.rows[0].done === 12, v.rows);
r = (await EVL("users.list")).users; ok("the people list: EV people only (owner, 23 Dec 2026)", r.length > 0 && r.every((u) => /^(ev|eligibility verification)$/i.test(u.department || "")), r.map((u) => u.name + ":" + u.department));
r = await T(() => EVL("users.resetPassword", { id: asha })); ok("and no account actions", !r.ok, r);
r = await T(() => EVL("team.setTargets", day(TOD, asha, 5))); ok("nor another desk's people", !r.ok && r.status === 403, r);
await EVL("team.setTargets", day(D(11, 10), eva, 10)); await EVL("team.setTargets", day(TOD, eva, 12));
e0 = await evs(sun); ok("20 + 10 + half of today's 12 (two clients) = 36 of 36", e0.achieved === 1 && e0.target === 12 && e0.target_by_day && e0.target_today === 12, e0);
ok("the other client has its half", (await evs(c2)).achieved === 1);
v = rowOf(await EVL("team.targets", {}), eva); ok("the Team page: 30 of 30 up to yesterday (the DOW days: 20 + the 10 day), 12 of 12 today", v.month_done === 30 && v.month_expected === 30 && v.month_present === 2 && v.done === 12 && v.target === 12, v);
await EVL("team.setTargets", { kind: "usual", day: TOD, reason: "trained on two forms", rows: [{ user_id: eva, prod: 25, qa: 97 }] });
await AD("dentalev.setTarget", { client_id: sun.id, month: NOV, verifier: "Eva Testperson", target: 28, why: "changed on the EV page" });
v = rowOf(await EVL("team.targets", {}), eva); ok("a target set on the EV page is the usual one here too", v.usual === 28 && v.qa === 97 && v.usual_reason === "changed on the EV page", v);
{ const x = (await AD("stack.month", { month: NOV })).rows.find((y) => y.id === eva); ok("the stack has the verifier's work and targets", x && x.auto && x.achieved === 30 && x.expected > 0, x && [x.achieved, x.expected]); }

S("The client card: a changed target needs a comment, and the other desks' targets stay");
{ const c = (await AD("clients.save", { name: "Test Clinic Four", locations: [], profile: { scope: ["ar"], targets: { ar: 40 }, resp: { ar: { lead: supId } } } })).client;
  await sql("UPDATE clients SET targets_json = ? WHERE id = ?", JSON.stringify({ ar: 40, posting: 4000, submission: 30 }), c.id);
  const save = (ar, why) => AD("clients.save", { id: c.id, name: "Test Clinic Four", code: "", follow_up_days: 30, active: true, profile: { scope: ["ar"], targets: { ar }, target_why: why, resp: { ar: { lead: supId } } } });
  r = await T(() => save(50)); ok("refused without a comment", !r.ok && /Write a comment/.test(r.e), r);
  await save(40); const t1 = JSON.parse((await rows("SELECT targets_json FROM clients WHERE id = ?", c.id))[0].targets_json); ok("a save keeps the Payment posting and Submission targets", t1.posting === 4000 && t1.submission === 30, t1);
  await save(50, "client doubled the inflow"); ok("saved with one, and it is in the audit trail", JSON.parse((await rows("SELECT targets_json FROM clients WHERE id = ?", c.id))[0].targets_json).ar === 50 && (await rows("SELECT COUNT(*) AS n FROM audit_log WHERE detail LIKE '%client doubled the inflow%'"))[0].n >= 1); }

S("A locked month");
await sql("INSERT INTO pstack_locks (month, scope, rows_json, by_name, at) VALUES (?, ?, ?, 'Pam', ?)", OCT, U("Pia Postlead").id, JSON.stringify({ rows: [{ id: asha }] }), now);
r = await T(() => PIA("team.setTargets", day(D(10, 7), asha, 1))); ok("refused, in plain words", !r.ok && /October 2026 is locked for Asha Testperson/.test(r.e), r);
r = await T(() => PIA("team.setTargets", { kind: "usual", day: D(10, 20), reason: "through a lock", rows: [{ user_id: asha, prod: 1 }] })); ok("nor a usual target that starts in it", !r.ok && /locked/.test(r.e), r);
ok("the page says locked", rowOf(await PIA("team.targets", { day: D(10, 7) }), asha).locked === true);

S("The split of an inflow (the page)");
{ const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), i = src.indexOf("function tgSplit("), split = vm.runInNewContext("(" + src.slice(i, src.indexOf("\n}", i) + 2) + ")");
  ok("by the usual targets, adding up exactly", split(10000, [8000, 8000, 4000]).join() === "4000,4000,2000" && split(100, [1, 1, 1]).reduce((x, y) => x + y) === 100 && split(4000.5, [1, 1]).reduce((x, y) => x + y) === 4000.5, [split(10000, [8000, 8000, 4000]), split(100, [1, 1, 1])]); }

const failed = results.filter((x) => !x.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
if (failed.length) { for (const f of failed) console.log("FAILED: [" + f.section + "] " + f.name); process.exit(1); }
