/* Suite 299 (2.312.0; owner, 31 Dec 2026: "stack feedback send time is too long", "feedback sent just now to shreshta but showing in done"):
   Send saves and answers at once, the numbers, the stack and the email go after it; a refused or cut-off email is tried again and the
   sender hears when it can't go, never twice; and every tab says where sent feedback is. Made-up people only. */
import vm from "vm"; import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
let n = 0, bad = 0; const ok = (name, c, x) => { n++; if (!c) bad++; console.log((c ? "  PASS " : "  FAIL ") + name + (c || x === undefined ? "" : "  -> " + (typeof x === "string" ? x : JSON.stringify(x)).slice(0, 700))); };

const F = (emp_id, name, department, reports_to, position = "Agent", status = "Working", doj = "2024-01-05") => ({ emp_id, name, position, function: "Operations", department, also_in_departments: "", status, project: "Sunrise Eye Care", also_on_projects: "", reports_to, shift: "", location: "Pune", doj, email: name.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com" });
const FEED = [F("M1", "Mona Manager", "AR", "", "Manager"), F("M2", "Carl Consult", "AR", "", "Manager"), F("M3", "Ivy Informed", "AR", "", "Manager"), F("S0", "Suman Sublead", "Submission", "Mona Manager", "Team Lead"), F("P0", "Paula Postlead", "Posting", "Mona Manager", "Team Lead"), F("P1", "Percy Poster", "Posting", "Paula Postlead"), F("L1", "Nora Noteam", "AR", "Mona Manager", "Team Lead"), F("L2", "Esme Expert", "AR", "Mona Manager", "Subject Matter Expert"), F("L3", "Pia Denial", "Denials", "Mona Manager"),
  F("S1", "Sue Submitter", "Submission", "Suman Sublead"), F("S2", "Sam Submitter", "Submission", "Suman Sublead"), F("S3", "Newt Submitter", "Submission", "Suman Sublead", "Agent", "Training", "2026-10-01"), F("S4", "Olga Submitter", "Submission", "Suman Sublead", "Agent", "OJT", "2026-09-01"), F("S5", "Wes Submitter", "Submission", "Suman Sublead")];
const FL = (emp_id, date, status, tof_min, break_min) => ({ emp_id, email: "", date, status, open: false, tof_min, logged_min: tof_min + break_min, break_min, guard: true, idle_min: 7, locked_min: 0 });
const FLOOR = ["2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13"].flatMap((d) => [FL("S1", d, "present", 485, 40), FL("S2", d, "present", 430, 85), FL("S5", d, "present", 490, 30), FL("S4", d, d === "2026-11-12" ? "approved_leave" : "present", d === "2026-11-12" ? 0 : 480, 20)]);
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } }), mails = []; let refuse = ""; let holdMail = null;
const fetchMock = async (url, init) => { const b = init && init.body ? (() => { try { return JSON.parse(init.body); } catch (e) { return {}; } })() : {};
  if (url.includes("mail-hook.test")) { if (holdMail) await holdMail; if (refuse && String(b.to).includes(refuse)) return J({ error: "mailbox full" }, 500); mails.push(b); return J({ ok: true }); }
  return url.includes("brahmastra_roster") ? J({ ok: true, rows: FEED }) : url.includes("brahmastra_floor") ? J({ ok: true, rows: FLOOR.filter((x) => (!b.p_from || x.date >= b.p_from) && (!b.p_to || x.date <= b.p_to)) }) : url.includes("brahmastra_holidays") ? J({ ok: true, holidays: [] }) : J({}, 404); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|Feedback|Heads up|Day summary|5 PM)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48), EMAIL_PROVIDER: "webhook", EMAIL_WEBHOOK_URL: "https://mail-hook.test/send", EMAIL_API_KEY: "x".repeat(40), APP_URL: "https://b.test" }, fetchMock }), { as, tryOp, sha, app } = rig, T = (fn) => tryOp(fn), no = async (fn) => !(await T(fn)).ok;
let at = Date.UTC(2026, 10, 12, 9); const VDate = vm.runInContext("Date", app); Date.now = () => at; VDate.now = () => at;   // Thursday 12 November 2026, 14:30 IST
const DB = rig.backend.env.DB, sql = (q, ...a) => DB.prepare(q).bind(...a).run(), rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token); await A("roster.syncShastra");
const users = (await A("users.list")).users, U = (x) => users.find((u) => u.name === x), id = (x) => U(x).id;
for (const x of ["Suman Sublead", "Sue Submitter", "Mona Manager", "Paula Postlead", "Carl Consult", "Ivy Informed"]) await as(null)("auth.firstPassword", { user_id: id(x), passHash: await sha("pw") });
rig.liveEnv.DEMO = false;   // emails go out from here on
const inAs = async (x) => as((await login(U(x).email, "pw")).token); let SU, S1, MO, PO, CO, IV; const all6 = async () => { [SU, S1, MO, PO, CO, IV] = await Promise.all(["Suman Sublead", "Sue Submitter", "Mona Manager", "Paula Postlead", "Carl Consult", "Ivy Informed"].map(inAs)); }; await all6();
const sun = (await rows("SELECT id FROM clients WHERE name = 'Sunrise Eye Care'"))[0].id, team = JSON.stringify(["S1", "S2", "S4", "S5"].map((e) => users.find((u) => u.emp_id === e).id));
await sql("UPDATE clients SET targets_json = ?, submission_lead = ?, submission_mode = 'person' WHERE id = ?", JSON.stringify({ submission: 10, posting: 1000 }), id("Suman Sublead"), sun);
await sql("INSERT INTO raci (client_id, r_json, a_json, c_json, i_json, updated_at, updated_by, updated_by_name) VALUES (?, '[]', '[]', ?, ?, ?, '', '') ON CONFLICT(client_id) DO UPDATE SET c_json = excluded.c_json, i_json = excluded.i_json", sun, JSON.stringify([{ id: id("Carl Consult") }]), JSON.stringify([{ id: id("Ivy Informed") }]), at);
await sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at) VALUES ('lg', ?, 'submission', '2026-11', 'November', 'live', ?)", sun, at);
let k = 0; const put = async (emp, day, m) => { for (let i = 0; i < m; i++) { k++; await sql("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_no, emp_id, next_step, status, first_at, updated_at, work_day) VALUES ('lg',?,?,'{}',?,?,'Submitted - AR follow up','closed',?,?,?)", "r" + k, k, "T" + k, emp, at, at, day); } };
for (const d of ["2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13"]) { await put("S1", d, 8); await put("S2", d, 7); await put("S4", d, 8); await put("S5", d, 10); }
const step = (who, kind, day) => sql("INSERT INTO people_steps (id, user_id, kind, day, note, by_id, by_name, at) VALUES (?,?,?,?,'','','',?)", "st" + (++k), id(who), kind, day, Date.parse(day)); await step("Sue Submitter", "pip", "2026-11-09"); await step("Sam Submitter", "observation", "2026-11-03"); await step("Olga Submitter", "ojt", "2026-10-26");
await sql("UPDATE users SET qa_stage = 'pip' WHERE id = ?", id("Sue Submitter")); await sql("UPDATE users SET qa_stage = 'observation' WHERE id = ?", id("Sam Submitter"));
const cron = async () => { const ps = []; await rig.worker.default.scheduled({ cron: "17 * * * *" }, { ...rig.backend.env, ...rig.liveEnv, DEMO: false, DB }, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); };
const R = (d, x) => d.rows.find((r) => r.name === x), bell = async (X, cat) => (await X("notify.list")).items.filter((x) => !cat || x.cat === cat), ist = (d, h) => Date.UTC(2026, 10, d, h, 0) - 5.5 * 3600000;

/* a call as on the live server: what runs after the answer is kept in `later` until the test lets it go */
const later = [];
const live = async (token, op, payload) => { const r = await rig.worker.default.fetch(new Request("https://x.example/api", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify({ op, payload }) }), { ...rig.backend.env, ...rig.liveEnv, DEMO: false, DB }, { waitUntil: (p) => later.push(p) }); const j = await r.json(); return j.data !== undefined ? j.data : j; };
const minute = async () => { const ps = []; await rig.worker.default.scheduled({ cron: "* * * * *" }, { ...rig.backend.env, ...rig.liveEnv, DEMO: false, DB }, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); };
const w3 = { good: "On target every day", note: "Write clearer notes", goal: "Keep 100% next week" }, row = async (i) => (await rows("SELECT * FROM people_fb WHERE id = ?", i))[0];
at = ist(16, 11); await cron(); await all6();
const sup = (await login(U("Suman Sublead").email, "pw")).token; let d = await SU("people.fbList", { kind: "week" }); const w = (x) => R(d, x).fb.id;

console.log("\n## 1. Saved and answered first, the email after");
ok("nothing sent yet: 0 and 0 on every tab", d.sent.week.n === 0 && d.sent.day.n === 0 && d.sent.week.key === "2026-11-09", d.sent);
mails.length = 0; let gate; const slow = new Promise((r) => { gate = r; }); holdMail = slow;
let r = await live(sup, "people.fbSend", { id: w("Sue Submitter"), ...w3 });
ok("the answer comes before the email is out", r.ok === true && r.mail === "sending" && !mails.length, r);
let x = await row(w("Sue Submitter")); ok("the words and the time are saved, the person's bell rang", x.sent_at === at && x.note === w3.note && (await bell(S1)).some((y) => y.view === "myfeedback"), x);
d = await SU("people.fbList", { kind: "week" }); ok("on the list it is sent", R(d, "Sue Submitter").fb.state === "sent" && d.sent.week.n === 1, d.sent);
d = await SU("people.fbList", { kind: "one" }); ok("One-on-ones says the weekly one is under Weekly", d.sent.week.n === 1 && d.sent.day.n === 0, d.sent); d = await SU("people.fbList", { kind: "week" });
ok("sent once only", await no(() => SU("people.fbSend", { id: w("Sue Submitter"), ...w3 }))); ok("Send again waits: it is on its way", await no(() => SU("people.fbResend", { id: w("Sue Submitter") })));
gate(); holdMail = null; await Promise.all(later.splice(0)); x = await row(w("Sue Submitter")); const kept = JSON.parse(x.fig_json);
ok("then the email goes, with the numbers and the stack", x.mail === "sent" && mails.length === 1 && /Total score/.test(mails[0].html) && kept.stack && kept.prod != null, [x.mail, x.mail_err, mails.length]);
at += 10 * 60000; await minute(); await minute(); ok("never twice", mails.length === 1, mails.length);

console.log("\n## 2. Cut short, or refused");
mails.length = 0; await SU("people.fbList", { kind: "week" }); refuse = "sam.submitter";
r = await live(sup, "people.fbSend", { id: w("Sam Submitter"), ...w3 }); await Promise.all(later.splice(0)); x = await row(w("Sam Submitter")); ok("refused once: it is tried again by itself", r.mail === "sending" && x.mail === "sending" && x.mail_try === 1, x);
at += 60000; await minute(); ok("not at once", (await row(x.id)).mail_try === 1); at += 4 * 60000; await minute(); at += 4 * 60000; await minute(); x = await row(x.id);
ok("three tries, then failed, and the sender hears it", x.mail === "failed" && x.mail_try === 3 && !!x.mail_err && (await bell(SU)).filter((y) => /feedback to Sam Submitter .* did not go out/.test(y.text)).length === 1, [x.mail, x.mail_try, x.mail_err]);
at += 10 * 60000; await minute(); ok("no more tries after that", (await row(x.id)).mail_try === 3); refuse = ""; ok("Send again works", (await SU("people.fbResend", { id: x.id })).mail === "sent" && mails.length === 1);
mails.length = 0; await sql("UPDATE people_fb SET sent_at = ?, by_id = ?, by_name = 'Suman Sublead', good = 'a', note = 'Cut short here', goal = 'b', mail = 'sending', mail_try = 1, mail_at = ?, fig_json = '{}' WHERE id = ?", at, id("Suman Sublead"), at, w("Olga Submitter"));
r = await SU("people.fbGet", { id: w("Olga Submitter") }); ok("while it waits, the window still has the numbers", r.fb.fig_wait === true && r.fb.fig.tof != null, r.fb);
at += 5 * 60000; await minute(); x = await row(w("Olga Submitter")); ok("a server stop in the middle: the next minute finishes it", x.mail === "sent" && mails.length === 1 && JSON.parse(x.fig_json).tof != null, [x.mail, x.mail_err, mails.length]);

console.log("\n## 3. One review for many");
mails.length = 0; await sql("UPDATE people_fb SET sent_at = NULL, mail = '' WHERE id = ?", w("Wes Submitter")); r = await live(sup, "people.fbMany", { ids: [w("Wes Submitter")], ...w3 });
ok("answers at once too", r.sent === 1 && r.failed === 0 && r.sending === true, r); await Promise.all(later.splice(0)); ok("and the email has the stack", mails.length === 1 && /Total score/.test(mails[0].html) && (await row(w("Wes Submitter"))).mail === "sent", mails.length);

console.log(`\n==== suite299: ${n - bad} passed, ${bad} failed ====`); process.exit(bad ? 1 : 0);
