/* Pictures + checks of a NAEC submitter's earlier work as a count by date (owner, 29 Dec 2026; run by hand): My work, and Done today on
   Regular submissions. Made-up people and claims only. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), XLSX = (() => { try { return require("xlsx"); } catch (e) { return null; } })();
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots", SUN = "Sunrise Eye Care";
const P = (emp_id, name, position, department, reports_to) => ({ emp_id, name, position, function: "Operations", department, also_in_departments: "", status: "Working", project: SUN, also_on_projects: "", reports_to, shift: "", location: "Pune", doj: "2026-01-05", email: name.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com" });
const FEED = [P("V1", "Vera Verifier", "Agent", "Eligibility Verification", "Joseph Manager"), P("M1", "Joseph Manager", "Manager", "AR", ""), P("S1", "Quin Submit", "Team Lead", "Submission", "Joseph Manager"), P("S2", "Sia Submitter", "Agent", "Submission", "Quin Submit"), P("S3", "Ravi Submitter", "Agent", "Submission", "Quin Submit"), P("S4", "Meera Submitter", "Agent", "Submission", "Quin Submit"), P("A1", "Arun Lead", "Team Lead", "AR", "Joseph Manager"), P("A2", "Asha Biller", "Agent", "AR", "Arun Lead")];
const iso = (d) => d.toISOString().slice(0, 10), now = new Date(Date.now() + 5.5 * 3600000), M = iso(now).slice(0, 7), LM = iso(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 15))).slice(0, 7);
const wd = (m) => Array.from({ length: 31 }, (_, i) => new Date(m + "-01T12:00:00Z").getTime() + i * 86400000).map((t) => new Date(t)).filter((d) => iso(d).startsWith(m) && ![0, 6].includes(d.getUTCDay()) && iso(d) < iso(now)).map(iso);
const FLOOR = ["S2", "S3", "S4", "A2", "V1"].flatMap((emp, k) => [...wd(LM), ...wd(M)].map((date, i) => { const st = k === 1 && i % 9 === 4 ? "approved_leave" : k === 2 && i % 8 === 5 ? "late" : "present", on = st !== "approved_leave"; return { emp_id: emp, email: "", date, status: st, open: false, tof_min: on ? 486 - k * 14 : 0, logged_min: on ? 530 : 0, break_min: on ? 40 + (i % 11 === 3 ? 30 : 0) : 0, guard: false, idle_min: 3, locked_min: 0 }; }));
const NMS = ["Alex Sample", "Blair Example", "Casey Demo", "Drew Testcase"];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = 8786; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, acceptDownloads: true }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route(/supabase\.co/, (r) => { const u = r.request().url(), q = (() => { try { return JSON.parse(r.request().postData() || "{}"); } catch (e) { return {}; } })();
    return r.fulfill({ contentType: "application/json", body: JSON.stringify(u.includes("holidays") ? { ok: true, holidays: [] } : { ok: true, rows: u.includes("brahmastra_roster") ? FEED : u.includes("brahmastra_floor") ? FLOOR.filter((x) => (!q.p_from || x.date >= q.p_from) && (!q.p_to || x.date <= q.p_to)) : [] }) }); });
  await p.route(/script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: "{}" }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms); let bad = 0;
  const ok = (n, c, x) => { console.log((c ? "PASS " : "FAIL ") + n + (c || x === undefined ? "" : " -> " + String(x).slice(0, 500))); if (!c) bad++; };
  const shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png") });
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const tok = await p.evaluate(async ({ FEED, D, L, T }) => {
    const rpc = window.__rpc, sha = window.__sha, sql = window.__sql; await rpc("roster.syncShastra");
    const out = {}, us = (await rpc("users.list")).users, U = (n) => us.find((u) => u.name === n).id;
    for (const f of FEED.filter((x) => ["S1", "S2", "M1", "A2", "V1"].includes(x.emp_id))) { await rpc("auth.firstPassword", { user_id: U(f.name), passHash: await sha("pw") }); out[f.emp_id] = (await rpc("auth.login", { email: f.email, passHash: await sha("pw") })).token; }
    const sun = (await rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
    await rpc("clients.saveResponsibility", { client_id: sun.id, dept: "submission", mode: "person", lead: U("Quin Submit") });
    await rpc("clients.setDeskTarget", { client_id: sun.id, kind: "submission", target: 6, reason: "agreed with the client" });
    let k = 0; const WHO = [["S2", 6.4], ["S3", 5.6], ["S4", 4.9]], NEXT = ["Submitted - AR follow up", "Submitted - AR follow up", "Submitted - AR follow up", "On hold", "Submitted - AR follow up", "Need AR assistance"], PAY = ["Blue Test Plan", "Green Test Health", "Vision Test Care"], NM = ["Alex Sample", "Blair Example", "Casey Demo", "Drew Testcase", "Emery Sample", "Finley Demo"];
    for (const [m, days] of [[0, L], [1, D]]) { const lg = "lgsub" + m; await sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at) VALUES (?,?,'submission',?,'Submission','live',?)", lg, sun.id, days[0].slice(0, 7), Date.now());
      for (const [w, per] of WHO) { let n = 0; for (const [i, d] of days.entries()) while (n < (i + 1) * (per + (m ? 0 : w === "S2" ? -1.2 : 0.6))) { n++; k++; const next = NEXT[k % 6];
        await sql("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_no, emp_id, next_step, status, first_at, updated_at, work_day) VALUES (?,?,?,?,?,?,?,'closed',?,?,?)", lg, "r" + k, k + 2, JSON.stringify({ "Claim # / Invoice": "TST-" + (70000 + k), "Patient name": NM[k % 6], DOS: d, "Account # / MRN": "A" + (4000 + k), Location: ["North Clinic", "South Clinic"][k % 2], Payer: PAY[k % 3], CPT: ["92014", "92015", "D0120"][k % 3], Billed: 90 + (k % 7) * 25, "Submission type": "Fresh", Mode: "EDI", Status: next.startsWith("Submitted") ? "Submitted" : "" }), "TST-" + (70000 + k), w, next, Date.now(), Date.now(), d); } } }
    await sql("UPDATE clients SET code = 'NAEC' WHERE id = ?", sun.id); await sql("UPDATE ledgers SET month = ? WHERE id = 'lgsub1'", T.slice(0, 7));
    const row = (id, no, next, day, st, c) => sql("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_no, emp_id, emp_name, next_step, status, first_at, updated_at, work_day, category) VALUES ('lgsub1',?,?,?,?,'S2','Sia Submitter',?,?,?,?,?,'Regular submission')", id, no, JSON.stringify({ "Claim # / Invoice": c, "Patient name": NM[no % 6], DOS: L[3], Payer: PAY[no % 3], Billed: 120, Status: /^Submitted/.test(next) ? "Submitted" : "", Comment: next ? "Sent on the portal today" : "" }), c, next, st, Date.now(), Date.now(), day);
    for (let q = 0; q < 4; q++) await row("tdy" + q, 900 + q, q < 3 ? "Submitted - AR follow up" : "Not submitted", T, "recorded", "TST-9000" + q);
    for (let q = 0; q < 5; q++) await row("pnd" + q, 920 + q, "", "", "todo", "TST-9100" + q);
    await sql("UPDATE ledger_rows SET next_step = CASE k WHEN 1 THEN 'Not submitted' WHEN 2 THEN 'Need client assistance' ELSE next_step END FROM (SELECT rid AS kr, row_no % 11 AS k FROM ledger_rows WHERE ledger_id = 'lgsub1') WHERE kr = rid AND ledger_id = 'lgsub1' AND rid LIKE 'r%'").catch((e) => console.log(e.message));
    let e = 0; for (const [w, d] of [["Ravi Submitter", D[2]], ["Ravi Submitter", D[5]], ["Meera Submitter", D[3]], ["Sia Submitter", L[4]], ["Ravi Submitter", L[4]]]) await sql("INSERT INTO escalations (id, client_id, sr, day, dept, is_error, error_by_id, error_by_name, created_at) VALUES (?,?,?,?,'Submission','Y',?,?,?)", "e" + (++e), sun.id, e, d, U(w), w, Date.now());
    await window.__flush(); return out;
  }, { FEED, D: wd(M), L: wd(LM), T: iso(now) });
  const as = async (k, hash) => { await p.evaluate((x) => { window.__setToken(x); sessionStorage.setItem("brahmastra2:token", x); }, tok[k]); await p.reload(); await t(3000); await p.evaluate((h) => { document.documentElement.setAttribute("data-theme", "gold"); location.hash = h; }, hash); await t(3500); await p.addStyleTag({ content: ".help-bot{visibility:hidden!important}" }); const g = p.locator('.overlay button:has-text("Start my day")').first(); if (await g.count()) { await g.click(); await t(600); await p.evaluate((h) => { location.hash = h; }, hash); await t(2500); } };
  const main = () => p.innerText(".main"), dl = async (sel, name) => { const [d] = await Promise.all([p.waitForEvent("download"), p.locator(sel).first().click()]); const f = path.join(OUT, name); await d.saveAs(f); return f; };

  const sun = await p.evaluate(async () => (await window.__rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name)).id);
  await as("S2", "#/history"); let tx = await main();
  ok("My work: a count for each day, no claim", /my production by date/i.test(tx) && !/TST-/.test(tx) && !NMS.some((n) => tx.includes(n)), tx.slice(0, 900));
  await p.locator('.main button:has-text("This month")').first().click(); await t(2000); tx = await main(); const n = await p.locator('[aria-label="My production by date"] tbody tr').count(); ok("a month of days and a total", n > 5 && /Total, \d+ days/.test(tx), n); console.log(tx.slice(0, 700));
  await shot("1-my-work-month");
  await as("S2", "#/handoffs?board=ledger&client_id=" + sun); tx = await main(); ok("Regular submissions: Pending and Done today only", /Pending 5/.test(tx) && /Done today 4/.test(tx) && !/Everyone's rows/.test(tx) && !/Completed/.test(tx), tx.slice(0, 900)); await shot("2-pending");
  await p.locator('[aria-label="My claims"] .chip:has-text("Done today")').click(); await t(700); tx = await main(); ok("today's claims only", (await p.locator("table.t tbody tr").count()) === 4 && !/TST-7/.test(tx)); await shot("3-done-today");
  await as("S1", "#/handoffs?board=ledger&client_id=" + sun); tx = await main(); ok("the supervisor still sees every row", /TST-7/.test(tx), tx.slice(0, 500));
  await as("S1", "#/history"); ok("the supervisor's My work is as before", !/production by date/i.test(await main()));
  console.log("errors:", errs.slice(0, 5)); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})();
