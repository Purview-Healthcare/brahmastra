/* Suite 219 (server 2.232.0 to 2.233.0, page 2.268.0 to 2.269.0; the 24 Dec 2026 bug test): a verifier can open the task their team lead gave, and an EV
   team lead is told about late EV claims only, never another desk's. Made-up people only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 900))); };
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
const F = (emp_id, name, department, reports_to, position = "Agent") => ({ emp_id, name, position, function: "Operations", department, also_in_departments: "", status: "Working", project: "Sunrise Eye Care", also_on_projects: "", reports_to, shift: "", location: "Pune", doj: "2024-01-05", email: name.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com" });
const FEED = [F("M1", "Mona Manager", "AR", "", "Manager"), F("T1", "Tina Lead", "AR", "Mona Manager", "Team Lead"), F("A1", "Arun Agent", "AR", "Tina Lead"),
  F("P0", "Paula Postlead", "Posting", "Mona Manager", "Team Lead"), F("E0", "Eva Evlead", "Eligibility Verification", "Mona Manager", "Team Lead"), F("E1", "Eli Verifier", "Eligibility Verification", "Eva Evlead"), F("E2", "Vera Verifier", "Eligibility Verification", "Eva Evlead")];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock: async (url) => (String(url).includes("brahmastra_roster") ? J({ ok: true, rows: FEED }) : /brahmastra_(floor|holidays)/.test(url) ? J({ ok: true, rows: [], holidays: [] }) : J({}, 404)) });
const { as, tryOp, sha, app } = rig;
const DB = rig.backend.env.DB, sql = (q, ...a) => DB.prepare(q).bind(...a).run(), rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const A = as((await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users, U = (n) => users.find((u) => u.name === n).id;
const firstIn = async (n) => { const u = users.find((x) => x.name === n); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw") }); return as((await as(null)("auth.login", { email: u.email, passHash: await sha("pw") })).token); };
const sun = (await A("clients.list")).clients.find((c) => /Sunrise/.test(c.name)).id;
for (const [dept, l, b] of [["ar", "Tina Lead", "Mona Manager"], ["posting", "Paula Postlead", "Mona Manager"], ["ev", "Eva Evlead", "Eli Verifier"]]) await A("clients.saveResponsibility", { client_id: sun, dept, mode: "person", lead: U(l), backup: U(b) });
const now = Date.now(), H = 3600e3, cs = await rows("SELECT id FROM claims WHERE client_id = ? AND id NOT IN (SELECT claim_id FROM handoffs) LIMIT 12", sun); let j = 0;
// for each desk: two past the TAT, one still in time
for (const [dept, who] of [["posting", "Paula Postlead"], ["submission", "Mona Manager"], ["rejection", "Mona Manager"], ["ev", "Eva Evlead"]]) for (const due of [-60, -30, 200])
  await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, saag_action, due_at, lead_id) VALUES (?,?,?,?,'pending',?,'Arun Agent','Test',?,?)", "h219" + ++j, cs[j - 1].id, sun, dept, now - 200 * H, now + due * H, U(who));
const [lead, ver, ver2, post] = [await firstIn("Eva Evlead"), await firstIn("Eli Verifier"), await firstIn("Vera Verifier"), await firstIn("Paula Postlead")], vid = U("Eli Verifier");

S("1. A verifier and their team lead's task");
{
  const people = (await lead("tasks.people", {})).people;
  ok("the EV team lead can pick the verifier", people.some((p) => p.id === vid), people);
  const t = await lead("tasks.create", { title: "Check 5 plans", scope: "Eligibility (EV)", tat: { kind: "hours", hours: 48 }, count: 5, people: [{ user_id: vid, share: 5 }] });
  const id = t.id || (t.task && t.task.id);
  const m = await tryOp(() => ver("tasks.mine", {}));
  ok("it is on the verifier's My tasks", m.ok && m.r.rows.some((r) => r.task_id === id), m);
  ok("and counted for the tab", (await ver("tasks.count")).any > 0);
  const g = await tryOp(() => ver("tasks.get", { id })); ok("it opens", g.ok, g);
  const row = m.ok && m.r.rows.find((r) => r.task_id === id);
  const u = await tryOp(() => ver("tasks.update", { person_id: row.person_id, done: 2, status: "in_progress", comment: "two done" })); ok("it can be updated", u.ok, u);
  for (const op of ["tasks.create", "tasks.list", "tasks.people", "tasks.remind", "tasks.hold", "tasks.edit"]) { const r = await tryOp(() => ver(op, { id, client_id: "" })); ok(op + " stays with team leads", !r.ok); }
  const other = await tryOp(() => ver2("tasks.get", { id })); ok("nobody else opens it", !other.ok);
  ok("the page gives the verifier the My tasks tab", /evOnlyUi\(me\) && me\.role !== "supervisor"\) return \[\["dentalev", "Eligibility Verification"\], MYPERF_NAV, \.\.\.mt/.test(src));
}
S("2. What an EV team lead is told is late");
{
  const n = await lead("notify.list", {}), tat = n.items.filter((i) => i.cat === "tat" || i.cat === "desks");
  ok("no Posting, Submission, Rejections or AR line", !tat.some((i) => !/:ev$/.test(i.key)), tat);
  ok("their late EV claims are there, and the red bar counts only them", n.past_tat === 2 && tat.length === 1 && tat[0].n === 2 && /Eligibility Verification claims past the TAT/.test(tat[0].text), [n.past_tat, tat]);
  await sql("INSERT INTO tat_holds (id, kind, ref_id, client_id, reason, until, at) VALUES ('x219','handoff','h21910',?,'Test','2099-01-01',1)", sun);
  ok("one on hold is not counted", (await lead("notify.list", {})).past_tat === 1);
  const p = await tryOp(() => lead("tat.preview", { kind: "desks" })); ok("no email about the other desks", !p.ok || !p.r.mail, p);
  const q = (await post("notify.list", {})).items.filter((i) => i.cat === "tat"); ok("a posting team lead still hears of posting only", q.length > 0 && q.every((i) => /:posting$/.test(i.key)), q);
  const a = (await A("notify.list", {})).items.filter((i) => i.cat === "tat"); ok("the admin still hears of the other desks", ["posting", "rejection"].every((d) => a.some((i) => i.key === `tat:${sun}:${d}`)), a);
}
S("3. Words");
{
  const w = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
  ok("productivity is not typed any more", !/typed by the team lead wins/.test(w));
  ok("no page says Submission has no audit", !/Submission has no audit/.test(src));
  ok("Eligibility Verification has its name on every list", /const DEPT_NAME = \{[^}]*ev: "Eligibility Verification"/.test(src));
}
S("4. The EV page opens on a client that has EV (2.233.0)");
{
  const adm = U("Vera Verifier");
  const ev = (await A("clients.save", { name: "Zed Dental", code: "ZED", profile: { scope: ["ev"], targets: { ev: 25 }, tat: {}, resp: { ev: { lead: adm } } } })).client.id;
  const noEv = (await A("clients.save", { name: "Aaa No Ev", code: "ANE", profile: { scope: ["ev"], targets: { ev: 25 }, tat: {}, resp: { ev: { lead: adm } } } })).client.id;
  await sql("UPDATE clients SET scope_json = '[\"ar\"]' WHERE id = ?", noEv); await sql("DELETE FROM ev_folders WHERE client_id = ?", noEv).catch(() => {});
  const m = await A("dentalev.meta", {}), first = m.clients[0];
  ok("the admin's first client by name has no EV, and the page opens on one that has", first.name === "Aaa No Ev" && m.client_id !== first.id && (await rows("SELECT scope_json FROM clients WHERE id = ?", m.client_id))[0].scope_json.includes("ev"), [first, m.client_id]);
  ok("a picked client still wins", (await A("dentalev.meta", { client_id: first.id })).client_id === first.id);
  ok("an EV team lead still opens on their own client", (await lead("dentalev.meta", {})).client_id === sun);
  await sql("UPDATE clients SET scope_json = '[\"ar\"]'"); ok("with no EV client anywhere, the first client as before", (await A("dentalev.meta", {})).client_id === first.id, ev);
  ok("the desk list keeps its buttons in view", /className="t desk-t"/.test(src) && /\.desk-t td:last-child\{position:sticky;right:0/.test(fs.readFileSync(path.join(REPO, "index.html"), "utf8")));
}
const failed = results.filter((r) => !r.pass);
if (failed.length) { console.log("\nFAILED:"); for (const f of failed) console.log(`  [${f.section}] ${f.name}`); }
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
