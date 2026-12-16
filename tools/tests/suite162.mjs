/* Suite 162 (owner, 16 Dec 2026): the Payment posting Stack report ("people stack, same like AR"), on the owner's Posting Stack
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

S("The AR Stack report is as it was");
ok("the admin's AR Stack report of October is the same, to the byte", JSON.stringify(await AD("stack.month", { month: OCT })) === arBefore);
ok("and the AR team lead's", JSON.stringify(await TE("stack.month", { month: OCT })) === arTessBefore);
const arRow = JSON.parse(arBefore).rows.find((x) => x.name === "Arun Testperson");
ok("an AR biller's total is still out of 40 with time on system in it", arRow && JSON.parse(arBefore).lines.of === 40 && arRow.s.total === arRow.s.prod + arRow.s.qual + arRow.s.att + arRow.s.others + arRow.s.tos && arRow.s.tos === 5, arRow && arRow.s);
ok("the AR rules block is untouched by the posting block", SC.STACK_RULES.qual.bands[0][1] === 0.99 && SC.STACK_RULES.stack.bands.map((x) => x[1]).join() === "0.92,0.85,0.72,0.7,0.65");

S("The page and the rules text");
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), doc = fs.readFileSync(path.join(REPO, "docs/rules/02-dashboard-and-sla.md"), "utf8");
ok("the admin's Stack report has the AR / Payment posting switch", /me\.is_admin \? <StackDeskSwitch \{\.\.\.props\} \/> : <StackReportTab \{\.\.\.props\} \/>/.test(src) && /\[\["ar", "AR"\], \["posting", "Payment posting"\]\]/.test(src));
ok("the posting team lead's Dashboard has People - Stack Rank", /<PostingLeadDashboard \{\.\.\.props\} desk=/.test(src) && /\["stack", "People - Stack Rank"\]/.test(src));
ok("a poster's own card is on My quality and on the desk page, in place of the AR card", /\{post && <MyPostStackCard \/>\}/.test(src) && /\["posting", "both"\]\.includes\(desk\) \? <MyPostStackCard \/> : <MyStackCard \/>/.test(src));
ok("the typed cells save to the posting stack's own op", /<StackEditModal op="pstack\.save"/.test(src) && /rpc\(op \|\| "stack\.save"/.test(src));
ok("the Excel download is there", /postStackWorkbook\(d\)/.test(src) && /"Payment posting stack - "/.test(src));
ok("the audit trail names the three actions", /"pstack\.save": "Typed a Payment posting stack value"/.test(src) && /"pstack\.lock"/.test(src) && /"pstack\.unlock"/.test(src));
ok("the built page is up to date with it", fs.readFileSync(path.join(REPO, "app/app.js"), "utf8").includes("pstack.month"));
ok("the rules say it", /Payment posting stack/.test(doc) && /out of 35/.test(doc) && /95\.51%/.test(doc));

const failed = results.filter((x) => !x.pass);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) { for (const f of failed) console.log("FAILED: [" + f.section + "] " + f.name); process.exit(1); }
