/* Suite 211 (owner, 24 Dec 2026, 2.226.0 / page 2.259.0: "we'll need quality auditor for each scope"): the auditor of each scope on
   the client card, and Edit profile's RACI, Quality & Audit and Files steps. Made-up people only. */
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
const SA = await firstIn("Sam Sublead", "sam@purview-healthcare.com");
const sun = (await A("clients.list")).clients.find((c) => c.name === SUN);
await sql("UPDATE clients SET scope_json = ? WHERE id = ?", JSON.stringify(["ar", "posting", "submission", "rejection", "ev"]), sun.id);
const card = async (who = A) => (await who("clients.list")).clients.find((c) => c.id === sun.id);
const save = (auditors, who = TI) => who("clients.saveQa", { client_id: sun.id, auditors });
const refused = async (auditors, re, who = TI) => { const r = await tryOp(() => save(auditors, who)); return !r.ok && re.test(JSON.stringify(r)); };

S("An auditor for each scope");
ok("nobody is picked at the start, and Olga (another client) does not see the client", JSON.stringify((await card()).qa_auditors) === "{}" && !(await card(OL)));
await save({ posting: [U("Olga Other")], submission: [U("Tina Lead")], ev: [U("Eva Evlead")], ar: [U("Bob Biller")] });
let c = await card();
ok("saved scope by scope, with names; AR's are the client's QA people", c.qa_auditors.posting[0].name === "Olga Other" && c.qa_auditors.submission[0].name === "Tina Lead" && c.qa_auditors.ev[0].name === "Eva Evlead" && c.qa_people.map((p) => p.name).join() === "Bob Biller", [c.qa_auditors, c.qa_people]);
ok("the raw column is not sent", !("qa_auditors_json" in c));
const n1 = await rows("SELECT text FROM user_notices WHERE user_id = ?", U("Olga Other"));
ok("the auditor gets a line in the bell", n1.some((x) => /You are the auditor of Payment posting on Sunrise Eye Care/.test(x.text)), n1);
ok("in the change history", (await A("clients.history", { client_id: sun.id })).rows.some((r) => /Auditor · Payment posting: Olga Other/.test(r.detail || r.text || "")));
await save({ submission: [] }); c = await card();
ok("only the scope sent changes", !c.qa_auditors.submission.length && c.qa_auditors.posting.length === 1 && c.qa_people.length === 1, c.qa_auditors);
const before = n1.length; await save({ posting: [U("Olga Other")] });
ok("saving the same person again sends nothing", (await rows("SELECT text FROM user_notices WHERE user_id = ?", U("Olga Other"))).length === before);

S("Who cannot be picked");
await sql("UPDATE clients SET resp_team_json = ? WHERE id = ?", JSON.stringify({ posting: [U("Pia Poster"), U("Tina Lead")] }), sun.id);
ok("a person who does the scope's work", await refused({ posting: [U("Pia Poster")] }, /does the Payment posting work/) && await refused({ posting: [U("Tina Lead")] }, /does the Payment posting work/) && await refused({ ar: [U("Arun Agent")] }, /does the .* work/));
ok("a biller, for a desk scope but Submission (owner, 29 Dec 2026)", await refused({ rejection: [U("Bob Biller")] }, /cannot audit Rejections/i));
ok("an EV-only person, for another scope", await refused({ posting: [U("Eva Evlead")] }, /EV only/));
ok("someone unknown, or a wrong shape", await refused({ posting: ["nobody"] }, /not active/) && await refused("x", /list for each scope/) && await refused({ posting: "x" }, /list for each scope/));
c = await card(); ok("a refused save changes nothing", c.qa_auditors.posting.map((p) => p.name).join() === "Olga Other" && c.qa_people.length === 1);
ok("a biller, or an auditor who only reads the client, cannot save them", !(await tryOp(() => save({ posting: [] }, AR))).ok && !(await tryOp(() => save({ posting: [] }, OL))).ok);

S("What the auditor can do");
const oc = await card(OL);
ok("they see the client, view only", !!oc && oc.can_edit === false, oc && oc.can_edit);
ok("the page knows the scopes they audit", ((await OL("auth.me")).user.audit_scopes || []).join() === "posting" && !("audit_picks" in JSON.parse(JSON.stringify((await OL("auth.me")).user))));
ok("they audit Payment posting there", (await OL("pqa.me")).auditor === true);
ok("not Submission", !((await OL("sqa.me")).clients || []).some((x) => x.id === sun.id));
await save({ rejection: [U("Olga Other")] });
ok("a Rejections auditor works in the Submission audit", (((await OL("sqa.me")).clients) || []).some((x) => x.id === sun.id), await OL("sqa.me"));
await save({ posting: [U("Sam Sublead")], rejection: [] });
ok("a Submission team lead picked for Payment posting audits it", (await SA("pqa.me")).auditor === true);
ok("taken off: the client is gone from their list, and the audit too", !(await card(OL)) && !(await OL("pqa.me")).auditor);
await sql("UPDATE users SET active = 0 WHERE id = ?", U("Sam Sublead"));
ok("someone who left is no longer the auditor on the card", !(await card()).qa_auditors.posting.length);

S("The page and the rules");
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), css = fs.readFileSync(path.join(REPO, "index.html"), "utf8");
const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
ok("RACI is one step with All and four sub tabs", /<Step n="5" title="RACI"/.test(src) && /function ProfileRaci\(/.test(src) && /\[\["all", "All"\], \.\.\.tabs\]/.test(src) && /\.profile-sub/.test(css));
ok("then Quality & Audit, Files, Sharing, Emails; the three separate file steps are gone", /\[\["6", "Quality & Audit"\], \["7", "Files"\], \["8", "Sharing"\]/.test(src) && !/title="Ledgers & QA tracker"/.test(src));
ok("each file says what it is", /const FILES_MEAN = \{/.test(src) && /The EOBs, with the claim number in the file name/.test(src));
ok("a help topic, and the rules say it", /id: "scopeauditor"/.test(src) && /An auditor for each scope/.test(rules) && /RACI is one step/.test(rules));

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
process.exit(0);
