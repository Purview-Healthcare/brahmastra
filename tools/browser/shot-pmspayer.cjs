/* Pictures of "claims show another insurance than the PMS" on Upload inventory, NAEC (not a check; run by hand). Made-up claims only. */
const { chromium } = require("playwright");
const path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots"; require("fs").mkdirSync(OUT, { recursive: true });
(async () => {
  const PORT = 8791; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route(/brahmastra_live|script\.google\.com|supabase\.co/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); const t = (ms) => p.waitForTimeout(ms);
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const no = await p.evaluate(async () => {
    const cl = (await window.__rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name)), list = (await window.__rpc("claims.list", { client_id: cl.id, state: "open", page_size: 200 })).rows;
    await window.__sql("UPDATE clients SET name = 'NAEC (demo)' WHERE id = ?", cl.id);
    await window.__sql("INSERT INTO subled_master (client_id, uid, ckey, payer, day, at) VALUES (?, 'DEMO-1002-X', 'claim:demo-1002', 'BLUE CROSS BLUE SHIELD OF NEW YORK EMPIRE', '2026-11-20', 1)", cl.id);
    const P = [["Versant Health", "Blue Cross Blue Shield of New York Central"], ["HealthPlus", "HealthPlus"], ["Aetna", "Emblem Health"], ["UHC", "Spectera - Vision Only"]];
    for (let i = 0; i < P.length; i++) await window.__sql("UPDATE claims SET claim_no = ?, patient = ?, payer = ?, carrier = ?, plan = ?, priority = 999 - ? WHERE id = ?", "DEMO-100" + (i + 1), "Testpatient " + (i + 1), P[i][0], P[i][0], P[i][1], i, list[i].id);
    return list[0].id;
  });
  await t(9000); // the New Year show after sign-in
  await p.reload(); await t(5000);
  const claimShot = async (n) => {
    await p.evaluate(() => { location.hash = "#/claims"; }); await t(3500);
    await p.screenshot({ path: path.join(OUT, n.replace(".png", "-list.png")) });
    await p.locator('tr.click:has-text("DEMO-1002")').first().click(); await t(3000); await p.screenshot({ path: path.join(OUT, n) }); await p.keyboard.press("Escape"); await t(500);
  };
  await claimShot("1-claim-before.png");
  await p.evaluate(() => { location.hash = "#/inventory"; }); await t(2500);
  await p.locator(".main .combo-ctl").first().click(); await t(200); await p.keyboard.type("NAEC"); await t(250); await p.locator('.combo-item:has-text("NAEC")').first().click(); await t(9000);
  await p.locator('.alert:has-text("than the PMS") button:has-text("See them")').click(); await t(600);
  await p.screenshot({ path: path.join(OUT, "2-list-and-button.png") });
  await p.click('button:has-text("Use the PMS insurance")'); await t(3000);
  console.log("card gone:", !(await p.innerText(".main")).includes("than the PMS"));
  await claimShot("3-claim-after.png");
  await p.evaluate(() => { location.hash = "#/portfolio"; }); await t(7000);
  const pc = p.locator('.card:has(h3:has-text("Payer concentration"))').first();
  if (await pc.count()) { await pc.scrollIntoViewIfNeeded(); await t(500); await pc.screenshot({ path: path.join(OUT, "4-dashboard-carrier-plan.png") }); } else console.log("no payer card at", await p.evaluate(() => location.hash));
  console.log("errors:", errs); await b.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
