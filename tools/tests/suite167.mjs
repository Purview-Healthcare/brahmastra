/* Suite 167 (owner, 17 Dec 2026, 2.180.0): everyone on a client's RACI but R audits it. Accountable (each desk's team lead and
   backups, and who is saved as A), Consulted and Informed get the Audit tab on that client, even from outside its project.
   Responsible only (the billers) do not. QA people stay as they were. Nobody audits their own work. Made-up people only. */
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
  P({ emp_id: "R1", name: "Ravi Remote", position: "Team Lead", project: "Other Practice", email: "ravi@purview-healthcare.com" }),
  P({ emp_id: "Q1", name: "Quinn Other", position: "Agent", project: "Other Practice", reports_to: "Ravi Remote", email: "quinn@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Pia Poster", position: "Team Lead", department: "Posting", project: SUN, reports_to: "Mona Manager", email: "pia@purview-healthcare.com" }),
];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const fetchMock = async (url) => { if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed }); return J({ ok: false, error: "not here" }, 404); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, sha, app } = rig;
const DB = rig.backend.env.DB;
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
const AR = await firstIn("Arun Agent"), TI = await firstIn("Tina Lead"), RA = await firstIn("Ravi Remote"), QO = await firstIn("Quinn Other"), PI = await firstIn("Pia Poster");
const err = async (p) => { try { await p; return ""; } catch (e) { return e.message || String(e); } };
const audits = async (T) => (await T("qaa.me")).clients.some((c) => c.id === sun.id);
const SAAG_FU = { status: "Claim In Process", sub_status: "In Process", action: "Need to allow some time", bucket: "Payer", effective: "Payer-In Process" };
const pool = (await A("claims.list", { client_id: sun.id, state: "open", page_size: 300 })).rows.filter((c) => !c.assigned_to).slice(0, 2);
await A("alloc.apply", { client_id: sun.id, assignments: pool.map((c) => ({ id: c.id, user_id: U("Arun Agent").id })) });
await AR("queue.open", { id: pool[0].id }); await AR("queue.complete", { id: pool[0].id, saag: SAAG_FU, note: { source: "Portal", findings: "Made-up note: in process" }, followup_days: 7 });
const nid = (await row1("SELECT id FROM notes WHERE claim_id = ? AND kind = 'work' ORDER BY created_at DESC LIMIT 1", pool[0].id)).id;

S("Before the RACI names them");
ok("Ravi (team lead of another project) does not audit Sunrise", !(await audits(RA)));
ok("Quinn (biller elsewhere) does not audit Sunrise", !(await audits(QO)));
ok("Arun (Responsible, the biller) does not audit", !(await audits(AR)));
ok("Tina (team lead in scope) audits as before", await audits(TI));

S("A desk team lead audits their own desk, not AR (owner, 18 Dec 2026)");
const pqaMe = async (T) => await T("pqa.me");
ok("Pia, the Posting team lead on the profile, does not get AR's audit", !(await audits(PI)));
ok("auth.me: no AR audit for her", (await PI("auth.me")).user.qa_auditor === false);
{ const m = await pqaMe(PI); ok("she is the Posting audit's auditor of Sunrise", m.auditor === true && m.clients.some((c) => c.id === sun.id), m); }
ok("Arun (an AR biller) is no posting auditor", !(await pqaMe(AR)).auditor);

S("A desk person saved on the RACI tab, or picked as QA person, audits AR from the audit window");
await TI("raci.save", { client_id: sun.id, r: [U("Arun Agent").id], a: [U("Tina Lead").id], c: [U("Pia Poster").id], i: [] });
ok("Pia saved as Consulted audits Sunrise AR", await audits(PI));
ok("auth.me tells the page (AR audit under Work)", (await PI("auth.me")).user.qa_auditor === true);
ok("Pia sees Arun's worked claim in Audit › Claims", ((await PI("qaa.claims", { client_id: sun.id })).rows || []).some((r) => r.note_id === nid || r.claim_id === pool[0].id));
ok("Pia opens it read only from the audit window", !(await err(PI("claims.get", { id: pool[0].id, audit: 1 }))), await err(PI("claims.get", { id: pool[0].id, audit: 1 })));
ok("its timeline too", !(await err(PI("claims.timeline", { id: pool[0].id, audit: 1 }))));
ok("Pia cannot work it", !!(await err(PI("queue.open", { id: pool[0].id }))));

S("Consulted and Informed, even outside the project");
await TI("raci.save", { client_id: sun.id, r: [U("Arun Agent").id, U("Quinn Other").id], a: [U("Tina Lead").id], c: [U("Ravi Remote").id], i: [] });
ok("Ravi, Consulted, now audits Sunrise", await audits(RA));
ok("Quinn, only Responsible, still does not", !(await audits(QO)));
ok("Ravi's Audit › Claims with the client picked works (no out of scope)", !(await err(RA("qaa.claims", { client_id: sun.id }))), await err(RA("qaa.claims", { client_id: sun.id })));
ok("Ravi audits Arun's claim", !(await err(RA("qaa.save", { note_id: nid, errors: [], qa_note: "Made-up: all fine", submit: true }))), await err(RA("qaa.save", { note_id: nid, errors: [], qa_note: "Made-up: all fine", submit: true })));
const a = await row1("SELECT * FROM qa_audits WHERE note_id = ?", nid);
ok("the audit is saved with Ravi as auditor", a && a.auditor_id === U("Ravi Remote").id && a.state === "submitted", a);
ok("Ravi reads the patient's other claims from the audit window", !(await err(RA("claims.byPatient", { id: pool[0].id, audit: 1 }))), await err(RA("claims.byPatient", { id: pool[0].id, audit: 1 })));
ok("Ravi still cannot work Sunrise claims (audit only)", !!(await err(RA("queue.open", { id: pool[1].id }))));
await TI("raci.save", { client_id: sun.id, r: [U("Arun Agent").id], a: [U("Tina Lead").id], c: [], i: [U("Quinn Other").id] });
ok("Quinn, Informed, audits Sunrise", await audits(QO));
ok("Ravi, taken off the RACI, no longer does", !(await audits(RA)));
ok("and Ravi's Sunrise calls are out of scope again", !!(await err(RA("qaa.claims", { client_id: sun.id }))));

S("A biller the supervisor picks as QA person audits (owner, 17 Dec 2026)");
{
  const BE = await firstIn("Bela Agent");
  ok("Bela (a biller, R on Sunrise) does not audit before", !(await audits(BE)));
  await TI("clients.saveQa", { client_id: sun.id, people: [U("Bela Agent").id] });
  ok("picked as QA person, Bela audits Sunrise", await audits(BE));
  ok("her Audit tab shows the auditor screens", (await BE("qaa.me")).auditor === true);
  await AR("queue.open", { id: pool[1].id }); await AR("queue.complete", { id: pool[1].id, saag: SAAG_FU, note: { source: "Portal", findings: "Made-up note: still in process" }, followup_days: 7 });
  const nid2 = (await row1("SELECT id FROM notes WHERE claim_id = ? AND kind = 'work' ORDER BY created_at DESC LIMIT 1", pool[1].id)).id;
  ok("Bela opens Arun's claim read only to audit it", !(await err(BE("claims.get", { id: pool[1].id, audit: 1 }))));
  ok("Bela submits the audit", !(await err(BE("qaa.save", { note_id: nid2, errors: [], qa_note: "Made-up: all fine", submit: true }))), await err(BE("qaa.save", { note_id: nid2, errors: [], qa_note: "Made-up: all fine", submit: true })));
  ok("saved with Bela as auditor", (await row1("SELECT auditor_id FROM qa_audits WHERE note_id = ?", nid2)).auditor_id === U("Bela Agent").id);
  ok("Bela cannot work Arun's claim", !!(await err(BE("queue.open", { id: pool[1].id }))));
}

S("Every Payment posting team lead audits posting on their clients, named on the profile or not (owner, 18 Dec 2026)");
{
  // Pia is a Payment posting team lead in Sunrise's project; take her off the profile and the RACI: she still audits posting
  await A("clients.saveResponsibility", { client_id: sun.id, dept: "posting", mode: "person", lead: U("Mona Manager").id, backup: null });
  await TI("raci.save", { client_id: sun.id, r: [U("Arun Agent").id], a: [U("Tina Lead").id], c: [], i: [] });
  const me = (await PI("auth.me")).user;
  ok("Pia is a desk team lead (supervisor on Posting)", me.role === "supervisor", me.role);
  const m = await pqaMe(PI);
  ok("not on the profile, she still audits Sunrise's posting", m.auditor === true && m.clients.some((c) => c.id === sun.id), m);
  ok("and not AR", !(await audits(PI)) && me.qa_auditor === false);
  ok("her Posting audit opens (Where it stands)", !(await err(PI("pqa.deck", { kind: "posting" }))), await err(PI("pqa.deck", { kind: "posting" })));
  ok("and Check-wise", !(await err(PI("pqa.checks", {}))), await err(PI("pqa.checks", {})));
  const page = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
  ok("a Payment posting team lead's Audit tab opens the Posting audit, not AR's", /\["ar", kind === "ar" \|\| !!me\.qa_auditor\]/.test(page) && /\["posting", !!me\.is_admin \|\| own\("posting"\)/.test(page));
}

S("Nobody audits their own work; Responsible stays out");
await TI("raci.save", { client_id: sun.id, r: [U("Arun Agent").id], a: [U("Tina Lead").id, U("Arun Agent").id], c: [], i: [] });
ok("a biller saved as A too audits (A wins over R)", await audits(AR));
ok("but not their own entry", !!(await err(AR("qaa.save", { note_id: nid, errors: [], qa_note: "Made-up", submit: true }))));
const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
ok("the rules say it", /everyone on the client's RACI but R/i.test(rules));

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
