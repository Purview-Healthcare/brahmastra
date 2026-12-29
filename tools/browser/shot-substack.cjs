/* Pictures + checks of the Submission stack report and the Submission audit (owner, 23 Dec 2026: her Nov stack file and her Submission QA
   tracker; run by hand): the stack table, its compare, its Excel, a person's pop-up; the audit's claims, form, dashboard, Excel, rebuttal;
   a submitter's My quality. Made-up people and claims only. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), XLSX = (() => { try { return require("xlsx"); } catch (e) { return null; } })();
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots", SUN = "Sunrise Eye Care";
const P = (emp_id, name, position, department, reports_to) => ({ emp_id, name, position, function: "Operations", department, also_in_departments: "", status: "Working", project: SUN, also_on_projects: "", reports_to, shift: "", location: "Pune", doj: "2026-01-05", email: name.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com" });
const FEED = [P("V1", "Vera Verifier", "Agent", "Eligibility Verification", "Joseph Manager"), P("M1", "Joseph Manager", "Manager", "AR", ""), P("S1", "Quin Submit", "Team Lead", "Submission", "Joseph Manager"), P("S2", "Sia Submitter", "Agent", "Submission", "Quin Submit"), P("S3", "Ravi Submitter", "Agent", "Submission", "Quin Submit"), P("S4", "Meera Submitter", "Agent", "Submission", "Quin Submit"), P("A1", "Arun Lead", "Team Lead", "AR", "Joseph Manager"), P("A2", "Asha Biller", "Agent", "AR", "Arun Lead")];
const iso = (d) => d.toISOString().slice(0, 10), now = new Date(Date.now() + 5.5 * 3600000), M = iso(now).slice(0, 7), LM = iso(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 15))).slice(0, 7);
const wd = (m) => Array.from({ length: 31 }, (_, i) => new Date(m + "-01T12:00:00Z").getTime() + i * 86400000).map((t) => new Date(t)).filter((d) => iso(d).startsWith(m) && ![0, 6].includes(d.getUTCDay()) && iso(d) < iso(now)).map(iso);
const FLOOR = ["S2", "S3", "S4", "A2", "V1"].flatMap((emp, k) => [...wd(LM), ...wd(M)].map((date, i) => { const st = k === 1 && i % 9 === 4 ? "approved_leave" : k === 2 && i % 8 === 5 ? "late" : "present", on = st !== "approved_leave"; return { emp_id: emp, email: "", date, status: st, open: false, tof_min: on ? 486 - k * 14 : 0, logged_min: on ? 530 : 0, break_min: on ? 40 + (i % 11 === 3 ? 30 : 0) : 0, guard: false, idle_min: 3, locked_min: 0 }; }));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = 8783; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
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
  const tok = await p.evaluate(async ({ FEED, D, L }) => {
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
    let e = 0; for (const [w, d] of [["Ravi Submitter", D[2]], ["Ravi Submitter", D[5]], ["Meera Submitter", D[3]], ["Sia Submitter", L[4]], ["Ravi Submitter", L[4]]]) await sql("INSERT INTO escalations (id, client_id, sr, day, dept, is_error, error_by_id, error_by_name, created_at) VALUES (?,?,?,?,'Submission','Y',?,?,?)", "e" + (++e), sun.id, e, d, U(w), w, Date.now());
    window.__setToken(out.S1); const ls = (await rpc("sqa.list", { month: D[0].slice(0, 7), f: "todo" })).rows, it = (r) => ({ ledger_id: r.ledger_id, rid: r.rid });
    const take = (w, n) => ls.filter((r) => r.emp === w).slice(4, 4 + n); for (const [w, n] of [["S2", 14], ["S3", 12], ["S4", 11]]) await rpc("sqa.save", { items: take(w, n).map(it) });
    const x = (w, i) => it(ls.filter((r) => r.emp === w)[20 + i]);
    await rpc("sqa.save", { items: [x("S2", 0)], wrong: [{ key: "modifier", note: "Modifier 25 is missing on the exam line" }], error_type: "Minor", rca: "Rushed at the end of the day" });
    await rpc("sqa.save", { items: [x("S2", 1)], wrong: [{ key: "insurance", note: "Billed to the medical plan, it is a vision claim" }], error_type: "Critical" });
    await rpc("sqa.save", { items: [x("S3", 0)], wrong: [{ key: "notes", note: "No note on why it was put on hold" }, { key: "pdf", note: "PDF is not in the Teams folder" }], error_type: "Minor" });
    await rpc("sqa.save", { items: [x("S4", 0)], wrong: [{ key: "charges", note: "Two units billed, the chart says one" }], error_type: "Major" }); await rpc("sqa.save", { items: [x("S4", 1)], wrong: [{ key: "notes", note: "The note is on the wrong claim" }], error_type: "Minor" });
    for (const [n, v] of [["Sia Submitter", "98"], ["Ravi Submitter", "91"]]) await rpc("stack.save", { month: D[0].slice(0, 7), user_id: U(n), field: "pkt", value: v });
    window.__setToken(out.S2); const mine = (await rpc("sqa.mine")).rows; await rpc("sqa.rebut", { id: mine.find((a) => a.critical).id, reason: "The patient has no vision plan, the medical one is right" });
    await window.__flush(); return out;
  }, { FEED, D: wd(M), L: wd(LM) });
  const as = async (k, hash) => { await p.evaluate((x) => { window.__setToken(x); sessionStorage.setItem("brahmastra2:token", x); }, tok[k]); await p.reload(); await t(3000); await p.evaluate((h) => { document.documentElement.setAttribute("data-theme", "gold"); location.hash = h; }, hash); await t(3500); await p.addStyleTag({ content: ".help-bot{visibility:hidden!important}" }); };
  const main = () => p.innerText(".main"), dl = async (sel, name) => { const [d] = await Promise.all([p.waitForEvent("download"), p.locator(sel).first().click()]); const f = path.join(OUT, name); await d.saveAs(f); return f; };

  await as("S1", "#/dashboard?month=" + M); let tx = await main();
  ok("the stack: escalations, audit score, a total, no In process", /Escalations/i.test(tx) && /% in \d+ audits/.test(tx) && !/In process/.test(tx) && /Sia Submitter/.test(tx), tx.slice(0, 900));
  await shot("1-stack"); await dl('button:has-text("Download Excel")', "stack.xlsx");
  await p.locator("tr.click:has-text('Ravi Submitter')").first().click(); await t(700); tx = await p.innerText(".modal"); ok("the person: escalations with their days, filed 1 / others 0.5", /2 escalations that are their error/.test(tx) && /counts 1, any other row worked 0.5/.test(tx) && /gives no points/.test(tx), tx); await shot("2-stack-person"); await p.keyboard.press("Escape"); await t(400);
  await p.locator('button:has-text("How it is worked out")').click(); await t(500); tx = await p.innerText(".modal"); ok("the points are her November sheet's", /November stack sheet/.test(tx) && /Quality \(escalations\)/.test(tx), tx.slice(0, 500)); await p.keyboard.press("Escape"); await t(400);
  await p.locator('button[role="radio"]:has-text("Last month")').click(); await t(2500); tx = await main(); ok("the compare: escalations before and now", /Escalations/i.test(tx) && /esc\. →/.test(tx) && /What changed/.test(tx), tx.slice(0, 900)); await shot("3-stack-compare"); await dl('button:has-text("Excel of the compare")', "compare.xlsx");
  await as("M1", "#/dashboard?month=" + M); tx = await main(); ok("the manager's All my people: Submission is ranked", /Sia Submitter/.test(tx) && !/In process/.test(tx), tx.slice(0, 700)); await shot("4-all-my-people");
  await p.locator(".main button:has-text('Submission')").first().click(); await t(2500); const tl = p.locator('button[role="tab"]:has-text("Team lead stack")'); ok("the manager has the team lead stack", await tl.count() > 0); if (await tl.count()) { await tl.click(); await t(600); tx = await main(); ok("the team lead row: team done / expected and escalations", /Quin Submit/.test(tx) && /team done \/ expected/i.test(tx), tx.slice(0, 600)); await shot("5-team-lead-stack"); }

  await as("S1", "#/qaaudit"); tx = await main(); ok("the audit opens on Claims", /To audit/.test(tx) && /TST-7/.test(tx) && !/In process/.test(tx), tx.slice(0, 600));
  await p.locator('.main tbody input[type="checkbox"]').nth(0).check(); await p.locator('.main tbody input[type="checkbox"]').nth(1).check(); await t(300); await shot("6-audit-claims"); await p.locator('button:has-text("No error on all 2")').click(); await t(1500); ok("two marked No error", /2 claims audited/.test(await p.innerText("body")));
  await p.locator('.main tbody button:has-text("Audit")').first().click(); await t(700); await p.locator('[aria-label="ICD / Diagnosis Codes"] button:has-text("Wrong")').click(); await t(300);
  ok("saving waits for what is wrong", await p.locator('.modal button:has-text("Save audit")').isDisabled()); await p.locator('textarea[aria-label^="ICD"]').fill("The diagnosis does not support the exam"); await p.locator('.modal [aria-label="Error type"] button:has-text("Major")').click(); await t(300); tx = await p.innerText(".modal"); ok("ten of eleven: 90.9%", /90\.9%/.test(tx) && /10 of 11 right/.test(tx), tx); await shot("7-audit-form");
  await p.locator('.modal button:has-text("Save audit")').click(); await t(1500); ok("saved", !(await p.locator(".modal").count()));
  await p.locator('.main button:has-text("Dashboard")').first().click(); await t(2500); tx = await main(); ok("the dashboard: score, people, most wrong, production", /Team score/i.test(tx) && /What was wrong most/.test(tx) && /Production against the target/.test(tx), tx.slice(0, 700)); await shot("8-audit-dashboard");
  await p.locator('button[aria-label="Stage of Meera Submitter"]').click(); await t(500); await p.locator(".modal select").selectOption("pip"); await p.locator(".modal input.input").fill("Still under 95% after Observation"); await t(200);
  ok("PIP waits for the steps", await p.locator('.modal button:has-text("Save")').isDisabled()); await shot("8b-pip-form"); await p.locator('.modal input[type="checkbox"]').check(); await p.locator('.modal button:has-text("Save")').click(); await t(2000);
  ok("PIP required: Yes on the dashboard", /Yes/.test(await p.locator(".main tr:has-text('Meera Submitter')").first().innerText())); await shot("8c-pip-dashboard");
  const f = await dl('button:has-text("Excel (your tracker)")', "tracker.xlsx"); if (XLSX) { const wb = XLSX.readFile(f); ok("the Excel has her tracker's sheets", wb.SheetNames.join() === "Master_Scorecard,Daily_Lean_Audit,Daily_Summary_Tracker,User_Monthly_Summary,Rebuttal_Tracker", wb.SheetNames); const um = XLSX.utils.sheet_to_json(wb.Sheets.User_Monthly_Summary), pv = (x) => (um.find((y) => y["Agent Name"] === x) || {})["PIP Required (Yes/No)"]; ok("PIP Required is filled", pv("Meera Submitter") === "Yes" && um.every((y) => y["PIP Required (Yes/No)"]), JSON.stringify(um)); }
  await p.locator('.main button:has-text("Rebuttals")').first().click(); await t(1500); ok("the rebuttal waits for an answer", /Rebuttal waiting/.test(await main())); await p.locator('.main button:has-text("Answer")').click(); await t(400); await p.locator(".modal textarea").fill("Right, there is no vision plan"); await p.locator('.modal button:has-text("Agree (take")').click(); await t(1500); ok("answered", /Rebuttal agreed/.test(await main()));
  await p.locator('.main button:has-text("Rework")').first().click(); await t(1200); ok("the errors to fix", /Rework to do/.test(await main())); await p.locator('.main button:has-text("Error list")').first().click(); await t(500); ok("the 11 points", /PDF in Teams/.test(await main()));
  await as("S2", "#/deskqa"); tx = await main(); ok("the submitter's My quality: their score and error, Fixed it", /My submission quality this month/i.test(tx) && /Modifier 25/.test(tx) && /Fixed it/.test(tx), tx.slice(0, 900)); await shot("9-my-quality");
  await p.locator('button:has-text("Fixed it")').first().click(); await t(400); await p.locator(".modal textarea").fill("Added the modifier and sent it again"); await p.locator('.modal button:has-text("Save")').click(); await t(1500); ok("marked fixed", /Fixed /.test(await main()));
  ok("no stack card in My quality (owner, 29 Dec 2026)", !(await p.locator(".main .stk-mine").count()));
  // My performance, a tab of its own for every user (page 2.300.0)
  for (const [k, who, unit] of [["S2", "submitter", /Submitted/i], ["A2", "AR biller", /Claims \+ tasks/i], ["V1", "verifier", /Verified/i]]) {
    await as(k, "#/mystack"); tx = await main(); ok("the " + who + "'s My performance: stack, production, quality, breaks, time on floor, day by day", /MY STACK/i.test(tx) && /Production/i.test(tx) && /Quality/i.test(tx) && /Attendance/i.test(tx) && /Time on floor a day/i.test(tx) && /Break a day/i.test(tx) && /How it was worked out/i.test(tx) && /Day by day/i.test(tx) && unit.test(tx) && /\d+ min/.test(tx), tx.slice(0, 1200));
    ok("the tab is on their bar", /My performance/.test(await p.innerText("header, nav, .topbar").catch(() => p.innerText("body"))));
    await p.screenshot({ path: path.join(OUT, "10-my-performance-" + k + ".png"), fullPage: true }); }
  ok("no page error", !errs.length, errs.join(" | "));
  await b.close(); console.log(bad ? bad + " failed" : "all passed"); process.exit(bad ? 1 : 0);
})();
