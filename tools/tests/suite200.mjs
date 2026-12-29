/* Suite 200 (owner, 22 Dec 2026; 2.215.0 / page 2.241.0): dental EV production counts on the DOW, and next month's sheets are read
   ahead: the team works January's appointments in December. Made-up people only (a fake Microsoft Graph). */
import { makeRig } from "./rig.mjs";
import { fakeOneDrive } from "./evmonth-kit.mjs";
import { readmeAll } from "./readme.mjs";
import { createRequire } from "module";
const XLSX = createRequire(import.meta.url)("xlsx");
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 900))); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|OneDrive|5 PM|Ledger|QA|EV |Appointment)/.test(String(a[0]))) return; _log(...a); };
const realNow = Date.now; let clock = Date.UTC(2026, 11, 22, 9, 0); Date.now = () => clock;
const OD = fakeOneDrive();
const fetchMock = async (url, init = {}) => {
  if (url.includes("login.microsoftonline.com")) return new Response(JSON.stringify({ access_token: "t" }), { status: 200 });
  if (url.includes("graph.microsoft.com")) { const r = OD.call(url, init.method, init.body); return new Response(r.body, { status: r.status, headers: { "Content-Type": "application/json" } }); }
  return new Response("{}", { status: 404 });
};
const { app, backend, as, sha, worker } = await makeRig({ envExtra: { MS_TENANT_ID: "t", MS_CLIENT_ID: "c", MS_CLIENT_SECRET: "s" }, fetchMock });
const DB = backend.env.DB, q = async (s, ...a) => (await DB.prepare(s).bind(...a).all()).results, x = (s, ...a) => DB.prepare(s).bind(...a).run();
await app.seedDemo(() => {});
const A = as((await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
const admin = (await A("auth.me")).user;
const cl = (await A("clients.save", { name: "Sample Dental", locations: [], profile: { scope: ["ev"], targets: { ev: 30 }, tat: {}, resp: { ev: { lead: admin.id } } } })).client.id;
for (const [f, e] of [["Vera", "EV901"], ["Victor", "EV902"]]) {
  await A("users.save", { first_name: f, last_name: "Verifier", email: f.toLowerCase() + ".ev@purview-healthcare.com", designation: "Associate", role: "user", capacity: 40, active: true });
  await x("UPDATE users SET emp_id = ? WHERE name = ?", e, f + " Verifier");
}
const cron = async () => { const w = []; await worker.default.scheduled({ cron: "0 * * * *" }, backend.env, { waitUntil: (p) => w.push(p) }); await Promise.all(w); };
const sn = (iso) => Date.parse(iso + "T00:00:00Z") / 86400000 + 25569;
const HEAD = ["DATE ", "ID", "Full Name", "Birth Date", "PIns_Name", "Insurance", "Form Type", "Status", "Patient Type", "Prefix", "Verifier's EMP ID", "DOW", "NOTES", "Auditior ID", "Audit Date", "Upload DATE"];
const row = (o) => [o.appt ? sn(o.appt) : "", 1, o.p, "", "Test Payer", "", o.form || "Full Form", o.st || "", "", "", o.emp || "", typeof o.dow === "string" && /^\d{4}/.test(o.dow) ? sn(o.dow) : o.dow || "", "", "", "", ""];
const jan = OD.addFolder(OD.addFolder(null, "x").id, "01. January");
const sheet = [HEAD,
  row({ appt: "2027-01-04", p: "Test A", emp: "EV901", dow: "2026-12-21", st: "Eligible" }),
  row({ appt: "2027-01-04", p: "Test B", emp: "EV 901", dow: "2026-12-22" }),          // a space in the ID, no status
  row({ appt: "2026-01-04", p: "Test C", emp: "EV902", dow: "12/22/2026" }),           // the appointment's year typed wrong, a typed DOW
  row({ appt: "2027-01-04", p: "Test D", emp: "EV902", st: "Eligible" }),              // no DOW
  row({ appt: "2027-01-04", p: "Test E", dow: "2026-12-22" }),                         // no Emp ID
  row({ appt: "2027-01-04", p: "Test F", emp: "EV902", dow: "2027-12-22" }),           // a DOW after today
  row({ appt: "2027-01-04", p: "Test G" }),                                            // pending: nobody touched it
  row({ appt: "2027-01-04", p: "Test H", emp: "EV901" }),                              // pending: an Emp ID, no Status, no DOW
  row({ appt: "2026-12-18", p: "Test I" }),                                            // pending, and its date has passed
  ["", "", ", ", "", "", "", ""]];                                                                 // an empty row with the Full Name formula
const f1 = OD.addFile(jan.id, "Sample Appointment 01-04-2027.xlsx", sheet); f1.eTag = "a";
const f2 = OD.addFile(jan.id, "Sample Appointment 01-11-2027.xlsx", [HEAD, row({ appt: "2027-01-11", p: "Test A", emp: "EV901", dow: "2026-12-21", st: "Eligible" })]); f2.eTag = "b";
await x("INSERT INTO ev_folders (id, client_id, location_id, month, kind, link, drive_id, item_id, name, web_url, found_by, set_by_name, set_at) VALUES ('jf', ?, '', '2027-01', 'prod', 'x', 'd1', ?, '01. January', 'https://od.example/jan', '', 'Test', 1)", cl, jan.id);
const sum = (month) => A("dentalev.summary", { client_id: cl, month });
const per = (s) => Object.fromEntries(s.verifiers.map((v) => [v.emp_id, v.prod])), days = (s) => Object.fromEntries(s.days.map((d) => [d.day, d.count]));

S("1. January's sheets, worked in December, are on December's dashboard");
{
  await cron(); const s = await sum("2026-12");
  ok("each verifier's work is counted", s.total === 4 && per(s).EV901 === 3 && per(s).EV902 === 1, per(s));
  ok("on its DOW, not the appointment date", JSON.stringify(days(s)) === JSON.stringify({ "2026-12-21": 2, "2026-12-22": 2 }), days(s));
  ok("one patient, two appointments, one DOW: two pieces of work", s.issues.dup === 0, s.issues);
  ok("nothing is counted under January", (await sum("2027-01")).total === 0);
  const b = await A("dentalev.board", { month: "2026-12" });
  ok("the quality board has the same production", b.people.filter((p) => /^EV90/.test(p.emp_id)).map((p) => p.prod).sort().join() === "1,3", b.kpis);
}
S("2. Rows that cannot count are shown, not lost");
{
  const s = await sum("2026-12");
  ok("no DOW, a DOW after today and no Emp ID are red in December", s.issues.no_dow === 1 && s.issues.dow_ahead === 1 && s.issues.no_emp === 1 && s.issues.total === 3, s.issues);
  const p = s.pending; ok("pending: no Status and no DOW, next month's sheets too", p.total === 3 && p.assigned === 1 && p.overdue === 1, p);
  const g = p.rows.find((r) => r.day === "2027-01-04"); ok("by appointment date and sheet, with a link", p.rows[0].day === "2026-12-18" && g.pending === 2 && g.done === 2 && /^https:/.test(g.link), p.rows);
  const j = await sum("2027-01"); ok("January's own page shows them, and no data issue", j.pending.total === 3 && j.issues.total === 0, [j.pending, j.issues]);
  ok("pending is not on the Data issues tab", !(await A("dentalev.rows", { client_id: cl, month: "2027-01", only: "issues" })).rows.length);
}
S("3. Live: a change in the sheet is on the dashboard at the next read");
{
  OD.sheet(f1.id)[4][11] = sn("2026-12-22"); f1.eTag = "a2"; clock += 3600000; await cron();
  const s = await sum("2026-12"); ok("the DOW filled in: counted, no longer red", s.total === 5 && per(s).EV902 === 2 && s.issues.no_dow === 0, [per(s), s.issues]);
  await x("UPDATE ev_folder_files SET stamp = 'b' WHERE item_id = ?", f2.id); await x("DELETE FROM dentalev_rows WHERE file LIKE '%01-11%'"); clock += 3600000; await cron();
  ok("a sheet read the old way is read once more", (await sum("2026-12")).total === 5);
}
S("4. Every 3 minutes, and Sync now");
{
  const minute = async () => { const w = []; await worker.default.scheduled({ cron: "* * * * *" }, { ...backend.env, DEMO: "" }, { waitUntil: (p) => w.push(p) }); await Promise.all(w); };
  const n = async () => (await sum("2026-12")).total, put = (r, tag) => { OD.sheet(f2.id).push(row(r)); f2.eTag = tag; };
  await A("dentalev.sync", { client_id: cl }); const t0 = await n();
  put({ appt: "2027-01-11", p: "Test J", emp: "EV902", dow: "2026-12-22", st: "Eligible" }, "c"); clock += 60000; await minute();
  ok("a minute later: not due yet", (await n()) === t0);
  clock += 120000; await minute(); ok("3 minutes after the last read: counted", (await n()) === t0 + 1, await q("SELECT read_at, read_error, reading_at FROM ev_folders"));
  put({ appt: "2027-01-11", p: "Test K", emp: "EV902", dow: "2026-12-22", st: "Eligible" }, "d");
  const r = await A("dentalev.sync", { client_id: cl }); ok("Sync now reads the changed sheet at once", r.read === 1 && (await n()) === t0 + 2, r);
  ok("the page is told when the sheets were read", (await sum("2026-12")).sync.read_at === clock && (await sum("2026-12")).sync.folders === 1);
  put({ appt: "2027-01-11", p: "Test L", emp: "EV902", dow: "2026-12-22", st: "Eligible" }, "e"); await x("UPDATE ev_folders SET reading_at = ? WHERE id = 'jf'", clock);
  const b = await A("dentalev.sync", { client_id: cl }); ok("a read already running: not read twice at once", b.busy && b.read === 0 && (await n()) === t0 + 2, b);
  clock += 6 * 60000; await minute(); ok("a read that was cut off does not block the next ones", (await n()) === t0 + 3 && (await q("SELECT reading_at FROM ev_folders WHERE id = 'jf'"))[0].reading_at === null);
  const two = await Promise.all([A("dentalev.sync", { client_id: cl }), A("dentalev.sync", { client_id: cl })]); ok("two people press it together: nothing counts twice", two.every((v) => v.ok) && (await n()) === t0 + 3);
}
S("5. The page reads a sheet the same way");
{
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sheet.map((r) => r.map((v) => (typeof v === "number" ? v : v)))), "Sheet1");
  const r = app.devRead(XLSX.write(wb, { type: "array", bookType: "xlsx" }), "up.xlsx", "prod");
  ok("the DOW is sent with the row", r.rows && r.rows[0].has_dow && r.rows[0].dow === "2026-12-21" && r.rows[2].dow === "2026-12-22", r.rows && r.rows.slice(0, 3));
  ok("the rules say so", /Production counts on the DOW/.test(readmeAll()));
}
S("Every other column of the sheet is kept (2.266.0)");
{
  const l = row({ appt: "2027-01-11", p: "Test Cols", emp: "EV902", dow: "2026-12-22", st: "Eligible" }); l[3] = sn("1948-02-03"); l[12] = "Called twice, plan ended"; l[9] = "Mr"; OD.sheet(f2.id).push(l); f2.eTag = "cols"; clock += 3600000; await cron();
  const get = async (o) => (await A("dentalev.rows", { client_id: cl, month: "2026-12", only: "ok", ...o })).rows.find((r) => r.patient === "Test Cols");
  const r = await get({ cols: true }); ok("in the download: birth date as a date, notes, prefix", r && r.cols["Birth Date"] === "02/03/1948" && r.cols.NOTES === "Called twice, plan ended" && r.cols.Prefix === "Mr", r);
  ok("the page itself does not load them", !(await get({})).cols);
}
Date.now = realNow;
const failed = results.filter((r) => !r.pass);
console.log = _log;
if (failed.length) { console.log("\nFAILED:"); for (const f of failed) console.log(`  [${f.section}] ${f.name}`); }
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
