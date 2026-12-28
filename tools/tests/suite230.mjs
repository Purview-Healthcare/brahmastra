/* Suite 230 (server 2.246.0 / page 2.292.0; owner, 28 Dec 2026): the EV page DOW wise or appointment date wise, and the present days from
   Shastra. Made-up people only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 900))); };
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
const rig = await makeRig({}); const { as, sha, app } = rig;
const DB = rig.backend.env.DB, sql = (q, ...a) => DB.prepare(q).bind(...a).run();
await app.seedDemo(() => {});
const A = as((await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
const me = (await A("auth.me")).user, u = (await A("users.list")).users.filter((x) => x.active && x.role === "user")[0];
await sql("UPDATE users SET emp_id = 'EV820', department = 'Eligibility Verification' WHERE id = ?", u.id);
const cid = (await A("clients.save", { name: "Sample Dental", code: "SD9", profile: { scope: ["ev"], targets: { ev: 25 }, tat: {}, resp: { ev: { lead: me.id } } } })).client.id;
// the way the sheets are read: worked in November (DOW) for December appointments
const row = (i, day, dow, form = "Full Form") => ({ day, dow, has_dow: true, emp_id: "EV820", verifier: u.name, patient: "Test " + i, payer: "Payer A", form_type: form, status: "Active", location: "North" });
const rows = [...[1, 2, 3].map((i) => row(i, "2026-12-07", "2026-11-23")), row(4, "2026-12-07", "2026-11-24", "Short Form"), ...[5, 6].map((i) => row(i, "2026-12-08", "2026-11-24")), row(7, "2026-11-24", "2026-11-24"),
  { ...row(8, "2026-12-08", ""), emp_id: "", verifier: "", status: "" }];
const up = await A("dentalev.upload", { client_id: cid, month: "2026-12", file: "f.xlsx", sheet: "s", rows });
// one row of a sheet with one date column only: its day is used
await sql("INSERT INTO dentalev_rows (id, client_id, month, day, emp_id, verifier, patient, payer, form_type, status, location, issue, file, sheet, at, by_user) VALUES ('x1', ?, '2026-11', '2026-11-20', 'EV820', ?, 'Test 9', 'Payer B', 'Full Form', 'Active', 'North', '', 'g', 's', 1, '')", cid, u.name);
// in on 4 days, one a half day, one with no floor time (absent)
for (const [d, t, st] of [["2026-11-20", 400, "Present"], ["2026-11-23", 400, "Present"], ["2026-11-24", 200, "Half day"], ["2026-11-25", 410, "Present"], ["2026-11-26", 0, "Absent"]]) await sql("INSERT INTO floor_days (user_id, day, tof_min, status) VALUES (?, ?, ?, ?)", u.id, d, t, st);
const Q = (x) => A("dentalev.summary", { client_id: cid, ...x }), v = (s) => s.verifiers[0] || {};

S("1. DOW wise or appointment date wise");
{
  const d = await Q({ month: "2026-11" }), d12 = await Q({ month: "2026-12" });
  ok("DOW wise, as before: all of it in November", d.by === "dow" && d.total === 8 && d12.total === 0, [d.total, d12.total, up]);
  const a = await Q({ month: "2026-12", by: "appt" }), a11 = await Q({ month: "2026-11", by: "appt" });
  ok("appointment date wise: December has the work done in November for it", a.by === "appt" && a.total === 6 && a11.total === 2, [a.total, a11.total]);
  const x = await Q({ month: "2026-12", from: "2026-12-07", to: "2026-12-07", by: "appt" });
  ok("one appointment date, with the days it was worked on", x.total === 4 && v(x).days === 2 && v(x).first_day === "2026-11-23" && v(x).last_day === "2026-11-24" && v(x).forms["Short Form"] === 1, v(x));
  ok("its days worked count a half day as 0.5", v(x).present === 1.5, v(x).present);
  const p = await Q({ month: "2026-12", from: "2026-12-08", to: "2026-12-08", by: "appt" }); ok("what is still pending on that date", p.pending.on_dates === 1 && x.pending.on_dates === 0, p.pending.on_dates);
  ok("no quality score by appointment date", x.audited === 0 && v(x).qa === null);
}
S("2. Present days from Shastra");
{
  const d = v(await Q({ month: "2026-11" })); ok("every day in, a half day as 0.5; not absent days", d.in_days === 3.5, d.in_days);
  ok("days worked and the average are the days with work", d.present === 2.5 && d.avg_rv === 3.2, [d.present, d.avg_rv]);
  ok("the dates picked", v(await Q({ from: "2026-11-24", to: "2026-11-25" })).in_days === 1.5);
  await sql("DELETE FROM floor_days WHERE user_id = ?", u.id); ok("nothing from Shastra is not 0", v(await Q({ month: "2026-11" })).in_days === null);
}
S("3. The rows and the page");
{
  const r = await A("dentalev.rows", { client_id: cid, only: "ok", from: "2026-12-07", to: "2026-12-07", by: "appt" });
  ok("counted rows by appointment date, each with both dates", r.rows.length === 4 && r.rows.every((x) => x.appt === "2026-12-07" && x.day < "2026-12-01"), r.rows[0]);
  ok("rows with one date use it", (await A("dentalev.rows", { client_id: cid, only: "ok", from: "2026-11-20", to: "2026-11-20", by: "appt" })).rows.length === 1);
  ok("the choice is next to the Date box, not on Quality", /<EvWhen value=\{when\} onChange=\{setWhen\} ahead=\{appt\} \/>\s*\{tab !== "qa" && <div className="seg2 ev-by"/.test(src) && src.includes('["dow", "DOW wise"], ["appt", "Appointment date wise"]'));
}
const failed = results.filter((r) => !r.pass);
if (failed.length) { console.log("\nFAILED:"); for (const f of failed) console.log(`  [${f.section}] ${f.name}`); }
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
