/* Pictures of the EV page's dates and filters (page 2.289.0) (not a check; run by hand). Made-up people only. */
const { chromium } = require("playwright"); const fs = require("fs"); const path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = Number(process.env.BROWSER_PORT) || 8794; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const p = await (await b.newContext({ viewport: { width: 1500, height: 1150 }, deviceScaleFactor: 1.5 })).newPage(); await routeCdn(p);
  await p.route(/supabase\.co|brahmastra_live|script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: '{"ok":false}' }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); const t = (ms) => p.waitForTimeout(ms);
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  console.log(JSON.stringify(await p.evaluate(async () => {
    const cs = (await window.__rpc("clients.list")).clients, me = (await window.__rpc("auth.me")).user, out = [];
    const us = (await window.__rpc("users.list")).users.filter((u) => u.role === "user").slice(0, 5); let k = 0;
    for (const u of us) await window.__sql("UPDATE users SET emp_id = ?, department = 'Eligibility Verification', reports_to_name = ? WHERE id = ?", "EV90" + (++k), k < 4 ? "Tara Lead" : "Omar Lead", u.id);
    const iso = (d) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10), month = iso(0).slice(0, 7), dd = Number(iso(0).slice(8)); let n = 0;
    const CK = ["Form Uploaded in PMS", "TAT Maintained", "Plan Details Correct", "Frequency Correct", "Notes Clear"], FT = ["Full Form", "Full Form", "Short Form", "Recently Verified"];
    for (const [ci, name, ppl] of [[0, "Sample Dental One", [1, 2, 3]], [1, "Sample Dental Two", [3, 4]]]) {
      const c = cs[ci]; if (!c) continue;
      await window.__sql("UPDATE clients SET name = ?, scope_json = '[\"ev\"]', ev_mode = 'person', targets_json = '{\"ev\":12}', ev_lead = ? WHERE id = ?", name, me.id, c.id);
      const rows = [];
      for (let d = 1; d <= dd; d++) for (const e of ppl) for (let i = 0; i < 9 + (e * d) % 6; i++) rows.push({ day: month + "-" + String(d).padStart(2, "0"), emp_id: "EV90" + e, patient: "Test " + (++n), payer: "Test Payer " + (i % 5), form_type: FT[i % 4], status: d === dd && i % 4 === 3 ? "" : "Eligible", location: i % 2 ? "North" : "South", urgent: i % 7 === 0 });
      for (let i = 0; i < 4; i++) rows.push({ day: month + "-02", emp_id: "", patient: "Test " + (++n), payer: "Test Payer", form_type: "Full Form", status: "Eligible", location: "North" });
      out.push(await window.__rpc("dentalev.upload", { client_id: c.id, month, file: name + " " + month + ".xlsx", sheet: "Sheet1", rows }));
      const qa = [];
      for (const e of ppl.filter((x) => x !== 2)) for (let i = 0; i < 9; i++) { const bad = (i * e) % 4 === 1 ? [CK[(i + e) % 5]] : i === 6 ? [CK[0], CK[4]] : [];
        qa.push({ day: month + "-" + String(Math.max(1, dd - i)).padStart(2, "0"), emp_id: "EV90" + e, auditor: i % 2 ? "Auditor Asha" : "Auditor Ben", patient: "Test q" + (++n), score: Math.round((1 - bad.length / 9) * 1000) / 10, error: bad.join("; "), fatal: bad.includes(CK[0]) || bad.includes(CK[1]) ? 1 : 0, nonfatal: bad.length > 1 || (bad[0] && !CK.slice(0, 2).includes(bad[0])) ? 1 : 0 }); }
      out.push(await window.__rpc("dentalev.qaUpload", { client_id: c.id, month, file: "Dental QA " + month + ".xlsx", sheet: "Audit", rows: qa }));
    }
    await window.__sql("UPDATE dentalev_qa SET row_json = json_object('fatal', (error LIKE '%Form Uploaded%') + (error LIKE '%TAT%'), 'nonfatal', (error LIKE '%Plan%') + (error LIKE '%Frequency%') + (error LIKE '%Notes%'))");
    const ids = us.slice(0, 5).map((u) => u.id);
    for (let d = 1; d <= dd; d++) for (const [i, id] of ids.entries()) await window.__sql("INSERT OR REPLACE INTO floor_days (user_id, day, status, tof_min, idle_min, locked_min, logged_min, break_min, open, guard) VALUES (?, ?, 'present', ?, ?, 0, 480, ?, 0, 1)", id, month + "-" + String(d).padStart(2, "0"), 470 - i * 13 - d % 9, 9 + i * 4 + d % 7, 42 + i * 3 + d % 5);
    return out.map((x) => [x.kept, x.flagged]); })));
  await p.evaluate(() => { location.hash = "#/dentalev"; }); await t(9000);
  const shot = (f, full) => p.screenshot({ path: path.join(OUT, f), fullPage: !!full }), tab = async (n) => { await p.locator(`.main button.chip:has-text("${n}")`).first().click(); await t(4000); };
  const bar = p.locator(".dev-filters"), when = async (l) => { await bar.locator(".ev-when .combo-ctl").click(); await bar.locator(`.ev-when .combo-list >> text="${l}"`).click(); await t(4000); };
  const wise = async (l) => { await p.click(`.ev-forms button:text-is("${l} wise")`); await t(2500); };
  await shot("d1-day-wise.png", true); await wise("Week"); await shot("d2-week-wise.png", true); await wise("Month"); await shot("d3-month-wise.png", true); await wise("Day"); await bar.locator(".ev-when .combo-ctl").click(); await t(400); await shot("d4-date-dropdown.png"); await p.keyboard.press("Escape");
  await when("Yesterday"); await shot("d5-yesterday.png", true); await when("From and to dates"); await shot("d6-any-dates.png", true);
  await p.click('button:has-text("More filters")'); await t(400); await shot("d7-more-filters.png"); await p.click('button:has-text("Fewer filters")'); await when("Whole month");
  for (const th of (await p.evaluate(() => [...document.querySelectorAll("style")].map((x) => x.textContent).join("").match(/data-theme="?([a-z]+)/g).map((x) => x.replace(/.*[="]/, "")).filter((x, i, l) => l.indexOf(x) === i)))) { await p.evaluate((k) => document.documentElement.setAttribute("data-theme", k), th); await t(400); await shot("t-" + th + ".png", true); }
  await p.evaluate(() => document.documentElement.removeAttribute("data-theme"));
  await p.setViewportSize({ width: 390, height: 844 }); await t(800); await shot("d8-phone.png", true);
  console.log("wide?", await p.evaluate(() => document.documentElement.scrollWidth), "errors:", errs.slice(0, 4)); await b.close(); process.exit(0);
})();
