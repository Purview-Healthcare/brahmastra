/* Suite 166 (owner, 17 Dec 2026: "in posting want a performance report exactly like AR users and TLs dashboard for poster TL and
   users"): Posting Team status (pteam.status), a poster's own target (pteam.setTarget), the team lead's note (pteam.saveNote).
   The same made-up floor as suite165: October 2026 looked at on Thursday 12 November. Made-up people, patients and checks only. */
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


S("Team status for the posting team lead");
let v = await PIA("pteam.status", { from: D(10, 1), to: D(10, 31) });
const row = (name, x = v) => x.rows.find((r) => r.name === name);
ok("the posters only: Asha, Bina, Chand and Dev", v.rows.map((r) => r.name).sort().join() === "Asha Testperson,Bina Testperson,Chand Testperson,Dev Testperson" && v.lead === true && v.self === false, v.rows.map((r) => r.name));
let a = row("Asha Testperson"), b = row("Bina Testperson"), c = row("Chand Testperson"), dv = row("Dev Testperson");
ok("past dates count up to yesterday, as AR's Team status does", v.basis === "done" && a.attain_basis === "done");
ok("Asha: $88,408 posted on 2 lines against $4,000 × 20 days present = 110.5%", a.posted === 88408 && a.lines === 2 && a.expected_done === 80000 && a.attain === 110.5 && a.target === 4000, [a.posted, a.expected_done, a.attain]);
ok("Asha: 21 working days, 1 leave, 20 present, 160 h floor time needed", a.working === 21 && a.al === 1 && a.present === 20 && a.floor_needed_min === 20 * 480, [a.working, a.al, a.present]);
ok("Asha: on floor and breaks from Purview Shastra", a.on_floor_min === 486 * 20 && a.break_min === 50 * 20, [a.on_floor_min, a.break_min]);
ok("Asha: quality from the posting audit in the dates, 199 clean of 200", a.quality === 0.995 && a.audited === 200 && a.errors === 1, [a.quality, a.audited]);
ok("Bina: target by the days posted on each client, $3,500; 20.5 days present; 3 late logins", b.target === 3500 && b.present === 20.5 && b.late === 3 && b.expected_done === 71750, [b.target, b.present, b.late, b.expected_done]);
ok("Chand: a client with no posting target: no attainment, the client named", c.target === null && c.attain === null && c.target_missing.join() === c3.name, [c.target, c.target_missing]);
ok("Dev: nothing posted", dv.posted === 0 && dv.lines === 0 && dv.attain === null);
ok("the days posted are listed for the chart", a.days.length === 2 && v.by_day.length >= 4 && v.by_day.find((x) => x.day === D(10, 5)).amount === 50000 + 20000 + 9000, v.by_day);
ok("totals: the team's posted, quality and attainment", v.totals.people === 4 && v.totals.posted === 88408 + 68521.25 + 9000 && v.totals.quality === 0.995 && v.totals.attain === Math.round((88408 + 68521.25) / (80000 + 71750) * 1000) / 10, v.totals);
ok("suggestions: Chand's missing target is for today, Bina's late logins this week, Asha keeps going",
  v.suggestions.today.some((x) => x.who === "Chand Testperson" && /target/.test(x.seen)) && v.suggestions.week.some((x) => x.who === "Bina Testperson" && /Late/.test(x.seen)) && v.suggestions.good.some((x) => x.who === "Asha Testperson"), v.suggestions);
ok("the team lead may write notes on her posters", v.rows.every((r) => r.can_act === true));
ok("a November row is not in October", a.posted === 88408);

S("Today");
await post("lg-sun", "PT-1", D(11, 12), 5000);
v = await PIA("pteam.status", { from: D(11, 12), to: D(11, 12) }); a = row("Asha Testperson");
ok("Today counts today: $5,000 against $4,000 = 125%", v.basis === "today" && a.posted_today === 5000 && a.expected_today === 4000 && a.attain === 125, [v.basis, a.posted_today, a.expected_today, a.attain]);
let r = await T(() => PIA("pteam.status", { from: D(11, 12), to: D(11, 1) })); ok("dates the wrong way round are refused", !r.ok && /comes after/.test(r.e), r);
r = await T(() => PIA("pteam.status", { from: D(6, 1), to: D(11, 12) })); ok("more than 92 days is refused", !r.ok && /92 days/.test(r.e), r);

S("A poster sees only their own row");
v = await ASHA("pteam.status", { from: D(10, 1), to: D(10, 31) });
ok("Asha: her own row, no team lead tools", v.self === true && v.lead === false && v.rows.length === 1 && v.rows[0].name === "Asha Testperson" && v.rows[0].can_act === false && v.leads.length === 0, v.rows.map((x) => x.name));
r = await T(() => ASHA("pteam.status", { from: D(10, 1), to: D(10, 31), lead_id: U("Pia Postlead").id })); ok("a lead filter does not widen it", r.ok && r.r.rows.length === 1, r);
for (const [who, X] of [["an AR team lead", TE], ["an AR biller", ARUN], ["a Submission person", SAM]]) {
  r = await T(() => X("pteam.status", { from: D(10, 1), to: D(10, 31) })); ok(who + " cannot open it", !r.ok && r.status === 403, r);
}
const pam = await PAM("pteam.status", { from: D(10, 1), to: D(10, 31) }), adm = await AD("pteam.status", { from: D(10, 1), to: D(10, 31) });
ok("the posting manager and the admin see the four posters", pam.rows.length === 4 && adm.rows.length === 4, [pam.rows.length, adm.rows.length]);
v = await PAM("pteam.status", { from: D(10, 1), to: D(10, 31), lead_id: U("Pia Postlead").id });
ok("the manager can narrow to one team lead", v.rows.length === 4 && v.leads.some((l) => l.name === "Pia Postlead"), v.leads);
v = await PIA("pteam.status", { from: D(10, 1), to: D(10, 31), client_id: sun.id });
ok("one client: only what was posted on it", row("Bina Testperson", v).posted === 60000 && row("Asha Testperson", v).posted === 88408 && row("Chand Testperson", v).posted === 0, row("Bina Testperson", v));

S("A poster's own target");
r = await T(() => PIA("pteam.setTarget", { user_id: U("Bina Testperson").id, target: 5000, reason: "" })); ok("a reason is needed", !r.ok && /Write a comment/.test(r.e), r);
r = await T(() => PIA("pteam.setTarget", { user_id: U("Bina Testperson").id, target: -1, reason: "new joiner" })); ok("a negative target is refused", !r.ok, r);
r = await T(() => ASHA("pteam.setTarget", { user_id: U("Bina Testperson").id, target: 5000, reason: "x y z w" })); ok("a poster cannot set targets", !r.ok && r.status === 403, r);
r = await T(() => PIA("pteam.setTarget", { user_id: U("Arun Testperson").id, target: 5000, reason: "x y z w" })); ok("not for an AR biller", !r.ok && /poster/.test(r.e), r);
r = await T(() => PIA("pteam.setTarget", { user_id: U("Bina Testperson").id, target: 5000, reason: "senior poster" })); ok("the team lead sets Bina's target to $5,000 a day", r.ok && r.r.target === 5000, r);
v = await PIA("pteam.status", { from: D(10, 1), to: D(10, 31) }); b = row("Bina Testperson");
ok("Bina's own target wins: $5,000 × 20.5 = $102,500", b.target === 5000 && b.target_own && b.target_own.by === "Pia Postlead" && b.expected_done === 102500, [b.target, b.expected_done]);
const st = await PIA("pstack.month", { month: OCT });
ok("the posting stack uses it too", st.rows.find((x) => x.name === "Bina Testperson").target === 5000 && st.rows.find((x) => x.name === "Bina Testperson").expected === 102500);
r = await T(() => PIA("pteam.setTarget", { user_id: U("Chand Testperson").id, target: 3000, reason: "client target not set yet" }));
v = await PIA("pteam.status", { from: D(10, 1), to: D(10, 31) }); c = row("Chand Testperson");
ok("Chand's own target fills the gap: no missing client target now", r.ok && c.target === 3000 && c.target_missing.length === 0 && c.attain != null, [c.target, c.target_missing]);
r = await T(() => PIA("pteam.setTarget", { user_id: U("Bina Testperson").id, target: 0, reason: "back to the client" }));
v = await PIA("pteam.status", { from: D(10, 1), to: D(10, 31) });
ok("0 goes back to the client's target", r.ok && row("Bina Testperson").target === 3500 && !row("Bina Testperson").target_own);
const log = await PIA("pteam.targetLog", { user_id: U("Bina Testperson").id });
ok("the history keeps each change, newest first", log.rows.length === 2 && log.rows[0].target === 0 && log.rows[1].target === 5000 && log.rows[1].reason === "senior poster", log.rows);
ok("Bina may read her own history", (await BINA("pteam.targetLog", { user_id: U("Bina Testperson").id })).rows.length === 2);
r = await T(() => BINA("pteam.targetLog", { user_id: U("Asha Testperson").id })); ok("but not Asha's", !r.ok && r.status === 403, r);
ok("each change is in the audit trail", (await rows("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'pteam.target'"))[0].n === 3);

S("The team lead's note");
r = await T(() => PIA("pteam.saveNote", { user_id: U("Asha Testperson").id, start_date: D(11, 1), comment: "Coaching on charge backs" })); ok("saved", r.ok, r);
v = await PIA("pteam.status", { from: D(10, 1), to: D(10, 31) });
ok("it shows on the row", row("Asha Testperson").comment === "Coaching on charge backs" && row("Asha Testperson").note_by === "Pia Postlead");
r = await T(() => ASHA("pteam.saveNote", { user_id: U("Asha Testperson").id, comment: "me" })); ok("a poster cannot write it", !r.ok && r.status === 403, r);
r = await T(() => PIA("pteam.saveNote", { user_id: U("Arun Testperson").id, comment: "x" })); ok("nor the posting lead on an AR biller", !r.ok, r);

S("Posting floor now, Out today and Share out");
{
  const cl = await rows("SELECT id FROM claims WHERE client_id = ? LIMIT 6", sun.id), at = Date.now();
  for (let i = 0; i < 4; i++) await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, due_at, assigned_to, assigned_at) VALUES (?,?,?,'posting','assigned',?,?,?,?,?)",
    "ho-a" + i, cl[i].id, sun.id, at - 3600000, "Arun Testperson", i === 0 ? at - 600000 : at + 86400000 * (i + 1), U("Asha Testperson").id, at - 3000000);
  await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, due_at) VALUES ('ho-w1',?,?,'posting','pending',?,?,?)", cl[4].id, sun.id, at - 3600000, "Arun Testperson", at + 86400000);
}
let lv = await PIA("pteam.live", {});
const lr = (n) => lv.rows.find((r) => r.name === n);
ok("the floor lists the four posters with what is on their desk", lv.rows.length === 4 && lr("Asha Testperson").open_now === 4 && lr("Asha Testperson").past_now === 1, lv.rows.map((r) => [r.name, r.open_now, r.past_now]));
ok("Asha posted today ($5,000 at 15:00): she counts as working", lr("Asha Testperson").posted_today === 5000 && ["working", "not_started"].includes(lr("Asha Testperson").status), lr("Asha Testperson"));
ok("claims nobody has been given yet are listed by client", lv.waiting.some((w) => w.client_id === sun.id && w.n === 1), lv.waiting);
r = await T(() => ASHA("pteam.live", {})); ok("a poster cannot open the floor", !r.ok && r.status === 403, r);
r = await T(() => TE("pteam.share", { user_id: U("Asha Testperson").id, dry: true })); ok("nor an AR team lead share out a poster's work", !r.ok && r.status === 403, r);
let plan = await PIA("pteam.share", { user_id: U("Asha Testperson").id, dry: true });
ok("the plan: Asha's 4 claims to the 3 others in today, the same number each (2, 1, 1)", plan.dry && plan.open === 4 && plan.moves === 4 && plan.to.length === 3 && plan.to.map((x) => x.n).sort().join() === "1,1,2", plan);
ok("a dry run moves nothing", (await rows("SELECT COUNT(*) AS n FROM handoffs WHERE assigned_to = ? AND status = 'assigned'", U("Asha Testperson").id))[0].n === 4);
r = await T(() => PIA("pteam.setOut", { user_id: U("Dev Testperson").id, reason: "sick" })); ok("the team lead marks Dev out today", r.ok, r);
r = await T(() => PIA("pteam.share", { user_id: U("Asha Testperson").id, reason: "half day", mark_out: true }));
ok("shared out to Bina and Chand only (Dev is out), 2 each", r.ok && r.r.moved === 4 && r.r.to.length === 2 && r.r.to.every((x) => x.n === 2) && !r.r.to.some((x) => x.name === "Dev Testperson"), r);
ok("the claims moved, each with a line on its history, and each receiver got a notice",
  (await rows("SELECT COUNT(*) AS n FROM handoffs WHERE assigned_to = ? AND status = 'assigned'", U("Asha Testperson").id))[0].n === 0
  && (await rows("SELECT COUNT(*) AS n FROM claim_events WHERE kind = 'handoff_assigned' AND text LIKE '%shared out from Asha Testperson%'"))[0].n === 4
  && (await rows("SELECT COUNT(*) AS n FROM user_notices WHERE text LIKE '%shared to you from Asha Testperson%'"))[0].n === 2);
lv = await PIA("pteam.live", {});
ok("the floor shows Asha and Dev out today, with the reason", lr("Asha Testperson").status === "out" && lr("Asha Testperson").out.reason === "half day" && lr("Dev Testperson").status === "out" && lv.totals.out === 2, lv.rows.map((x) => [x.name, x.status]));
v = await PIA("pteam.status", { from: D(11, 12), to: D(11, 12) });
ok("out today: no target today on Team status", row("Asha Testperson").expected_today === null && row("Asha Testperson").attain === null, row("Asha Testperson"));
r = await T(() => PIA("pteam.setOut", { user_id: U("Asha Testperson").id, out: false })); lv = await PIA("pteam.live", {});
ok("In after all takes the mark off", r.ok && lr("Asha Testperson").status !== "out");

S("Return to poster (error / no error)");
{
  const ret = (who, x) => T(() => who("pqa.returnLine", { ledger_id: "lg-sun", rid: "r1", reason: "Paid went on the wrong line", todo: "Move the payment to line 2 and re-check", ...x }));
  ok("the ledger board offers Return to poster to the admin, not to Asha", (await AD("ledger.rows", { id: "lg-sun" })).can_return === true && !(await T(() => ASHA("ledger.rows", { id: "lg-sun" }))).r?.can_return);
  r = await ret(ASHA, { kind: "update" }); ok("a poster cannot return lines", !r.ok && r.status === 403, r);
  r = await ret(PIA, { kind: "" }); ok("must say error or no error", !r.ok && /error/.test(r.e), r);
  r = await ret(PIA, { kind: "error", cats: [] }); ok("an error needs at least one error picked", !r.ok && /at least one/.test(r.e), r);
  r = await ret(PIA, { kind: "error", cats: [{ key: "payment_application", note: "" }] }); ok("each error needs a note", !r.ok && /Payment Application/.test(r.e), r);
  r = await ret(PIA, { kind: "error", reason: "" }); ok("a why is needed", !r.ok && /why/i.test(r.e), r);
  const before = (await rows("SELECT COUNT(*) AS n FROM pqa_lines WHERE poster_id = ? AND status = 'Error'", U("Asha Testperson").id))[0].n;
  const due = Date.now() + 86400000;
  r = await ret(PIA, { kind: "error", cats: [{ key: "payment_application", note: "Paid on line 1, belongs on line 2" }], due_at: due });
  ok("Pia returns Asha's line with an error", r.ok && r.r.n === 1 && r.r.kind === "error" && r.r.poster === "Asha Testperson", r);
  const pl = await rows("SELECT * FROM pqa_lines WHERE audit_id LIKE 'ret:%'");
  ok("it is saved as an error on Asha's posting quality", pl.length === 1 && pl[0].status === "Error" && pl[0].poster_id === U("Asha Testperson").id && /Payment Application/.test(pl[0].cats_json) && /Supervisor return/.test(pl[0].note)
    && (await rows("SELECT COUNT(*) AS n FROM pqa_lines WHERE poster_id = ? AND status = 'Error'", U("Asha Testperson").id))[0].n === before + 1, pl);
  const mine = await ASHA("pqa.mine", {});
  ok("Asha sees it in My quality and may rebut it", mine.rows.some((x) => /Supervisor return/.test(x.note || "") && x.can_rebut), mine.rows.map((x) => [x.status, x.note]));
  let la = await rows("SELECT * FROM ledger_assign WHERE ledger_id = 'lg-sun' AND rid = 'r1'");
  ok("the line is on Asha's Assigned to me with the why, the to do and the fix-by", la.length === 1 && la[0].user_id === U("Asha Testperson").id && /Returned with error: Paid went on the wrong line · To do: Move/.test(la[0].note) && la[0].due_at === due && la[0].done_at === null, la);
  ok("Asha got a bell", (await rows("SELECT COUNT(*) AS n FROM user_notices WHERE user_id = ? AND text LIKE '%returned your line of check%error, it counts%'", U("Asha Testperson").id))[0].n === 1);
  r = await ret(PIA, { kind: "update", reason: "Client sent a new EOB", todo: "Post the new EOB amounts" });
  ok("a second return, no error (new update)", r.ok && r.r.n === 2 && r.r.kind === "update", r);
  la = await rows("SELECT * FROM ledger_assign WHERE ledger_id = 'lg-sun' AND rid = 'r1'");
  ok("no error: no new quality line, the to do says 2nd return", (await rows("SELECT COUNT(*) AS n FROM pqa_lines WHERE audit_id LIKE 'ret:%'"))[0].n === 1 && /Returned \(no error, new update\) \(2nd return\): Client sent/.test(la[0].note), la[0].note);
  const h = await PIA("pqa.returns", { ledger_id: "lg-sun", rid: "r1" });
  ok("the history lists both returns, newest first", h.rows.length === 2 && h.rows[0].kind === "update" && h.rows[1].kind === "error" && h.rows[1].cats[0].name === "Payment Application" && h.rows[1].by === "Pia Postlead", h.rows);
  ok("Asha may read her own line's returns", (await ASHA("pqa.returns", { ledger_id: "lg-sun", rid: "r1" })).rows.length === 2);
  r = await T(() => BINA("pqa.returns", { ledger_id: "lg-sun", rid: "r1" })); ok("Bina may not", !r.ok && r.status === 403, r);
  ok("each return is in the audit trail", (await rows("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'pqa.return'"))[0].n === 2);
  r = await T(() => ARUN("pqa.returnLine", { ledger_id: "lg-sun", rid: "r1", kind: "update", reason: "new eob came in", todo: "post the new amounts" })); ok("an AR biller cannot return posting lines", !r.ok && r.status === 403, r);
}

S("Ledger line history (no AR claim needed)");
{
  await sql("UPDATE ledger_rows SET status = 'check', problem = 'Paid does not match the check' WHERE ledger_id = 'lg-sun' AND rid = 'r1'");
  r = await T(() => AD("ledger.assign", { id: "lg-sun", rids: ["r1"], note: "Fix the paid amount on this line", user_id: U("Asha Testperson").id })); ok("the admin gives the line to Asha", r.ok && r.r.done === 1, r);
  r = await T(() => ASHA("ledger.assignDone", { id: "lg-sun", rid: "r1", note: "Paid amount fixed in the sheet" })); ok("Asha marks it done", r.ok, r);
  await sql("INSERT INTO pqa_lines (id, audit_id, ledger_id, client_id, rid, check_no, poster_id, poster_emp, poster_name, status, cats_json, submitted_at, auditor_name) VALUES ('pl-h','au-h','lg-sun',?,'r1','CHK 1',?,'PT-1','Asha Testperson','Error',?,?,'Pia Postlead')",
    sun.id, U("Asha Testperson").id, JSON.stringify([{ key: "payment_application", name: "Payment Application", mark: "Yes", note: "wrong line" }]), Date.now());
  const hh = await PIA("ledger.lineHistory", { id: "lg-sun", rid: "r1" });
  const kinds = hh.ops.map((e) => e.kind);
  ok("the line has no AR claim and still has a history", hh.line.claim_id === null && hh.line.row_no > 0, hh.line);
  ok("Operations: read, both returns, given to fix, done", kinds.includes("read") && kinds.filter((k) => k === "return").length === 2 && kinds.includes("assign") && kinds.includes("done"), kinds);
  ok("newest first", hh.ops.every((e, i) => !i || hh.ops[i - 1].at >= e.at), hh.ops.map((e) => e.at));
  ok("given to and done say who and what", hh.ops.some((e) => e.kind === "assign" && /Given to Asha Testperson: Fix the paid/.test(e.text)) && hh.ops.some((e) => e.kind === "done" && /Paid amount fixed/.test(e.text) && e.by === "Asha Testperson"), hh.ops);
  ok("Audit: the posting audit with its error, returns not counted twice", hh.audit.length === 1 && hh.audit[0].kind === "audit" && /Payment Application: wrong line/.test(hh.audit[0].text), hh.audit);
  ok("the steps are saved as ledger events", (await rows("SELECT COUNT(*) AS n FROM ledger_events WHERE ledger_id = 'lg-sun' AND rid = 'r1'"))[0].n === 2);
  r = await T(() => ASHA("ledger.lineHistory", { id: "lg-sun", rid: "r1" })); ok("Asha, the poster of the line, may open it", r.ok && r.r.ops.length === hh.ops.length, r);
  r = await T(() => PIA("ledger.lineHistory", { id: "lg-sun", rid: "nope" })); ok("an unknown line is refused", !r.ok, r);
  await sql("DELETE FROM pqa_lines WHERE id = 'pl-h'");
}

S("A poster's coaching card");
{
  const cc = await PIA("pteam.coach", { user_id: U("Asha Testperson").id });
  ok("the card: last 30 days, target, posted, returns (1 error, 1 new update)", cc.person.name === "Asha Testperson" && cc.target === 4000 && cc.days.length >= 1 && cc.returns.error === 1 && cc.returns.update === 1, cc);
  r = await T(() => PIA("pteam.coachNote", { user_id: U("Asha Testperson").id, kind: "concern", text: "Charge backs posted on the wrong line twice" })); ok("a 1:1 note is added", r.ok, r);
  const cc2 = await PIA("pteam.coach", { user_id: U("Asha Testperson").id });
  ok("it shows on the card, newest first", cc2.notes.length === 1 && cc2.notes[0].kind === "concern" && cc2.notes[0].mine, cc2.notes);
  r = await T(() => ASHA("pteam.coach", { user_id: U("Asha Testperson").id })); ok("the poster never sees their card", !r.ok && r.status === 403, r);
  r = await T(() => PIA("pteam.coach", { user_id: U("Arun Testperson").id })); ok("not for an AR biller", !r.ok, r);
  r = await T(() => PAM("pteam.coachNote", { remove: cc2.notes[0].id })); ok("only the writer removes a note", !r.ok && r.status === 403, r);
  r = await T(() => PIA("pteam.coachNote", { remove: cc2.notes[0].id })); ok("the writer removes it", r.ok && (await PIA("pteam.coach", { user_id: U("Asha Testperson").id })).notes.length === 0, r);
}

S("Note templates for posters");
{
  r = await T(() => PIA("templates.save", { title: "Paid in full", text: "Posted [amount] from check [check #], paid in full, nothing left." })); ok("the posting team lead adds a template", r.ok, r);
  r = await T(() => PIA("templates.save", { title: "AR one", text: "Called the payer, claim in process.", dept: "ar" })); ok("but not an AR one", !r.ok && r.status === 403, r);
  r = await T(() => AD("templates.save", { title: "Called payer", text: "Called the payer, claim in process, call back in 15 days.", dept: "ar" })); ok("the admin adds an AR one", r.ok, r);
  const pl = await ASHA("templates.list", { dept: "posting" }), al = await ARUN("templates.list", { dept: "ar" });
  ok("posters get the posting ones, AR billers the AR ones", pl.rows.length === 1 && pl.rows[0].title === "Paid in full" && pl.rows[0].dept === "posting" && al.rows.every((x) => x.dept === "ar") && al.rows.some((x) => x.title === "Called payer"), [pl.rows, al.rows.map((x) => x.title)]);
  const arT = al.rows.find((x) => x.title === "Called payer");
  r = await T(() => PIA("templates.delete", { id: arT.id })); ok("the posting team lead cannot remove an AR template", !r.ok && r.status === 403, r);
}

S("Posting on the day summary and the Monday digest");
{
  const ds = await AD("daysum.get", { client_id: sun.id });
  const a = ds.posting && ds.posting.posters.find((x) => x.name === "Asha Testperson");
  ok("the day summary has Payment posting: Asha posted $5,000 today of $4,000 (125%)", a && a.posted === 5000 && a.target === 4000 && a.achieved === 125, ds.posting);
  ok("with this month's posting quality (the return's error counts)", a && a.qa_audits >= 1 && a.qa_score != null, a);
  ok("the subject names posting", /Posting /.test(ds.subject), ds.subject);
  const pv = await AD("daysum.preview", { client_id: sun.id });
  ok("the email has the posting table", /Payment posting: each poster/.test(pv.html) && /Asha Testperson/.test(pv.html));
  const sp = await AD("digest.spans", {});
  const key = (sp.spans || sp.rows || []).map((x) => x.key).find(Boolean);
  if (key) {
    const dg = await T(() => AD("digest.preview", { span: key }));
    ok("the Monday digest shows posting quality per client", dg.ok && /posting quality/.test(dg.r.text || ""), dg.ok ? (dg.r.text || "").slice(0, 600) : dg);
  } else ok("a digest span exists", false, sp);
}

S("Posting audit: suggested checks and my audit set");
{
  let ck = await AD("pqa.checks", { month: OCT, client_id: sun.id });
  const asha = ck.rows.filter((r) => r.posters.includes("Asha Testperson")), bina = ck.rows.filter((r) => r.posters.includes("Bina Testperson"));
  ok("Asha's checks are suggested: same payer as the error found on her line", asha.length >= 2 && asha.every((r) => r.suggested && r.reasons.some((x) => x.kind === "error" && /Same payer \(Test Payer\)/.test(x.text) && /Payment Application/.test(x.text))), asha.map((r) => r.reasons));
  ok("Bina's are not, unless the sampling picked them", bina.every((r) => !r.reasons.some((x) => x.kind === "error") && r.suggested === r.picked), bina.map((r) => [r.picked, r.reasons]));
  ok("the totals count the suggested checks", ck.totals.suggested === ck.rows.filter((r) => r.suggested).length && ck.totals.by_error >= 1, ck.totals);
  r = await T(() => AD("pqa.set", { items: asha.map((x) => ({ ledger_id: x.ledger_id, key: x.key })) })); ok("Asha's checks go into my audit set", r.ok && r.r.n === asha.length, r);
  ck = await AD("pqa.checks", { month: OCT, client_id: sun.id });
  ok("they show as in my set", ck.totals.in_set === asha.length && ck.rows.filter((x) => x.in_set).length === asha.length, ck.totals);
  ok("my set is mine only", (await PAM("pqa.checks", { month: OCT, client_id: sun.id }).catch(() => ({ totals: { in_set: 0 } }))).totals.in_set === 0);
  r = await T(() => ASHA("pqa.set", { items: [{ ledger_id: asha[0].ledger_id, key: asha[0].key }] })); ok("a poster keeps no audit set", !r.ok && r.status === 403, r);
  r = await T(() => AD("pqa.set", { items: [{ ledger_id: asha[0].ledger_id, key: asha[0].key }], on: false }));
  ok("one taken out", r.ok && (await AD("pqa.checks", { month: OCT, client_id: sun.id })).totals.in_set === asha.length - 1, r);
}

const failed = results.filter((x) => !x.pass);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) { for (const f of failed) console.log("FAILED: [" + f.section + "] " + f.name); process.exit(1); }
