/* Suite 75: the owner's decided rules (2.121.0 / page 2.135.0). 1. a night shift's entry after midnight is worked on the shift's
   day and its follow-up counts from that day; 2. an urgent claim moved to another biller stays urgent; 3. a leaver's urgent claims
   back in the pool are counted in the team lead's bell; 4. Undo of an upload puts back what it overwrote; 5. nobody is given claims
   before their date of joining; 6. a leaver stays in Team status and the Stack report for the days they worked; 7. a switched-off
   client takes no uploads and no allocation; 9. the 5 PM line's "short" uses the team lead's own number. (8, Friday night TAT: no
   change.) The clock is set by the check (India's time), so it passes at any real time. Made-up people, clients and claims only
   (Testpatient; S75- claim numbers). */
import vm from "vm";
import { makeRig } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const IST = 330 * 60000;
const atIST = (iso, hm) => Date.parse(iso + "T" + hm + ":00Z") - IST;
// the clock: Monday 7 Dec 2026, 10:00 India time; each read moves it on a millisecond (two steps never share one)
let NOW = atIST("2026-12-07", "10:00");
const realNow = Date.now; Date.now = () => ++NOW;
const MON = "2026-12-07", TUE = "2026-12-08";

const rig = await makeRig({});
rig.app.__now = () => Date.now(); vm.runInContext("Date.now = () => __now();", rig.app);
const DB = rig.backend.env.DB;
const sql = (q, ...a) => DB.prepare(q).bind(...a).run(), q = async (s, ...a) => (await DB.prepare(s).bind(...a).all()).results, q1 = async (s, ...a) => (await q(s, ...a))[0];
await rig.as(null)("meta.info");
const A = rig.as((await rig.as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await rig.sha("brahmastra-demo") })).token);
const T = (fn) => rig.tryOp(fn);
let seq = 0;
const user = async (o) => { const id = o.id || "u75-" + (++seq);
  await sql(`INSERT INTO users (id, email, name, role, active, capacity, created_at, source, shift, assign_per_day, roster_status, exit_date, department, roster_kind, projects_json, designation, doj, off_at, reports_to)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, id, id + "@purview-healthcare.com", o.name, o.role || "user", o.active === 0 ? 0 : 1, o.capacity ?? 35, NOW, o.source || "manual", o.shift ?? "09:00-18:00",
    o.own ?? null, o.status || "Working", o.exit || "", o.dept ?? "AR", o.kind || "", JSON.stringify(o.projects || []), o.designation || (o.role === "supervisor" ? "Team Lead" : "AR Biller"), o.doj || "2026-01-05",
    o.off ?? null, o.boss || null);
  return id; };
const client = async (o) => { const id = o.id || "c75-" + (++seq);
  await sql("INSERT INTO clients (id, name, code, active, follow_up_days, created_at, team_json, auto_allocate, targets_json, roster_names_json) VALUES (?,?,?,?,30,?,?,?,?,?)",
    id, o.name, o.code || "", o.active === 0 ? 0 : 1, NOW, JSON.stringify(o.team || []), o.auto === 0 ? 0 : 1, JSON.stringify(o.targets || {}), JSON.stringify([o.name]));
  return id; };
const claim = async (o) => { const k = ++seq, id = o.id || "k75-" + k, no = o.no || "S75-" + k, at = o.at ?? NOW - 3600000;
  await sql(`INSERT INTO claims (id, client_id, match_key, claim_no, patient, payer, dos, balance, priority, tier, status_class, state, assigned_to, assigned_at, follow_up_on, escalated, escalated_by,
      urgent_at, urgent_to, created_at, updated_at, alt_key) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    id, o.client, "k:" + no.toLowerCase(), no, o.patient || "Testpatient, P" + k, o.payer || "Aetna", "2026-10-01", o.balance ?? 150, o.priority ?? 50, "Medium", "denied", o.state || (o.who ? "assigned" : "open"),
    o.who || null, o.who ? at : null, o.fu || "", o.esc ? 1 : 0, o.esc ? o.who : null, o.urgent ? at : null, o.urgent ? o.who : null, NOW, NOW, no.replace(/[^0-9]/g, ""));
  return id; };
const pw = await rig.sha("pw-s75");
const tokenOf = async (uid) => { const r = await rig.as(null)("auth.firstPassword", { user_id: uid, passHash: pw }).catch(() => rig.as(null)("auth.loginById", { user_id: uid, passHash: pw })); return rig.as(r.token); };
const URG = "(urgent_to IS NOT NULL AND urgent_to = assigned_to AND assigned_at <= urgent_at)";
const counted = "(urgent_at IS NOT NULL AND assigned_at = urgent_at)";
const work = { saag: { status: "Claim In Process", sub_status: "Need to allow some time", action: "EOB not Available/Requested EOB", bucket: "Payer", effective: "Pending-Collectible Insurance" },
  note: { source: "Portal", findings: "Claim is in process per the payer portal, EOB requested", action: "follow up" } };

// people and clients
const lead = await user({ name: "Tina Lead", role: "supervisor", source: "roster", kind: "lead", projects: [{ name: "Sunrise Test Clinic" }, { name: "Quiet Test Clinic" }, { name: "Short Test Clinic" }] });
const night = await user({ name: "Nita Night", shift: "18:30-03:30", projects: [{ name: "Sunrise Test Clinic" }] });
const day1 = await user({ name: "Dev Day", projects: [{ name: "Sunrise Test Clinic" }] });
const b1 = await user({ name: "Bela One", projects: [{ name: "Sunrise Test Clinic" }, { name: "Quiet Test Clinic" }, { name: "Closed Test Clinic" }] });
const b2 = await user({ name: "Bo Two", projects: [{ name: "Sunrise Test Clinic" }] });
const b3 = await user({ name: "Cy Three", projects: [{ name: "Sunrise Test Clinic" }] });
const leaver = await user({ name: "Lena Leaver", projects: [{ name: "Sunrise Test Clinic" }] });
const joiner = await user({ name: "Jo Joiner", doj: "2026-12-14", projects: [{ name: "Sunrise Test Clinic" }] });
const sun = await client({ name: "Sunrise Test Clinic", team: [night, day1, b1, b2, b3, leaver, joiner] });

S("1. A night shift's entry after midnight is worked on the shift's day; the follow-up counts from that day");
{
  const c1 = await claim({ client: sun, who: night }), c2 = await claim({ client: sun, who: day1 });
  const N = await tokenOf(night), D = await tokenOf(day1);
  // Tuesday 8 Dec, 02:00 India time: Nita's Monday night shift (18:30 to 03:30) is still on; the page sends the calendar day
  NOW = atIST(TUE, "02:00");
  const r = await T(() => N("queue.complete", { id: c1, ...work, today: TUE }));
  const row = await q1("SELECT last_worked_on, follow_up_on FROM claims WHERE id = ?", c1), note = await q1("SELECT follow_up_on FROM notes WHERE claim_id = ? AND kind = 'work'", c1);
  ok("saved at 02:00 during Monday's night shift: date worked Monday 7 Dec (not Tuesday)", r.ok && row.last_worked_on === MON, [r, row]);
  ok("its follow-up is Monday + 15 = Tuesday 22 Dec, on the claim, the entry and the answer", row.follow_up_on === "2026-12-22" && note.follow_up_on === "2026-12-22" && r.r.follow_up_on === "2026-12-22", [row, note, r.r && r.r.follow_up_on]);
  // the page's work form shows the same date
  const pageDay = vm.runInContext(`workDayISO("18:30-03:30", ${NOW})`, rig.app), pageDay2 = vm.runInContext(`workDayISO("09:00-18:00", ${NOW})`, rig.app);
  ok("the work form's day is the shift's day too (Monday); a day shift's is the calendar day", pageDay === MON && pageDay2 === TUE, [pageDay, pageDay2]);
  // a day shift at 10:00 on Tuesday: the calendar day, as before
  NOW = atIST(TUE, "10:00");
  const r2 = await T(() => D("queue.complete", { id: c2, ...work, today: TUE }));
  const row2 = await q1("SELECT last_worked_on, follow_up_on FROM claims WHERE id = ?", c2);
  ok("a day shift's entry is worked on the calendar day (Tuesday, follow-up Wednesday 23 Dec)", r2.ok && row2.last_worked_on === TUE && row2.follow_up_on === "2026-12-23", [r2, row2]);
  NOW = atIST(MON, "10:00");
}

S("2. An urgent claim moved to another biller stays urgent on the new biller's list");
{
  // Assign (alloc.reassign): Bela's urgent claim to Bo
  const u1 = await claim({ client: sun, who: b1, urgent: true }), plain = await claim({ client: sun, who: b1 });
  let r = await T(() => A("alloc.reassign", { ids: [u1, plain], user_id: b2 }));
  let c = await q1(`SELECT assigned_to, urgent_to, ${URG} AS urgent, ${counted} AS not_counted FROM claims WHERE id = ?`, u1);
  ok("Assign: the urgent claim is on Bo's list, still urgent (urgent_to moved with it)", r.ok && c.assigned_to === b2 && c.urgent_to === b2 && c.urgent === 1, [r, c]);
  ok("and it is not counted in Bo's day (as an urgent give)", c.not_counted === 1, c);
  const p = await q1(`SELECT ${URG} AS urgent FROM claims WHERE id = ?`, plain);
  ok("a claim that was not urgent does not become urgent", p.urgent === 0, p);
  const BO = await tokenOf(b2);
  const list = (await BO("queue.list", { day_from_ms: 0, today: MON })).rows;
  ok("on Bo's list it is on top, with its Urgent tag", list.length >= 2 && list[0].id === u1 && list[0].urgent === 1, list.map((x) => [x.id, x.urgent]));
  const tt = (await A("team.today", { client_id: sun, day: MON })).members.find((m) => m.id === b2);
  ok("Allocate's team does not count it in Bo's given today (only the plain claim)", tt && tt.given_today === 1, tt);
  // sharing out (Not logged in): Cy's urgent claim goes to someone in today and stays urgent
  const u2 = await claim({ client: sun, who: b3, urgent: true, priority: 99 });
  r = await T(() => A("team.shareOut", { user_id: b3, today: MON }));
  c = await q1(`SELECT assigned_to, ${URG} AS urgent, ${counted} AS not_counted FROM claims WHERE id = ?`, u2);
  ok("Not logged in, share out: the urgent claim moves to another biller and stays urgent, not counted in their day", r.ok && c.assigned_to && c.assigned_to !== b3 && c.urgent === 1 && c.not_counted === 1, [r, c]);
  await sql("DELETE FROM attendance WHERE user_id = ?", b3);
  // a Needs attention review that gives it to another biller
  const u3 = await claim({ client: sun, who: b1, urgent: true, esc: true });
  r = await T(() => A("attention.review", { id: u3, route: "other", user_id: b3, why: "Escalated by the biller", reviewed: "the payer portal and the EOB", findings: "the payer needs the corrected claim", next: "send the corrected claim today", today: MON }));
  c = await q1(`SELECT assigned_to, ${URG} AS urgent FROM claims WHERE id = ?`, u3);
  ok("Needs attention, review to another biller: still urgent on Cy's list", r.ok && c.assigned_to === b3 && c.urgent === 1, [r, c]);
  // given back to the same person: nothing changes (still counted the same way)
  const before = await q1("SELECT assigned_at, urgent_at FROM claims WHERE id = ?", u1);
  await T(() => A("alloc.reassign", { ids: [u1], user_id: b2 }));
  const after = await q1("SELECT assigned_at, urgent_at FROM claims WHERE id = ?", u1);
  ok("assigned again to the person who has it: its times stay as they were", before.assigned_at === after.assigned_at && before.urgent_at === after.urgent_at, [before, after]);
}

S("3. A leaver's claims back in the pool: the team lead's bell says how many were urgent");
{
  for (let i = 0; i < 5; i++) await claim({ client: sun, who: leaver, urgent: i < 3 });
  const r = await T(() => A("users.save", { id: leaver, active: false }));
  const back = await q1("SELECT COUNT(*) AS n FROM claims WHERE client_id = ? AND state = 'open' AND assigned_to IS NULL AND id IN (SELECT claim_id FROM claim_events WHERE kind = 'unassigned')", sun);
  const bell = (await q("SELECT text FROM user_notices WHERE user_id = ? AND text LIKE '%Lena Leaver%'", lead)).map((x) => x.text);
  ok("switched off: her 5 claims go back to the pool", r.ok && back.n === 5, [r, back]);
  ok("Tina (the client's team lead) gets one bell line: 5 claims, 3 of them urgent", bell.length === 1 && /5 claims of Sunrise Test Clinic went back to the pool; 3 of them were urgent/.test(bell[0]), bell);
  ok("the line carries counts only (no claim number or patient)", bell.length === 1 && !/S75-|Testpatient/.test(bell[0]), bell);
}

S("4. Undo of an upload puts back the balance, payer and other details it overwrote");
{
  const qc = await client({ name: "Quiet Test Clinic", team: [b1] });
  const row = (no, o) => ({ match_key: "u75:" + no, claim_no: no, patient: "Testpatient, Undo " + no, payer: o.payer, dos: "2026-09-01", balance: o.balance, status_class: "denied", tier: "Medium", priority: 40, file_status: o.st || "" });
  const up = (name, claims, kind = "fresh") => A("inventory.upload", { client_id: qc, kind, file_name: name, rows_read: claims.length, final: true, summary: {}, claims, today: MON });
  const f1 = await up("s75-october.xlsx", [row("S75-U1", { payer: "Aetna", balance: 100, st: "Denied" }), row("S75-U2", { payer: "Aetna", balance: 200, st: "Denied" }), row("S75-U3", { payer: "Aetna", balance: 300, st: "Denied" })]);
  const f2 = await up("s75-november.xlsx", [row("S75-U1", { payer: "Cigna", balance: 10, st: "Paid" }), row("S75-U2", { payer: "Cigna", balance: 20, st: "Paid" }), row("S75-U3", { payer: "Cigna", balance: 30, st: "Paid" }), row("S75-U4", { payer: "Humana", balance: 40 })]);
  const id = async (no) => (await q1("SELECT id FROM claims WHERE client_id = ? AND claim_no = ?", qc, no)).id;
  // a later file refreshes U3, so undoing the November file leaves U3 with the later file's values
  await up("s75-late.xlsx", [row("S75-U3", { payer: "BCBS", balance: 33, st: "Pending" })]);
  // U2 is worked after the November file: its balance and payer still go back, its date worked stays
  const u2 = await id("S75-U2");
  await A("alloc.reassign", { ids: [u2], user_id: b1, today: MON });
  const B1 = await tokenOf(b1);
  await B1("queue.complete", { id: u2, ...work, today: MON });
  const before = await q1("SELECT balance, payer, last_worked_on FROM claims WHERE id = ?", u2);
  const r = await T(() => A("inventory.undoBatch", { batch_id: f2.batch_id }));
  const got = async (no) => q1("SELECT balance, payer, file_status, batch_id, last_worked_on, follow_up_on FROM claims WHERE client_id = ? AND claim_no = ?", qc, no);
  const g1 = await got("S75-U1"), g2 = await got("S75-U2"), g3 = await got("S75-U3"), g4 = await got("S75-U4");
  ok("Undo: the claim the November file added (U4, untouched) is removed, as before", r.ok && !g4 && r.r.removed === 1, [r, g4]);
  ok("U1: balance, payer and file status are back to the October file's (100, Aetna, Denied)", g1 && g1.balance === 100 && g1.payer === "Aetna" && g1.file_status === "Denied" && g1.batch_id === f1.batch_id, g1);
  ok("U2 (worked after the November file): balance and payer back (200, Aetna); its date worked and follow-up stay (worked since)",
    g2 && g2.balance === 200 && g2.payer === "Aetna" && before.balance === 20 && g2.last_worked_on === MON && g2.last_worked_on === before.last_worked_on && g2.follow_up_on !== "", [before, g2]);
  ok("U3 (a later file refreshed it): keeps the later file's values (33, BCBS)", g3 && g3.balance === 33 && g3.payer === "BCBS", g3);
  ok("the answer counts the claims put back (2)", r.ok && r.r.restored === 2, r.r);
  const ev = await q1("SELECT text FROM claim_events WHERE claim_id = ? AND kind = 'state' AND text LIKE 'Upload undone%' ORDER BY at DESC LIMIT 1", await id("S75-U1"));
  ok("U1's history says the upload was undone and its details are back", ev && /back to what they were before s75-november\.xlsx/.test(ev.text), ev);
  const kept = await q1("SELECT COUNT(*) AS n FROM batch_prev WHERE batch_id = ?", f2.batch_id);
  ok("what the undone file kept for Undo is cleared", kept.n === 0, kept);
}

S("5. Nobody is given claims before their date of joining");
{
  const tm = (await A("team.today", { client_id: sun, day: MON })).members, jo = tm.find((m) => m.id === joiner);
  ok("Allocate's team lists Jo with joins 14 Dec and does not count her in (out)", jo && jo.joins === "2026-12-14" && jo.out === true, jo);
  const c = await claim({ client: sun });
  let r = await T(() => A("alloc.apply", { client_id: sun, assignments: [{ id: c, user_id: joiner }], today: MON }));
  ok("Assign (Allocate) to Jo: refused, \"joins on 12/14/2026\"", !r.ok && /Jo Joiner joins on 12\/14\/2026/.test(r.e), r);
  r = await T(() => A("alloc.reassign", { ids: [c], user_id: joiner, today: MON }));
  ok("Assign on the Claims page: refused the same way", !r.ok && /joins on 12\/14\/2026/.test(r.e), r);
  r = await T(() => A("alloc.urgent", { client_id: sun, ids: [c], user_ids: [joiner], today: MON }));
  ok("urgent allocation: refused the same way", !r.ok && /joins on 12\/14\/2026/.test(r.e), r);
  for (let i = 0; i < 20; i++) await claim({ client: sun, priority: 10 + i });
  r = await T(() => A("alloc.auto", { client_id: sun, today: MON }));
  const jn = await q1("SELECT COUNT(*) AS n FROM claims WHERE assigned_to = ?", joiner);
  ok("Allocate open claims now: claims go out, none to Jo", r.ok && r.r.applied > 0 && jn.n === 0 && !(r.r.perUser || []).some((p) => p.id === joiner), [r.r && r.r.applied, jn]);
  // the 5 PM allocation (fired at 17:00 India time on Monday)
  await sql("UPDATE claims SET state = 'open', assigned_to = NULL, assigned_at = NULL WHERE client_id = ? AND state = 'assigned' AND urgent_at IS NULL", sun);
  const keep = NOW; NOW = atIST(MON, "17:00");
  { const ps = []; await rig.worker.default.scheduled({ cron: "30,40,50 11 * * MON-FRI", scheduledTime: NOW }, { ...rig.backend.env }, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); }
  NOW = keep + 100000;
  const given = await q1("SELECT COUNT(*) AS n FROM claims WHERE client_id = ? AND assigned_to IS NOT NULL AND id IN (SELECT claim_id FROM claim_events WHERE kind = 'assigned' AND data_json LIKE '%auto5pm%')", sun);
  const jn2 = await q1("SELECT COUNT(*) AS n FROM claims WHERE assigned_to = ?", joiner);
  ok("the 5 PM allocation gives claims, none to Jo", given.n > 0 && jn2.n === 0, [given, jn2]);
}

S("6. A biller who left mid-month stays in Team status and the Stack report for the days they worked");
{
  // Lena left: her exit date is Thursday 3 Dec; she worked 4 claims on 1 to 3 Dec
  await sql("UPDATE users SET exit_date = '2026-12-03', off_at = ?, reports_to = ?, roster_status = 'Resigned' WHERE id = ?", atIST("2026-12-04", "09:00"), lead, leaver);
  await sql("UPDATE users SET reports_to = ? WHERE id IN (?, ?, ?)", lead, b1, b2, day1);
  const ks = (await q("SELECT id FROM claims WHERE client_id = ? LIMIT 4", sun)).map((x) => x.id);
  const days = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-03"];
  for (let i = 0; i < 4; i++) await sql("INSERT INTO notes (id, claim_id, user_id, user_name, kind, comment, created_at) VALUES (?,?,?,?,'work','worked',?)", "n75-" + i, ks[i], leaver, "Lena Leaver", atIST(days[i], "11:00"));
  const ts = await A("team.status", { from: "2026-12-01", to: MON, today: MON, tz_offset_min: 330 });
  const lena = ts.rows.find((x) => x.id === leaver);
  ok("This month on Team status: Lena is listed, left 3 Dec, with her 4 claims worked", lena && lena.left_on === "2026-12-03" && lena.worked === 4, lena && { left_on: lena.left_on, worked: lena.worked });
  ok("her target counts only her days (1 to 3 Dec: 3 working days of 35)", lena && lena.target === 105 && lena.days_out === 0, lena && { target: lena.target, out: lena.days_out });
  const today = await A("team.status", { from: MON, to: MON, today: MON, today_only: true, tz_offset_min: 330 });
  ok("Today on Team status: she is not listed (she is not here today)", !today.rows.some((x) => x.id === leaver));
  const before = await A("team.status", { from: "2026-12-04", to: MON, today: MON, tz_offset_min: 330 });
  ok("dates after she left: not listed", !before.rows.some((x) => x.id === leaver));
  const st = await A("stack.month", { month: "2026-12" });
  const sr = st.rows.find((x) => x.id === leaver);
  ok("the Stack report for December keeps her row: 3 working days, left 3 Dec, her claims achieved", sr && sr.working === 3 && sr.left_on === "2026-12-03" && sr.achieved === 4, sr && { working: sr.working, left: sr.left_on, achieved: sr.achieved });
  const nov = await A("stack.month", { month: "2026-11" });
  ok("November's report has her too (she worked the whole month)", nov.rows.some((x) => x.id === leaver));
}

S("7. A switched-off client takes no uploads and no allocation; its claims stay readable");
{
  const off = await client({ name: "Closed Test Clinic", team: [b1], active: 0 });
  const k = await claim({ client: off });
  const msg = /Closed Test Clinic is switched off \(inactive\)/;
  let r = await T(() => A("inventory.upload", { client_id: off, kind: "fresh", file_name: "s75-off.xlsx", rows_read: 1, final: true, summary: {}, claims: [{ match_key: "off:1", claim_no: "S75-OFF1", patient: "Testpatient, Off", balance: 10 }] }));
  ok("upload: refused with a plain message, nothing loaded", !r.ok && msg.test(r.e) && /nothing was loaded/.test(r.e) && !(await q1("SELECT id FROM claims WHERE claim_no = 'S75-OFF1'")), r);
  r = await T(() => A("alloc.plan", { client_id: off, today: MON }));
  ok("Allocate's preview: refused, \"its claims are not allocated\"", !r.ok && msg.test(r.e) && /its claims are not allocated/.test(r.e), r);
  r = await T(() => A("alloc.apply", { client_id: off, assignments: [{ id: k, user_id: b1 }], today: MON }));
  ok("Assign: refused the same way", !r.ok && msg.test(r.e), r);
  r = await T(() => A("alloc.auto", { client_id: off, today: MON }));
  ok("Allocate open claims now: nothing given, the same message", r.ok && r.r.applied === 0 && msg.test(r.r.reason), r);
  r = await T(() => A("alloc.urgent", { client_id: off, ids: [k], user_ids: [b1], today: MON }));
  ok("urgent allocation: refused", !r.ok && msg.test(r.e), r);
  r = await T(() => A("alloc.reassign", { ids: [k], user_id: b1, today: MON }));
  ok("Assign on the Claims page: refused", !r.ok && msg.test(r.e), r);
  const c = await q1("SELECT state, assigned_to FROM claims WHERE id = ?", k);
  ok("the claim is still open in the pool", c.state === "open" && !c.assigned_to, c);
  r = await T(() => A("claims.list", { client_id: off, state: "" }));
  ok("its claims are still listed (readable)", r.ok && r.r.rows.some((x) => x.id === k), r.ok ? r.r.rows.length : r);
}

S("9. The 5 PM line: short of the day's target uses the team lead's own number when set");
{
  // Sam has the team lead's own "Claims to assign a day" of 5; Tom has none (the client's AR target of 20); no open claims
  const sam = await user({ name: "Sam Own", own: 5, projects: [{ name: "Short Test Clinic" }] }), tom = await user({ name: "Tom Target", projects: [{ name: "Short Test Clinic" }] });
  await client({ name: "Short Test Clinic", team: [sam, tom], targets: { ar: 20 } });
  const TUE5 = atIST(TUE, "17:00"), keep = NOW; NOW = TUE5;
  { const ps = []; await rig.worker.default.scheduled({ cron: "30,40,50 11 * * MON-FRI", scheduledTime: NOW }, { ...rig.backend.env }, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); }
  NOW = keep + 200000;
  const line = (await q("SELECT text FROM user_notices WHERE user_id = ? AND text LIKE '5 PM allocation, Short Test Clinic%' ORDER BY at DESC", lead)).map((x) => x.text)[0];
  ok("the line counts Sam's own 5 and Tom's target 20: \"25 short of the day's target\" (was 40)", /no claims given \(no open claims\); 25 short of the day's target\./.test(line || ""), line);
}

S("Versions");
{
  const fs2 = await import("fs"), path2 = await import("path"), { REPO: R } = await import("./rig.mjs");
  const verOf = (re, t) => ((re.exec(t) || [])[1] || "0.0.0").split(".").map(Number), atLeast = (v, w) => v[0] !== w[0] ? v[0] > w[0] : v[1] !== w[1] ? v[1] > w[1] : v[2] >= w[2];
  const w = fs2.readFileSync(path2.join(R, "worker.js"), "utf8"), a = fs2.readFileSync(path2.join(R, "app", "app.jsx"), "utf8");
  ok("server 2.121.0 or later, page 2.135.0 or later", atLeast(verOf(/const VERSION = "(\d+\.\d+\.\d+)"/, w), [2, 121, 0]) && atLeast(verOf(/const APP_VERSION = "(\d+\.\d+\.\d+)"/, a), [2, 135, 0]));
}

Date.now = realNow;
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
for (const f of failed) console.log("FAILED: [" + f.section + "] " + f.name);
process.exit(failed.length ? 1 : 0);
