/* Pictures of "claims show a $0.00 balance" on Upload inventory, before and after (not a check; run by hand). Made-up claims only. */
const { chromium } = require("playwright");
const path = require("path"); const XLSX = require("xlsx");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots"; require("fs").mkdirSync(OUT, { recursive: true });
(async () => {
  const PORT = 8783; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route(/brahmastra_live|script\.google\.com|supabase\.co/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); const t = (ms) => p.waitForTimeout(ms);
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const rows = await p.evaluate(async () => {
    const cl = (await window.__rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name)), list = (await window.__rpc("claims.list", { client_id: cl.id, state: "open", page_size: 200 })).rows;
    await window.__sql("UPDATE claims SET batch_id = COALESCE(batch_id, 'b'), balance = 0, raw_json = '{\"Charge Amount\":\"1\"}' WHERE client_id = ? AND state IN ('open','assigned') AND billed > 0", cl.id);
    return list.slice(0, 6).map((c, i) => ({ "Claim No": "NEW-" + (1001 + i), "Patient Name": "Testpatient " + (i + 1), DOS: c.dos, Payer: c.payer, "Charge Amount": 120 + i * 35, Status: "Submitted" }));
  });
  await t(9000); // the New Year show after sign-in
  const claimsShot = async (n) => { await p.evaluate(() => { location.hash = "#/claims"; }); await t(3500); await p.screenshot({ path: path.join(OUT, n) }); };
  await claimsShot("1-before-claims-at-zero.png");
  await p.evaluate(() => { location.hash = "#/inventory"; }); await t(2500);
  await p.locator(".main .combo-ctl").first().click(); await t(200); await p.keyboard.type("Sunrise"); await t(250); await p.locator('.combo-item:has-text("Sunrise")').first().click(); await t(14000);
  await p.click('button:has-text("See them")'); await t(500);
  await p.screenshot({ path: path.join(OUT, "2-use-charge-as-balance.png") });
  await p.click('button:has-text("Use the charge as balance")'); await t(3000);
  console.log("card gone:", !(await p.innerText(".main")).includes("$0.00 balance"));
  await claimsShot("3-after-claims-with-balance.png");
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Sheet1"); const fx = path.join(OUT, "test.xlsx"); XLSX.writeFile(wb, fx);
  await p.evaluate(() => { location.hash = "#/inventory"; }); await t(2500);
  if (!(await p.locator('input[type="file"]').count())) { await p.locator(".main .combo-ctl").first().click(); await t(200); await p.keyboard.type("Sunrise"); await t(250); await p.locator('.combo-item:has-text("Sunrise")').first().click(); await t(1500); }
  await p.locator('input[type="file"]').first().setInputFiles(fx); await t(3000);
  const ln = p.locator('.alert:has-text("is taken as the balance")').first(); if (await ln.count()) { await ln.scrollIntoViewIfNeeded(); await t(300); console.log(await ln.innerText()); }
  await p.screenshot({ path: path.join(OUT, "4-new-file-no-balance-column.png") });
  console.log("errors:", errs); await b.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
