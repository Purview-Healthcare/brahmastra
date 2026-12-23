/* Suite 197 (owner, 22 Dec 2026, NAEC; 2.210.0 / page 2.231.0): the EV supervisor uploads the raw PMS "Appointment Status Report" every
   day; Brahmastra formats it and adds the appointments to the month's one EV sheet, where the verifiers work. No doubles, nothing a
   verifier typed is changed, only the client's EV supervisors and the admin. Made-up people only (a fake Microsoft Graph). */
import { makeRig } from "./rig.mjs";
import { fakeOneDrive, rawReport } from "./evmonth-kit.mjs";
import { readmeAll } from "./readme.mjs";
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
const { app, backend, as, tryOp, sha, worker, liveEnv } = await makeRig({ envExtra: { MS_TENANT_ID: "t", MS_CLIENT_ID: "c", MS_CLIENT_SECRET: "s" }, fetchMock });
const DB = backend.env.DB, q = async (s, ...a) => (await DB.prepare(s).bind(...a).all()).results, x = (s, ...a) => DB.prepare(s).bind(...a).run();
await app.seedDemo(() => {});
const login = async (email) => as((await as(null)("auth.login", { email, passHash: await sha("brahmastra-demo") })).token);
let A = await login("supervisor@purview-healthcare.com");
const admin = (await A("auth.me")).user;
const cl = (await A("clients.save", { name: "Sample Eye Care", locations: [], profile: { scope: ["ar", "ev"], targets: { ev: 30, ar: 40 }, tat: {}, resp: { ev: { lead: admin.id }, ar: { lead: admin.id } } } })).client.id;

const LIST = [
  ["2027-01-04", "10:00", "Non-patient Appt", "", "Not Specified", "Scheduled"],
  ["2027-01-04", "10:15", "SAMPLE EXAMPLE, MARIA", "8/10/1984", "92004 - Comprehensive Exam - New Pt", "Scheduled", "EyeMed/AETNA"],
  ["2027-01-04", "13:00", "Example, David", "10/7/1998", "92014 - Comprehensive Exam - Existing", "Confirmed", "1199 Local Benefit Fund/1199 Local Benefit Fund"],
  ["2027-01-05", "11:00", "Testcase, Asha", "2/12/1997", "92012 - Intermediate Exam - Exist Pt", "Scheduled", "", "Eyefinity scheduled - online\nSelected Insurance: VSP\nEmail Consent: Yes"],
  ["2027-01-05", "11:30", "Gone, Gary", "1/1/1970", "92004 - Comprehensive Exam - New Pt", "Deleted"],
  ["2027-01-06", "14:00", "Twin, Tom", "3/3/2015", "92004 - Comprehensive Exam - New Pt", "Scheduled", "Davis Vision/Fidelis Care New York"],
  ["2027-01-06", "14:15", "Twin, Tim", "3/3/2015", "92004 - Comprehensive Exam - New Pt", "Scheduled", "Davis Vision/Fidelis Care New York"],
  ["2027-01-06", "15:00", "Testcase, Asha", "2/12/1997", "92310 - CL Fit New", "Canceled"],
];
const read = (list) => app.pmsReportRead(app.readWorkbook(rawReport(list), "raw.xlsx"));
const pay = (rows, more = {}) => ({ client_id: cl, file: "raw.xlsx", rows, ...more });

S("1. The page reads the raw report");
const rep = read(LIST);
{
  const R = rep.rows;
  ok("one record an appointment, across printed pages", R.length === 8 && rep.from === "2027-01-04" && rep.to === "2027-01-06", R.length);
  ok("office and run date", rep.office === "SAMPLE OPTOMETRY PC" && rep.run === "2026-12-22", rep);
  ok("every value under its own name", R[1].day === "2027-01-04" && R[1].time === "10:15 AM" && R[1].doctor === "Sample, Doctor" && R[1].patient === "SAMPLE EXAMPLE, MARIA" && R[1].dob === "1984-08-10" && R[1].phone === "914-555-0101"
    && /^92004/.test(R[1].service) && R[1].status === "Scheduled" && R[1].insurance === "EyeMed/AETNA" && R[1].med === "No" && R[1].vision === "", R[1]);
  ok("afternoon times and notes", R[2].time === "1:00 PM" && /Selected Insurance: VSP/.test(R[3].note) && !R[4].note, [R[2].time, R[3].note]);
  let e = ""; try { app.pmsReportRead([{ name: "x", rows: [["Claim", "Patient"], ["1", "A"]] }]); } catch (y) { e = y.message; }
  ok("another file is refused in plain words", /not the PMS Appointment Status Report/.test(e), e);
}

S("2. Check: counts only, nothing made");
{
  const c = await A("evappt.check", pay(rep.rows));
  ok("the numbers add up", c.report === 8 && c.nonpatient === 1 && c.dead === 2 && c.add === 5 && c.already === 0 && c.repeat === 0 && c.unread === 0 && c.payer === 5 && c.from_note === 1, c);
  ok("the check sends no patient names", !/Maria|David|Asha|Testcase|Twin/i.test(JSON.stringify(c)), c);
  ok("nothing is made or written by a check", !OD.path("Brahmastra Clients", "Sample Eye Care", "Eligibility Verification", "2027") && !OD.writes.length && c.months[0].file === "Sample Eye Care EV - January 2027.xlsx" && !c.months[0].there);
}

S("3. Add: the month's one sheet");
let file, grid, H;
const col = (h) => H.indexOf(h), cell = (row, h) => { const v = grid[row][col(h)]; return v == null ? "" : v; };
{
  const r = await A("evappt.add", pay(rep.rows));
  file = OD.path("Brahmastra Clients", "Sample Eye Care", "Eligibility Verification", "2027", "01. January", "Sample Eye Care EV - January 2027.xlsx");
  ok("made in Eligibility Verification / 2027 / 01. January", r.add === 5 && !!file, r);
  grid = OD.sheet(file.id); H = grid[0];
  ok("the team's headers, then Phone, PMS Status, PMS Note, Appt Time", H.length === 24 && H[0] === "DOS" && H[3] === "Visit Type (Form Type)" && H.includes("Verifier's EMP ID") && H.slice(-4).join() === "Phone,PMS Status,PMS Note,Appt Time" && Math.abs(cell(1, "Appt Time") - 615 / 1440) < 1e-6, H);
  ok("rows filled, dates as Excel dates", grid.length === 6 && cell(1, "DOS") === serialOf("2027-01-04") && cell(1, "DOB") === serialOf("1984-08-10") && cell(1, "Provider") === "Doctor Sample" && cell(1, "PMS Status") === "Scheduled", grid[1]);
  ok("the payer rules: medical first, one plan twice is one, the note's plan when blank", JSON.stringify([1, 2, 3, 4, 5].map((n) => [cell(n, "Primary Insurance"), cell(n, "Secondary Insurance")])) === JSON.stringify([["Aetna", "EyeMed"], ["1199 Local Benefit Fund", ""], ["VSP", ""], ["Fidelis Care", "Davis Vision"], ["Fidelis Care", "Davis Vision"]]), grid);
  ok("names and visit types as the team writes them", cell(1, "Patient Name") === "Maria Sample Example" && cell(2, "Patient Name") === "David Example" && cell(1, "Visit Type (Form Type)") === "Comprehensive Exam - New Pt" && cell(3, "Visit Type (Form Type)") === "92012 Intermediate Exam - Existing Pt", grid);
  ok("the answer has the sheet's link and no patient names", /^https:/.test(r.months[0].url) && !/Maria|David|Asha|Testcase|Twin/i.test(JSON.stringify(r)), r);
  ok("no verifier column is ever written", OD.writes.every((w) => w.values.every((v) => ["Exam", "Lens", "EV Status", "Notes", "Verifier's EMP ID", "Work Date"].every((h) => v.length < 24 || v[col(h)] === null))));
  const f = await q("SELECT month, kind, found_by, item_id FROM ev_folders WHERE client_id = ?", cl);
  ok("the month's EV folder is linked by itself", f.length === 1 && f[0].month === "2027-01" && f[0].found_by === "pms", f);
  ok("the upload is kept: counts, no patient names", (await q("SELECT * FROM ev_appt_uploads WHERE client_id = ?", cl)).length === 1 && !/Maria|David|Testcase/i.test(JSON.stringify(await q("SELECT * FROM ev_appt_uploads")) + JSON.stringify(await q("SELECT detail FROM audit_log WHERE action = 'ev.apptUpload'"))));
}
function serialOf(iso) { return Date.parse(iso + "T00:00:00Z") / 86400000 + 25569; }

S("4. The next day's upload");
{
  // a verifier finished Maria's row, put a middle name on Asha's, and typed one row by hand
  Object.entries({ "EV Status": "Active", Notes: "Active for DOS", "Verifier's EMP ID": "T100", "Work Date": serialOf("2027-01-02"), "Primary Insurance": "EyeMed" }).forEach(([h, v]) => { grid[1][col(h)] = v; });
  grid[3][col("Patient Name")] = "Asha Rani Testcase";
  grid.push(["01/07/2027", "hand typed helen", "", "Comprehensive Exam"]);
  const next = LIST.map((r) => [...r]);
  next[1][5] = "Checked Out"; next[2][5] = "Canceled";
  next.push(["2027-01-07", "09:00", "HAND TYPED, HELEN", "5/5/1955", "92014 - Comprehensive Exam - Existing", "Scheduled"], ["2027-01-08", "09:00", "New, Nina", "6/6/1966", "Dilation", "Scheduled"], ["2027-01-08", "16:00", "New, Nina", "6/6/1966", "92310 - CL Fit New", "Scheduled"], ["2027-02-01", "09:00", "February, Fay", "7/7/1977", "92014 - Comprehensive Exam - Existing", "Scheduled", "MVP Healthcare"]);
  const r = await A("evappt.add", pay(read(next).rows));
  ok("only the new ones are added, each to its own month", r.add === 3 && r.already === 5 && r.repeat === 0 && r.cancelled === 1 && r.months.length === 2, r);
  ok("the counts still add up to the report", r.report === r.nonpatient + r.unread + r.dead + r.already + r.repeat + r.add, r);
  ok("the new rows go under the last one, and the same patient at another time that day is a second row", grid.length === 9 && cell(8, "Patient Name") === "Nina New" && cell(7, "Appt Time") !== cell(8, "Appt Time") && cell(7, "Patient Name") === "Nina New" && cell(7, "Primary Insurance") === "", grid.map((g) => g[1]));
  ok("what the verifier typed stays", cell(1, "EV Status") === "Active" && cell(1, "Notes") === "Active for DOS" && cell(1, "Verifier's EMP ID") === "T100" && cell(1, "Primary Insurance") === "EyeMed" && cell(3, "Patient Name") === "Asha Rani Testcase");
  ok("PMS Status is brought up to date, and the cancelled one says Cancelled", cell(1, "PMS Status") === "Checked Out" && cell(2, "PMS Status") === "Canceled" && cell(2, "Row Note") === "Cancelled" && cell(1, "Row Note") === "");
  ok("twins are two people", cell(4, "Patient Name") === "Tom Twin" && cell(5, "Patient Name") === "Tim Twin");
  ok("February got its own sheet", !!OD.path("Brahmastra Clients", "Sample Eye Care", "Eligibility Verification", "2027", "02. February", "Sample Eye Care EV - February 2027.xlsx"));
  next[2][5] = "Confirmed";
  const again = await A("evappt.add", pay(read(next).rows));
  ok("booked again: Cancelled comes off; the same report adds nothing", again.add === 0 && cell(2, "Row Note") === "" && cell(2, "PMS Status") === "Confirmed" && grid.length === 9, again);
}

S("4b. The same day uploaded again (owner, 22 Dec 2026)");
{
  const day = [["2027-01-11", "10:00", "Daily, Dora", "1/2/1980", "92014 - Comprehensive Exam - Existing", "Scheduled"], ["2027-01-12", "10:00", "Daily, Dora", "1/2/1980", "92014 - Comprehensive Exam - Existing", "Scheduled"], ["2027-01-12", "11:00", "Early, Ed", "3/4/1981", "Dilation", "Scheduled"]];
  const n0 = grid.length, a = await A("evappt.add", pay(read(day).rows)); ok("two days: the same patient on both days is two rows", a.add === 3 && grid.length === n0 + 3, a);
  const nxt = [...day.slice(1), ["2027-01-12", "11:00", "Early, Ed", "3/4/1981", "Dilation", "Scheduled"], ["2027-01-12", "15:30", "Early, Ed", "3/4/1981", "92310 - CL Fit New", "Scheduled"], ["2027-01-12", "16:00", "Fresh, Fran", "5/6/1982", "Dilation", "Scheduled"]];
  const b = await A("evappt.add", pay(read(nxt).rows)); ok("the next day: only the new patient and the new time come in", b.add === 2 && b.already === 3 && grid.length === n0 + 5, b);
  const c = await A("evappt.add", pay(read(nxt).rows)); ok("uploaded a third time: nothing", c.add === 0 && grid.length === n0 + 5, c);
  nxt[1][5] = "Canceled"; nxt[2][5] = "Canceled"; await A("evappt.add", pay(read(nxt).rows));
  const ed = grid.map((g, i) => i).filter((i) => cell(i, "Patient Name") === "Ed Early"); ok("one time cancelled: only that row says Cancelled", ed.length === 2 && cell(ed[0], "Row Note") === "Cancelled" && cell(ed[1], "Row Note") === "", ed.map((i) => grid[i]));
  // a sheet from before the time was kept: the column is added, the times are filled in, nothing is doubled
  const tc = col("Appt Time"); grid.forEach((g) => { g.length = Math.min(g.length, tc); }); grid.splice(ed[1], 1);
  const n1 = grid.length, d = await A("evappt.add", pay(read(nxt.map((x) => [...x.slice(0, 5), "Scheduled"])).rows)); H = grid[0];
  ok("an older sheet with no times: no doubles, the second time of the day is added", H[tc] === "Appt Time" && d.add === 1 && grid.length === n1 + 1 && Math.abs(cell(ed[0], "Appt Time") - 660 / 1440) < 1e-6, { d, h: H.slice(-3) });
  // an old page still open sends no time: nothing is doubled
  const e = await A("evappt.add", pay(read(nxt).rows.map(({ time, ...z }) => z))); ok("no time sent: nothing doubled", e.add === 0, e);
  // the board: Dora's two days verified on one day are two verifications
  const dora = grid.map((g, i) => i).filter((i) => cell(i, "Patient Name") === "Dora Daily"); for (const i of dora) { while (grid[i].length < H.length) grid[i].push(""); grid[i][col("EV Status")] = "Active"; grid[i][col("Verifier's EMP ID")] = "T100"; grid[i][col("Work Date")] = serialOf("2026-12-22"); }
  await x("UPDATE users SET emp_id = 'T100' WHERE id = ?", admin.id); await A("evfolders.read", { client_id: cl, force: true });
  const rowsD = await q("SELECT issue FROM dentalev_rows WHERE client_id = ? AND patient = 'Dora Daily'", cl); ok("two visits verified on one day both count on the board", rowsD.length === 2 && rowsD.every((z) => !z.issue), rowsD);
  await x("DELETE FROM dentalev_rows WHERE client_id = ?", cl); await x("UPDATE users SET emp_id = NULL WHERE id = ?", admin.id).catch(() => x("UPDATE users SET emp_id = '' WHERE id = ?", admin.id));
  grid.splice(n0); grid.forEach((g) => { if (g.length > H.length) g.length = H.length; });
}

S("5. The EV board");
{
  // still December: the January sheet is worked ahead, and the board counts that work in the month it was done
  grid[1][col("Work Date")] = serialOf("2026-12-22"); await x("UPDATE users SET emp_id = 'T100' WHERE id = ?", admin.id);
  await A("evfolders.read", { client_id: cl, force: true });
  ok("January's sheet is read in December (work done ahead)", (await A("dentalev.summary", { client_id: cl, month: "2026-12" })).total === 1, await q("SELECT month, day, issue FROM dentalev_rows WHERE client_id = ?", cl));
  await x("DELETE FROM dentalev_rows WHERE client_id = ?", cl); await x("UPDATE ev_folder_files SET stamp = 'old'"); await x("UPDATE ev_folders SET read_at = NULL");
  const ps = []; await worker.default.scheduled({ cron: "17 * * * *" }, { ...backend.env, ...liveEnv, MS_TENANT_ID: "t", MS_CLIENT_ID: "c", MS_CLIENT_SECRET: "s", DEMO: false, DB }, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps);
  { const d = await A("dentalev.summary", { client_id: cl, month: "2026-12" }), p = d.verifiers[0];
    ok("the board counts the appointment status by verifier", d.by_status === true && p.sts.Active === 1 && Object.values(p.sts).reduce((n, k) => n + k, 0) === p.prod, p); }
  ok("the hourly job reads it in December too", (await A("dentalev.summary", { client_id: cl, month: "2026-12" })).total === 1, await q("SELECT month, read_at, read_error FROM ev_folders WHERE client_id = ?", cl));
  grid[1][col("Work Date")] = serialOf("2027-01-02");
  clock = Date.UTC(2027, 0, 5, 9, 0); A = await login("supervisor@purview-healthcare.com");
  await x("UPDATE users SET emp_id = 'T100' WHERE id = ?", admin.id);
  const r = await A("evfolders.read", { client_id: cl, force: true });
  const rows = await q("SELECT emp_id, patient, issue, status, day FROM dentalev_rows WHERE client_id = ?", cl);
  ok("the finished row counts; the waiting ones are not data issues", !r.folders.some((f) => f.error) && rows.length === 1 && rows[0].emp_id === "T100" && rows[0].issue === "" && rows[0].day === "2027-01-02" && rows[0].status === "Active", [r, rows]);
  const seen = await A("dentalev.rows", { client_id: cl, month: "2027-01" }), qs = await A("dentalev.qaRows", { client_id: cl, month: "2027-01" });
  ok("the board's rows come without the patient's name", seen.rows.length === 1 && seen.no_patient === true && qs.no_patient === true && !/Maria/.test(JSON.stringify(seen)) && seen.rows[0].emp_id === "T100", seen);
  const u0 = await q("SELECT * FROM ev_appt_uploads WHERE client_id = ?", cl); await x("DELETE FROM ev_appt_uploads WHERE client_id = ?", cl);
  ok("and its form types table", (await A("dentalev.summary", { client_id: cl, month: "2027-01" })).by_status === false);
  ok("a client without the PMS upload keeps its Patient column (Costa)", /Maria/.test(JSON.stringify(await A("dentalev.rows", { client_id: cl, month: "2027-01" }))));
  for (const u of u0) await x(`INSERT INTO ev_appt_uploads (${Object.keys(u).join(",")}) VALUES (${Object.keys(u).map(() => "?").join(",")})`, ...Object.values(u));
  grid[1][col("Verifier's EMP ID")] = ""; grid[1][col("EV Status")] = ""; grid[1][col("Work Date")] = "";
  await A("evfolders.read", { client_id: cl, force: true });
  ok("a sheet nobody has started is not an error", !(await q("SELECT error FROM ev_folder_files")).some((f) => f.error), await q("SELECT name, error FROM ev_folder_files"));
}

S("5b. Where the sheet is, on the dashboard");
{
  const m = await A("dentalev.meta", { client_id: cl, month: "2027-01" }), s = (m.sheets || []).find((y) => y.month === "2027-01");
  ok("the month's sheet with its link and its place in OneDrive", s && m.sheets[0].month === "2027-02" && s.file === "Sample Eye Care EV - January 2027.xlsx" && /^https:/.test(s.url)
    && s.path.join("/") === "Brahmastra Clients/Sample Eye Care/Eligibility Verification/2027/01. January", m.sheets);
  const other = (await A("clients.list")).clients.find((c) => c.id !== cl); ok("a client that never used the upload has no such card", (await A("dentalev.meta", { client_id: other.id })).sheets === null);
}

S("6. Who, and when it cannot");
{
  const mk = async (first, role) => { const u = (await A("users.save", { first_name: first, last_name: "Sample", email: first.toLowerCase() + ".sample@purview-healthcare.com", designation: role === "supervisor" ? "Team Lead" : "Biller", role, capacity: 35, active: true })).user;
    await x("UPDATE users SET must_change = 0, pass_salt = (SELECT pass_salt FROM users WHERE id = ?), pass_hash = (SELECT pass_hash FROM users WHERE id = ?) WHERE id = ?", admin.id, admin.id, u.id); return u; };
  const sup = await mk("Evie", "supervisor"), oth = await mk("Olly", "supervisor"), bil = await mk("Billy", "user");
  await x("UPDATE clients SET ev_mode = 'person', ev_lead = ?, ev_backup2 = ? WHERE id = ?", admin.id, sup.id, cl);
  const tryAs = async (u) => { const T = await login(u.email); return { can: (await tryOp(() => T("evappt.meta", { client_id: cl }))), chk: await tryOp(() => T("evappt.check", pay(rep.rows))), add: await tryOp(() => T("evappt.add", pay(rep.rows))) }; };
  const s = await tryAs(sup); ok("the third EV supervisor uploads too", s.can.r && s.can.r.can && s.chk.ok && s.add.ok, s);
  { const o = await tryAs(oth); ok("another team lead does not", !(o.can.r && o.can.r.can) && !o.chk.ok && !o.add.ok, o); }
  { const o = await tryAs(bil); ok("a biller does not", !(o.can.r && o.can.r.can) && !o.chk.ok && !o.add.ok, o); }
  const n0 = grid.length; OD.fail = (m) => m === "PATCH";
  const plus = [...rep.rows, { ...rep.rows[1], patient: "Later, Lee", dob: "1990-01-01" }], l = await tryOp(() => A("evappt.add", pay(plus))); OD.fail = null;
  ok("the sheet locked in the Excel app: said in plain words, nothing added", !l.ok && /open in the Excel app/.test(l.e) && grid.length === n0, l);
  ok("and it can be tried again at once", (await tryOp(() => A("evappt.add", pay(plus)))).ok && grid.length === n0 + 1);
  await x("INSERT INTO ev_appt_locks (client_id, at) VALUES (?,?)", cl, clock);
  ok("two uploads at the same time: the second waits", /right now/.test((await tryOp(() => A("evappt.add", pay(plus)))).e || "")); await x("DELETE FROM ev_appt_locks");
  const was = H[10]; H[10] = "Payer"; const h = await tryOp(() => A("evappt.add", pay(plus))); H[10] = was;
  ok("a renamed header is named", !h.ok && /"Primary Insurance"/.test(h.e), h);
  await x("INSERT INTO ev_folder_files (folder_id, item_id, name) SELECT id, 'z', 'Sample Appointment 01-04-2027.xlsx' FROM ev_folders WHERE client_id = ? LIMIT 1", cl);
  ok("a client on daily sheets does not get the tab", (await A("evappt.meta", { client_id: cl })).can === false && !(await tryOp(() => A("evappt.check", pay(rep.rows)))).ok);
  ok("the rules say so", /Upload appointments/.test(readmeAll()) && /raw PMS report/i.test(readmeAll()));
}

Date.now = realNow;
const failed = results.filter((r) => !r.pass);
console.log = _log;
if (failed.length) { console.log("\nFAILED:"); for (const f of failed) console.log(`  [${f.section}] ${f.name}`); }
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
