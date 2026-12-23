/* Suite 202 (owner, 23 Dec 2026; 2.217.0 / page 2.244.0): the EV page's production breakdown month by month, and the dental team's
   stack rank on the owner's April stack sheet (the Stack report's own scores, fed by the EV sheets). Made-up people only. */
import { makeRig } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 900))); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|OneDrive|5 PM|Ledger|QA|EV |Appointment)/.test(String(a[0]))) return; _log(...a); };
const realNow = Date.now; Date.now = () => Date.UTC(2026, 11, 22, 9, 0);
const { app, backend, as, sha } = await makeRig({});
const DB = backend.env.DB, x = (s, ...a) => DB.prepare(s).bind(...a).run(), q = async (s, ...a) => (await DB.prepare(s).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email) => as((await as(null)("auth.login", { email, passHash: await sha("brahmastra-demo") })).token);
const A = await login("supervisor@purview-healthcare.com"), admin = (await A("auth.me")).user;
const deny = async (p) => { try { await p; return ""; } catch (e) { return e.message; } };
const mk = async (name) => (await A("clients.save", { name, locations: [], profile: { scope: ["ev"], targets: { ev: 10 }, tat: {}, resp: { ev: { lead: admin.id } } } })).client.id;
const c1 = await mk("Sample Dental"), c2 = await mk("Other Dental");
const id = {};
for (const [f, e] of [["Vera", "EV901"], ["Victor", "EV902"], ["Nora", "EV903"]]) {
  await A("users.save", { first_name: f, last_name: "Verifier", email: f.toLowerCase() + ".ev@purview-healthcare.com", designation: "Associate", role: "user", capacity: 40, active: true });
  await x("UPDATE users SET emp_id = ?, department = 'Eligibility Verification', reports_to = ?, doj = '2025-01-01' WHERE name = ?", e, admin.id, f + " Verifier");
  id[f] = (await q("SELECT id FROM users WHERE emp_id = ?", e))[0].id;
}
let k = 0;
const add = async (c, day, emp, n, form = "Full Form", loc = "Great Falls", urgent = 0, issue = "") => { for (let i = 0; i < n; i++)
  await x("INSERT INTO dentalev_rows (id, client_id, month, day, emp_id, verifier, patient, form_type, status, location, urgent, issue, at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1)", "r" + (++k), c, day.slice(0, 7), day, emp, "", "Test " + k, form, "Eligible", loc, urgent, issue); };
const qa = async (c, emp, score, month = "2026-11") => x("INSERT INTO dentalev_qa (id, client_id, month, day, emp_id, score, at) VALUES (?,?,?,?,?,?,1)", "q" + (++k), c, month, month + "-10", emp, score);

S("1. The breakdown, month under month");
await add(c1, "2026-09-10", "EV901", 1); await add(c1, "2026-10-05", "EV901", 6); await add(c1, "2026-10-05", "EV901", 2, "Short Form", "Brambleton", 1); await add(c1, "2026-10-06", "EV901", 4, "Recently Verified");
await add(c1, "2026-10-06", "EV902", 5, "Terminated"); await add(c1, "2026-10-07", "EV902", 3, "Full Form", "Great Falls", 0, "the same work twice");
await add(c1, "2026-11-03", "EV901", 200); await add(c1, "2026-11-04", "EV902", 100); await add(c2, "2026-11-05", "EV902", 60); await add(c2, "2026-11-05", "EV903", 50);
for (const [d, st, m] of [["2026-10-05", "present", 480], ["2026-10-06", "half day", 240]]) await x("INSERT INTO floor_days (user_id, day, status, tof_min) VALUES (?,?,?,?)", id.Vera, d, st, m);
{
  const d = await A("dentalev.months", { client_id: c1, month: "2026-12", months: 3 });
  ok("the last 3 months, oldest first, only the ones with work", d.months.map((m) => m.month).join() === "2026-10,2026-11", d.months.map((m) => m.month));
  ok("the columns in the owner's order", d.form_names.join() === "Full Form,Short Form,Recently Verified,Terminated", d.form_names);
  const [v, w] = d.months[0].rows;
  ok("one line: locations, forms, totals with and without RV, urgent", v.verifier === "Vera Verifier" && v.total_rv === 12 && v.total_no_rv === 8 && v.urgent === 2 && v.forms["Full Form"] === 6 && v.locs.map((l) => l.name + l.count).join() === "Brambleton2,Great Falls10", v);
  ok("present days from Shastra, a half day is 0.5", v.present === 1.5 && v.present_from === "shastra" && v.avg_rv === 8 && v.avg_no_rv === 5.33, v);
  ok("no attendance: the days on the sheet; a data issue is not counted", w.total_rv === 5 && w.present === 1 && w.present_from === "sheet", w);
  ok("the page's filters apply, the columns stay", await A("dentalev.months", { client_id: c1, month: "2026-10", months: 1, form: "Short Form" }).then((r) => r.months.length === 1 && r.months[0].rows.length === 1 && r.months[0].rows[0].total_rv === 2 && r.form_names.length === 4));
}
S("2. The stack rank");
{
  await qa(c1, "EV901", 99); await qa(c1, "EV901", 100); await qa(c1, "EV902", 94); await x("INSERT INTO dentalev_targets (client_id, month, verifier_key, target, at) SELECT ?, '2026-11', 'nobody', 5, 1", c1);
  const d = await A("dentalev.stack", { client_id: c1, month: "2026-11" }), by = Object.fromEntries(d.rows.map((r) => [r.name.split(" ")[0], r])), V = by.Vera, W = by.Victor;
  ok("everyone with EV work, on every EV client", d.rows.length === 3 && W.achieved === 160 && W.ev_clients.length === 2, d.rows.map((r) => [r.name, r.achieved]));
  ok("expected: the daily target for the days present", V.present > 0 && V.expected === 10 * V.present && Math.abs(V.pct - 200 / V.expected) < 1e-9, [V.present, V.expected]);
  ok("quality: the average dental QA score", V.quality === 0.995 && V.quality_from === "evqa" && V.s.qual === 10 && W.quality === 0.94 && W.s.qual === 6, [V.quality, W.quality]);
  ok("no audit: empty, never 0%, and nothing to type but PKT", by.Nora.quality === null && by.Nora.to_enter.join() === "pkt", by.Nora.to_enter);
  ok("ranked by the percentage of 40", d.rows.map((r) => r.rank).join() === "1,2,3" && d.rows[0].id === V.id && d.rows.every((r, i, a) => !i || a[i - 1].s.pct >= r.s.pct) && d.lines.of === 40);
  const m = (await A("stack.month", { month: "2026-11" })).rows.find((r) => r.id === V.id);
  ok("the Stack report shows the same score", m.s.total === V.s.total && m.achieved === V.achieved && m.s.stack === V.s.stack);
  for (const [f, v] of [["quality", "90"], ["achieved", "1"], ["expected", "1"], ["tp", "no"]]) ok(f + " cannot be typed for EV", /Only PKT/.test(await deny(A("stack.save", { month: "2026-11", user_id: V.id, field: f, value: v }))));
  await x("INSERT INTO stack_typed (subject_id, month, field, value, at) VALUES (?, '2026-11', 'quality', '0.5', 1)", V.id);
  await A("stack.save", { month: "2026-11", user_id: V.id, field: "pkt", value: "100" });
  const t = (await A("dentalev.stack", { client_id: c1, month: "2026-11" })).rows.find((r) => r.id === V.id);
  ok("PKT is typed and counts; an old typed quality is not used", t.quality === 0.995 && t.quality_from === "evqa" && t.s.pkt === 2, [t.quality, t.s.pkt]);
  // a target set by day on Manage > Team (2.218.0): Expected is the sum of the days, a day without one counts the client's own
  await x("INSERT INTO team_targets (user_id, desk, kind, day, prod, reason, by_id, by_name, at) VALUES (?,'ev','day','2026-11-03',30,'big inflow',?,?,1)", V.id, admin.id, "Lead");
  const dt = (await A("dentalev.stack", { client_id: c1, month: "2026-11" })).rows.find((r) => r.id === V.id);
  ok("one day's target on Manage > Team moves only that day's Expected, the work stays", dt.expected === V.expected + 20 && dt.achieved === 200 && dt.ev.by_day === true, [dt.expected, V.expected, dt.achieved]);
  ok("a month with no finished day has no rank yet", (await A("dentalev.stack", { client_id: c1, month: "2027-01" })).not_started === true);
  ok("a verifier does not see the rank", /team leads/.test(await deny((async () => { const u = await app.loginAs?.(id.Vera); return (u || as(await token(id.Vera)))("dentalev.stack", { client_id: c1, month: "2026-11" }); })())));
}
ok("the rules say so", /Production breakdown/.test(readmeAll()) && /Stack rank/.test(readmeAll()));
async function token(uid) { await x("UPDATE users SET pass_hash = (SELECT pass_hash FROM users WHERE id = ?), pass_salt = (SELECT pass_salt FROM users WHERE id = ?) WHERE id = ?", admin.id, admin.id, uid);
  const u = (await q("SELECT email FROM users WHERE id = ?", uid))[0]; return (await as(null)("auth.login", { email: u.email, passHash: await sha("brahmastra-demo") })).token; }
Date.now = realNow;
const failed = results.filter((r) => !r.pass);
console.log = _log;
if (failed.length) { console.log("\nFAILED:"); for (const f of failed) console.log(`  [${f.section}] ${f.name}`); }
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
