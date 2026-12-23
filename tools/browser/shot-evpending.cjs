/* Pictures of the EV dashboard: production by the DOW and Pending appointments (2.214.0) (not a check; run by hand). Made-up people only. */
const { chromium } = require("playwright"); const fs = require("fs"); const path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = 8791; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const p = await (await b.newContext({ viewport: { width: 1500, height: 1150 }, deviceScaleFactor: 1.5 })).newPage(); await routeCdn(p);
  await p.route(/supabase\.co|brahmastra_live|script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: '{"ok":false}' }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); const t = (ms) => p.waitForTimeout(ms);
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  await p.evaluate(async () => {
    const c = (await window.__rpc("clients.list")).clients[0], me = (await window.__rpc("auth.me")).user;
    await window.__sql("UPDATE clients SET name = 'Sample Dental', scope_json = '[\"ar\",\"ev\"]', ev_mode = 'person', ev_lead = ? WHERE id = ?", me.id, c.id);
    const us = (await window.__rpc("users.list")).users.filter((u) => u.role === "user").slice(0, 3); let k = 0; for (const u of us) await window.__sql("UPDATE users SET emp_id = ? WHERE id = ?", "EV90" + (++k), u.id);
    const iso = (d) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10); let n = 0;
    for (const [loc, off, done] of [["North", -1, 37], ["North", 13, 30], ["South", 13, 28], ["North", 14, 12], ["South", 14, 9]]) {
      const rows = [];
      for (let i = 0; i < 40; i++) { const st = i < done; rows.push({ has_dow: true, day: iso(off), dow: st ? iso(-1 - (i % 2)) : "", emp_id: st || i % 4 === 0 ? "EV90" + (1 + i % 3) : "", patient: "Test " + (++n), payer: "Test Payer " + (i % 5), form_type: i % 3 ? "Full Form" : "Short Form", status: st ? "Eligible" : "", location: loc }); }
      await window.__rpc("dentalev.upload", { client_id: c.id, month: iso(off).slice(0, 7), file: loc + " Appointment " + iso(off) + ".xlsx", sheet: "Sheet1", rows });
    } });
  await p.evaluate(() => { location.hash = "#/dentalev"; }); await t(14000);
  await p.screenshot({ path: path.join(OUT, "1-ev-pending.png") }); await p.setViewportSize({ width: 390, height: 844 }); await t(600); await p.screenshot({ path: path.join(OUT, "2-phone.png") });
  console.log("wide?", await p.evaluate(() => document.documentElement.scrollWidth), "errors:", errs.slice(0, 4)); await b.close(); process.exit(0);
})();
