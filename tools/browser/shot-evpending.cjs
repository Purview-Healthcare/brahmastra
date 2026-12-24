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
    const us = (await window.__rpc("users.list")).users.filter((u) => u.role === "user").slice(0, 3); let k = 0; for (const u of us) await window.__sql("UPDATE users SET emp_id = ?, department = 'Eligibility Verification' WHERE id = ?", "EV90" + (++k), u.id);
    const FT = ["Full Form", "Full Form", "Full Form", "Short Form", "Recently Verified", "Terminated"], prev = (b) => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - b); return d.toISOString().slice(0, 7); };
    for (const b of [2, 1]) for (const [loc, z] of [["Brambleton", 0], ["Great Falls", 1]]) { const rows = [];
      for (let i = 0; i < 700; i++) rows.push({ day: prev(b) + "-" + String(1 + (i % 28)).padStart(2, "0"), emp_id: "EV90" + (1 + (i * i + z) % 3), patient: "Past " + b + z + i, payer: "Test Payer", form_type: FT[(i + z) % 6], status: "Active", location: loc, urgent: i % 9 === 0 });
      await window.__rpc("dentalev.upload", { client_id: c.id, month: prev(b), file: loc + " " + prev(b) + ".xlsx", sheet: "Sheet1", rows }); }
    const iso = (d) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10); let n = 0;
    for (const [loc, off, done] of [["North", -1, 37], ["North", 13, 30], ["South", 13, 28], ["North", 14, 12], ["South", 14, 9]]) {
      const rows = [];
      for (let i = 0; i < 40; i++) { const st = i < done; rows.push({ has_dow: true, day: iso(off), dow: st ? iso(-1 - (i % 2)) : "", emp_id: st || i % 4 === 0 ? "EV90" + (1 + i % 3) : "", patient: "Test " + (++n), payer: "Test Payer " + (i % 5), form_type: i % 3 ? "Full Form" : "Short Form", status: st ? "Eligible" : "", location: loc }); }
      if (off > 0 && done > 20) { for (let i = 0; i < 4; i++) rows.push({ has_dow: true, day: iso(off), dow: iso(-1), emp_id: i % 2 ? "" : "XX308", patient: "Bad " + (++n), payer: "Test Payer", form_type: "Full Form", status: "Eligible", location: loc }); rows.push({ ...rows[1] }); }
      await window.__rpc("dentalev.upload", { client_id: c.id, month: iso(off).slice(0, 7), file: loc + " Appointment " + iso(off) + ".xlsx", sheet: "Sheet1", rows });
    } });
  await p.evaluate(async () => { const c = (await window.__rpc("clients.list")).clients[0], now = Date.now(), m = new Date(now + 13 * 864e5).toISOString().slice(0, 7);
    await window.__sql("INSERT INTO ev_folders (id, client_id, month, kind, item_id, name, web_url, set_at, read_at) VALUES ('shotf', ?, ?, 'prod', 'shoti', 'Sheets', 'https://example.com/sheets', ?, ?)", c.id, m, now, now);
    for (const f of [...new Set((await window.__rpc("dentalev.rows", { client_id: c.id, month: new Date().toISOString().slice(0, 7), only: "issues" })).rows.map((r) => r.file))]) await window.__sql("INSERT INTO ev_folder_files (folder_id, item_id, name) VALUES ('shotf', ?, ?)", f, f); });
  await p.evaluate(() => { location.hash = "#/dentalev"; }); await t(14000);
  await p.screenshot({ path: path.join(OUT, "1-ev-pending.png") }); for (const [h, f] of [["Production breakdown", "3-breakdown.png"], ["Stack rank", "4-stack.png"]]) { const c = p.locator(".main .card").filter({ has: p.locator("h3", { hasText: h }) }).first(); await c.scrollIntoViewIfNeeded(); await t(500); await c.screenshot({ path: path.join(OUT, f) }); }
  await p.evaluate(() => scrollTo(0, 0)); const has = () => p.locator('.ev-pending').count(); console.log('table on Production:', await has());
  await p.locator('button.chip', { hasText: 'Data issues' }).click(); await t(2500); console.log('table on Data issues:', await has()); await p.screenshot({ path: path.join(OUT, '5-data-issues.png') });
  await p.setViewportSize({ width: 390, height: 844 }); await t(600); await p.screenshot({ path: path.join(OUT, "2-phone.png") });
  console.log("wide?", await p.evaluate(() => document.documentElement.scrollWidth), "errors:", errs.slice(0, 4)); await b.close(); process.exit(0);
})();
