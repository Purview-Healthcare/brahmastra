/* Pictures of "closed claims came back" on Upload inventory and the line after a load (not a check; run by hand). Made-up claims only. */
const { chromium } = require("playwright");
const path = require("path"); const XLSX = require("xlsx");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots"; require("fs").mkdirSync(OUT, { recursive: true });
(async () => {
  const PORT = 8779; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route(/brahmastra_live|script\.google\.com|supabase\.co/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); const t = (ms) => p.waitForTimeout(ms);
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  // four claims the team closed and an earlier upload opened again
  const rows = await p.evaluate(async () => {
    const cl = (await window.__rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name)), list = (await window.__rpc("claims.list", { client_id: cl.id, state: "open", page_size: 6 })).rows;
    for (const c of list) await window.__rpc("claims.setState", { ids: [c.id], state: "closed", reason: "Closed: written off" });
    for (const c of list.slice(0, 4)) {
      await window.__sql("INSERT INTO claim_events (id, claim_id, at, user_id, user_name, kind, text, data_json) VALUES (?,?,?,?,?,?,?,?)", "ev" + c.id, c.id, Date.now() + 5, null, "Demo lead", "refreshed", "Inventory 28 Dec.xlsx", JSON.stringify({ changes: { state: ["closed", "open"] } }));
      await window.__sql("UPDATE claims SET state = 'open', last_status_code = 'Partially Paid', last_sub_status = 'CPT Missing/Invalid', last_action_code = 'Adjustment / Write-off', last_bucket = 'Closed' WHERE id = ?", c.id); }
    return list.slice(4).map((c) => ({ "Claim No": c.claim_no, "Patient Name": c.patient, DOS: c.dos, Payer: c.payer, Balance: 120, Status: "Claim Denied" }));
  });
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Sheet1"); const fx = path.join(OUT, "test.xlsx"); XLSX.writeFile(wb, fx);
  await p.evaluate(() => { location.hash = "#/inventory"; }); await t(2500);
  await p.locator(".main .combo-ctl").first().click(); await t(200); await p.keyboard.type("Sunrise"); await t(250); await p.locator('.combo-item:has-text("Sunrise")').first().click(); await t(1200);
  await t(14000); await p.click('button:has-text("See them")'); await t(500);
  await p.screenshot({ path: path.join(OUT, "1-closed-claims-came-back.png") });
  await p.click('button:has-text("Close them again")'); await t(1500);
  console.log("card gone:", !(await p.innerText(".main")).includes("came back"));
  await p.locator('input[type="file"]').first().setInputFiles(fx); await t(3000);

  const ld = p.locator('.main button.btn.primary:has-text("Load")').first(); if (await ld.count()) await ld.click(); await t(5000);
  const ln = p.locator('.alert:has-text("stayed closed")').first(); await ln.scrollIntoViewIfNeeded(); await t(300); console.log(await ln.innerText());
  await p.screenshot({ path: path.join(OUT, "2-stayed-closed-after-load.png") });
  console.log("errors:", errs); await b.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
