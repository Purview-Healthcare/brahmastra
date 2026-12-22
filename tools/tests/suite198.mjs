/* Suite 198 (2.211.0 / page 2.232.0; owner, 22 Dec 2026: "assigned as a backup but did not receive the EV access in the work tab"): a
   client's EV supervisor and both EV backups have the Eligibility Verification page on their menu, whatever their department, and it
   opens on that client; taken off, or EV out of the client's scope, it goes. Made-up people only. */
import vm from "vm"; import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care";
const feed = [
  P({ emp_id: "M1", name: "Mona Manager", position: "Manager", project: SUN, email: "mona@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, reports_to: "Mona Manager", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "S1", name: "Sam Expert", position: "SME", project: SUN, reports_to: "Tina Lead", email: "sam@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: SUN, reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "A2", name: "Bela Agent", project: SUN, reports_to: "Tina Lead", email: "bela@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Pia Poster", department: "Posting", project: SUN, reports_to: "Mona Manager", email: "pia@purview-healthcare.com" }),
  P({ emp_id: "D2", name: "Pete Poster", department: "Posting", project: SUN, reports_to: "Mona Manager", email: "pete@purview-healthcare.com" }),
  P({ emp_id: "X1", name: "Asha Acting", position: "Acting SME", department: "Submission", project: "Other Clinic", reports_to: "Mona Manager", email: "asha@purview-healthcare.com" }),
  P({ emp_id: "X2", name: "Omar Acting", position: "Acting SME", project: "Other Clinic", reports_to: "Mona Manager", email: "omar@purview-healthcare.com" }),
  P({ emp_id: "X3", name: "Sue Submitter", department: "Submission", project: "Other Clinic", reports_to: "Mona Manager", email: "sue@purview-healthcare.com" }),
  P({ emp_id: "D3", name: "Polly Poster", department: "Posting", project: SUN, reports_to: "Mona Manager", email: "polly@purview-healthcare.com" }),
];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const fetchMock = async (url) => { if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed }); return J({ ok: false, error: "not here" }, 404); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, tryOp, sha, app } = rig; const T = (fn) => tryOp(fn);
const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
const row1 = async (q, ...a) => (await rows(q, ...a))[0];
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users; const U = (n) => { const u = users.find((x) => x.name === n); if (!u) throw new Error("no user " + n); return u; };
const firstIn = async (name) => { const u = U(name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); return as((await login(u.email, "pw-" + u.email)).token); };
const sun = (await A("clients.list")).clients.find((c) => c.name === SUN);
const TI = await firstIn("Tina Lead"), PI = await firstIn("Pia Poster"), AR = await firstIn("Arun Agent"), AS = await firstIn("Asha Acting"), OM = await firstIn("Omar Acting"), SU = await firstIn("Sue Submitter");
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8"), readme = readmeAll();


const navFor = vm.runInContext("navFor", app);
const menu = async (X) => { const me = (await X("auth.me")).user, ho = await X("handoffs.count"), nav = navFor(me, ho, null, null, null);
  return { ev: nav.flatMap((x) => (Array.isArray(x) ? [x] : x.items)).filter(([k]) => k === "dentalev").length, work: nav.some((x) => !Array.isArray(x) && x.g === "Work" && x.items.some(([k]) => k === "dentalev")), sup: ho.ev_sup }; };
const setEv = (lead, b1, b2, scope = '["ar","ev"]') => sql("UPDATE clients SET scope_json = ?, ev_mode = 'person', ev_lead = ?, ev_backup = ?, ev_backup2 = ? WHERE id = ?", scope, lead && U(lead).id, b1 && U(b1).id, b2 && U(b2).id, sun.id);

S("1. Nobody is set on EV yet");
for (const [n, X] of [["AR team lead", TI], ["Submission SME", AS], ["AR SME", OM], ["Submission person", SU], ["poster", PI], ["biller", AR]]) { const m = await menu(X); ok(n + ": no EV on the menu", !m.ev && m.sup === false, m); }

S("2. The EV supervisor and the backups get it, once each");
await setEv("Tina Lead", "Asha Acting", "Omar Acting");
for (const [n, X] of [["the supervisor (AR team lead)", TI], ["backup 1 (Submission SME)", AS], ["backup 2 (AR SME)", OM]]) {
  const m = await menu(X); ok(n + ": Work > Eligibility Verification", m.ev === 1 && m.work, m);
  const d = await T(() => X("dentalev.meta", {})); ok(n + ": the page opens on that client", d.ok && d.r.client_id === sun.id && d.r.can_edit, d);
  const u = await T(() => X("evappt.meta", { client_id: sun.id })); ok(n + ": Upload appointments", u.ok && u.r.can, u);
  ok(n + ": the month loads", (await T(() => X("dentalev.summary", { client_id: sun.id }))).ok);
}
{ const m = await menu(AS); await sql("UPDATE clients SET ar_mode = 'person', ar_lead = ?, ar_backup = ? WHERE id = ?", U("Tina Lead").id, U("Asha Acting").id, sun.id);
  const m2 = await menu(AS); ok("an AR backup as well (the owner's case): still there, once", m.ev === 1 && m2.ev === 1 && m2.work, m2); }

S("3. A biller, a poster or a Submission person set as EV backup has the lead's access too");
await setEv("Tina Lead", "Arun Agent", "Pia Poster");
for (const [n, X] of [["biller", AR], ["poster", PI]]) {
  const m = await menu(X); ok(n + ": on the menu once", m.ev === 1, m);
  const s = await T(() => X("dentalev.setTarget", { client_id: sun.id, verifier: "Some One", target: 12, why: "training" })); ok(n + ": sets a target", s.ok, s);
}
await setEv("Tina Lead", "Sue Submitter", null);
{ const m = await menu(SU), d = await T(() => SU("dentalev.meta", {})); ok("Submission person: menu and page", m.ev === 1 && d.ok && d.r.client_id === sun.id, { m, d }); }

S("3b. Consulted on the client's RACI (the owner's second case: a manager over the client)");
const MO = await firstIn("Mona Manager");
await setEv("Tina Lead", "Asha Acting", null);
{ const m = await menu(MO), d = await T(() => MO("dentalev.meta", {})), u = await T(() => MO("evappt.meta", { client_id: sun.id }));
  ok("no RACI saved: the project's manager has the page and the upload", m.ev === 1 && m.work && d.ok && d.r.client_id === sun.id && u.ok && u.r.can, { m, d, u }); }
const raci = (c, i = []) => sql("INSERT INTO raci (client_id, a_json, r_json, c_json, i_json) VALUES (?,'[]','[]',?,?) ON CONFLICT(client_id) DO UPDATE SET c_json = excluded.c_json, i_json = excluded.i_json", sun.id, JSON.stringify(c.map((n) => ({ id: U(n).id }))), JSON.stringify(i.map((n) => ({ id: U(n).id }))));
await raci(["Mona Manager"]); ok("saved as Consulted: yes", (await T(() => MO("evappt.meta", { client_id: sun.id }))).r.can === true);
await raci([], ["Mona Manager"]); { const m = await menu(MO), u = await T(() => MO("evappt.meta", { client_id: sun.id })), c = await T(() => MO("evappt.check", { client_id: sun.id, file: "x", rows: [{}] })); ok("only Informed: no", !m.ev && !u.r.can && !c.ok && /Consulted/.test(c.e), { m, u, c }); }
await raci(["Arun Agent"]); ok("a biller saved as Consulted: no", !(await menu(AR)).ev);
await raci(["Omar Acting"]); ok("Consulted but not on the client: no", !(await menu(OM)).ev);
await raci([]); await setEv("Tina Lead", "Sue Submitter", null);

S("4. Taken off, it goes");
for (const [n, X] of [["biller", AR], ["poster", PI], ["Submission SME", AS]]) { const m = await menu(X); ok(n + ": off the menu again", !m.ev, m); }
{ const s = await T(() => AR("dentalev.setTarget", { client_id: sun.id, verifier: "Some One", target: 13, why: "x" })); ok("and cannot set a target", !s.ok, s); }
await setEv("Tina Lead", "Asha Acting", null, '["ar"]');
{ const m = await menu(AS); ok("EV not in the client's scope: not on the menu", !m.ev, m); }
ok("the rules say so", /EV supervisor and both EV backups have the Eligibility/.test(readme));

const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
