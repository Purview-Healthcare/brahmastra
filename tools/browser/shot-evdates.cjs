/* Pictures of the EV page's dates and filters (page 2.285.0) (not a check; run by hand). Made-up people only. */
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
    return out.map((x) => [x.kept, x.flagged]); })));
  await p.evaluate(() => { location.hash = "#/dentalev"; }); await t(9000);
  const shot = (f, full) => p.screenshot({ path: path.join(OUT, f), fullPage: !!full }), tab = async (n) => { await p.locator(`.main button.chip:has-text("${n}")`).first().click(); await t(4000); };
  const seg = async (n) => { await p.locator(`.main .seg2 button:has-text("${n}")`).first().click(); await t(4000); };
  const when = async (l) => { await p.locator(".ev-when .combo-ctl").click(); await p.locator(`.ev-when .combo-list >> text="${l}"`).click(); await t(4000); };
  const card = (h) => p.locator(".main .card", { has: p.locator(`h3:text-is("${h}")`) }).first();
  await p.locator(".ev-when .combo-ctl").click(); await t(400); await shot("1-dates-box.png"); await p.keyboard.press("Escape");
  await card("Verifier performance").locator('button:text-is("By date")').click(); await t(600); await card("Verifier performance").screenshot({ path: path.join(OUT, "2-verifier-by-date.png") });
  await card("Production breakdown").locator('button:text-is("By date")').click(); await t(2500); await card("Production breakdown").screenshot({ path: path.join(OUT, "3-breakdown-by-date.png") });
  await when("Yesterday"); await shot("4-one-day.png");
  await when("From and to dates"); await shot("5-any-dates.png", true);
  await tab("Quality"); await shot("6-quality-dates.png", true);
  await when("Whole month"); await tab("Production"); await card("Verifier performance").locator(".ev-daily, table").first().waitFor();
  await card("Verifier performance").locator('button:text-is("By date")').click(); await p.locator(".ev-daily th .linklike").nth(2).click(); await t(4000); console.log("a date clicked:", await p.locator('.ev-when input[aria-label="Day"]').inputValue());
  await p.setViewportSize({ width: 390, height: 844 }); await t(800); await shot("7-phone.png");
  console.log("wide?", await p.evaluate(() => document.documentElement.scrollWidth), "errors:", errs.slice(0, 4)); await b.close(); process.exit(0);
})();
