/* Suite 113 (owner, 14 Dec 2026, 2.147.0 / page 2.161.0): assign on upload. An inventory column Assign To (Emp ID or name) gives
   each claim to that biller with the usual checks; one who cannot take it today keeps it waiting (not in the pool for anyone
   else; the 5 PM run gives it when they have room). Claims near TFL (under 10 days) that wait, or sit unworked with a biller who
   is not in on the next working day, go to the team lead: Needs attention › Named biller can't take it, a pop-up and an evening
   bell line, each with a suggested biller. The not-logged-in pop-up says their claims near TFL. Made-up people and claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const part = async (name, fn) => { S(name); try { await fn(); } catch (e) { ok(name.split(":")[0] + ": the section ran to its end", false, String((e && e.stack) || e).slice(0, 700)); } finally { setNow(BASE_NOW); } };
// each section goes back to the test's own clock (Tue 15 Dec 2026, 10:00 IST), never the real one: with the real clock the
// checks only passed while the real date in India was 15 Dec (found 16 Dec 2026)
let BASE_NOW = null;
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care", LAKE = "Lakeview Dental Group";
const feed = [
  P({ emp_id: "M1", name: "Mona Manager", position: "Manager", project: SUN, also_on_projects: LAKE, email: "mona@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, reports_to: "Mona Manager", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "T2", name: "Lara Lead", position: "Team Lead", project: LAKE, reports_to: "Mona Manager", email: "lara@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: SUN, reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "A2", name: "Bela Agent", project: SUN, reports_to: "Tina Lead", email: "bela@purview-healthcare.com" }),
  P({ emp_id: "A4", name: "Dev Agent", project: SUN, reports_to: "Tina Lead", email: "dev@purview-healthcare.com" }),
  P({ emp_id: "A3", name: "Cyra Agent", project: LAKE, reports_to: "Lara Lead", email: "cyra@purview-healthcare.com" }),
  P({ emp_id: "A5", name: "Eli Agent", project: LAKE, reports_to: "Lara Lead", email: "eli@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Pia Poster", department: "Posting", project: SUN, reports_to: "Pat Postlead", email: "pia@purview-healthcare.com" }),
  P({ emp_id: "D2", name: "Otto Poster", department: "Posting", project: SUN, reports_to: "Pat Postlead", email: "otto@purview-healthcare.com" }),
  P({ emp_id: "D3", name: "Pat Postlead", position: "Team Lead", department: "Posting", project: SUN, reports_to: "Mona Manager", email: "pat@purview-healthcare.com" }),
  P({ emp_id: "D4", name: "Quin Submit", department: "Submission", project: SUN, reports_to: "Mona Manager", email: "quin@purview-healthcare.com" }),
  P({ emp_id: "D5", name: "Rex Reject", department: "Submission", project: SUN, reports_to: "Mona Manager", email: "rex@purview-healthcare.com" }),
  P({ emp_id: "D6", name: "Lex Lakepost", department: "Posting", project: LAKE, reports_to: "Mona Manager", email: "lex@purview-healthcare.com" }),
  P({ emp_id: "D7", name: "Sam Submitlake", department: "Submission", project: LAKE, reports_to: "Mona Manager", email: "sam@purview-healthcare.com" }),
];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const HOLS = [];
const fetchMock = async (url, init) => {
  if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed });
  if (url.includes("brahmastra_holidays")) return J({ ok: true, today: "2026-11-08", holidays: HOLS.map((d) => ({ date: d, name: "Holiday " + d })) });
  if (url.includes("brahmastra_wfm") || url.includes("brahmastra_live") || url.includes("brahmastra_floor")) return J({ ok: false, error: "not here" }, 404);
  return new Response("nope", { status: 500 });
};
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, tryOp, sha } = rig;
// the page sends "today" with an upload: it must be the test's date, not the real one
rig.shareClock(); const T = (fn) => tryOp(fn);
const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
const row1 = async (q, ...a) => (await rows(q, ...a))[0];
await rig.app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users; const U = (n) => { const u = users.find((x) => x.name === n); if (!u) throw new Error("no user " + n); return u; };
await sql("UPDATE sessions SET expires_at = expires_at + ?", 400 * 86400000);
const firstIn = async (name) => { const u = U(name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); const tok = (await login(u.email, "pw-" + u.email)).token;
  await sql("UPDATE sessions SET expires_at = expires_at + ? WHERE token = ?", 400 * 86400000, await sha("session:" + tok)); return as(tok); };
const clients = (await A("clients.list")).clients; const sun = clients.find((c) => /Sunrise/.test(c.name)), lake = clients.find((c) => /Lakeview/.test(c.name));
// the clock: IST wall time; every read ticks 1 ms so two steps never share a millisecond (as on a real server)
const IST = (y, mo, d, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h, mi) - 330 * 60000;
const real = Date.now; let tick = 0;
const setNow = (ms) => { if (ms == null) { Date.now = real; return; } tick = ms; Date.now = () => tick++; };
const nowIso = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const call = (Pf, op, p = {}) => Pf(op, { today: nowIso(), ...p });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const [dept, lead, backup] of [["posting", "Pia Poster", "Otto Poster"], ["submission", "Quin Submit", null], ["rejection", "Rex Reject", null]]) {
  const r = await T(() => A("clients.saveResponsibility", { client_id: sun.id, dept, mode: "person", lead: U(lead).id, backup: backup ? U(backup).id : null })); if (!r.ok) console.log("responsibility", dept, r.e);
}
const AR = await firstIn("Arun Agent"), BE = await firstIn("Bela Agent"), CY = await firstIn("Cyra Agent"), TI = await firstIn("Tina Lead");
const app = rig.app;
const DEV = await firstIn("Dev Agent");
// a working day: Tuesday 15 Dec 2026, 10:00 IST (the next working day is Wednesday 16 Dec)
BASE_NOW = IST(2026, 12, 15, 10, 0); setNow(BASE_NOW);
const TODAY = "2026-12-15", NEXT = "2026-12-16";
await TI("clients.saveTeam", { client_id: sun.id, team: [U("Arun Agent").id, U("Bela Agent").id, U("Dev Agent").id] });
// TFL: TestPayer TFL 95 days. A date of service 90 days ago leaves 5 days; 30 days ago leaves 65.
await sql("INSERT OR REPLACE INTO payer_limits (client_id, payer_key, payer, tfl_days, source, updated_at) VALUES (?, 'testpayer', 'TestPayer', 95, 'test', ?)", sun.id, Date.now());
const dosAgo = (n) => { const d = new Date(Date.UTC(2026, 11, 15) - n * 86400000); return `${String(d.getUTCMonth() + 1).padStart(2, "0")}/${String(d.getUTCDate()).padStart(2, "0")}/${d.getUTCFullYear()}`; };
const H = (no, who, ago = 30) => ({ "Claim ID": no, "Patient Name": "Testpatient, " + no, "Payer": "TestPayer", "DOS": dosAgo(ago), "Balance": 100, "Assign To Emp ID": who });
const fileRows = [H("AT-1", "A1"), H("AT-2", "a1 "), H("AT-3", "A2", 90), H("AT-4", "A2"), H("AT-5", "Dev Agent"), H("AT-6", "Z999"), H("AT-7", ""), H("AT-8", "A3")];
const by = async (no) => row1("SELECT * FROM claims WHERE client_id = ? AND claim_no = ?", sun.id, no);

await part("The column", async () => {
  const t = app.tableFromObjects(fileRows), m = app.autoMap(t.headers);
  ok("Assign To Emp ID is found by itself", m.assign_to === "Assign To Emp ID", m);
  const t2 = app.tableFromObjects([{ "Claim ID": "X-1", "Patient Name": "Testpatient, X", "DOS": "10/01/2026", "Balance": 5, "Emp ID": "A1" }]);
  ok("a plain Emp ID column is not taken by itself (it is often who worked it)", !app.autoMap(t2.headers).assign_to, app.autoMap(t2.headers));
  const b = app.buildClaims({ rows: t.rows, mapping: m, kind: "fresh", today: TODAY });
  ok("each claim carries what the file says, and the summary counts them", b.claims.find((c) => c.claim_no === "AT-1").assign_to === "A1" && b.summary.named === 7, b.summary.named);
});

let up;
await part("Upload: given to the named biller, with the usual checks", async () => {
  await TI("team.setOut", { user_id: U("Bela Agent").id, out: true, reason: "Made-up leave", today: TODAY });
  const t = app.tableFromObjects(fileRows), m = app.autoMap(t.headers), b = app.buildClaims({ rows: t.rows, mapping: m, kind: "fresh", today: TODAY });
  await TI("clients.list", {});
  up = await app.uploadClaims({ client_id: sun.id, location_id: null, kind: "fresh", file_name: "named.csv", claims: b.claims, summary: { ...b.summary, mapping: m }, rows_read: t.rows.length });
  const g = (raw) => (up.named || []).find((x) => empKeyT(x.raw) === empKeyT(raw)) || {};
  ok("the result lists each name", Array.isArray(up.named) && up.named.length >= 4, up.named);
  const a1 = await by("AT-1"), a2 = await by("AT-2");
  ok("A1 (any case, spaces) is Arun: both on his list", a1.assigned_to === U("Arun Agent").id && a2.assigned_to === U("Arun Agent").id && a1.state === "assigned", [a1.state, a1.assigned_to]);
  ok("a name works too: Dev Agent", (await by("AT-5")).assigned_to === U("Dev Agent").id);
  const b3 = await by("AT-3");
  ok("Bela is Out today: her claims wait for her (open, not given), with why", b3.state === "open" && !b3.assigned_to && b3.named_to === U("Bela Agent").id && b3.named_why === "Out today", [b3.state, b3.named_why]);
  ok("an unknown Emp ID waits too, with why", (await by("AT-6")).named_why === "unknown Emp ID or name");
  ok("someone not on this client's team (A3, another client) waits, with why", (await by("AT-8")).named_why === "not on this client's team");
  ok("an empty cell: the usual flow (the pool)", (await by("AT-7")).named_raw === "" && (await by("AT-7")).state === "open");
  const el = (await TI("claims.eligible", { client_id: sun.id, today: TODAY })).claims.map((c) => c.claim_no);
  ok("waiting named claims are not in the pool for anyone else; the unnamed one is", !el.includes("AT-3") && !el.includes("AT-6") && el.includes("AT-7"), el.filter((x) => /^AT-/.test(x)));
  ok("Arun is told in the bell (count only)", (await rows("SELECT text FROM user_notices WHERE user_id = ?", U("Arun Agent").id)).some((x) => /2 claims of Sunrise Eye Care named for you/.test(x.text)));
});
const empKeyT = (v) => String(v || "").trim().toLowerCase();

await part("Needs attention › Named biller can't take it", async () => {
  const l = await TI("attention.tflNamed", {});
  const r3 = l.rows.find((r) => r.claim_no === "AT-3");
  ok("Bela's claim with TFL in 5 days is listed (why: Out today), the 65-day one is not", r3 && r3.tfl_in === 5 && /Out today/.test(r3.why) && !l.rows.some((r) => r.claim_no === "AT-4"), l.rows.map((r) => [r.claim_no, r.tfl_in, r.why]));
  ok("a suggestion: someone in today with room, not Bela", r3 && r3.suggest && r3.suggest.id !== U("Bela Agent").id, r3 && r3.suggest);
  ok("the count on Needs attention", (await TI("attention.count", {})).tfl_named >= 1);
  const bil = await T(() => AR("attention.tflGive", { items: [{ id: r3.id, user_id: U("Arun Agent").id }] }));
  ok("a biller cannot give them", !bil.ok, bil);
  const g = await TI("attention.tflGive", { items: [{ id: r3.id, user_id: r3.suggest.id }], today: TODAY });
  const c3 = await by("AT-3");
  ok("given: on the suggested biller's list, first", g.given === 1 && c3.assigned_to === r3.suggest.id && c3.state === "assigned" && c3.first_up === 1, [g, c3.state]);
  ok("it leaves the list", !(await TI("attention.tflNamed", {})).rows.some((r) => r.claim_no === "AT-3"));
  ok("the biller is told with the claim number", (await rows("SELECT text FROM user_notices WHERE user_id = ?", r3.suggest.id)).some((x) => /near TFL, first on your list: AT-3/.test(x.text)));
});

await part("Not in on the next working day: an unworked named claim near TFL is listed", async () => {
  await sql("UPDATE claims SET dos = ? WHERE id = ?", "2026-09-16", (await by("AT-1")).id);   // TFL in 5 days, on Arun's list
  ok("Arun in tomorrow: not listed", !(await TI("attention.tflNamed", {})).rows.some((r) => r.claim_no === "AT-1"));
  await sql("INSERT OR REPLACE INTO floor_days (user_id, day, status) VALUES (?, ?, 'approved_leave')", U("Arun Agent").id, NEXT);
  const r = (await TI("attention.tflNamed", {})).rows.find((x) => x.claim_no === "AT-1");
  ok("on leave tomorrow (Shastra): listed, why says so", r && /not in on 2026-12-16/.test(r.why), r);
  ok("the suggestion is not Arun", r && r.suggest && r.suggest.id !== U("Arun Agent").id, r && r.suggest);
});

await part("5 PM: a waiting named claim goes to its biller when they have room", async () => {
  await TI("team.setOut", { user_id: U("Bela Agent").id, out: false, today: TODAY });
  const before = await by("AT-4");
  ok("AT-4 waits for Bela", before.state === "open" && before.named_raw === "A2");
  await sql("UPDATE settings SET value_json = '\"\"' WHERE key LIKE 'auto_alloc%'").catch(() => {});
  const ps = []; setNow(IST(2026, 12, 15, 17, 5));
  // the run goes client by client within a budget: run it until Sunrise is done (as the 17:10 and 17:20 runs do)
  for (let k = 0; k < 6 && !(await row1("SELECT 1 AS x FROM auto_alloc_runs WHERE client_id = ? AND state = 'done'", sun.id)); k++) {
    await rig.worker.default.scheduled({ cron: "30,40,50 11 * * MON-FRI" }, rig.backend.env, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); }
  const after = await by("AT-4");
  ok("at 5 PM it is on Bela's list", after.assigned_to === U("Bela Agent").id && after.state === "assigned" && after.named_raw === "", [after.state, after.assigned_to, after.named_raw]);
  setNow(IST(2026, 12, 15, 10, 40));
});

await part("The evening bell (from 18:00 IST, once a day)", async () => {
  const runJob = async () => { const ps = []; await rig.worker.default.scheduled({ cron: "17 * * * *" }, rig.backend.env, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); };
  setNow(IST(2026, 12, 15, 17, 10)); await runJob();
  const line = async () => (await rows("SELECT text FROM user_notices WHERE user_id = ? AND text LIKE '%near TFL (under 10 days) need a new biller%'", U("Tina Lead").id));
  ok("not before 18:00", (await line()).length === 0);
  setNow(IST(2026, 12, 15, 18, 20)); await runJob();
  const l1 = await line();
  ok("at 18:20 the team lead gets one line with the counts (no patient)", l1.length === 1 && /1 claim of Sunrise Eye Care near TFL/.test(l1[0].text) && /not in tomorrow/.test(l1[0].text) && !/Testpatient/.test(l1[0].text), l1);
  setNow(IST(2026, 12, 15, 19, 20)); await runJob();
  ok("once a day", (await line()).length === 1);
  setNow(IST(2026, 12, 15, 10, 30));
});

await part("The not-logged-in pop-up names their claims near TFL", async () => {
  const p = await TI("team.sharePlan", { user_id: U("Arun Agent").id, today: TODAY });
  ok("sharePlan counts Arun's claims near TFL", p.tfl_soon >= 1 && p.tfl_days === 10, p);
});

S("The page and the rules");
{
  const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
  const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
  ok("the upload result shows each name", /function NamedResult/.test(src) && /<NamedResult key=/.test(src));
  ok("the category and the list", /\["tfl", "Named biller can't take it"\]/.test(src) && /function TflNamedView/.test(src));
  ok("the pop-up: Give all as suggested, Open the list, Remind me in 1 hour", /function TflPopup/.test(src) && /Give all as suggested/.test(src) && /Remind me in 1 hour/.test(src));
  ok("the not-logged-in pop-up: they may not be coming, and their claims near TFL", /They may not be coming today/.test(src) && /near TFL<\/b> \(under \{a\.tflDays\} days\)/.test(src));
  ok("server 2.147.0 or later", /const VERSION = "2\.(14[7-9]|1[5-9]\d)\.\d+"/.test(W));
  ok("the rules say it", /Assign on upload/.test(rules) && /Named biller can't take it/.test(rules));
}

setNow(null);
const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
