/* Pictures + checks of the Received date box on Needs attention (owner, 29 Dec 2026; run by hand). Made-up claims only. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = 8781; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const p = await (await b.newContext({ viewport: { width: 1500, height: 950 } })).newPage(); await routeCdn(p);
  await p.route("https://qhbgshnqugxqiwdywsas.supabase.co/**", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, rows: [] }) }));
  await p.route(/brahmastra_live/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.route(/script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms); let bad = 0;
  const ok = (n, c, x) => { console.log((c ? "PASS " : "FAIL ") + n + (c || x === undefined ? "" : " :: " + JSON.stringify(x).slice(0, 500))); if (!c) bad++; };
  const shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png") });
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(1500); if ((await p.innerText("body")).includes("Reports")) break; }
  // 9 claims sent back, 0 to 8 days ago; 3 asked for the client; 3 flagged
  await p.evaluate(async () => {
    const cs = (await window.__rpc("claims.list", { limit: 20 })).rows.slice(0, 15), D = 86400000, now = Date.now(), sql = window.__sql;
    const why = ["Other", "Balance left", "Denial, no code"];
    for (const [i, c] of cs.entries()) {
      const at = now - (i % 9) * D - 60000;
      await sql("UPDATE claims SET assigned_at = ? WHERE id = ? AND assigned_at IS NOT NULL", now - 20 * D, c.id);   // given before it came back, so it is still To review
      if (i < 9) await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, reason, note, created_at, due_at, done_at, done_by_name) VALUES (?,?,?,'posting','assistance',?,?,?,?,?,?)", "tst" + i, c.id, c.client_id, why[i % 3], "Made-up note " + (i + 1), at - D, at, at, i % 2 ? "Demo Poster" : "Test Poster");
      else if (i < 12) await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, reason, note, created_at, due_at, paused_at, client_req_by_name) VALUES (?,?,?,'posting','client','EOB needed','',?,?,?,'Demo Poster')", "tst" + i, c.id, c.client_id, now - 9 * D, now, now - (i - 9) * 3 * D - 60000);
      else await sql("UPDATE claims SET escalated = 1, escalated_at = ?, state = 'assigned' WHERE id = ?", now - (i - 12) * 3 * D - 60000, c.id);
    }
    await window.__flush();
  });
  await p.evaluate(() => { location.hash = "#/attention?tab=desk:posting"; }); await p.reload(); await t(4000);
  const body = () => p.locator(".attn-lay table.t tbody tr:has(button)").count(), box = p.locator(".recv-f .combo-ctl");
  const day = (n) => new Date(Date.now() + 330 * 60000 - n * 86400000).toISOString().slice(0, 10);
  const choose = async (l) => { await box.click(); await t(300); await p.locator('.combo-item:has-text("' + l + '")').first().click(); await t(500); };
  ok("Sent back by Payment posting: all 9 at first", await body() === 9, await body()); await p.evaluate(() => document.querySelector(".from-desks-filters").scrollIntoView({ block: "center" })); await shot("1-any-date");
  await choose("Yesterday"); ok("Yesterday: 1", await body() === 1, await body());
  await choose("Custom"); ok("Custom starts with the last 7 days: 7", await body() === 7, await body());
  await p.fill('[aria-label="Received from"]', day(4)); await p.fill('[aria-label="Received to"]', day(2)); await t(400);
  ok("custom, 3 days: 3 rows, 3 of 9", await body() === 3 && /3 of 9/.test(await p.innerText(".from-desks-filters")), await p.innerText(".from-desks-filters")); await shot("2-custom-dates");
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click('.from-desks-filters button:has-text("Download CSV")')]);
  ok("the CSV has only those 3", fs.readFileSync(await dl.path(), "utf8").trim().split(/\r?\n/).length === 4);
  await p.click('.attn-cat:has-text("Flagged by billers")'); await t(1500);
  ok("Flagged by billers keeps the dates: the one from 3 days ago", await body() === 1, await body()); await shot("3-flagged");
  await p.click('.attn-cat:has-text("Client requests")'); await t(1500);
  ok("Client requests too", await body() === 1, await body()); await shot("4-client-requests");
  await p.fill('[aria-label="Received from"]', day(2)); await p.fill('[aria-label="Received to"]', day(1)); await t(400);
  ok("nothing on those dates: it says so", /Nothing received on these dates/.test(await p.innerText(".attn-lay")));
  await p.setViewportSize({ width: 390, height: 844 }); await t(600);
  ok("phone: the page does not run over", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await p.evaluate(() => document.querySelector(".recv-f").scrollIntoView({ block: "center" })); await shot("5-phone");
  console.log("errors:", errs.slice(0, 5)); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
