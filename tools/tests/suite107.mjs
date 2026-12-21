/* Suite 107 (owner, 14 Dec 2026, 2.140.0): the client card made short (status tiles, who works it, the rest folded) and Edit
   profile with every setting, Quality & Audit included: QA people, whether the client's team leads and SMEs audit too, the
   quality target. Made-up people only. */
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
const card = async () => (await A("clients.list")).clients.find((c) => c.id === sun.id);

S("Quality & Audit settings on the profile");
let c = await card();
ok("by default: team leads and SMEs audit too, target 98%", c.qa_leads === true && c.qa_smes === true && c.qa_target === 0.98, [c.qa_leads, c.qa_smes, c.qa_target]);
ok("the team lead audits by default", (await TI("qaa.me")).clients.some((x) => x.id === sun.id));
ok("a biller cannot change them", !(await tryOp(() => AR("clients.saveQa", { client_id: sun.id, leads: false }))).ok);
ok("a target out of 50-100% is refused", !(await tryOp(() => TI("clients.saveQa", { client_id: sun.id, target: 1.2 }))).ok && !(await tryOp(() => TI("clients.saveQa", { client_id: sun.id, target: 0.3 }))).ok);
await TI("clients.saveQa", { client_id: sun.id, people: [U("Quinn Quality").id], leads: false, smes: false, target: 0.97 });
c = await card();
ok("saved: QA people, leads and SMEs off, target 97%", c.qa_leads === false && c.qa_smes === false && c.qa_target === 0.97 && c.qa_people.map((p) => p.name).join() === "Quinn Quality", [c.qa_leads, c.qa_smes, c.qa_target, c.qa_people]);
ok("with team leads off, the team lead no longer audits this client", !(await TI("qaa.me")).clients.some((x) => x.id === sun.id));
ok("the QA person still does, with the client's target", (await QU("qaa.me")).clients.find((x) => x.id === sun.id).target === 0.97);
ok("the dashboard of one client uses its target as the pass mark", (await QU("qaa.dashboard", { client_id: sun.id })).pass === 0.97);
ok("in the change history", (await A("clients.history", { client_id: sun.id })).rows.some((r) => r.action === "client.qa" && /team leads audit no, SMEs audit no, quality target 97%/.test(r.detail || r.text || "")));
await TI("clients.saveQa", { client_id: sun.id, leads: true, smes: true, target: 0.98 });
ok("back on: the team lead audits again", (await TI("qaa.me")).clients.some((x) => x.id === sun.id));

S("The card and Edit profile (page)");
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), css = fs.readFileSync(path.join(REPO, "index.html"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
ok("status tiles: Profile, Quality, Ledgers, Day summary email, OneDrive", /function ClientTiles\(/.test(src) && ["\"Profile\"", "\"Quality (this month)\"", "\"Ledgers (this month)\"", "\"Day summary email\"", "\"OneDrive\""].every((x) => src.includes(x)));
ok("Who works it: one line a desk, Accountable, backups, Responsible, and Quality (Audit)", /function ClientWhoWorks\(/.test(src) && /<b>Quality \(Audit\)<\/b>/.test(src));
ok("the rest folded: People and desks, Files, Day summary email, EV folders, Locations", ["People and desks", "Files: OneDrive, ledgers, QA</b>", "Day summary email</b>", "EV folders</b>", "Locations</b>"].every((x) => src.includes(x)) && /details\.fold/.test(css));
ok("one Edit profile button first; history, start fresh and delete under ⋯", /className="btn sm primary" onClick=\{\(\) => setProf\(\{ client: c \}\)\}>Edit profile<\/button>/.test(src) && /details className="more-menu"/.test(src));
ok("Edit profile: steps on the left with ✓ / !, every setting (Quality & Audit, desks & RACI, billers & sharing, emails, EV, ledgers & QA tracker)", /function ProfileNav\(/.test(src) && ["\"Quality & Audit\"", "\"Who works each desk & RACI\"", "\"AR billers & sharing\"", "\"Emails\"", "\"EV folders\"", "\"Ledgers & QA tracker\""].every((x) => src.includes(x)));
ok("Quality & Audit step: QA people, also audit team leads / SMEs, target, billers' stage, QA tracker", /function ProfileQaStep\(/.test(src) && /the client's team leads<\/label>/.test(src) && /Quality target \(%\)/.test(src) && /set stage/.test(src));
ok("version 2.140.0 or later", (/const VERSION = "2\.[2-9]\d\d\.\d+"/.test(W) || /const VERSION = "2\.(14\d|1[5-9]\d)\.\d+"/.test(W)));
ok("the rules say it", /## The client card and Edit profile/.test(rules));

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
