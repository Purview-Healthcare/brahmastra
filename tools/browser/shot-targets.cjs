/* Pictures of Manage › Team › Targets for a posting team lead (not a check; run by hand). Made-up people and checks only. */
const { chromium } = require("playwright");
const path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
const P = (emp_id, name, o = {}) => Object.assign({ emp_id, name, position: "Agent", function: "Operations", department: "Posting", also_in_departments: "", status: "Working", project: "Sunrise Eye Care", also_on_projects: "", reports_to: "Paula Postlead", shift: "", location: "Pune", doj: "2026-03-01", exit_date: null, email: name.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com" }, o);
const FEED = [P("PT0", "Paula Postlead", { position: "Team Lead", reports_to: "" }), P("PT1", "Asha Testperson"), P("PT2", "Bina Testperson"), P("PT3", "Chand Testperson", { status: "OJT" }), P("PT4", "Dev Testperson", { status: "Training" }),
  P("MG1", "Maya Testmanager", { position: "Manager", reports_to: "" }), P("AR1", "Arun Sampleperson", { department: "AR", reports_to: "Maya Testmanager" }),
  P("SB1", "Sam Sampleperson", { department: "Submission", reports_to: "Maya Testmanager" }), P("SB2", "Sia Sampleperson", { department: "Submission", reports_to: "Maya Testmanager", status: "OJT" }),
  P("EV1", "Eva Sampleperson", { department: "Eligibility Verification", reports_to: "Maya Testmanager" }), P("EV2", "Eli Sampleperson", { department: "Eligibility Verification", reports_to: "Maya Testmanager", status: "OJT" })];
(async () => {
  const PORT = 8774; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1360, height: 800 }, deviceScaleFactor: 2, reducedMotion: "reduce" }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route("https://qhbgshnqugxqiwdywsas.supabase.co/**", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, rows: FEED }) }));
  await p.route(/brahmastra_(live|floor)/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ code: "PGRST202", message: "not set up" }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms), shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png") });
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const tok = await p.evaluate(async () => {
    const rpc = window.__rpc; await rpc("roster.syncShastra"); const us = (await rpc("users.list")).users, U = (n) => us.find((u) => u.name.startsWith(n));
    const db = (await getLocalBackend()).env.DB, sun = (await rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name)), now = Date.now(), iso = (ms) => new Date(ms + 330 * 60000).toISOString().slice(0, 10), today = iso(now), month = today.slice(0, 7);
    await db.prepare("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at) VALUES ('lg1', ?, 'posting', ?, 'Month', 'live', ?)").bind(sun.id, month, now).run();
    const pay = { PT1: 7900, PT2: 8200, PT3: 3900, PT4: 1900 }; let n = 0;
    for (let d = 1; d <= Number(today.slice(8)); d++) { const day = month + "-" + String(d).padStart(2, "0"), w = new Date(day + "T12:00:00Z").getUTCDay(); if (w === 0 || w === 6) continue;
      for (const [emp, amt] of Object.entries(pay)) { n++; await db.prepare("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_no, emp_id, emp_name, next_step, status, first_at, updated_at, work_day) VALUES ('lg1',?,?,?,?,?,'','Posted - closed','closed',?,?,?)")
        .bind("r" + n, n + 2, JSON.stringify({ Paid: day === today ? Math.round(amt / 2) : amt + (n % 5) * 60 }), "T-" + n, emp, now, now, day).run(); } }
    const mail = U("Paula").email; await rpc("auth.firstPassword", { user_id: U("Paula").id, passHash: await window.__sha("pw") }); const s = await rpc("auth.login", { email: mail, passHash: await window.__sha("pw") }); window.__setToken(s.token);
    await rpc("team.setTargets", { kind: "usual", day: month + "-01", reason: "usual targets", rows: [["Asha", 8000, 98], ["Bina", 8000, 98], ["Chand", 4000, 95], ["Dev", 2000, 90]].map(([a, prod, qa]) => ({ user_id: U(a).id, prod, qa })) });
    // the same page for a manager over Submission and Eligibility Verification
    await db.prepare("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at) VALUES ('lg2', ?, 'submission', ?, 'Month', 'live', ?)").bind(sun.id, month, now).run();
    for (let d = 1; d <= Number(today.slice(8)); d++) { const day = month + "-" + String(d).padStart(2, "0"), w = new Date(day + "T12:00:00Z").getUTCDay(); if (w === 0 || w === 6) continue;
      for (const [emp, k] of [["SB1", 41], ["SB2", 17]]) for (let i = 0; i < (day === today ? k >> 1 : k); i++) { n++; await db.prepare("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_no, emp_id, emp_name, next_step, status, first_at, updated_at, work_day) VALUES ('lg2',?,?,'{}',?,?,'','','closed',?,?,?)").bind("r" + n, n, "T-" + n, emp, now, now, day).run(); }
      for (const [emp, nm, k] of [["EV1", "Eva Sampleperson", 25], ["EV2", "Eli Sampleperson", 12]]) for (let i = 0; i < (day === today ? k >> 1 : k); i++) { n++; await db.prepare("INSERT INTO dentalev_rows (id, client_id, month, day, emp_id, verifier, patient, form_type, status, at) VALUES (?,?,?,?,?,?,?,'Full Form','Eligible',1)").bind("e" + n, sun.id, month, day, emp, nm, "Test Patient " + n).run(); } }
    await rpc("auth.firstPassword", { user_id: U("Maya").id, passHash: await window.__sha("pw") }); const m = await rpc("auth.login", { email: U("Maya").email, passHash: await window.__sha("pw") }); window.__setToken(m.token);
    await rpc("team.setTargets", { kind: "usual", day: month + "-01", reason: "Usual targets for the month", rows: [["Sam", 40], ["Eva", 25]].map(([a, prod]) => ({ user_id: U(a).id, prod })) });
    await rpc("team.setTargets", { kind: "usual", day: month + "-01", reason: "On OJT, goes up next month", rows: [["Sia", 20], ["Eli", 12]].map(([a, prod]) => ({ user_id: U(a).id, prod })) });
    await rpc("team.setTargets", { kind: "day", day: today, reason: "Low inflow today", rows: [{ user_id: U("Sam").id, prod: 25 }] });
    await window.__flush(); window.__maya = m.token; return [s.token, m.token];
  });
  await p.evaluate(([tok, theme]) => { sessionStorage.setItem("brahmastra2:token", tok); localStorage.setItem("brahmastra:prefs", JSON.stringify({ theme, text: "normal" })); }, [tok[0], process.env.THEME || "gold"]);
  await p.goto(url + "#/team"); await p.reload(); await t(6000);
  for (const w of ["Later", "Skip for now", "Close"]) { const x = p.locator('.overlay button:has-text("' + w + '")').first(); if (await x.count()) { await x.click().catch(() => {}); await t(500); } }
  await shot("1-targets");
  await p.locator(".tg-inflow input").fill("10000"); await p.click(".tg-inflow button"); await t(500); await shot("2-comment-must"); await p.fill(".tg-save input", "High inflow today, finish the same day");
  await p.click('button:has-text("Save targets")'); await t(3500); await shot("3-saved");
  await p.click('.tg-table button:has-text("History")'); await t(1200); await shot("4-history"); await p.keyboard.press("Escape"); await t(400);
  await p.click('button:has-text("Accounts & sign-in")'); await t(1200); await shot("5-accounts");
  await p.goto(url + "#/dashboard"); await t(4000); await shot("6-team-status");
  await p.goto(url + "#/team"); await p.setViewportSize({ width: 390, height: 800 }); await t(2500); await p.screenshot({ path: path.join(OUT, "7-phone.png"), fullPage: true });
  await p.setViewportSize({ width: 1360, height: 800 }); await p.evaluate((x) => sessionStorage.setItem("brahmastra2:token", x), tok[1]); await p.goto(url + "#/team"); await p.reload(); await t(6000);
  for (const w of ["Later", "Skip for now", "Close"]) { const x = p.locator('.overlay button:has-text("' + w + '")').first(); if (await x.count()) { await x.click().catch(() => {}); await t(500); } }
  await p.click('.tg-bar button:has-text("Submission")'); await t(700); await shot("8-submission"); await p.click('.tg-bar button:has-text("Eligibility")'); await t(700); await shot("9-ev");
  console.log("errors:", errs.slice(0, 5));
  await b.close(); process.exit(0);
})();
