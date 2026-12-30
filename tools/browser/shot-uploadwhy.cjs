/* Pictures of what an upload says when it cannot load (run by hand; not a check). Made-up claims only. */
const { chromium } = require("playwright");
const path = require("path"); const XLSX = require("xlsx"); const fs = require("fs");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots"; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const PORT = 8774; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route(/brahmastra_live/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.route(/script\.google\.com|supabase\.co/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms), shot = async (n) => { await p.screenshot({ path: path.join(OUT, n + ".png") }); for (const x of await p.locator('[role="alert"], .up-need').allInnerTexts()) if (x.trim()) console.log(n + ": " + x.replace(/\s+/g, " ")); };
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const file = (name, rows) => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "Sheet1"); const f = path.join(OUT, name); XLSX.writeFile(wb, f); return f; };
  const H = ["Claim No", "Patient Name", "Service Date", "Carrier", "Balance", "Status"];
  const good = file("December inventory.xlsx", [H, ["TC-7001", "Test, Rose", "10/02/2026", "VSP", 120, "Denied"]]);
  const noClaim = file("No claim column.xlsx", [["Ref", "Carrier", "Balance", "Status"], ["x1", "VSP", 120, "Denied"], ["x2", "EyeMed", 80, "Denied"]]);
  const onlyHead = file("Only names.xlsx", [H]);
  const pdf = path.join(OUT, "December inventory.pdf"); fs.writeFileSync(pdf, "%PDF-1.7");
  const pickClient = async (box) => { await box.locator(".combo-ctl").first().click(); await t(200); await p.locator('.combo-item:has-text("Sunrise")').first().click(); await t(500); };
  const up = p.locator('#inv-upload input[type="file"]').first(), open = async (h) => { await p.evaluate((x) => { location.hash = "#/claims"; setTimeout(() => { location.hash = x; }, 300); }, h); await t(2500); };
  await open("#/inventory");
  await p.locator('#inv-upload button:has-text("Drop a file")').first().click(); await t(400); await shot("1-no-client-button");
  await t(9000); await up.setInputFiles(good); await t(800); await shot("2-no-client-file-picked");
  await pickClient(p.locator("#inv-upload")); console.log("after picking the client, alerts:", await p.locator('#inv-upload [role="alert"]').count());
  await up.setInputFiles(pdf); await t(800); await shot("3-pdf");
  await up.setInputFiles(noClaim); await t(1500); await p.evaluate(() => scrollTo(0, 0)); await shot("4-still-needed");
  await p.locator('#inv-upload button:has-text("Back")').click(); await t(400);
  await up.setInputFiles(onlyHead); await t(1500); await shot("5-no-rows");
  await p.locator('#inv-upload button:has-text("Back")').click(); await t(400);
  await up.setInputFiles(good); await t(4000); console.log("a good file:", /Done\./.test(await p.innerText("#inv-upload")));
  await open("#/inventory"); await p.click('button:has-text("Upload patient details report")'); await t(500);
  await p.click('#inv-details button:has-text("Pick the report")'); await t(500); await p.locator("#inv-details .up-stop").scrollIntoViewIfNeeded(); await shot("6-patient-details");
  await open("#/claims"); const rv = p.locator('button:has-text("Apply a review file")'); if (await rv.count()) { await rv.first().click(); await t(700); await p.click('.modal button:has-text("Pick the file")'); await t(500); await shot("7-review-file"); }
  console.log("errors:", errs); await b.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
