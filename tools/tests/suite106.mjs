/* Suite 106 (owner, 14 Dec 2026, 2.139.0): the Audit tab. AR quality inside Brahmastra with Sasha's Third Eye's rules: the
   client's QA people (and its team leads and SMEs) audit every claim its billers worked; sampling by the biller's stage; each
   error Yes / No with a note, the QA note and suggestion; score 0% with any fatal error, else 100% minus the weights; the biller
   sees it live in My quality and on the claim timeline; rebuttal (team lead re-audit, QA verdict: Agree takes the error off);
   rework back to the biller first on the list; reports; the error list. Made-up people and claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 600))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", email: "", doj: "" }, o);
const feed = [
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: "Sunrise Eye Care", email: "tina@purview-healthcare.com", doj: "2022-01-10" }),
  P({ emp_id: "Q1", name: "Quinn Quality", position: "Agent", department: "AR", project: "Other Practice", email: "quinn@purview-healthcare.com", doj: "2021-05-01" }),
  P({ emp_id: "A1", name: "Arun Agent", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "arun@purview-healthcare.com", doj: "2023-02-01" }),
  P({ emp_id: "A2", name: "Ravi Newbie", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "ravi@purview-healthcare.com", doj: "2026-10-01" })];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock: async (url) => url.includes("brahmastra_roster") ? J({ ok: true, rows: feed }) : J({ ok: false }, 404) });
const { as, tryOp, sha, app } = rig; const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users, U = (n) => users.find((u) => u.name === n);
const firstIn = async (name, email) => { await as(null)("auth.firstPassword", { user_id: U(name).id, passHash: await sha("pw-" + email) }); return as((await login(email, "pw-" + email)).token); };
const TI = await firstIn("Tina Lead", "tina@purview-healthcare.com"), QU = await firstIn("Quinn Quality", "quinn@purview-healthcare.com");
const AR = await firstIn("Arun Agent", "arun@purview-healthcare.com"), RV = await firstIn("Ravi Newbie", "ravi@purview-healthcare.com");
const sun = (await A("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
await sql("UPDATE clients SET scope_json = ? WHERE id = ?", JSON.stringify(["ar"]), sun.id);

// yesterday (IST): Arun worked 20 claims, Ravi 10
const istDay = (ms) => new Date(ms + 330 * 60000).toISOString().slice(0, 10);
const today = istDay(Date.now()), yday = istDay(Date.now() - 86400000), dayStart = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) - 330 * 60000;
const cls = await rows("SELECT id, claim_no FROM claims WHERE client_id = ? ORDER BY claim_no LIMIT 30", sun.id);
let k = 0;
for (const [who, n] of [["Arun Agent", 20], ["Ravi Newbie", 10]]) for (let i = 0; i < n; i++) {
  const c = cls[k++];
  await sql("INSERT INTO notes (id, claim_id, user_id, user_name, kind, created_at, status, sub_status, action, comment) VALUES (?,?,?,?, 'work', ?, 'Claim Denied', 'Incorrect Mem ID/DOB/Demo', 'Need to Resubmit', 'Test note: corrected and resubmitted.')",
    "n106-" + k, c.id, U(who).id, who, dayStart(yday) + 5 * 3600000 + k * 60000);
}

S("Who audits: the QA people on the client profile, its team leads and SMEs");
ok("a biller cannot set QA people", !(await tryOp(() => AR("clients.saveQa", { client_id: sun.id, people: [U("Quinn Quality").id] }))).ok);
await TI("clients.saveQa", { client_id: sun.id, people: [U("Quinn Quality").id] });
ok("the client card shows them", ((await A("clients.list")).clients.find((c) => c.id === sun.id).qa_people || []).map((p) => p.name).join() === "Quinn Quality");
ok("the QA person is told", (await rows("SELECT text FROM user_notices WHERE user_id = ? AND kind = 'qa'", U("Quinn Quality").id)).some((r) => /QA person on Sunrise/.test(r.text)));
let qm = await QU("qaa.me");
ok("the QA person audits the client (not on its project)", qm.auditor && qm.clients.some((c) => c.id === sun.id), qm.clients);
ok("the team lead audits too", (await TI("qaa.me")).auditor);
const am = await AR("qaa.me");
ok("a biller is no auditor: My quality only", !am.auditor && am.clients.length === 0);
ok("the error list is the AR QA sheet's 20 errors, weights add to 100%", qm.errors.length === 20 && Math.abs(qm.errors.reduce((a, e) => a + e.weight, 0) - 1) < 1e-9 && qm.errors.filter((e) => e.crit === "F").length === 11, qm.errors.length);

S("Sampling by stage (Third Eye's rules)");
const ds = await QU("qaa.dashboard", { client_id: sun.id, day: yday });
const B = (n) => ds.billers.find((b) => b.name === n);
ok("Arun: production, experienced (5-10%)", B("Arun Agent") && B("Arun Agent").stage.key === "prod_exp", B("Arun Agent") && B("Arun Agent").stage);
ok("Ravi: production, fresher (joined under 6 months: 40-50%)", B("Ravi Newbie") && B("Ravi Newbie").stage.key === "prod_fresher", B("Ravi Newbie") && B("Ravi Newbie").stage);
ok("every claim the billers worked is listed (30)", ds.claims.length === 30 && ds.kpis.worked === 30, ds.kpis);
const pickedOf = (n) => ds.claims.filter((c) => c.biller_name === n && c.picked).length;
ok("picked: 1 of Arun's 20 (5%), 4 of Ravi's 10 (40%)", pickedOf("Arun Agent") === 1 && pickedOf("Ravi Newbie") === 4, [pickedOf("Arun Agent"), pickedOf("Ravi Newbie")]);
ok("To audit has those 5", (await QU("qaa.queue", { client_id: sun.id })).rows.length === 5 && (await QU("qaa.me")).counts.to_audit === 5);
ok("the same picks every time", (await QU("qaa.dashboard", { client_id: sun.id, day: yday })).claims.filter((c) => c.picked).map((c) => c.note_id).join() === ds.claims.filter((c) => c.picked).map((c) => c.note_id).join());
await TI("qaa.setStage", { user_id: U("Ravi Newbie").id, stage: "pip", reason: "Many errors this week" });
ok("the team lead sets PIP (100%)", (await QU("qaa.dashboard", { client_id: sun.id, day: yday })).billers.find((b) => b.name === "Ravi Newbie").stage.key === "pip");
ok("a biller cannot set a stage", !(await tryOp(() => AR("qaa.setStage", { user_id: U("Ravi Newbie").id, stage: "", reason: "test test" }))).ok);
await TI("qaa.setStage", { user_id: U("Ravi Newbie").id, stage: "", reason: "Back to production now" });

S("Auditing a claim: errors, notes, live score, submit");
const ravi1 = ds.claims.find((c) => c.biller_name === "Ravi Newbie" && c.picked), arun1 = ds.claims.find((c) => c.biller_name === "Arun Agent");
const en = await QU("qaa.entry", { note_id: ravi1.note_id });
ok("the entry: claim, what the biller did, the error list", en.entry.biller_name === "Ravi Newbie" && /Need to Resubmit/.test(en.entry.saag) && en.errors.length === 20 && !en.audit);
ok("a biller cannot audit", !(await tryOp(() => AR("qaa.save", { note_id: ravi1.note_id, errors: [], submit: true }))).ok);
ok("nobody audits their own work", !(await tryOp(async () => { await TI("clients.saveQa", { client_id: sun.id, people: [U("Quinn Quality").id, U("Arun Agent").id] }); return AR("qaa.save", { note_id: arun1.note_id, errors: [], submit: true }); })).ok);
await TI("clients.saveQa", { client_id: sun.id, people: [U("Quinn Quality").id] });
const errs = [{ key: "insurance_billing", note: "Resubmitted with the old member ID." }, { key: "call_probing", note: "Did not ask the timely filing limit." }];
ok("each error found needs its note", !(await tryOp(() => QU("qaa.save", { note_id: ravi1.note_id, errors: [{ key: "insurance_billing", note: "" }], qa_note: "Old ID went out again.", submit: true }))).ok);
ok("a call audit needs the VOIP#", !(await tryOp(() => QU("qaa.save", { note_id: ravi1.note_id, errors: errs, audit_type: "Call Audit", qa_note: "Old ID went out again.", submit: true }))).ok);
const dr = await QU("qaa.save", { note_id: ravi1.note_id, errors: errs, audit_type: "Call Audit", voip: "TEST-VOIP-1", qa_note: "Old ID went out again.", suggestion: "Match the ID with the portal first.", rework: true });
ok("a draft is saved, the biller does not see it", dr.state === "draft" && (await RV("qaa.mine")).rows.length === 0);
const sb = await QU("qaa.save", { note_id: ravi1.note_id, errors: errs, audit_type: "Call Audit", voip: "TEST-VOIP-1", qa_note: "Old ID went out again.", suggestion: "Match the ID with the portal first.", rework: true, submit: true });
ok("score: a fatal error makes it 0%; deduction 8% + 3% = 11%", sb.score === 0 && Math.abs(sb.deduction - 0.11) < 1e-9 && sb.fatal === 1 && sb.major === 1 && sb.qa_status === "Error", sb);
ok("a submitted audit is not changed again (only by a rebuttal)", !(await tryOp(() => QU("qaa.save", { note_id: ravi1.note_id, errors: [], submit: true }))).ok);
const ev = (await rows("SELECT * FROM claim_events WHERE claim_id = ? AND kind = 'qa_audit'", ravi1.claim_id))[0], evd = ev && JSON.parse(ev.data_json);
ok("timeline: QA audit · Error · Score 0%, each error with its deduction, the QA note and suggestion", ev && ev.text === "QA audit · Error · Score 0%" && evd.errors.length === 2 && evd.errors[0].weight === 0.08 && evd.qa_note && evd.suggestion, ev);
const cl1 = (await rows("SELECT assigned_to, state, first_up FROM claims WHERE id = ?", ravi1.claim_id))[0];
ok("rework: the claim is back with the biller, first on the list", cl1.assigned_to === U("Ravi Newbie").id && cl1.state === "assigned" && cl1.first_up === 1, cl1);
ok("the biller is told", (await rows("SELECT text FROM user_notices WHERE user_id = ? AND kind = 'qa'", U("Ravi Newbie").id)).some((r) => /audited your work: 2 errors, score 0%/.test(r.text)));
const noErr = await QU("qaa.save", { note_id: arun1.note_id, errors: [], qa_note: "Good note.", submit: true });
const ev2 = (await rows("SELECT text FROM claim_events WHERE claim_id = ? AND kind = 'qa_audit'", arun1.claim_id))[0];
ok("no error: 100% and the timeline says No Error", noErr.score === 1 && noErr.qa_status === "No Error" && ev2 && ev2.text === "QA audit · No Error · Score 100%", [noErr, ev2]);

S("My quality: the biller sees their audits live");
let mine = await RV("qaa.mine");
ok("only their audited claims, with errors, deduction, score, QA note and suggestion", mine.rows.length === 1 && mine.rows[0].errors.length === 2 && mine.rows[0].score === 0 && mine.rows[0].qa_note && mine.rows[0].suggestion);
ok("their live score this month, F / M / NF, rework to do", mine.month.audits === 1 && mine.month.score === 0 && mine.month.fatal === 1 && mine.rework_open === 1);
ok("they can open the submitted audit read only", (await RV("qaa.entry", { note_id: ravi1.note_id })).mine === true);
ok("another biller's audit is not theirs", !(await tryOp(() => AR("qaa.entry", { note_id: ravi1.note_id }))).ok);

S("Rebuttal: team lead re-audits, QA verdict (Agree takes the error off)");
const aid = mine.rows[0].id;
ok("a rebuttal needs the errors and a reason", !(await tryOp(() => RV("qaa.rebut", { id: aid, keys: [], reason: "I used the right ID" }))).ok);
await RV("qaa.rebut", { id: aid, keys: ["insurance_billing"], reason: "The portal showed the same ID on that day." });
ok("the team lead sees it to re-audit", (await TI("qaa.rebuttals")).tl.length === 1);
ok("QA cannot give the verdict before the re-audit", !(await tryOp(() => QU("qaa.verdict", { id: aid, verdict: "agree", note: "Agree with the biller" }))).ok);
await TI("qaa.reaudit", { id: aid, note: "Checked the portal history: the biller is right." });
ok("then QA sees it for the verdict", (await QU("qaa.rebuttals")).qa.length === 1);
const vd = await QU("qaa.verdict", { id: aid, verdict: "agree", note: "Agree, the ID matched on that day." });
ok("Agree: the fatal error is off, score 97% (only Call Probing −3%)", Math.abs(vd.score - 0.97) < 1e-9, vd);
mine = await RV("qaa.mine");
ok("the biller's score goes up at once", Math.abs(mine.month.score - 0.97) < 1e-9 && mine.rows[0].rb_state === "agreed" && mine.rows[0].before.length === 2);
ok("timeline: the verdict", (await rows("SELECT text FROM claim_events WHERE claim_id = ? AND kind = 'qa_verdict'", ravi1.claim_id)).some((r) => /agreed: errors taken off, score 97%/.test(r.text)));

S("Rework and reports");
ok("rework open until the biller works the claim again", (await QU("qaa.rework")).rows.filter((r) => !r.done_at).length === 1);
await sql("INSERT INTO notes (id, claim_id, user_id, user_name, kind, created_at, status, sub_status, action, comment) VALUES ('n106-rw', ?, ?, 'Ravi Newbie', 'work', ?, 'Claim Denied', 'Incorrect Mem ID/DOB/Demo', 'Need to Resubmit', 'Test: fixed the ID.')", ravi1.claim_id, U("Ravi Newbie").id, Date.now() + 1000);
ok("then done", (await QU("qaa.rework")).rows.every((r) => r.done_at));
const rp = await QU("qaa.reports", { client_id: sun.id, month: yday.slice(0, 7) });
ok("agent quality: each biller's audits and score", rp.billers.find((b) => b.name === "Ravi Newbie").audits === 1 && rp.billers.find((b) => b.name === "Arun Agent").score === 1, rp.billers);
ok("auditor performance: overturned 100% (1 of 1 rebuttals)", rp.auditors[0].name === "Quinn Quality" && rp.auditors[0].overturn_rate === 100, rp.auditors);
ok("audits list for the CSV", (await QU("qaa.list", { client_id: sun.id, month: yday.slice(0, 7) })).rows.length === 2);

S("Quality everywhere counts the Audit tab's audits");
const ql = (await A("qa.list", { client_id: sun.id })).clients.find((c) => c.client_id === sun.id);
ok("the client's quality this month: 2 audits, (97% + 100%) / 2", ql && ql.audits === 2 && Math.abs(ql.score - 0.985) < 1e-9 && ql.state === "ok", ql);

S("The error list");
ok("only the admin changes it", !(await tryOp(() => TI("qaa.saveErrors", { errors: [{ name: "X", crit: "F", weight: 0.1 }] }))).ok);
const se = await A("qaa.saveErrors", { errors: [...qm.errors, { name: "Bad Row", crit: "Q", weight: 2 }, { name: "Test_New", crit: "NF", weight: 0.01, group: "Other" }] });
ok("bad lines dropped, a new error kept", se.errors.length === 21 && se.errors.some((e) => e.name === "Test_New"));
ok("old audits keep their score", Math.abs((await RV("qaa.mine")).month.score - 0.97) < 1e-9);

S("The page, the template, the rules");
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8"), py = fs.readFileSync(path.join(REPO, "tools/qa/qa_template.py"), "utf8");
const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
ok("one Audit tab for team leads and billers", (src.match(/\["qaaudit", "Audit"\]/g) || []).length === 2 && /view === "qaaudit" \? <QualityAuditView/.test(src));
ok("sub tabs: Dashboard, To audit, Rebuttals, Rework, Reports, Error list, My quality", ["Dashboard", "To audit", "Rebuttals", "Rework", "Reports", "Error list", "My quality"].every((t) => src.includes(`"${t}"`)));
ok("the audit form: Yes / No, a note on each error, live score, QA note, suggestion, No error button", /function AuditForm\(/.test(src) && /Your note on this error/.test(src) && /No error on this claim/.test(src) && /Suggestion \(how to do it right\)/.test(src));
ok("the claim timeline shows audits and verdicts", /case "qa_audit":/.test(src) && /case "qa_verdict":/.test(src));
ok("the QA tracker template has the real errors and VOIP#", /"Insurance_Billing", "F", 0\.08/.test(py) && /"VOIP#"/.test(py) && /"Data Audit", "Call Audit"/.test(py));
ok("audits are written into the QA tracker for Third Eye", /async function qaWrite\(/.test(W) && /qaWrite\(env, tok\)/.test(W));
ok("written through writeRange (typed text never becomes a formula)", /await writeRange\(tok, base \+ `\/range\(address='A\$\{row\}/.test(W));
ok("version 2.139.0 or later", /const VERSION = "2\.(139|1[4-9]\d)\.\d+"/.test(W));
ok("the rules say it", /## The Audit tab/.test(rules) && /Agree takes the rebutted errors off/.test(rules));

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
