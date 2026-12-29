/* Suite 206 (2.220.0 / page 2.251.0; owner, 23 Dec 2026: "submission stack report" with her Nov stack file, "QA format" with her Submission
   QA tracker): the Submission stack's points at every line, the month worked out from the ledger, escalations and Shastra, the compare and
   the locks; the Submission audit on 11 parameters: score, critical, who may audit, fix, rebut, verdict, dashboard. Made-up people only. */
import vm from "vm"; import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
let n = 0, bad = 0; const ok = (name, c, x) => { n++; if (!c) bad++; console.log((c ? "  PASS " : "  FAIL ") + name + (c || x === undefined ? "" : "  -> " + (typeof x === "string" ? x : JSON.stringify(x)).slice(0, 600))); };
const src = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");

console.log("\n## 1. The points, line by line (her sheet's worked rows)");
{ const cut = (a, b) => src.slice(src.indexOf(a), src.indexOf(b)); const box = {}; vm.createContext(box);
  vm.runInContext(cut("/* ---- stack scoring rules: begin", "/* ---- stack scoring rules: end") + cut("/* ---- submission stack rules: begin", "/* ---- submission stack rules: end") + "\nthis.S = stackSubScore; this.T = stackSubTlScore; this.txt = (k) => stackBandTexts(SSTACK_RULES[k]).map((b) => b.text + '=' + b.score).join('|');", box);
  const b = { pct: 1.11, esc: 0, al: 0, lwp: 0, late: 0, brk: 0, tp: true, pkt: 1, tos: 480 }, S = (o) => box.S({ ...b, ...o });
  ok("everything right: 40 of 40, Stack 5", S({}).total === 40 && S({}).stack === 5, S({}));
  ok("escalations 0, 1, 4, 5, 8, 9: 10, 8, 8, 6, 6, 0", [0, 1, 4, 5, 8, 9].map((esc) => S({ esc }).qual).join() === "10,8,8,6,6,0", [0, 1, 4, 5, 8, 9].map((esc) => S({ esc }).qual));
  ok("leave 2, 2.5, 3, 3.5, 4, 5, 6: 10, 8, 8, 6, 6, 4, 2", [2, 2.5, 3, 3.5, 4, 5, 6].map((al) => S({ al }).att).join() === "10,8,8,6,6,4,2", [2, 2.5, 3, 3.5, 4, 5, 6].map((al) => S({ al }).att));
  ok("half a day without pay: attendance 0", S({ lwp: 0.5 }).att === 0);
  ok("the Stack lines are AR's: 83.75% is 3, 86.25% is 4, 92.5% is 5, 67.5% is 1", S({ esc: 9, al: 0, tos: 460, pct: 1.11, pkt: 0.9 }).total !== null && [33.5, 34.5, 37, 27].map((t) => vm.runInContext(`stackBand(STACK_RULES.stack, ${t} / 40)`, box)).join() === "3,4,5,1");
  const T = (o) => box.T({ prod: 1, esc: 0, shrink: 0.05, attrition: 0, adherence: 0, th: [true, true, true, true, true], cf: [true, true, true, true, true], addition: 5, ...o });
  ok("team lead: 55 with everything and the addition point", T({}).total === 55 && T({}).stack === 5, T({}));
  ok("team escalations 0, 8, 9, 16, 17: 10, 8, 6, 6, 0", [0, 8, 9, 16, 17].map((esc) => T({ esc }).qual).join() === "10,8,6,6,0");
  ok("shrinkage 8%, 10%, 12%, 14.14%, 16%, 17%: 10, 8, 6, 4, 2, 0", [0.08, 0.1, 0.12, 0.1414, 0.16, 0.17].map((shrink) => T({ shrink }).shrink).join() === "10,8,6,4,2,0", [0.08, 0.1, 0.12, 0.1414, 0.16, 0.17].map((shrink) => T({ shrink }).shrink));
  ok("the leave lines in words", box.txt("leave").endsWith("up to 2 days=10"), box.txt("leave"));
  ok("the lines in words", box.txt("esc") === "more than 8=0|5 to 8=6|1 to 4=8|none=10", box.txt("esc")); }

const P = (emp_id, name, department, reports_to, position = "Agent") => ({ emp_id, name, position, function: "Operations", department, also_in_departments: "", status: "Working", project: "Sunrise Eye Care", also_on_projects: "", reports_to, shift: "", location: "Pune", doj: "2026-01-05", email: name.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com" });
const FEED = [P("M1", "Mona Manager", "AR", "", "Manager"), P("S0", "Suman Sublead", "Submission", "Mona Manager", "Team Lead"), P("S1", "Sue Submitter", "Submission", "Suman Sublead"), P("S2", "Sam Submitter", "Submission", "Suman Sublead"),
  P("P0", "Paula Postlead", "Posting", "Mona Manager", "Team Lead"), P("A1", "Arun Agent", "AR", "Mona Manager")];
const D = (d) => "2026-10-" + String(d).padStart(2, "0"), WD = Array.from({ length: 31 }, (_, i) => D(i + 1)).filter((d) => ![0, 6].includes(new Date(d + "T12:00:00Z").getUTCDay()));
const FLOOR = ["S1", "S2"].flatMap((emp) => WD.map((date, i) => { const st = emp === "S2" && i < 3 ? "approved_leave" : emp === "S2" && i === 3 ? "half_day" : "present", on = st !== "approved_leave"; return { emp_id: emp, email: "", date, status: st, open: false, tof_min: on ? 485 : 0, logged_min: on ? 530 : 0, break_min: on ? 40 : 0, guard: false, idle_min: 0, locked_min: 0 }; }));
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const fetchMock = async (url, init) => { const b = init && init.body ? JSON.parse(init.body) : {}; if (url.includes("brahmastra_roster")) return J({ ok: true, rows: FEED }); if (url.includes("brahmastra_floor")) return J({ ok: true, rows: FLOOR.filter((x) => x.date >= b.p_from && x.date <= b.p_to) });
  if (url.includes("brahmastra_holidays")) return J({ ok: true, holidays: [] }); return J({}, 404); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock }), { as, tryOp, sha, app } = rig, T = (fn) => tryOp(fn);
const NOW = Date.UTC(2026, 10, 12, 9), VDate = vm.runInContext("Date", app); let at = NOW; Date.now = () => at; VDate.now = () => at;
const DB = rig.backend.env.DB, sql = (q, ...a) => DB.prepare(q).bind(...a).run(), rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token); await A("roster.syncShastra");
const users = (await A("users.list")).users, U = (x) => users.find((u) => u.name === x);
const firstIn = async (x) => { const u = U(x); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw") }); return as((await login(u.email, "pw")).token); };
const SU = await firstIn("Suman Sublead"), S1 = await firstIn("Sue Submitter"), S2 = await firstIn("Sam Submitter"), MO = await firstIn("Mona Manager"), PO = await firstIn("Paula Postlead"), AR = await firstIn("Arun Agent");
const sun = (await rows("SELECT id FROM clients WHERE name = 'Sunrise Eye Care'"))[0].id, M = "2026-10";
await sql("UPDATE clients SET targets_json = ?, submission_lead = ? WHERE id = ?", JSON.stringify({ submission: 10 }), U("Suman Sublead").id, sun);
await sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at) VALUES ('lg', ?, 'submission', ?, 'October', 'live', ?)", sun, M, NOW);
let k = 0; const put = async (emp, day, next, status = "") => { k++; await sql("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_no, emp_id, next_step, status, first_at, updated_at, work_day) VALUES ('lg',?,?,?,?,?,?,'closed',?,?,?)", "r" + k, k + 2, JSON.stringify({ "Claim # / Invoice": "SUB-" + k, "Patient name": "Test Patient " + k, DOS: "2026-10-01", Location: "North Clinic", Payer: "Test Payer", CPT: "D0120", Billed: 100, Status: status }), "SUB-" + k, emp, next, NOW, NOW, day); };
// Sue: 200 filed and 40 others = 220 of 220 (10 a day x 22 days); Sam: 150 filed of 185 (18.5 days)
for (let i = 0; i < 200; i++) await put("S1", WD[i % 22], "Submitted - AR follow up"); for (let i = 0; i < 40; i++) await put("S1", WD[i % 22], ["Need AR assistance", "On hold", "Rejected - fix and resubmit", "Submission to check"][i % 4]);
for (let i = 0; i < 150; i++) await put("S2", WD[4 + (i % 18)], i % 2 ? "" : "Submitted - AR follow up", "Accepted by payer");
const esc = (id, who, day, err = "Y") => sql("INSERT INTO escalations (id, client_id, sr, day, dept, is_error, error_by_id, error_by_name, created_at) VALUES (?,?,?,?,'Submission',?,?,'',?)", id, sun, Number(id.slice(1)), day, err, who, NOW);
await esc("e1", U("Sue Submitter").id, D(6)); await esc("e2", U("Sue Submitter").id, D(7), "N"); await esc("e3", U("Sue Submitter").id, "2026-09-30"); for (let i = 4; i < 9; i++) await esc("e" + i, U("Sam Submitter").id, D(i));

console.log("\n## 2. The month, for the Submission team lead and the manager");
const v = await SU("stack.month", { month: M, scope: "submission" }), R = (x, name) => x.rows.find((r) => r.name === name), sue = R(v, "Sue Submitter"), sam = R(v, "Sam Submitter");
ok("a filed claim counts 1, any other row half: 220 of 220, the client's target x 22 days", sue && sue.achieved === 220 && sue.expected === 220 && sue.s.prod === 8, sue && [sue.achieved, sue.expected, sue.s.prod]);
ok("one escalation of theirs in the month (not an open question, not September's): 8", sue.esc === 1 && sue.s.qual === 8 && sue.escs[0].day === D(6), [sue.esc, sue.s.qual]);
ok("3.5 days of leave score as 4: 6; five escalations: 6", sam.al === 3.5 && sam.s.att === 6 && sam.esc === 5 && sam.s.qual === 6, [sam.al, sam.s.att, sam.esc, sam.s.qual]);
ok("no Next step but the claim is accepted: filed", sam.achieved === 150 && sam.expected === 185, [sam.achieved, sam.expected]);
ok("Sue's total: 8 + 8 + 10 + 3 + 5 = 34 of 40, 85%, Stack 4, first", sue.s.total === 34 && sue.s.stack === 4 && sue.rank === 1 && sam.rank === 2, sue.s);
ok("only PKT is left to enter, no quality", sue.to_enter.join() === "pkt" && v.to_enter.quality === 0, [sue.to_enter, v.to_enter]);
ok("How it is worked out speaks Submission: escalations, 0.5, half days", /counts 0\.5/.test(v.criteria.assoc[0].how) && v.criteria.assoc.some((c) => c.name === "Quality (escalations)" && c.list[0].text === "more than 8") && v.criteria.tl.some((c) => c.name === "Quality (escalations)"), v.criteria.assoc.map((c) => c.name));
let r = await T(() => SU("stack.save", { month: M, user_id: sue.id, field: "quality", value: "99" })); ok("quality is not typed for Submission", !r.ok && /Escalation tracker/.test(r.error || r.message || JSON.stringify(r)), r);
// productivity (2.224.0; owner, 24 Dec 2026: "in submission why edit option is available for productivity"): the ledger and the target only
for (const f of ["achieved", "expected"]) { r = await T(() => SU("stack.save", { month: M, user_id: sue.id, field: f, value: "999" })); ok(f + " is not typed for Submission", !r.ok && /Submission ledger/.test(r.error || r.message || JSON.stringify(r)), r); }
{ await sql("INSERT INTO stack_typed (subject_id, month, field, value, by_name, at) VALUES (?,?,'achieved','999','Suman',1)", sue.id, M); const x = R(await SU("stack.month", { month: M, scope: "submission" }), "Sue Submitter"); ok("one typed before no longer counts, and nothing is asked for", x.achieved === 220 && !x.achieved_typed && !x.to_enter.includes("prod"), [x.achieved, x.to_enter]); }
await SU("stack.save", { month: M, user_id: sue.id, field: "pkt", value: "100" }); await SU("stack.save", { month: M, user_id: sam.id, field: "pkt", value: "95" });
r = await T(() => PO("stack.save", { month: M, user_id: sue.id, field: "pkt", value: "90" })); ok("another team lead cannot type her PKT", !r.ok, r);
const m1 = await MO("stack.month", { month: M, scope: "submission" }), tl = m1.tls.find((t) => t.name === "Suman Sublead");
ok("PKT typed counts: 36 of 40", R(m1, "Sue Submitter").s.total === 36, R(m1, "Sue Submitter").s);
ok("the team lead's row: the team's done / expected (370 of 405), six escalations: 8", tl && tl.sub && tl.got === 370 && tl.exp === 405 && tl.s.prod === 6 && tl.esc === 6 && tl.s.qual === 8, tl && [tl.got, tl.exp, tl.s.prod, tl.esc, tl.s.qual]);
const cm = await MO("stack.compare", { a: { month: M }, b: { month: "2026-09" }, scope: "submission" }); ok("the compare has the escalations and the rank", R(cm.a, "Sue Submitter").esc === 1 && R(cm.a, "Sue Submitter").rank === 1 && R(cm.b, "Sue Submitter").esc === 1, [cm.a.rows, cm.b.rows]);
const al = await MO("stack.month", { month: M }); ok("All my people: Submission is scored like everyone", R(al, "Sue Submitter").s.stack === 4 && R(al, "Sue Submitter").desk === "submission", R(al, "Sue Submitter") && R(al, "Sue Submitter").s);

console.log("\n## 3. The audit: 11 parameters");
let me = await SU("sqa.me"); ok("the Submission team lead audits; the error list is her tracker's 11, three critical", me.auditor && me.params.length === 11 && me.params.filter((p) => p.critical).map((p) => p.key).join() === "facility,insurance,patient", me);
ok("a posting team lead, a submitter and a biller do not", !(await S1("sqa.me")).auditor && !(await AR("sqa.me")).auditor && !(await PO("sqa.me")).auditor);
for (const [who, X] of [["submitter", S1], ["posting team lead", PO], ["biller", AR]]) { r = await T(() => X("sqa.list", { month: M })); ok("the list is closed to a " + who, !r.ok, r); }
let l = await SU("sqa.list", { month: M, f: "todo" }); ok("the claims to audit, 200 a page", l.total === 390 && l.rows.length === 200 && l.pages === 2 && l.people.length === 2 && l.rows[0].patient, [l.total, l.pages, l.people]);
const its = (emp, m, skip = 0) => l.rows.filter((x) => x.emp === emp && !x.audit).slice(skip, skip + m).map((x) => ({ ledger_id: x.ledger_id, rid: x.rid }));
const s4 = its("S1", 8); await SU("sqa.save", { items: s4.slice(0, 5) }); ok("five clean claims in one go", (await rows("SELECT COUNT(*) AS n FROM sqa_audits WHERE score = 1 AND error_type = 'NA'"))[0].n === 5);
r = await T(() => SU("sqa.save", { items: [s4[5]], wrong: [{ key: "notes", note: "" }], error_type: "Minor" })); ok("what is wrong must be written", !r.ok && /write what is wrong/.test(JSON.stringify(r)), r);
r = await T(() => SU("sqa.save", { items: [s4[5]], wrong: [{ key: "notes", note: "Notes do not say who was called" }] })); ok("the error type must be picked", !r.ok && /error type/.test(JSON.stringify(r)), r);
r = await T(() => SU("sqa.save", { items: s4.slice(5, 7), wrong: [{ key: "notes", note: "Notes do not say who was called" }], error_type: "Minor" })); ok("an error is one claim at a time", !r.ok, r);
r = await SU("sqa.save", { items: [s4[5]], wrong: [{ key: "notes", note: "Notes do not say who was called" }, { key: "pdf", note: "PDF is not in the Teams folder" }], error_type: "Minor", rca: "New joiner", sop_ref: "SOP 4" }); ok("two wrong of 11: 81.82%", r.score === 0.8182, r);
r = await SU("sqa.save", { items: [s4[6]], wrong: [{ key: "insurance", note: "Billed to the wrong insurance" }], error_type: "Minor" }); ok("a critical one: 0%, always Critical", r.score === 0 && (await rows("SELECT error_type, critical FROM sqa_audits WHERE rid = ?", s4[6].rid))[0].error_type === "Critical", r);
r = await T(() => S1("sqa.save", { items: [s4[7]] })); ok("a submitter cannot audit", !r.ok && r.status === 403, r);
r = await T(() => PO("sqa.save", { items: [s4[7]] })); ok("nor a posting team lead", !r.ok && r.status === 403, r);
await sql("UPDATE ledger_rows SET emp_id = 'S0' WHERE rid = ?", s4[7].rid); r = await T(() => SU("sqa.save", { items: [s4[7]] })); ok("nobody audits their own work", !r.ok && /own work/.test(JSON.stringify(r)), r); await sql("UPDATE ledger_rows SET emp_id = 'S1' WHERE rid = ?", s4[7].rid);

console.log("\n## 4. The person's side, the answers and the dashboard");
let mine = await S1("sqa.mine"); ok("Sue sees her two errors first and can rebut them", mine.rows.slice(0, 2).every((a) => a.score < 1 && a.can_rebut) && mine.rows.slice(2).every((a) => a.score === 1 && !a.can_rebut), mine);
ok("every audited claim is listed, like AR: 7, with the errors by type and the top error (2.254.0)", mine.rows.length === 7 && mine.total === 7 && mine.week && Array.isArray(mine.month.types) && mine.month.types.length === 3, [mine.total, mine.month, mine.week]);
const min = mine.rows.find((a) => a.error_type === "Minor"), crit = mine.rows.find((a) => a.critical);
r = await T(() => S2("sqa.fixed", { id: min.id, note: "I fixed the notes" })); ok("only her own", !r.ok, r);
await S1("sqa.fixed", { id: min.id, note: "Added who was called" }); await S1("sqa.rebut", { id: crit.id, reason: "The client sent the new insurance that day" });
r = await T(() => S1("sqa.verdict", { id: crit.id, verdict: "agree", note: "My own answer here" })); ok("she cannot answer her own rebuttal", !r.ok && r.status === 403, r);
let dk = await SU("sqa.deck", { month: M }); const fs1 = dk.people.find((p) => p.emp === "S1");
ok("the dashboard: 7 audited, 5 clean, 2 failed, 1 critical, 71.42% clean", fs1.audited === 7 && fs1.clean === 5 && fs1.failed === 2 && fs1.critical === 1 && fs1.clean_pct === 0.7142 && dk.total.worked === 390, fs1);
ok("what was wrong most, the rebuttal waiting, no rework left", dk.wrong.find((w) => w.key === "insurance").n === 1 && dk.rebuttals.length === 1 && dk.rework.filter((a) => !a.fixed_at).length === 0 && dk.audits.length === 7, [dk.rebuttals.length, dk.rework.length]);
await SU("sqa.verdict", { id: crit.id, verdict: "agree", note: "Right, the card changed that day" }); dk = await SU("sqa.deck", { month: M });
ok("agreed: the error is off, 100% again, the old error is kept to read", dk.people.find((p) => p.emp === "S1").clean === 6 && dk.rebuttals[0].score === 1 && dk.rebuttals[0].before.length === 1, dk.people);
/* PIP Required (2.222.0; owner, 24 Dec 2026: "Yes only after the steps") */
{ const pip = async (e = "S2") => (await SU("sqa.deck", { month: M })).people.find((p) => p.emp === e).pip, s2 = U("Sam Submitter").id, set = (X, stage, o = {}) => T(() => X("qaa.setStage", { user_id: s2, stage, reason: "Short on quality again", desk: "submission", ...o }));
  const aud = (id, day, score) => sql("INSERT INTO sqa_audits (id, ledger_id, rid, client_id, claim_no, row_json, submitter_id, submitter_emp, submitter_name, work_day, wrong_json, score, critical, error_type, sop_ref, remarks, rca, auditor_id, auditor_name, at) VALUES (?, 'zz', ?, ?, '', '{}', ?, 'S2', 'Sam Submitter', ?, '[]', ?, 0, 'NA', '', '', '', '', '', ?)", id, id, sun, s2, day, score, at);
  const doj = (d) => sql("UPDATE users SET doj = ? WHERE id = ?", d, s2); await doj("2024-01-10");
  ok("PIP Required is No for a person in production", (await pip()).pip === "No", await pip());
  await aud("p1", D(20), 0.9); ok("one low week is not enough", (await pip()).pip === "No", await pip());
  await aud("p2", D(27), 0.94); ok("under 95% two weeks in a row: Review, never Yes by itself", (await pip()).pip === "Review", await pip());
  await sql("UPDATE sqa_audits SET score = 0.95 WHERE id = 'p2'"); ok("95% is not under 95%", (await pip()).pip === "No"); await sql("UPDATE sqa_audits SET score = 0.5 WHERE id = 'p2'");
  r = await set(SU, "pip"); ok("PIP waits for the steps", !r.ok && /one-on-one/.test(JSON.stringify(r)), r);
  r = await set(PO, "observation"); ok("a posting team lead cannot set it from here", !r.ok && r.status === 403, r); r = await set(S1, "observation"); ok("nor a submitter", !r.ok && r.status === 403, r);
  r = await T(() => SU("qaa.setStage", { user_id: U("Suman Sublead").id, stage: "observation", reason: "Setting my own stage", desk: "submission" })); ok("nobody sets their own", !r.ok && r.status === 403, r);
  await set(SU, "observation"); ok("on Observation: No (Observation), also with two low weeks", (await pip()).pip === "No (Observation)", await pip());
  r = await set(SU, "pip", { steps: true }); ok("the steps done, PIP set: Yes", r.ok && (await pip()).pip === "Yes", [r, await pip()]);
  await set(SU, ""); await doj("2026-09-01"); r = await set(SU, "pip", { steps: true }); ok("joined under 6 months: Observation, never PIP", !r.ok && /Observation/.test(JSON.stringify(r)) && (await pip()).fresher, r);
  await doj(""); await sql("DELETE FROM sqa_audits WHERE ledger_id = 'zz'"); }
r = await T(() => SU("sqa.save", { items: [{ ledger_id: "lg", rid: crit.rid }], wrong: [] })); ok("an answered audit is closed", !r.ok, r);
const sv = R(await SU("stack.month", { month: M, scope: "submission" }), "Sue Submitter"); ok("the stack shows the audit score beside the escalations; it gives no points", sv.quality_audits === 7 && sv.quality === 0.974 && sv.s.qual === 8, [sv.quality_audits, sv.quality, sv.s.qual]);
await SU("sqa.save", { items: [s4[7]], wrong: [{ key: "cpt", note: "The CPT is not the one billed" }], error_type: "Major" }); at += 9 * 86400000; const S1b = as((await login(U("Sue Submitter").email, "pw")).token); mine = await S1b("sqa.mine"); const old = mine.rows.find((a) => a.rid === s4[7].rid);
r = await T(() => S1b("sqa.rebut", { id: old.id, reason: "This is much too late now" })); ok("no rebuttal after 48 working hours", !old.can_rebut && !r.ok && /48 working hours/.test(JSON.stringify(r)), r);

console.log("\n## 5a. The person's own stack before the lock (2.254.0; owner, 29 Dec 2026: show it to all users)");
{ const S2n = as((await login(U("Sam Submitter").email, "pw")).token), ARn = as((await login(U("Arun Agent").email, "pw")).token), SUn = as((await login(U("Suman Sublead").email, "pw")).token);
  const d = await S1b("stack.mineLive"), x = d.drafts.find((q) => q.month === M), team = R(await SUn("stack.month", { month: M, scope: "submission" }), "Sue Submitter");
  ok("Sue sees her October before it is locked: the same total and Stack as her team lead sees", x && x.row.s.total === team.s.total && x.row.s.stack === team.s.stack && x.row.achieved === team.achieved && x.row.locked === false, [x && x.row.s, team.s]);
  ok("and the month under way, counted to yesterday", d.drafts[0].month === "2026-11" && d.drafts[0].through < "2026-11-22", d.drafts.map((q) => [q.month, q.through]));
  ok("only her own row, nobody else's name", d.drafts.every((q) => q.row.id === U("Sue Submitter").id) && !JSON.stringify(d).includes("Sam Submitter"));
  const s = await S2n("stack.mineLive"); ok("Sam sees his own, from the kept working", s.drafts.length === 2 && s.drafts.every((q) => q.row.name === "Sam Submitter"), s.drafts.length);
  const LS = "2026-10-31", dd = await S1b("stack.mineRange", { from: M + "-01", to: LS }), sd = await S2n("stack.mineRange", { from: M + "-01", to: LS }), wk = { from: "2026-10-05", to: "2026-10-11" };
  ok("any dates: the whole of October by dates is the month's own row", dd.row.achieved === x.row.achieved && dd.row.s.total === x.row.s.total && dd.row.s.stack === x.row.s.stack && dd.row.tos === x.row.tos, [dd.row.s, x.row.s]);
  ok("only the person's own row, from the kept working", dd.row.id === U("Sue Submitter").id && sd.row.name === "Sam Submitter" && !JSON.stringify(dd).includes("Sam Submitter") && !dd.row.can_edit, sd.row.name);
  const w1 = await S1b("stack.mineRange", wk), c1 = (await SUn("stack.compare", { a: wk, b: { month: M }, scope: "submission" })).a.rows.find((q) => q.name === "Sue Submitter");
  ok("one week: 5 working days, less work than the month, the same as the team lead's Compare for those dates", w1.row.working === 5 && w1.row.achieved > 0 && w1.row.achieved < x.row.achieved && w1.row.s.total === c1.s.total && w1.row.pct === c1.pct && w1.row.brk === c1.brk && w1.row.tos === c1.tos, [w1.row.s, c1 && c1.s]);
  const w2 = (await S1b("stack.mineWeeks")).weeks, ww = (await S1b("stack.mineWeeks", { month: M })).weeks, own1 = (l) => l.every((w) => new Date(w.from + "T12:00:00Z").getUTCDay() === 1 && w.row && w.row.id === U("Sue Submitter").id);
  ok("this week and last week, newest first, only her own row", w2.length === 2 && w2[0].from > w2[1].from && own1(w2.slice(1)) && !JSON.stringify(w2).includes("Sam Submitter"), w2.map((w) => [w.from, w.to, w.row && w.row.s.total]));
  ok("a month's weeks: every week with a day in October, oldest first, each the same as those dates", ww.length === 5 && ww[0].from === "2026-09-28" && ww[4].to === "2026-11-01" && own1(ww) && ww[1].row.s.total === w1.row.s.total && ww[1].row.achieved === w1.row.achieved, ww.map((w) => [w.from, w.to, w.row && w.row.s.total]));
  r = await T(() => S1b("stack.mineWeeks", { month: "2027-01" })); ok("no weeks of a month that has not started", !r.ok, r);
  r = await T(() => SUn("stack.mineWeeks")); ok("weeks: not for a team lead", !r.ok && r.status === 403, r);
  for (const [bad1, why] of [[{ from: "2026-10-09", to: "2026-10-02" }, /after the second/], [{ from: "2026-10-09" }, /both dates/], [{ from: "2026-10-09", to: "2027-01-02" }, /up to today/], [{ from: "2026-06-01", to: "2026-10-30" }, /92 days/], [{ from: "2024-06-01", to: "2024-06-30" }, /12 months/]]) { r = await T(() => S1b("stack.mineRange", bad1)); ok("refused: " + why, !r.ok && why.test(JSON.stringify(r)), r); }
  r = await T(() => SUn("stack.mineRange", wk)); ok("a team lead has no row of their own here", !r.ok && r.status === 403, r); r = await T(() => S1b("stack.mineDays", { month: M })); ok("the day by day op is gone (owner, 29 Dec 2026)", !r.ok, r);
  ok("a team lead has none", (await SUn("stack.mineLive")).drafts.length === 0); ok("a submitter has no posting stack", (await S1b("stack.mineLive", { kind: "posting" })).drafts.length === 0);
  ok("an AR biller sees their own too", (await ARn("stack.mineLive")).drafts.every((q) => q.row.name === "Arun Agent"));
  r = await T(() => as(null)("stack.mineLive")); ok("nobody signed out", !r.ok && r.status === 401, r); }

console.log("\n## 5. The month locked keeps what it was");
const MO2 = as((await login(U("Mona Manager").email, "pw")).token); await MO2("stack.lock", { month: M }); for (let i = 0; i < 30; i++) await put("S1", D(8), "Submitted - AR follow up");
const lk = R(await MO2("stack.month", { month: M, scope: "submission" }), "Sue Submitter"); ok("locked: the same 220, the same total", lk.locked && lk.achieved === 220 && lk.s.total === 36, lk && [lk.locked, lk.achieved, lk.s.total]);
const own = await S1b("stack.mine"); ok("Sue sees her own locked month", own.months.length === 1 && own.months[0].row.esc === 1, own.months.length);
{ const d = await S1b("stack.mineLive"); ok("once locked, October is no longer a draft; November still is", d.drafts.length === 1 && d.drafts[0].month === "2026-11", d.drafts.map((q) => q.month)); }
_log(`\n${n - bad} of ${n} passed`); process.exit(bad ? 1 : 0);
