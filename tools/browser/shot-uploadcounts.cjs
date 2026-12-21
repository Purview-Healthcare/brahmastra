/* Picture of "How the numbers add up" on the inventory upload (not a check; run by hand). Made-up claims only. */
const { chromium } = require("playwright");
const path = require("path"); const XLSX = require("xlsx");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
(async () => {
  const PORT = 8773; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route(/brahmastra_live/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.route(/script\.google\.com|supabase\.co/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms);
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  // 20 rows: 3 repeat a claim (more lines), 6 paid, 1 blank, 1 total
  const rows = [["Claim No", "Patient Name", "Service Date", "Carrier", "Total Charges", "Status", "Sub- status", "Action", "Submission Comment", "DOW"]];
  for (let i = 1; i <= 15; i++) {
    const paid = i <= 6;
    rows.push([`TC-${7000 + i}`, `Test, Person${i}`, "10/0" + ((i % 9) + 1) + "/2026", i % 2 ? "VSP" : "EyeMed", 230, paid ? "Claim Paid" : "Claim Denied", paid ? "EOB Available" : "TFL Exceeded/No POTFL", paid ? "Need to Post/Posting Correction" : "Need Adjustment/Write Off Approval", i % 3 ? "SUBMITTED" : "", i % 3 ? "10/14/2026" : ""]);
  }
  rows.push(["TC-7010", "Test, Person10", "10/02/2026", "EyeMed", 120, "Claim Denied", "TFL Exceeded/No POTFL", "Need Adjustment/Write Off Approval", "SUBMITTED", "10/14/2026"]);
  rows.push(["TC-7011", "Test, Person11", "10/03/2026", "VSP", 80, "Claim Denied", "TFL Exceeded/No POTFL", "Need Adjustment/Write Off Approval", "SUBMITTED", "10/14/2026"]);
  rows.push(["TC-7012", "Test, Person12", "10/04/2026", "EyeMed", 60, "Claim Denied", "TFL Exceeded/No POTFL", "Need Adjustment/Write Off Approval", "", ""]);
  rows.push(["", "", "", "", "", "", "", "", "", ""]);
  rows.push(["Total", "", "", "", 3840, "", "", "", "", ""]);
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "Sheet1"); const fx = path.join(OUT, "test_inventory.xlsx"); XLSX.writeFile(wb, fx);
  await p.evaluate(() => { location.hash = "#/inventory"; }); await t(2500);
  await p.locator(".main .combo-ctl").first().click(); await t(200); await p.keyboard.type("Sunrise"); await t(250); await p.locator('.combo-item:has-text("Sunrise")').first().click(); await t(300);
  await p.locator('input[type="file"]').first().setInputFiles(fx); await t(3000);
  const note = p.locator(".upload-counts").first(); await note.scrollIntoViewIfNeeded(); await t(400);
  console.log(await note.innerText());
  await p.screenshot({ path: path.join(OUT, "1-how-the-numbers-add-up.png") });
  await p.locator('.main button.btn.primary:has-text("Load")').first().click(); await t(4000);
  await p.screenshot({ path: path.join(OUT, "2-after-load.png") });
  console.log((await p.innerText(".main")).slice(0, 900));
  console.log("errors:", errs);
  await b.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
