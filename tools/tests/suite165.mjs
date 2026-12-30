/* Suite 165 (owner, 16 Dec 2026): the Payment posting Stack report ("people stack, same like AR"), on the owner's Posting Stack
   Sheet. (1) The posting bands, run on their own: Quality 99.51 / 94.51 / 92.51 / 89.51 / 84.51, the Stack lines 95.51 / 90.51 /
   85.51 / 80.51 / 75.51, a total of 35 that leaves Time on floor out. (2) A month's rows: Paid posted against the client's
   target on the days present, quality from the posting audit, attendance from Shastra. (3) Who sees and types what, lock and
   unlock, a poster's own row. (4) The AR Stack report is not changed by any of it. Made-up people, patients and checks only. */
import fs from "fs"; import path from "path"; import vm from "vm";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|Ledger|Posting audit)/.test(String(a[0]))) return; _log(...a); };

// ---- (1) the rules on their own: AR's block and the posting block of worker.js hold only pure functions ----
const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
const cut = (a, b) => W.slice(W.indexOf(a), W.indexOf(b));
const SC = vm.runInNewContext(cut("/* ---- stack scoring rules: begin ----", "/* ---- stack scoring rules: end ---- */") + "\n" + cut("/* ---- posting stack rules: begin ----", "/* ---- posting stack rules: end ---- */")
  + "\n({ STACK_RULES, PSTACK_RULES, PSTACK_OUT_OF, PSTACK_QUALITY_GOAL, stackBand, stackAssocScore, stackPostScore });", {});
const full = { pct: 1.2, quality: 1, al: 0, lwp: 0, late: 0, brk: 0, tp: true, pkt: 1, tos: 480 };
S("The sheet's bands");
for (const [key, bands] of [["qual", [[0.9951, 10], [0.9451, 8], [0.9251, 6], [0.8951, 4], [0.8451, 2]]], ["stack", [[0.9551, 5], [0.9051, 4], [0.8551, 3], [0.8051, 2], [0.7551, 1]]]]) {
  let below = null;
  for (const [t, sc] of bands) {
    ok(`${key}: ${t} gives ${sc}, a step under it does not`, SC.stackBand(SC.PSTACK_RULES[key], t) === sc && SC.stackBand(SC.PSTACK_RULES[key], t - 0.0001) !== sc, [SC.stackBand(SC.PSTACK_RULES[key], t), SC.stackBand(SC.PSTACK_RULES[key], t - 0.0001)]);
    below = t;
  }
  ok(`${key}: under ${below} gives 0, and an empty value 0`, SC.stackBand(SC.PSTACK_RULES[key], below - 0.0001) === 0 && SC.stackBand(SC.PSTACK_RULES[key], null) === 0);
}
ok("quality at 99.5% scores 8 on the posting sheet (AR's sheet gives 10 from 99%)", SC.stackPostScore({ ...full, quality: 0.995 }).qual === 8 && SC.stackAssocScore({ ...full, quality: 0.995 }).qual === 10);
ok("productivity uses AR's lines: 110.51% 10, 99.51% 8, 95.51% 6, 90.51% 4, 84.51% 2, less 0",
  [[1.1051, 10], [1.105, 8], [0.9951, 8], [0.995, 6], [0.9551, 6], [0.955, 4], [0.9051, 4], [0.905, 2], [0.8451, 2], [0.845, 0]].every(([p, sc]) => SC.stackPostScore({ ...full, pct: p }).prod === sc));
ok("attendance: LWP of half a day scores 0; AL + LWP 6: 2, 5: 4, 4: 6, 3: 8, under 3: 10",
  SC.stackPostScore({ ...full, lwp: 0.5 }).att === 0 && [[6, 2], [5, 4], [4, 6], [3, 8], [2, 10], [0, 10]].every(([al, sc]) => SC.stackPostScore({ ...full, al }).att === sc));
ok("others: late logins and breaks over none 1, one or two 0.5, more 0; team player 1 or 0; PKT 99.51% 2, 94.51% 1, 89.51% 0.5",
  [[0, 1], [1, 0.5], [2, 0.5], [3, 0]].every(([n, sc]) => SC.stackPostScore({ ...full, late: n }).late === sc && SC.stackPostScore({ ...full, brk: n }).brk === sc)
  && SC.stackPostScore({ ...full, tp: false }).tp === 0 && [[0.9951, 2], [0.995, 1], [0.9451, 1], [0.945, 0.5], [0.8951, 0.5], [0.895, 0]].every(([p, sc]) => SC.stackPostScore({ ...full, pkt: p }).pkt === sc));
const top = SC.stackPostScore(full), noTof = SC.stackPostScore({ ...full, tos: 0 });
ok("the total is Productivity + Quality + Attendance + Others, out of 35", SC.PSTACK_OUT_OF === 35 && top.total === 35 && top.pct === 1 && top.stack === 5, top);
ok("time on floor is scored (7 h 59: 5, 7 h 30: 3, less 0) but not added to the total", top.tos === 5 && SC.stackPostScore({ ...full, tos: 450 }).tos === 3 && noTof.tos === 0 && noTof.total === 35 && noTof.stack === 5, noTof);
ok("the AR total still has it: 40 with, 35 without", SC.stackAssocScore(full).total === 40 && SC.stackAssocScore({ ...full, tos: 0 }).total === 35);
// totals to Stacks: 34 of 35 is 97.14% (5); 33 is 94.28% (4); 31.5 is 90% (3); 29.5 is 84.28% (2); 28 is 80% (1); 26 is 74.28% (0)
const tot = (o) => SC.stackPostScore({ ...full, ...o });
ok("the Stack from the total: 34 → 5, 33 → 4, 31.5 → 3, 29.5 → 2, 28 → 1, 26 → 0",
  [[{ pkt: 0.95 }, 34, 5], [{ quality: 0.995 }, 33, 4], [{ quality: 0.995, pkt: 0.9 }, 31.5, 3], [{ quality: 0.93, pkt: 0.9 }, 29.5, 2], [{ quality: 0.93, pkt: 0.9, late: 1, brk: 1, tp: false }, 27.5, 1], [{ quality: 0.9, al: 3, pkt: 0 }, 25, 0]]
    .every(([o, t, st]) => tot(o).total === t && tot(o).stack === st), [tot({ pkt: 0.95 }), tot({ quality: 0.9, al: 3, pkt: 0 })]);
ok("the expected quality is 98%", SC.PSTACK_QUALITY_GOAL === 0.98);

// ---- (2) the month: a made-up floor in October 2026, looked at on Thursday 12 November ----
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
const post = (lg, emp, day, paid) => { rn++; return sql("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_id, claim_no, emp_id, emp_name, next_step, status, first_at, updated_at, work_day) VALUES (?,?,?,?,NULL,?,?,?,?,'closed',?,?,?)",
  lg, "r" + rn, rn + 2, JSON.stringify({ "Check / EFT #": "CHK 9" + String(1000 + rn), Payer: "Test Payer", "Patient name": "Test Patient " + String(rn).padStart(2, "0"), Paid: paid, "Next step": "Posted - closed" }), "T-" + rn, emp, "", "Posted - closed", now, now, day); };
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

S("The month's rows");
let v = await PIA("pstack.month", {});
const row = (name, x = v) => x.rows.find((r) => r.name === name);
ok("with no month picked it opens the month before while it has posting work that is not locked", v.month === OCT && v.desk === "posting" && v.label === "October 2026", v.month);
ok("the people are the posters: Asha, Bina, Chand and Dev, nobody from AR or Submission", v.rows.map((r) => r.name).sort().join() === "Asha Testperson,Bina Testperson,Chand Testperson,Dev Testperson", v.rows.map((r) => r.name));
let a = row("Asha Testperson"), b = row("Bina Testperson"), c = row("Chand Testperson"), dv = row("Dev Testperson");
ok("Asha: 21 working days, 1 day of leave, 20 present", a.working === 21 && a.al === 1 && a.lwp === 0 && a.present === 20, [a.working, a.al, a.lwp, a.present]);
ok("Asha: Achieved is the Paid on her ledger rows of the month (Emp ID in any case), November left out", a.achieved === 88408 && a.lines === 2, [a.achieved, a.lines]);
ok("Asha: Expected is the client's target times the days present: $4,000 × 20", a.target === 4000 && a.expected === 80000 && Math.abs(a.pct - 1.1051) < 1e-9, [a.target, a.expected, a.pct]);
ok("Asha: 110.51% scores 10", a.s.prod === 10, a.s);
ok("Asha: quality is the month's posting audit, 199 clean of 200 lines (FYI is clean): 99.5%, which scores 8", a.quality === 0.995 && a.quality_from === "audit" && a.quality_audits === 200 && a.quality_errors === 1 && a.s.qual === 8 && a.quality_goal === 0.98, [a.quality, a.quality_audits, a.s.qual]);
ok("Asha: attendance 10, late 1, breaks 1, team player 1 (starts as Yes), PKT empty 0", a.s.att === 10 && a.s.late === 1 && a.s.brk === 1 && a.s.tp === 1 && a.s.pkt === 0 && a.to_enter.join() === "pkt", [a.s, a.to_enter]);
ok("Asha: time on floor 8 h 06 scores 5 and is not in the total: 10 + 8 + 10 + 3 = 31 of 35", a.tos === 486 && a.s.tos === 5 && a.s.total === 31 && Math.abs(a.s.pct - 31 / 35) < 1e-9 && a.s.stack === 3, a.s);
ok("Bina: two clients, the target is the average by the days posted on each: (3 × 4,000 + 1 × 2,000) / 4 = $3,500", b.target === 3500 && b.clients.length === 2 && b.posted_days === 4, [b.target, b.clients]);
ok("Bina: 20.5 days present, Expected $71,750, Achieved $68,521.25 = 95.5%, which scores 4", b.present === 20.5 && b.expected === 71750 && b.achieved === 68521.25 && b.s.prod === 4, [b.present, b.expected, b.achieved, b.s.prod]);
ok("Bina: half a day without pay scores attendance 0; three late logins score 0", b.lwp === 0.5 && b.s.att === 0 && b.late === 3 && b.s.late === 0, [b.lwp, b.late, b.s]);
ok("Bina: none of her lines was audited, so quality is empty and listed to enter", b.quality === null && b.quality_from === "" && b.to_enter.includes("quality") && b.s.qual === 0, [b.quality, b.to_enter]);
ok("Chand: the client has no posting target, so Expected is empty (never made up) and the client is named", c.achieved === 9000 && c.expected === null && c.target === null && c.pct === null && c.target_missing.join() === c3.name && c.to_enter.includes("target") && c.s.prod === 0, [c.expected, c.target_missing, c.to_enter]);
ok("Dev: nothing posted is $0 with no Expected, productivity 0", dv.achieved === 0 && dv.expected === null && dv.clients.length === 0 && dv.s.prod === 0 && !dv.to_enter.includes("target"), [dv.achieved, dv.expected, dv.to_enter]);
ok("ranked by percentage", v.rows.map((r) => r.rank).join() === "1,2,3,4" && v.rows[0].name === "Asha Testperson" && v.rows.every((r, i) => !i || v.rows[i - 1].s.pct >= r.s.pct));
ok("the Team line adds up the money and the days and averages the percentages", v.team.people === 4 && v.team.achieved === 88408 + 68521.25 + 9000 && v.team.expected === 151750 && v.team.al === 1 && v.team.lwp === 0.5 && v.team.late === 3
  && Math.abs(v.team.pct - (a.pct + b.pct) / 2) < 1e-9 && v.team.quality === 0.995, v.team);
ok("the page gets the lines and the criteria: out of 35, Stack lines 95.51 to 75.51", v.lines.of === 35 && v.lines.assoc.join() === "0.9551,0.9051,0.8551,0.8051,0.7551" && v.criteria.length === 9 && /not add/.test(v.criteria.find((x) => x.name === "Time on floor").how), v.lines);
ok("the month list has 13 months, none locked yet", v.months.length === 13 && v.months.every((m) => !m.locked && !m.partly));

S("Typed values: PKT, Team player, and quality only with no audit");
const save = (who, name, field, value, note) => T(() => who("pstack.save", { month: OCT, user_id: U(name).id, field, value, note }));
let r = await save(PIA, "Asha Testperson", "pkt", "99.51"); ok("the team lead types Asha's PKT 99.51%", r.ok && r.r.value === "0.9951", r);
r = await save(PIA, "Bina Testperson", "quality", "94.51"); ok("and Bina's quality, as none of her lines was audited", r.ok && r.r.value === "0.9451", r);
r = await save(PIA, "Bina Testperson", "tp", "no", "missed the month end"); ok("and Team player No with a reason", r.ok && r.r.note === "missed the month end", r);
r = await save(PIA, "Asha Testperson", "quality", "100"); ok("Asha's quality comes from the audit and is not typed", !r.ok && /posting audit/.test(r.e), r);
r = await save(PIA, "Asha Testperson", "achieved", "5"); ok("Achieved is never typed on the posting stack", !r.ok && /Pick what to type/.test(r.e), r);
r = await save(PIA, "Asha Testperson", "pkt", "101"); ok("a PKT over 100 is refused", !r.ok && /0 to 100/.test(r.e), r);
r = await save(PIA, "Arun Testperson", "pkt", "90"); ok("the posting team lead cannot type for an AR biller", !r.ok && r.status === 403, r);
r = await save(AD, "Arun Testperson", "pkt", "90"); ok("nor can the admin put an AR biller on the posting stack", !r.ok && /not on the Payment posting Stack report/.test(r.e), r);
v = await PIA("pstack.month", { month: OCT }); a = row("Asha Testperson"); b = row("Bina Testperson");
ok("Asha: PKT 2 makes 10 + 8 + 10 + 5 = 33 of 35 = 94.28%, Stack 4", a.pkt === 0.9951 && a.s.pkt === 2 && a.s.total === 33 && a.s.stack === 4 && a.pkt_typed.by === "Pia Postlead" && a.can_edit === true, a.s);
ok("Bina: quality 94.51% scores 8, team player 0: 4 + 8 + 0 + 1 = 13 of 35, Stack 0", b.quality === 0.9451 && b.quality_from === "typed" && b.s.qual === 8 && b.s.tp === 0 && b.s.others === 1 && b.s.total === 13 && b.s.stack === 0, b.s);
ok("the typed values are kept apart from AR's", (await rows("SELECT COUNT(*) AS n FROM pstack_typed"))[0].n === 3 && (await rows("SELECT COUNT(*) AS n FROM stack_typed"))[0].n === 0);
ok("each typed value is in the audit trail", (await rows("SELECT action FROM audit_log WHERE action = 'pstack.save'")).length === 3);

S("Who sees it");
for (const [who, X] of [["an AR team lead", TE], ["an AR manager", MO], ["an AR biller", ARUN], ["a Submission person", SAM], ["a poster", ASHA]]) {
  r = await T(() => X("pstack.month", { month: OCT })); ok(who + " cannot open the posting stack", !r.ok && r.status === 403, r);
  r = await T(() => X("pstack.save", { month: OCT, user_id: U("Asha Testperson").id, field: "pkt", value: "50" })); ok(who + " cannot type on it", !r.ok && r.status === 403, r);
}
r = await T(() => as(null)("pstack.month", { month: OCT })); ok("nor anyone signed out", !r.ok && r.status === 401, r);
const adm = await AD("pstack.month", { month: OCT }), pam = await PAM("pstack.month", { month: OCT });
ok("the admin and the posting manager see the same four posters", adm.rows.length === 4 && pam.rows.length === 4 && adm.rows.every((x) => x.desk === "posting"), [adm.rows.length, pam.rows.length]);
ok("a poster's own card is empty until the month is locked", (await ASHA("pstack.mine")).months.length === 0);
r = await T(() => PIA("pstack.month", { month: "2027-01" })); ok("a month that has not started is refused", !r.ok && /not started/.test(r.e), r);

{ const d = await ASHA("stack.mineLive", { kind: "posting" }), x = d.drafts.find((q) => q.month === OCT);
  ok("but she sees the month so far, the same row her team lead sees (2.254.0)", x && x.row.s.total === row("Asha Testperson").s.total && x.row.achieved === row("Asha Testperson").achieved && d.lines.of === 35 && !JSON.stringify(d).includes("Bina"), x && x.row.s);
  const dd = await ASHA("stack.mineRange", { from: OCT + "-01", to: OCT + "-31" }), w1 = await ASHA("stack.mineRange", { from: OCT + "-12", to: OCT + "-18" }); ok("her October by dates is the month's row; a week is less", dd.row.achieved === x.row.achieved && dd.row.s.total === x.row.s.total && w1.row.working === 5 && w1.row.achieved < x.row.achieved && !JSON.stringify(dd).includes("Bina"), [dd.row.s, x.row.s, w1.row.achieved, x.row.achieved, w1.row.working]);
  ok("kind auto finds the posting stack by itself", (await ASHA("stack.mineLive", { kind: "auto" })).post === true && (await ARUN("stack.mineLive", { kind: "auto" })).post === false);
  ok("not on the AR card, and an AR biller has no posting one", (await ASHA("stack.mineLive")).drafts.length === 0 && (await ARUN("stack.mineLive", { kind: "posting" })).drafts.length === 0); }

S("Lock and unlock");
r = await T(() => PIA("pstack.lock", { month: OCT })); ok("a team lead cannot lock", !r.ok && r.status === 403, r);
r = await T(() => MO("pstack.lock", { month: OCT })); ok("an AR manager cannot lock the posting stack", !r.ok && r.status === 403, r);
r = await T(() => PAM("pstack.lock", { month: "2026-11" })); ok("November cannot be locked while it is under way", !r.ok && /once it is over/.test(r.e), r);
ok("the posting manager may lock October, the team lead may not", pam.can_lock === true && v.can_lock === false && pam.can_unlock === false && adm.can_unlock === false, [pam.can_lock, v.can_lock]);
r = await T(() => PAM("pstack.lock", { month: OCT })); ok("the posting manager locks October: four people", r.ok && r.r.people === 4, r);
r = await T(() => PAM("pstack.lock", { month: OCT })); ok("locking again finds nobody left", !r.ok && /already locked/.test(r.e), r);
r = await save(PIA, "Asha Testperson", "pkt", "10"); ok("a locked month takes no typed value", !r.ok && /is locked/.test(r.e), r);
// the ledger changes after the lock: the locked row stays as it was
await post("lg-sun", "PT-1", D(10, 20), 5000);
v = await PIA("pstack.month", { month: OCT }); a = row("Asha Testperson");
ok("the locked month shows the snapshot: Asha still $88,408, 33 of 35, Stack 4, read only", a.locked === true && a.achieved === 88408 && a.s.total === 33 && a.s.stack === 4 && a.can_edit === false && v.lock.locked === 4 && v.lock.by[0].name === "Pam Postmanager", [a.achieved, a.s, v.lock]);
ok("the month list says locked, and with no month picked the report now opens this month", v.months.find((m) => m.month === OCT).locked === true && (await PIA("pstack.month", {})).month === "2026-11");
let mine = await ASHA("pstack.mine");
ok("Asha now sees her own October row: 33 of 35, Stack 4", mine.months.length === 1 && mine.months[0].month === OCT && mine.months[0].row.s.total === 33 && mine.months[0].row.s.stack === 4 && mine.months[0].locked_by === "Pam Postmanager" && mine.lines.of === 35, mine.months[0] && mine.months[0].row.s);
ok("Bina sees her own row only, and an AR biller none", (await BINA("pstack.mine")).months[0].row.name === "Bina Testperson" && (await ARUN("pstack.mine")).months.length === 0);
ok("a poster has no AR stack: the AR card's months are empty", (await ASHA("stack.mine")).months.length === 0);
ok("the lock is kept apart from AR's locks", (await rows("SELECT COUNT(*) AS n FROM pstack_locks"))[0].n === 4 && (await rows("SELECT COUNT(*) AS n FROM stack_locks"))[0].n === 0);
r = await T(() => PAM("pstack.unlock", { month: OCT })); ok("the manager cannot unlock", !r.ok && r.status === 403, r);
r = await T(() => AD("pstack.unlock", { month: OCT })); ok("the admin unlocks October", r.ok && r.r.unlocked === 4, r);
v = await PIA("pstack.month", { month: OCT }); a = row("Asha Testperson");
ok("a draft again, worked out from today's numbers: Asha $93,408", a.locked === false && a.achieved === 93408 && a.can_edit === true && (await ASHA("pstack.mine")).months.length === 0, [a.locked, a.achieved]);
ok("lock and unlock are in the audit trail", (await rows("SELECT action FROM audit_log WHERE action IN ('pstack.lock','pstack.unlock')")).length === 2);

// ---- (5) the posting team lead stack, Compare with and the client filter (owner, 16 Dec 2026) ----
const TLS = vm.runInNewContext(cut("/* ---- stack scoring rules: begin ----", "/* ---- stack scoring rules: end ---- */") + "\n({ stackTlScore, STACK_TL_OUT_OF });", {});
const near = (x, y) => x != null && Math.abs(x - y) < 1e-9;
const arCmpBefore = JSON.stringify(await TE("stack.compare", { a: { month: OCT }, b: { month: "2026-09" } }));
S("The posting team lead stack: AR's formula on the posters' numbers");
let pv = await PAM("pstack.month", { month: OCT }); v = await PIA("pstack.month", { month: OCT });
let tl = pv.tls[0]; a = row("Asha Testperson", pv); b = row("Bina Testperson", pv); c = row("Chand Testperson", pv); dv = row("Dev Testperson", pv);
ok("the posting manager sees the posting team lead's row: Pia, with her four posters", pv.tls.length === 1 && tl.name === "Pia Postlead" && tl.team_n === 4 && tl.desk === "posting" && tl.locked === false, pv.tls);
ok("team productivity is the average of the posters who have a percentage (Asha and Bina)", tl.prod_n === 2 && near(tl.prod, (a.pct + b.pct) / 2), [tl.prod, a.pct, b.pct]);
ok("team quality is the average of the posters who have one: (99.5% + 94.51%) / 2", tl.qual_n === 2 && near(tl.quality, (0.995 + 0.9451) / 2), tl.quality);
ok("shrinkage is the average of the four posters' shrinkage", tl.shrink_n === 4 && near(tl.shrink, (a.shrink + b.shrink + c.shrink + dv.shrink) / 4) && near(a.shrink, 1 / 21), tl.shrink);
ok("adherence is the posters' late logins and breaks over added up (Bina's 3), attrition 0", tl.adherence === 3 && tl.attrition === 0 && tl.left.length === 0, [tl.adherence, tl.attrition]);
ok("the Addition point is the average of the posters' Stacks: (4 + 0 + 0 + 0) / 4", tl.addition === 1 && [a, b, c, dv].map((x) => x.s.stack).join() === "4,0,0,0", tl.addition);
const fed = (t, th, cf) => TLS.stackTlScore({ prod: t.prod, quality: t.quality, shrink: t.shrink, attrition: t.attrition, adherence: t.adherence, th, cf, addition: t.addition });
ok("the score is AR's stackTlScore fed with those numbers: 10 + 8 + 10 + 5 + 5 + 0 + 0 + 1 = 39 of 50, Stack 1",
  JSON.stringify(tl.s) === JSON.stringify(fed(tl, [], [])) && tl.s.prod === 10 && tl.s.qual === 8 && tl.s.shrink === 10 && tl.s.attr === 5 && tl.s.adh === 5 && tl.s.total === 39 && near(tl.s.pct, 0.78) && tl.s.stack === 1, tl.s);
ok("the page gets AR's ten ticks, the TL lines and a total of 50", pv.ticks.length === 10 && pv.lines.tl_of === 50 && TLS.STACK_TL_OUT_OF === 50 && pv.lines.tl.join() === "0.96,0.91,0.86,0.81,0.76" && pv.criteria_tl.length === 9 && pv.lines.of === 35, pv.lines);
ok("ten ticks are still to confirm; the manager may tick, the row is open", tl.to_enter.length === 10 && pv.to_enter.ticks === 10 && tl.can_tick === true && pv.manager === true, [tl.to_enter, pv.to_enter]);
ok("the team lead does not see her own row while it is a draft", v.tls.length === 0 && v.manager === false, v.tls);
ok("the admin sees it too", (await AD("pstack.month", { month: OCT })).tls.length === 1);
const tickAs = (who, name, field, value) => T(() => who("pstack.save", { month: OCT, user_id: U(name).id, field, value }));
r = await tickAs(PIA, "Pia Postlead", "th1", "yes"); ok("a team lead cannot tick her own row", !r.ok && r.status === 403, r);
r = await tickAs(TE, "Pia Postlead", "th1", "yes"); ok("nor an AR team lead", !r.ok && r.status === 403, r);
r = await tickAs(MO, "Pia Postlead", "th1", "yes"); ok("nor an AR manager", !r.ok && r.status === 403, r);
for (const k of ["th1", "th2", "th3", "th4", "th5", "cf1"]) { r = await tickAs(PAM, "Pia Postlead", k, "yes"); if (!r.ok) break; }
ok("the posting manager ticks the five Team handling ticks and one Client forefront tick", r.ok && r.r.value === "yes" && r.r.by === "Pam Postmanager", r);
r = await tickAs(PAM, "Pia Postlead", "cf2", "no"); ok("and a No", r.ok && r.r.value === "no", r);
r = await tickAs(PAM, "Pia Postlead", "cf3", "maybe"); ok("a tick is Yes or No", !r.ok && /Yes or No/.test(r.e), r);
r = await tickAs(PAM, "Pia Postlead", "attrition", "2"); ok("attrition is not typed while Brahmastra can count who left", !r.ok && /counts who left/.test(r.e), r);
r = await tickAs(AD, "Tess Lead", "th1", "yes"); ok("an AR team lead has no row on the posting stack to tick", !r.ok && /no team on the Payment posting Stack report/.test(r.e), r);
r = await tickAs(PAM, "Asha Testperson", "th1", "yes"); ok("nor has a poster", !r.ok, r);
ok("the ticks are kept in the posting stack's own table, none in AR's", (await rows("SELECT COUNT(*) AS n FROM pstack_typed"))[0].n === 10 && (await rows("SELECT COUNT(*) AS n FROM pstack_typed WHERE subject_id = ?", U("Pia Postlead").id))[0].n === 7
  && (await rows("SELECT COUNT(*) AS n FROM stack_typed"))[0].n === 0);
pv = await PAM("pstack.month", { month: OCT }); tl = pv.tls[0];
ok("six Yes make 39 + 6 = 45 of 50 = 90%, Stack 3; the No and the three not ticked count 0", tl.s.th === 5 && tl.s.cf === 1 && tl.s.total === 45 && near(tl.s.pct, 0.9) && tl.s.stack === 3 && tl.ticks.cf2.v === "no" && tl.ticks.th1.by === "Pam Postmanager" && tl.to_enter.join() === "cf3,cf4,cf5"
  && JSON.stringify(tl.s) === JSON.stringify(fed(tl, [true, true, true, true, true], [true, false, false, false, false])), tl.s);
// a poster who left in the month counts as attrition (and is put back, so nothing else moves)
const devId = U("Dev Testperson").id, devWas = (await rows("SELECT exit_date FROM users WHERE id = ?", devId))[0].exit_date;
await sql("UPDATE users SET exit_date = '2026-10-30' WHERE id = ?", devId);
tl = (await PAM("pstack.month", { month: OCT })).tls[0];
ok("a poster who left in October is attrition 1, which scores 4", tl.attrition === 1 && tl.s.attr === 4 && tl.left.length === 1 && tl.left[0].name === "Dev Testperson" && tl.s.total === 44, [tl.attrition, tl.s]);
await sql("UPDATE users SET exit_date = ? WHERE id = ?", devWas, devId);
// locking covers the team lead's row
r = await T(() => PAM("pstack.lock", { month: OCT })); ok("locking October locks the four posters and their team lead", r.ok && r.r.people === 4 && r.r.leads === 1, r);
ok("the team lead's snapshot sits with her posters' (no extra lock row), apart from AR's", (await rows("SELECT COUNT(*) AS n FROM pstack_locks"))[0].n === 4 && (await rows("SELECT COUNT(*) AS n FROM stack_locks"))[0].n === 0);
r = await tickAs(PAM, "Pia Postlead", "cf3", "yes"); ok("a locked team lead row takes no tick", !r.ok && /is locked/.test(r.e), r);
await sql("INSERT INTO pstack_typed (subject_id, month, field, value, note, by_id, by_name, at) VALUES (?, ?, 'cf3', 'yes', '', '', 'Test', 1)", U("Pia Postlead").id, OCT);
pv = await PAM("pstack.month", { month: OCT }); tl = pv.tls[0]; v = await PIA("pstack.month", { month: OCT });
ok("the locked row is the snapshot: still 45 of 50, Stack 3, closed", tl.locked === true && tl.s.total === 45 && tl.s.stack === 3 && tl.can_tick === false && tl.locked_by === "Pam Postmanager" && pv.to_enter.ticks === 0, tl.s);
ok("the team lead now sees her own locked row, read only", v.tls.length === 1 && v.tls[0].name === "Pia Postlead" && v.tls[0].locked === true && v.tls[0].can_tick === false && v.tls[0].s.total === 45, v.tls);
r = await T(() => PAM("pstack.lock", { month: OCT })); ok("locking again finds nobody and no team lead left", !r.ok && /already locked/.test(r.e), r);
ok("a poster's own card still shows only their own row", (await ASHA("pstack.mine")).months[0].row.name === "Asha Testperson" && !JSON.stringify(await BINA("pstack.mine")).includes("Asha"));

S("The client filter");
const piaScope = v.clients.map((x) => x.id);
r = await T(() => PIA("pstack.month", { month: OCT, client_id: c3.id }));
ok("a client that is not one of the team lead's own is not in her picker and is refused, as on every page", !piaScope.includes(c3.id) && !r.ok && r.status === 403, [piaScope, r]);
ok("the admin's picker has all three", (await AD("pstack.month", { month: OCT })).clients.length === 3);
// the team lead is made the Payment posting lead of the three clients, so all three are hers
for (const x of [sun, c2, c3]) await sql("UPDATE clients SET posting_mode = 'person', posting_lead = ? WHERE id = ?", U("Pia Postlead").id, x.id);
v = await PIA("pstack.month", { month: OCT });
ok("the picker lists the clients the posters posted on in the month", v.clients.map((x) => x.name).join("|") === [sun.name, c2.name, c3.name].sort((x, y) => x.localeCompare(y)).join("|") && v.client === null, v.clients);
let cv = await PIA("pstack.month", { month: OCT, client_id: sun.id });
a = row("Asha Testperson", cv); b = row("Bina Testperson", cv);
ok("with Sunrise picked only the people who posted on it show: Asha and Bina", cv.rows.map((x) => x.name).sort().join() === "Asha Testperson,Bina Testperson" && cv.client.name === SUN, cv.rows.map((x) => x.name));
ok("Asha: her Paid on Sunrise ($93,408 on 3 days) against its target on those days ($4,000 × 3)", a.achieved === 93408 && a.posted_days === 3 && a.target === 4000 && a.expected === 12000 && a.clients.length === 1, [a.achieved, a.posted_days, a.expected]);
ok("Bina: only her Sunrise Paid ($60,000), not the second client's", b.achieved === 60000 && b.expected === 12000 && b.clients.length === 1 && b.clients[0].name === SUN, [b.achieved, b.expected]);
ok("quality is that client's audit: Asha 99.5% on Sunrise", a.quality === 0.995 && a.quality_from === "audit" && a.quality_audits === 200, [a.quality, a.quality_audits]);
ok("attendance and the typed values stay the person's own", b.lwp === 0.5 && b.late === 3 && b.s.att === 0 && b.tp === false && a.pkt === 0.9951 && a.al === 1 && a.present === 20, [b.lwp, b.late, a.pkt]);
ok("October is locked, yet a picked client shows the live working, read only, and says how many are locked", cv.rows.every((x) => x.locked === false && x.can_edit === false) && cv.client.locked_people === 4 && cv.can_lock === false && cv.can_unlock === false && cv.lock.locked === 0, cv.client);
ok("without a client the locked snapshot shows as before", row("Asha Testperson", v).locked === true && row("Asha Testperson", v).expected === 80000);
cv = await PIA("pstack.month", { month: OCT, client_id: c2.id }); b = row("Bina Testperson", cv);
ok("the second client: Bina alone, $8,521.25 against $2,000 × 1 day", cv.rows.length === 1 && b.achieved === 8521.25 && b.expected === 2000 && b.target === 2000, cv.rows.map((x) => [x.name, x.achieved, x.expected]));
ok("none of her lines was audited on any client, so the typed quality stands", b.quality === 0.9451 && b.quality_from === "typed", [b.quality, b.quality_from]);
await sql("INSERT INTO pqa_lines (id, audit_id, ledger_id, client_id, rid, check_no, poster_id, poster_emp, poster_name, status, submitted_at) VALUES ('pl-c2','au3','lg-c2',?,'z1','CHK 91003',?,'PT-1','Asha Testperson','Error',?)", c2.id, U("Asha Testperson").id, IST(2026, 10, 21, 11));
cv = await PIA("pstack.month", { month: OCT, client_id: sun.id }); a = row("Asha Testperson", cv);
ok("an audit on another client does not count for the picked one: Asha stays 199 of 200 on Sunrise", a.quality === 0.995 && a.quality_audits === 200, [a.quality, a.quality_audits]);
await sql("DELETE FROM pqa_lines WHERE id = 'pl-c2'");
cv = await PIA("pstack.month", { month: OCT, client_id: c3.id });
ok("the client with no target: Chand alone, Expected empty", cv.rows.length === 1 && cv.rows[0].name === "Chand Testperson" && cv.rows[0].expected === null && cv.team.people === 1, cv.rows.map((x) => x.name));
const pcv = await PAM("pstack.month", { month: OCT, client_id: sun.id });
ok("the manager's team lead row follows the client's rows, live and closed", pcv.tls.length === 1 && pcv.tls[0].team_n === 2 && pcv.tls[0].locked === false && pcv.tls[0].can_tick === false, pcv.tls.map((x) => [x.team_n, x.locked]));
r = await T(() => AD("pstack.month", { month: OCT, client_id: "no-such-client" })); ok("an unknown client is refused", !r.ok && /Pick a client/.test(r.e) && !(await T(() => PIA("pstack.month", { month: OCT, client_id: "no-such-client" }))).ok, r);
for (const [who, X] of [["an AR team lead", TE], ["a poster", ASHA]]) { r = await T(() => X("pstack.month", { month: OCT, client_id: sun.id })); ok(who + " still cannot open it with a client picked", !r.ok && r.status === 403, r); }

S("Compare with");
let cm = await PIA("pstack.compare", { a: { month: OCT }, b: { month: "2026-09" } });
const side = (x, name) => x.rows.find((y) => y.name === name);
ok("October against September: both months, the four posters on each side", cm.desk === "posting" && cm.a.kind === "month" && cm.a.label === "October 2026" && cm.b.label === "September 2026" && cm.a.rows.length === 4 && cm.b.rows.length === 4, [cm.a.label, cm.b.label, cm.a.rows.length, cm.b.rows.length]);
ok("this month's side is the report as it stands (locked): Asha 33 of 35, Stack 4, rank 1", side(cm.a, "Asha Testperson").s.total === 33 && side(cm.a, "Asha Testperson").s.stack === 4 && side(cm.a, "Asha Testperson").rank === 1 && side(cm.a, "Asha Testperson").locked === true, side(cm.a, "Asha Testperson"));
ok("the other month has nothing posted: Asha $0, no percentage", side(cm.b, "Asha Testperson").achieved === 0 && side(cm.b, "Asha Testperson").pct === null && side(cm.b, "Asha Testperson").locked === false, side(cm.b, "Asha Testperson"));
ok("the compare carries the posting lines: out of 35, team leads out of 50", cm.lines.of === 35 && cm.lines.tl_of === 50, cm.lines);
ok("only posters are compared, nobody from AR or Submission", [...cm.a.rows, ...cm.b.rows].every((x) => /Testperson$/.test(x.name) && !["Arun Testperson", "Sam Testperson"].includes(x.name)));
ok("a team lead gets no team lead rows on a draft side; the manager gets them on both", cm.b.tls.length === 0 && cm.manager === false);
const pcm = await PAM("pstack.compare", { a: { month: OCT }, b: { month: "2026-09" } });
ok("the manager's compare has the team lead on both sides: 45 of 50 locked against September's draft", pcm.a.tls.length === 1 && pcm.b.tls.length === 1 && pcm.a.tls[0].s.total === 45 && pcm.a.tls[0].locked === true && pcm.b.tls[0].locked === false && pcm.a.tls[0].team_n === 4, [pcm.a.tls, pcm.b.tls]);
cm = await PIA("pstack.compare", { a: { from: D(10, 5), to: D(10, 6) }, b: { from: D(10, 7), to: D(10, 12) } });
ok("custom dates are worked out for those days: Asha $88,408 on Oct 5 and 6, $0 on Oct 7 to 12", cm.a.kind === "dates" && side(cm.a, "Asha Testperson").achieved === 88408 && side(cm.b, "Asha Testperson").achieved === 0, [side(cm.a, "Asha Testperson"), side(cm.b, "Asha Testperson")]);
ok("Bina: $40,000 on the first two days, $28,521.25 on the next", side(cm.a, "Bina Testperson").achieved === 40000 && side(cm.b, "Bina Testperson").achieved === 28521.25, [side(cm.a, "Bina Testperson").achieved, side(cm.b, "Bina Testperson").achieved]);
cm = await PIA("pstack.compare", { a: { month: OCT }, b: { from: D(10, 7), to: D(10, 12) }, client_id: c2.id });
ok("with a client picked both sides are that client's people: Bina alone", cm.client_id === c2.id && cm.a.rows.length === 1 && cm.b.rows.length === 1 && side(cm.a, "Bina Testperson").achieved === 8521.25 && side(cm.b, "Bina Testperson").achieved === 8521.25, [cm.a.rows, cm.b.rows]);
r = await T(() => PIA("pstack.compare", { a: { month: OCT }, b: { month: "2027-01" } })); ok("a month that has not started is refused", !r.ok && /has started/.test(r.e), r);
r = await T(() => PIA("pstack.compare", { a: { month: OCT }, b: { from: D(6, 1), to: D(10, 1) } })); ok("more than 92 days is refused", !r.ok && /92 days/.test(r.e), r);
r = await T(() => AD("pstack.compare", { a: { month: OCT }, b: { month: OCT }, client_id: "no-such-client" })); ok("an unknown client is refused", !r.ok && /Pick a client/.test(r.e) && !(await T(() => PIA("pstack.compare", { a: { month: OCT }, b: { month: OCT }, client_id: "no-such-client" }))).ok, r);
for (const [who, X] of [["an AR team lead", TE], ["an AR manager", MO], ["an AR biller", ARUN], ["a poster", ASHA]]) { r = await T(() => X("pstack.compare", { a: { month: OCT }, b: { month: "2026-09" } })); ok(who + " cannot open the posting compare", !r.ok && r.status === 403, r); }
ok("AR's own compare is the same as before, to the byte", JSON.stringify(await TE("stack.compare", { a: { month: OCT }, b: { month: "2026-09" } })) === arCmpBefore);
// back to a draft: the team lead's row opens again with the tick typed meanwhile
r = await T(() => AD("pstack.unlock", { month: OCT })); ok("the admin unlocks October again: the four snapshots, the team lead's with them", r.ok && r.r.unlocked === 4 && (await rows("SELECT COUNT(*) AS n FROM pstack_locks"))[0].n === 0, r);
pv = await PAM("pstack.month", { month: OCT }); tl = pv.tls[0];
ok("the team lead's row is a draft again, worked out now: 46 of 50", tl.locked === false && tl.can_tick === true && tl.s.total === 46 && (await PIA("pstack.month", { month: OCT })).tls.length === 0, tl.s);

S("The AR Stack report is as it was");
ok("the admin's AR Stack report of October is the same, to the byte", JSON.stringify(await AD("stack.month", { month: OCT })) === arBefore);
ok("and the AR team lead's", JSON.stringify(await TE("stack.month", { month: OCT })) === arTessBefore);
const arRow = JSON.parse(arBefore).rows.find((x) => x.name === "Arun Testperson");
ok("an AR biller's total is still out of 40 with time on system in it", arRow && JSON.parse(arBefore).lines.of === 40 && arRow.s.total === arRow.s.prod + arRow.s.qual + arRow.s.att + arRow.s.others + arRow.s.tos && arRow.s.tos === 5, arRow && arRow.s);
ok("the AR rules block is untouched by the posting block", SC.STACK_RULES.qual.bands[0][1] === 0.99 && SC.STACK_RULES.stack.bands.map((x) => x[1]).join() === "0.92,0.85,0.72,0.7,0.65");

S("The page and the rules text");
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), doc = fs.readFileSync(path.join(REPO, "docs/rules/02-dashboard-and-sla.md"), "utf8");
ok("the Stack report has the scope switch: All my people, AR & EV, Payment posting, Submission (owner, 23 Dec 2026)", /s\.cur === "all" \? <StackAll/.test(src) && /s\.cur === "posting" \? <PostTeamStatus \{\.\.\.props\} board \/>/.test(src) && /s\.cur === "submission" \? <StackReportTab \{\.\.\.props\} scope="submission"/.test(src) && /arev: "AR & EV"/.test(src));
ok("Payment posting's Team status & Stack Rank is one page (owner, 23 Dec 2026), the same one for its team lead and the admin", (src.match(/<PostTeamStatus \{\.\.\.props\} board \/>/g) || []).length === 1 && !/PostingLeadDashboard|StackDeskSwitch/.test(src));
ok("a poster's own card is on the desk page, Submission's page has none (owner, 30 Dec 2026), and the details in My performance, not on My quality (2.300.0)", !/\{post && <MyPostStackCard \/>\}/.test(src) && /tab === "stack" \? <MyPerformance/.test(src) && /\["posting", "both"\]\.includes\(desk\) && <MyPostStackCard \/>/.test(src) && src.split("<MyStackCard />").length === 2);
ok("the supervisor's feedback is on My performance, with a stack and without one yet", /<\/>\}\n      <MyFeedback box perf \/>/.test(src) && /if \(box && !perf && !d\.rows\.length\) return null;/.test(src) && /Feedback from my supervisor/.test(src));
ok("the typed cells save to the posting stack's own op", /<StackEditModal op="pstack\.save"/.test(src) && /rpc\(op \|\| "stack\.save"/.test(src));
ok("the Excel download is there", /postStackWorkbook\(d\)/.test(src) && /"Payment posting stack - "/.test(src));
ok("the audit trail names the three actions", /"pstack\.save": "Typed a Payment posting stack value"/.test(src) && /"pstack\.lock"/.test(src) && /"pstack\.unlock"/.test(src));
ok("the built page is up to date with it", fs.readFileSync(path.join(REPO, "app/app.js"), "utf8").includes("pstack.month"));
ok("the rules say it", /Payment posting stack/.test(doc) && /out of 35/.test(doc) && /95\.51%/.test(doc));
ok("the posting stack has the team lead stack: the Poster / Team lead switch, AR's row, lead pop-up and ticks pop-up saving to pstack.save",
  /\["assoc", "Poster stack"\], \["tl", "Team lead stack"\]/.test(src) && /<StackTicksModal op="pstack\.save"/.test(src) && /rpc\(op \|\| "stack\.save", \{ month, user_id: t\.id, field: k/.test(src) && /curLead && <StackLeadModal t=\{curLead\} label=\{d\.label\} lines=\{d\.lines\} ticks=\{d\.ticks\} onTick=\{\(\) => setTick\(curLead\)\} onClose=\{\(\) => setLead\(null\)\} \/>\}\s*\{tick && <StackTicksModal op=/.test(src));
ok("Compare with uses AR's compare on the posting op", /<PostStackCompare a=\{spec\.a\} b=\{spec\.b\} isTl=\{isTl\} client=\{client\} \/>/.test(src) && /useRpc\("pstack\.compare", \{ a, b, \.\.\.\(client \? \{ client_id: client \} : \{\}\) \}/.test(src) && /useRpc\("stack\.compare", \{ a, b \}/.test(src));
ok("the client picker asks the server for one client, and says the locked numbers are for all clients", /useRpc\("pstack\.month", \{ month, \.\.\.\(client \? \{ client_id: client \} : \{\}\) \}, \[month, client\]\)/.test(src) && /A locked month is saved for all clients\./.test(src));
ok("the Excel has the team lead stack", /"TL STACK: Payment posting"/.test(src) && /"TL Stack"\);\s*\}\s*return wb;/.test(src));
ok("the rules say the three: the team lead stack, Compare with and the client filter", /Posting team lead stack/.test(doc) && /out of 50/.test(doc) && /Compare with/.test(doc.slice(doc.indexOf("Payment posting stack"))) && /Client filter/.test(doc) && !/so there is none yet/.test(doc));

const failed = results.filter((x) => !x.pass);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) { for (const f of failed) console.log("FAILED: [" + f.section + "] " + f.name); process.exit(1); }
