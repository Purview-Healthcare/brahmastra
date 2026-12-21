/* Suite 109 (owner, 14 Dec 2026, 2.142.0): the audit window has tabs: Audit, Claim details, Timeline, Patient's claims. The client's QA person reads the claim, its timeline and the patient's other claims, read only (never works them). Made-up data.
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
await TI("clients.saveQa", { client_id: sun.id, people: [U("Quinn Quality").id] });
const other = (await A("clients.list")).clients.find((c) => c.id !== sun.id && c.active);
const c1 = (await rows("SELECT id FROM claims WHERE client_id = ? LIMIT 1", sun.id))[0], c2 = other && (await rows("SELECT id FROM claims WHERE client_id = ? LIMIT 1", other.id))[0];

S("The QA person reads the claim of a client they audit, read only");
const g = await QU("claims.get", { id: c1.id });
ok("the claim's details (view only)", g.claim && g.claim.id === c1.id && g.view_only !== false, { view_only: g.view_only });
ok("its timeline", Array.isArray((await QU("claims.timeline", { id: c1.id })).items || (await QU("claims.timeline", { id: c1.id })).events || []));
ok("the patient's claims", Array.isArray((await QU("claims.byPatient", { id: c1.id })).rows));
ok("never another client's claims", !c2 || !(await tryOp(() => QU("claims.get", { id: c2.id }))).ok);
ok("they cannot work it (no entry saved)", !(await tryOp(() => QU("queue.complete", { id: c1.id, saag: { status: "Claim Paid", sub_status: "Already Posted", action: "Need to Post/Posting Correction", bucket: "Closed" }, comment: "test test test" }))).ok);
ok("nor add a note to it", !(await tryOp(() => QU("notes.add", { claim_id: c1.id, comment: "test note from QA" }))).ok);
await TI("clients.saveQa", { client_id: sun.id, people: [] });
ok("off the QA list: no more", !(await tryOp(() => QU("claims.get", { id: c1.id }))).ok);

S("The page");
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
ok("tabs: Audit, Claim details, Timeline, Patient's claims", /\[\["audit", "Audit"\], \["details", "Claim details"\], \["timeline", "Timeline"\], \["patient", "Patient's claims"\]\]/.test(src));
ok("the score stays on the right on every tab, the marks kept", /Your marks are kept while you look at the other tabs\./.test(src));
ok("Claim details, Timeline (the claim history) and the patient's claims", /function AuditClaimFacts\(/.test(src) && /<ClaimHistory claimId=\{ent\.claim_id\}/.test(src) && /function AuditPatientClaims\(/.test(src));
ok("server: auditors read only", /async function qaReads\(/.test(W) && /viewOnly: !see \|\| share \|\| qa/.test(W));
ok("version 2.142.0 or later", (/const VERSION = "2\.[2-9]\d\d\.\d+"/.test(W) || /const VERSION = "2\.(14[2-9]|1[5-9]\d)\.\d+"/.test(W)));
ok("the rules say it", /Claim details, Timeline and Patient's claims/.test(rules));

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
