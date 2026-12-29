/* Suite 245 (owner, 29 Dec 2026, 2.263.0 / page 2.307.0): Add client shares and shows the emails while creating; who does the work is a must for
   every scope; a team member audits Submission; the Submission recheck is off the client card. Made-up people only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 600))); };
const SUN = "Sunrise Eye Care";
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: SUN, also_on_projects: "", reports_to: "", email: "", doj: "2023-01-10" }, o);
const feed = [
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "P1", name: "Pia Poster", department: "Posting", email: "pia@purview-healthcare.com" }),
  P({ emp_id: "O1", name: "Olga Other", position: "Team Lead", project: "Other Practice", email: "olga@purview-healthcare.com" }),
  P({ emp_id: "S1", name: "Sam Sublead", position: "Team Lead", department: "Submission", project: "Other Practice", email: "sam@purview-healthcare.com" }),
  P({ emp_id: "B1", name: "Bob Biller", project: "Other Practice", email: "bob@purview-healthcare.com" }),
  P({ emp_id: "E1", name: "Eva Evlead", position: "Team Lead", department: "Eligibility Verification", project: "Other Practice", email: "eva@purview-healthcare.com" })];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock: async (url) => url.includes("brahmastra_roster") ? J({ ok: true, rows: feed }) : J({ ok: false }, 404) });
const { as, tryOp, sha, app } = rig; const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users, U = (n) => users.find((u) => u.name === n).id;
const firstIn = async (name, email) => { await as(null)("auth.firstPassword", { user_id: U(name), passHash: await sha("pw-" + email) }); return as((await login(email, "pw-" + email)).token); };
const TI = await firstIn("Tina Lead", "tina@purview-healthcare.com"), OL = await firstIn("Olga Other", "olga@purview-healthcare.com"), AR = await firstIn("Arun Agent", "arun@purview-healthcare.com");
const BO = await firstIn("Bob Biller", "bob@purview-healthcare.com");
const SA = await firstIn("Sam Sublead", "sam@purview-healthcare.com");
const sun = (await A("clients.list")).clients.find((c) => c.name === SUN);
await sql("UPDATE clients SET scope_json = ? WHERE id = ?", JSON.stringify(["ar", "posting", "submission", "rejection", "ev"]), sun.id);
const card = async (who = A) => (await who("clients.list")).clients.find((c) => c.id === sun.id);
const save = (auditors, who = TI) => who("clients.saveQa", { client_id: sun.id, auditors });
const refused = async (auditors, re, who = TI) => { const r = await tryOp(() => save(auditors, who)); return !r.ok && re.test(JSON.stringify(r)); };


const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), one = async (q, ...a) => (await rows(q, ...a))[0];
S("Who does the work is a must for every scope");
const profile = (team, over) => ({ scope: ["ar", "posting", "submission"], targets: { ar: 40 }, tat: { posting: 24, submission: 24 }, resp: { ar: { lead: U("Tina Lead") }, posting: { lead: U("Olga Other") }, submission: { lead: U("Sam Sublead") } }, team, ...over });
const mk = (name, team, over) => tryOp(() => TI("clients.save", { name, locations: [], profile: profile(team, over) }));
let r = await mk("Must Clinic", { ar: [U("Arun Agent")], posting: [] });
ok("refused, and it names the scopes left", !r.ok && /responsible\) for Payment posting and Submission/.test(JSON.stringify(r)), r);
ok("nothing was created", !(await one("SELECT id FROM clients WHERE name = 'Must Clinic'")));
r = await mk("Must Clinic", { ar: [U("Arun Agent")], posting: ["nobody"], submission: [U("Bob Biller")] }); ok("an unknown person is refused", !r.ok && /not active/.test(JSON.stringify(r)), r);
r = await mk("Must Clinic", { ar: [U("Arun Agent")], posting: [U("Pia Poster")], submission: [U("Bob Biller")] });
const row = await one("SELECT * FROM clients WHERE name = 'Must Clinic'");
ok("with everyone it is created, and they are saved with it", !!row && JSON.parse(row.team_json).join() === U("Arun Agent") && JSON.stringify(JSON.parse(row.resp_team_json)) === JSON.stringify({ posting: [U("Pia Poster")], submission: [U("Bob Biller")] }), [r, row && row.resp_team_json]);
const desks = (await TI("raci.list")).rows.find((x) => x.client_id === row.id).desks;
ok("the RACI shows them as Responsible", desks.map((d) => d.r.map((p) => p.name).join()).join("|") === "Arun Agent|Pia Poster|Bob Biller", desks.map((d) => d.r));
ok("the page asks for them on Add client only", /if \(f\.isNew && !newTeamOf\(f, s\)\.length\)/.test(src));

S("The recheck is off the card");
ok("nothing asks for it, and the biller who sent the claim does it, 48 working hours later", row.submission_check_mode === "biller" && !row.submission_check_person && row.subcheck_hours === 48, row);
ok("not a gap on the profile", !(await TI("clients.list")).clients.find((c) => c.id === row.id).profile_gaps.length);
await sql("UPDATE clients SET submission_check_mode = 'person', submission_check_person = ?, subcheck_hours = 24 WHERE id = ?", U("Olga Other"), row.id);
const again = (lead) => TI("clients.save", { id: row.id, name: "Must Clinic", profile: profile(undefined, { tat: { posting: 24, submission: 24, subcheck: 24 }, resp: { ...profile().resp, subcheck: { mode: "person", lead } } }) });
await again(U("Olga Other")); let k = await one("SELECT * FROM clients WHERE id = ?", row.id);
ok("a client that had a person and hours keeps them", k.submission_check_person === U("Olga Other") && k.subcheck_hours === 24);
await sql("UPDATE users SET active = 0 WHERE id = ?", U("Eva Evlead")); await again(U("Eva Evlead")); k = await one("SELECT * FROM clients WHERE id = ?", row.id);
ok("when that person has left, the save goes through and the biller does it", k.submission_check_mode === "biller" && !k.submission_check_person);
ok("the words are gone from the page's forms", !/<b>Submission recheck<\/b>/.test(src) && !/Recheck after submitting"/.test(src) && !/dept="subcheck"/.test(src) && !/who rechecks after submitting/.test(src));

S("The emails, before the client exists");
const before = (await one("SELECT COUNT(*) AS n FROM clients")).n;
const draft = { name: "Draft Clinic", billers: [U("Arun Agent")], profile: profile(undefined) };
const d = await TI("daysum.draft", draft);
ok("who gets it: the team leads picked", ["Tina Lead", "Olga Other", "Sam Sublead"].every((n) => d.people.to.some((p) => p.name === n)), d.people);
ok("no email address is sent to the page, and the four emails are listed", !/@/.test(JSON.stringify(d.people)) && d.mails.length === 4, d);
const pv = await TI("daysum.draft", { ...draft, what: "preview" }); ok("the email itself", /Draft Clinic/.test(pv.subject) && /Draft Clinic/.test(pv.html), pv.subject);
ok("nothing is saved", (await one("SELECT COUNT(*) AS n FROM clients")).n === before);
ok("a biller cannot", !(await tryOp(() => AR("daysum.draft", draft))).ok);

S("A team member audits Submission");
await sql("UPDATE clients SET resp_team_json = ? WHERE id = ?", JSON.stringify({ submission: [U("Bob Biller")] }), sun.id);
ok("before: Bob audits nothing", !((await BO("sqa.me")).auditor) && !(await tryOp(() => BO("sqa.list", {}))).ok && !((await BO("auth.me")).user.audit_scopes || []).length);
await save({ submission: [U("Bob Biller")] });
ok("Bob, who does Submission work, can be picked", (await card()).qa_auditors.submission.map((p) => p.name).join() === "Bob Biller");
ok("he has the Submission audit of that client only", (await BO("sqa.me")).clients.map((c) => c.id).join() === sun.id && (await BO("auth.me")).user.audit_scopes.join() === "submission");
await sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at) VALUES ('lg245', ?, 'submission', '2026-12', 'December 2026', 'would', ?)", sun.id, Date.now());
const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), emp = async (n) => (await one("SELECT emp_id FROM users WHERE name = ?", n)).emp_id;
const cols = new Set((await rows("SELECT name FROM pragma_table_info('ledger_rows')")).map((x) => x.name));
const put = async (rid, name) => { const v = { ledger_id: "lg245", rid, row_no: Number(rid.slice(1)), data_json: "{}", emp_id: await emp(name), emp_name: name, work_day: today, claim_no: "T-" + rid, gone: 0, first_at: Date.now(), last_at: Date.now(), updated_at: Date.now() }, ks = Object.keys(v).filter((x) => cols.has(x)); await sql(`INSERT INTO ledger_rows (${ks.join(",")}) VALUES (${ks.map(() => "?").join(",")})`, ...ks.map((x) => v[x])); };
await put("r1", "Bob Biller"); await put("r2", "Arun Agent");
const l = await BO("sqa.list", { month: today.slice(0, 7) }); ok("he sees the claims, his own marked", l.rows.length === 2 && l.rows.find((x) => x.rid === "r1").own === true, l.rows);
ok("his own claim is refused", !(await tryOp(() => BO("sqa.save", { items: [{ ledger_id: "lg245", rid: "r1" }], wrong: [] }))).ok);
r = await tryOp(() => BO("sqa.save", { items: [{ ledger_id: "lg245", rid: "r2" }], wrong: [{ key: "notes", note: "No note was written here" }], error_type: "Minor" })); ok("another's claim is audited", r.ok !== false, r);
const deck = await BO("sqa.deck", { month: today.slice(0, 7) }); ok("no PIP detail of others", deck.people.length > 0 && deck.people.every((p) => p.pip === null), deck.people);
ok("he cannot set a stage, or change the client", !(await tryOp(() => BO("qaa.setStage", { user_id: U("Arun Agent"), stage: "pip", desk: "submission", reason: "Because of this test" }))).ok && !(await tryOp(() => save({ submission: [] }, BO))).ok);
ok("not the Posting audit", !(await BO("pqa.me")).auditor);
await save({ submission: [] }); ok("taken off: the audit is gone", !(await BO("sqa.me")).auditor && !(await tryOp(() => BO("sqa.save", { items: [{ ledger_id: "lg245", rid: "r2" }], wrong: [] }))).ok);

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
process.exit(0);
