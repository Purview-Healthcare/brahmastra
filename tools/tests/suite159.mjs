/* Suite 159 (owner, 16 Dec 2026, 2.169.0 / page 2.182.0): Audit › Claims. Every claim the billers worked is listed (not only the
   sampled ones), each with Brahmastra's suggestion and why: the biller's sampling target (stage) and claims like ones where an auditor
   found an error in the last 30 days (same SAAG or payer, up to 3 a biller a day). My audit set: the ticked claims with one status each
   (not audited, no error, rework to do / done, rebuttal waiting), every error with its note. Made-up people and claims only. */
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
const cls = await rows("SELECT id, claim_no FROM claims WHERE client_id = ? ORDER BY claim_no LIMIT 40", sun.id);
let k = 0;
for (const [who, n] of [["Arun Agent", 20], ["Ravi Newbie", 10]]) for (let i = 0; i < n; i++) {
  const c = cls[k++];
  await sql("INSERT INTO notes (id, claim_id, user_id, user_name, kind, created_at, status, sub_status, action, comment) VALUES (?,?,?,?, 'work', ?, 'Claim Denied', 'Incorrect Mem ID/DOB/Demo', 'Need to Resubmit', 'Test note: corrected and resubmitted.')",
    "n159-" + k, c.id, U(who).id, who, dayStart(yday) + 5 * 3600000 + k * 60000);
}

// today: Arun worked 4 more
for (let i = 0; i < 4; i++) { const c = cls[k++];
  await sql("INSERT INTO notes (id, claim_id, user_id, user_name, kind, created_at, status, sub_status, action, comment) VALUES (?,?,?, 'Arun Agent', 'work', ?, 'Claim Denied', 'Incorrect Mem ID/DOB/Demo', 'Need to Resubmit', 'Test note: today.')",
    "n159-t" + i, c.id, U("Arun Agent").id, Math.min(Date.now() - 60000, dayStart(today) + 60000 + i * 1000)); }
await TI("clients.saveQa", { client_id: sun.id, people: [U("Quinn Quality").id] });

S("Every claim worked is listed, with the suggestion and why");
let cl = await QU("qaa.claims", { client_id: sun.id });
ok("all 34 (last 7 days and today), not only the sampled ones", cl.rows.length === 34 && cl.kpis.all === 34, cl.kpis);
ok("the old To audit list (5) is inside: each sampled one says why (stage target)", cl.rows.filter((r) => r.reasons.some((x) => x.kind === "stage") && r.day === yday).length === 5
  && cl.rows.find((r) => r.reasons.length).reasons[0].text.startsWith("Sampling: "), cl.rows.filter((r) => r.reasons.length).map((r) => r.reasons));
ok("today's work gets its sample live (Arun 5%: 1 of 4)", cl.rows.filter((r) => r.day === today && r.reasons.some((x) => x.kind === "stage")).length === 1);
ok("suggested ones first", cl.rows[0].suggested);
ok("each biller: stage, worked, by target, by past errors", cl.billers.length === 2 && cl.billers.every((b) => b.stage && b.worked > 0 && b.by_stage >= 1 && b.by_error === 0));
ok("a biller is no auditor", (await AR("qaa.claims", {})).rows.length === 0);

S("Past errors make more suggestions");
const rv = cl.rows.filter((r) => r.biller_name === "Ravi Newbie"), first = rv.find((r) => r.suggested);
await QU("qaa.save", { note_id: first.note_id, errors: [{ key: "insurance_billing", note: "Old member ID sent again." }], qa_note: "Old ID went out again.", submit: true });
cl = await QU("qaa.claims", { client_id: sun.id });
const rv2 = cl.rows.filter((r) => r.biller_name === "Ravi Newbie");
ok("same SAAG as the error: up to 3 more of Ravi's that day, with the reason", rv2.filter((r) => r.reasons.some((x) => x.kind === "error") && !r.reasons.some((x) => x.kind === "stage")).length === 3
  && /Same SAAG as an error found on their work: "Insurance_Billing"/.test(rv2.find((r) => r.reasons.some((x) => x.kind === "error")).reasons.find((x) => x.kind === "error").text), rv2.map((r) => r.reasons));
ok("the rest keep it as a hint, not suggested", rv2.some((r) => !r.suggested && r.risk));
ok("a target pick that is also like the error says both", rv2.some((r) => r.reasons.length === 2));
ok("the biller line shows the errors found in 30 days", cl.billers.find((b) => b.name === "Ravi Newbie").errors_30 === 1 && cl.billers.find((b) => b.name === "Ravi Newbie").top_errors[0].name === "Insurance_Billing");
const fa = cl.rows.find((r) => r.note_id === first.note_id).audit;
ok("for the CSV (2.256.0): the score, each error with its points off and note, the QA note, the auditor", fa.score < 1 && fa.errs.length === 1 && fa.errs[0].weight > 0 && fa.errs[0].note === "Old member ID sent again." && fa.qa_note === "Old ID went out again." && fa.auditor_name === "Quinn Quality", fa);
await QU("qaa.save", { note_id: rv2.find((r) => !r.audit).note_id, errors: [{ key: "insurance_billing", note: "Draft words." }], qa_note: "Draft words.", submit: false });
ok("a draft's comments are not sent", !JSON.stringify((await QU("qaa.claims", { client_id: sun.id })).rows).includes("Draft words."));
await sql("DELETE FROM qa_audits WHERE state = 'draft'");
ok("status: error, rework to do", cl.rows.find((r) => r.note_id === first.note_id).status === "rework" && cl.kpis.rework === 1);

S("My audit set: counts, categories, one status to the end");
const two = rv2.filter((r) => r.note_id !== first.note_id).slice(0, 2), ar1 = cl.rows.find((r) => r.biller_name === "Arun Agent" && r.day === yday);
await QU("qaa.save", { note_id: ar1.note_id, errors: [], qa_note: "Good.", submit: true });
const ids = [first.note_id, ar1.note_id, ...two.map((r) => r.note_id)];
let si = await QU("qaa.setInfo", { note_ids: ids });
const by = (id) => si.rows.find((r) => r.note_id === id);
ok("the set: 4 claims, statuses rework / no error / not audited", si.rows.length === 4 && by(first.note_id).status === "rework" && by(ar1.note_id).status === "noerror" && two.every((r) => by(r.note_id).status === "not"), si.rows.map((r) => r.status));
ok("each error with its note, the QA note, the auditor", by(first.note_id).audit.errors[0].note === "Old member ID sent again." && by(first.note_id).audit.qa_note && by(first.note_id).audit.auditor_name === "Quinn Quality");
const aid = (await RV("qaa.mine")).rows[0].id;
await RV("qaa.rebut", { id: aid, keys: ["insurance_billing"], reason: "The portal showed the same ID that day." });
si = await QU("qaa.setInfo", { note_ids: ids });
ok("rebuttal waiting", by(first.note_id).status === "rebuttal");
await QU("qaa.verdict", { id: aid, verdict: "disagree", note: "The portal shows a new ID from 1st of month." });
await sql("INSERT INTO notes (id, claim_id, user_id, user_name, kind, created_at, status, sub_status, action, comment) VALUES ('n159-rw', ?, ?, 'Ravi Newbie', 'work', ?, 'Claim Denied', 'Incorrect Mem ID/DOB/Demo', 'Need to Resubmit', 'Test: fixed the ID.')", first.claim_id, U("Ravi Newbie").id, Date.now() + 1000);
si = await QU("qaa.setInfo", { note_ids: ids });
ok("disagreed, then the biller fixed it: rework done", by(first.note_id).status === "fixed" && by(first.note_id).audit.rb_state === "disagreed" && by(first.note_id).audit.rework_at > 0, by(first.note_id));
ok("Claims counts it too", (await QU("qaa.claims", { client_id: sun.id })).kpis.fixed === 1);
ok("another person's clients are not read", (await AR("qaa.setInfo", { note_ids: ids })).rows.length === 0);

S("The page and the rules");
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
ok("Claims is the first sub tab for auditors", /\[\["todo", "Claims", d\.counts\.to_audit, "amber"\], \["dash", "Dashboard"\]/.test(src));
ok("plans: All claims, Suggested sample, Stage target only; tick and N per biller", /"Suggested sample"\], \["stage", "Stage target only"\]/.test(src) && /per biller/.test(src));
ok("My audit set: download with errors and notes", /function AuditSetView\(/.test(src) && /"Error notes"/.test(src) && /book_append_sheet\(wb, XLSX\.utils\.json_to_sheet\(errs/.test(src));
ok("version 2.169.0 or later", /const VERSION = "2\.(169|1[7-9]\d|[2-9]\d\d)\.\d+"/.test(W));
ok("the rules say it", /Audit › Claims/.test(rules) && /My audit set/.test(rules));

S("Dashboard (2.167.0): billers with their claims under them, errors and notes for the download");
const db = await QU("qaa.dashboard", { client_id: sun.id, day_from: yday, day_to: today });
const fc = db.claims.find((r) => r.note_id === first.note_id);
ok("each claim carries its status, errors with notes, QA note", fc && fc.status === "fixed" && fc.audit.list[0].note === "Old member ID sent again." && fc.audit.qa_note && fc.audit.auditor_name === "Quinn Quality" && fc.audit.rework_at > 0, fc);
ok("a not audited claim says so", db.claims.some((r) => r.status === "not" && !r.audit));
ok("page: biller block with expand, filters, sort, columns, download; no Reports sub tab in Audit", /className="card tight dash-biller"/.test(src) && /aria-expanded=\{isOpen\}/.test(src) && /DASH_SORTS/.test(src) && /DASH_COLS/.test(src)
  && /Download \{tick\.size/.test(src) && !/\["reports", "Reports"\], \["errors", "Error list"\]/.test(src) && !/\["rework", "Rework", d\.counts\.rework, ""\], \["reports"/.test(src));

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
