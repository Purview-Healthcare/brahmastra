/* Suite 155 (owner, 16 Dec 2026, 2.160.0): auditors can Return to biller too: the client's QA people (and its team leads who
   audit), with the same two notes, never to themselves; other billers and desk people cannot. Made-up people and claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care";
const feed = [
  P({ emp_id: "M1", name: "Mona Manager", position: "Manager", project: SUN, email: "mona@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, reports_to: "Mona Manager", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: SUN, reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "A2", name: "Bela Agent", project: SUN, reports_to: "Tina Lead", email: "bela@purview-healthcare.com" }),
  P({ emp_id: "Q1", name: "Quinn Quality", position: "Agent", department: "AR", project: "Other Practice", email: "quinn@purview-healthcare.com", doj: "2021-05-01" }),
  P({ emp_id: "D1", name: "Pia Poster", department: "Posting", project: SUN, reports_to: "Mona Manager", email: "pia@purview-healthcare.com" }),
];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const fetchMock = async (url) => { if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed }); return J({ ok: false, error: "not here" }, 404); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, tryOp, sha, app } = rig;
const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
const row1 = async (q, ...a) => (await rows(q, ...a))[0];
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const adminTok = (await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token, A = as(adminTok);
await A("roster.syncShastra");
const users = (await A("users.list")).users; const U = (n) => { const u = users.find((x) => x.name === n); if (!u) throw new Error("no user " + n); return u; };
const firstIn = async (name) => { const u = U(name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); return as((await login(u.email, "pw-" + u.email)).token); };
const sun = (await A("clients.list")).clients.find((c) => c.name === SUN);
await A("clients.saveResponsibility", { client_id: sun.id, dept: "posting", mode: "person", lead: U("Pia Poster").id, backup: null });
const QU = await firstIn("Quinn Quality"), AR = await firstIn("Arun Agent"), BE = await firstIn("Bela Agent"), TI = await firstIn("Tina Lead"), MO = await firstIn("Mona Manager"), PI = await firstIn("Pia Poster");
const claim = (id) => row1("SELECT * FROM claims WHERE id = ?", id);
const todayIso = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const give = async (name, n) => { const pool = (await A("claims.list", { client_id: sun.id, state: "open", page_size: 300 })).rows.filter((c) => !c.assigned_to).slice(0, n);
  await A("alloc.apply", { client_id: sun.id, assignments: pool.map((c) => ({ id: c.id, user_id: U(name).id })) }); return pool.map((c) => c.id); };
const err = async (p) => { try { await p; return ""; } catch (e) { return e.message || String(e); } };
const SAAG_CLOSE = { status: "Claim Paid", sub_status: "Paid to Provider", action: "No action needed", bucket: "Closed", effective: "Payment-Cash In Bank" };
const SAAG_FU = { status: "Claim In Process", sub_status: "In Process", action: "Need to allow some time", bucket: "Payer", effective: "Payer-In Process" };
const note = { source: "Portal", findings: "Made-up note: portal shows the claim" };

const ids = await give("Arun Agent", 3);
await TI("clients.saveQa", { client_id: sun.id, people: [U("Quinn Quality").id] });
const RS = { reason: "Wrong SAAG for a denied claim", todo: "Recheck the denial on the portal and save a new entry" };

S("Who can return from the audit side");
{
  const id = ids[0];
  await AR("queue.open", { id }); await AR("queue.complete", { id, saag: SAAG_CLOSE, note });
  ok("another biller (not an auditor) cannot", !!(await err(BE("qaa.returnToBiller", { id, user_id: U("Arun Agent").id, ...RS }))));
  ok("a Posting person cannot", !!(await err(PI("qaa.returnToBiller", { id, user_id: U("Arun Agent").id, ...RS }))));
  ok("the QA person needs both notes", /why you are returning/i.test(await err(QU("qaa.returnToBiller", { id, todo: RS.todo }))) && /what the biller must do/i.test(await err(QU("qaa.returnToBiller", { id, reason: RS.reason }))));
  ok("the QA person cannot return it to themselves", /yourself/.test(await err(QU("qaa.returnToBiller", { id, user_id: U("Quinn Quality").id, ...RS }))));
  const pp = (await QU("qaa.returnPeople", { id })).people.map((p) => p.name);
  ok("the QA person's biller list: the client's AR billers, not themselves", pp.includes("Arun Agent") && pp.includes("Bela Agent") && !pp.includes("Quinn Quality") && !pp.includes("Pia Poster"), pp);
  ok("a biller cannot read that list", !!(await err(BE("qaa.returnPeople", { id }))));
}

S("The QA person returns a closed claim to the biller who worked it");
{
  const id = ids[0];
  const r = await QU("qaa.returnToBiller", { id, ...RS, today: todayIso });
  const c = await claim(id);
  ok("back to Arun, opened again, first on the list", r.to === "Arun Agent" && c.state === "assigned" && c.first_up === 1 && c.assigned_to === U("Arun Agent").id, [r, c.state]);
  ok("Arun gets the notice", (await rows("SELECT text FROM user_notices WHERE user_id = ?", U("Arun Agent").id)).some((x) => /Quinn Quality returned claim/.test(x.text)));
  const ev = (await AR("claims.timeline", { id })).items.find((x) => x.kind === "returned_to_biller");
  ok("the timeline line says it came from the audit", ev && ev.who === "Quinn Quality" && ev.data.audit === true, ev);
  ok("the note is on top of the claim", (await AR("claims.get", { id })).claim.returned.by === "Quinn Quality");
  ok("the audit trail has it", !!(await row1("SELECT 1 AS x FROM audit_log WHERE action = 'qaa.returnToBiller'")));
  const r2 = await QU("qaa.returnToBiller", { id, user_id: U("Bela Agent").id, ...RS, today: todayIso });
  ok("again, to another biller (2nd return)", r2.n === 2 && r2.to === "Bela Agent", r2);
}

S("A team lead who audits still uses the team lead button; rules");
{
  const r = await TI("qaa.returnToBiller", { id: ids[1], user_id: U("Arun Agent").id, ...RS, today: todayIso });
  ok("the team lead can return from the audit window too", r.to === "Arun Agent", r);
  const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
  ok("the rules say auditors can", /client's\nauditors: its QA people/.test(rules));
}

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
