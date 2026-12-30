/* Pictures + checks of the filters and the A to Z headings on Needs attention (owner, 30 Dec 2026; run by hand). Made-up claims only. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = 8797; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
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
  const T = ".attn-lay table.t tbody tr:has(button)", n = () => p.locator(T).count(), bar = () => p.innerText(".from-desks-filters");
  const heads = () => p.locator(".attn-lay table.t thead th").allInnerTexts(), col = async (name) => { const i = (await heads()).findIndex((h) => h.trim().toLowerCase().startsWith(name.toLowerCase())); return p.locator(T + " td:nth-child(" + (i + 1) + ")").evaluateAll((xs) => xs.map((x) => x.firstChild.textContent)); };
  const press = async (name) => { await p.locator('.attn-lay th.sort:has-text("' + name + '")').first().click(); await t(300); };
  const az = (xs) => [...xs].sort(new Intl.Collator(undefined, { numeric: true, sensitivity: "base" }).compare), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const field = (l) => p.locator('.attn-lay .field:has(> span:text-is("' + l + '")) .combo-ctl');
  const choose = async (l, i) => { await field(l).click(); await t(300); const it = p.locator(".combo-item").nth(i || 0), w = await it.innerText(); await it.click(); await t(400); return w; };
  ok("Sent back by Payment posting: all 9", await n() === 9, await n()); await shot("1-sent-back");
  for (const h of ["Patient", "Claim #", "Payer", "Client", "Biller"]) { await press(h); const a = await col(h); ok(h + ": A to Z", a.length === 9 && same(a.filter((x) => !/not on a desk/.test(x)), az(a.filter((x) => !/not on a desk/.test(x)))), a); await press(h); const z = await col(h); ok(h + ": Z to A", same(z.filter((x) => !/not on a desk/.test(x)).map((x) => x.toLowerCase()), az(z.filter((x) => !/not on a desk/.test(x))).reverse().map((x) => x.toLowerCase())), z); }
  const money = async () => (await col("Balance")).map((x) => Number(x.replace(/[^0-9.-]/g, "")));
  await press("Balance"); const b1 = await money(); ok("Balance: smallest first", same(b1, [...b1].sort((x, y) => x - y)), b1); await press("Balance"); const b2 = await money(); ok("Balance: largest first", same(b2, [...b2].sort((x, y) => y - x)), b2);
  await press("Patient"); await shot("2-patient-a-to-z");
  await field("Payer").click(); await t(300); await shot("3-payer-choices"); await p.keyboard.press("Escape"); await t(200);
  const w = await choose("Payer"), left = Number(w.split("·").pop()); ok("a payer: as many rows as its number said", left > 0 && await n() === left, [w, await n()]);
  await p.click('.attn-lay button:has-text("Clear filters")'); await t(300); ok("Clear filters: all 9 again", await n() === 9);
  const pt = (await col("Patient"))[4]; await p.fill(".attn-find", pt); await t(300); ok("Search a patient", await n() >= 1 && (await col("Patient")).every((x) => x === pt), await n()); await p.fill(".attn-find", "");
  await p.click('.attn-lay button:has-text("More filters")'); await t(300); const mid = [...b1][4]; await p.fill('[aria-label="Balance from"]', String(mid)); await t(300);
  ok("Balance from: only those", await n() === b1.filter((x) => x >= mid).length || Math.abs(await n() - b1.filter((x) => x >= mid).length) <= 1, [mid, await n(), b1]); await shot("4-more-filters");
  const shown = await n(), [dl] = await Promise.all([p.waitForEvent("download"), p.click('.from-desks-filters button:has-text("Download CSV")')]);
  ok("the CSV has the rows shown", fs.readFileSync(await dl.path(), "utf8").trim().split(/\r?\n/).length === shown + 1);
  await p.fill(".attn-find", "zzzz"); await t(300); ok("nothing matches: it says so", /No claim matches these filters/.test(await p.innerText(".attn-lay"))); await p.locator('.attn-lay button:has-text("Clear filters")').first().click(); await t(300);
  for (const [cat, k, heading] of [["Flagged by billers", 3, "Patient"], ["Client requests", 3, "Patient"]]) { await p.click('.attn-cat:has-text("' + cat + '")'); await t(1500); ok(cat + ": " + k + " rows", await n() === k, await n()); await press(heading); const a = await col(heading); ok(cat + ": A to Z", same(a, az(a)), a); await shot("5-" + cat.split(" ")[0].toLowerCase()); }
  for (const w of [1500, 1308]) { await p.setViewportSize({ width: w, height: 950 }); await t(400); console.log("table over its card at", w, await p.evaluate(() => { const x = document.querySelector(".attn-lay .table-wrap"); return x.scrollWidth - x.clientWidth; })); }
  await p.click('.attn-cat:has-text("By Payment posting")'); await t(1200); console.log("sent back over its card at 1308", await p.evaluate(() => { const x = document.querySelector(".attn-lay .table-wrap"); return x.scrollWidth - x.clientWidth; })); await shot("6-width-1308");
  for (const tab of ["Repeat denials", "From ledger"]) { await p.click('.seg2 button:has-text("' + tab + '")'); await t(1500); await shot("7-" + tab.split(" ")[0].toLowerCase()); }
  await p.click('.seg2 button:has-text("Claims")'); await t(1000); await p.setViewportSize({ width: 390, height: 844 }); await t(600);
  ok("phone: the page does not run over", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await p.evaluate(() => document.querySelector(".attn-find").scrollIntoView({ block: "center" })); await shot("8-phone");
  console.log("errors:", errs.slice(0, 5)); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
