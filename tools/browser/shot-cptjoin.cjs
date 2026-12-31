/* Pictures of "one row per CPT" on Upload inventory (not a check; run by hand). Made-up claims only. */
const { chromium } = require("playwright");
const path = require("path"); const XLSX = require("xlsx");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots"; require("fs").mkdirSync(OUT, { recursive: true });
(async () => {
  const PORT = 8794; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route(/brahmastra_live|script\.google\.com|supabase\.co/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); const t = (ms) => p.waitForTimeout(ms);
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  await p.evaluate(async () => { const cl = (await window.__rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name)); await window.__sql("UPDATE clients SET name = 'Hagion' WHERE id = ?", cl.id); });
  await t(9000); await p.reload(); await t(9000);
  const head = ["Invoice", "Patient Name", "Allowed", "Balance", "Charge", "DOS From", "DOS To", "HCPCS", "Payer Name", "Qty", "Status", "Comment"], rows = [head];
  const CP = [["E0143", 210], ["E0156", 62.5], ["E0159", 24]], CP2 = [["A4554", 88], ["A4335", 140.4], ["T4527", 275], ["A4657", 31.2]], CP3 = [["B4150", 134.64]];
  for (let i = 1; i <= 24; i++) for (const [c, a] of [CP, CP2, CP3][i % 3]) rows.push([`IN-7a${1000 + i}`, "Testpatient " + (i === 5 ? 4 : i), a, a, a, 46320 + (i === 5 ? 4 : i), 46320 + i, c, i % 2 && i !== 5 ? "Test Health Plan" : "Sample Medicaid", 1, "Untouch", "Untouch"]);
  // the owner's example (31 Dec 2026): one DOS, two insurances, two CPTs, one Invoice = two claims
  for (const pay of ["Sample Medicaid", "Molina Sample"]) for (const [c, a] of [["E0143", 210], ["E0156", 62.5]]) rows.push(["IN-7a2001", "Testpatient Example", a, a, a, 46389, 46389, c, pay, 1, "Untouch", ""]);
  const ws = XLSX.utils.aoa_to_sheet(rows); for (const k of Object.keys(ws)) if (/^[FG]\d+$/.test(k)) ws[k].z = "m/d/yy";
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Sheet1"); const fx = path.join(OUT, "raw file, one row per CPT.xlsx"); XLSX.writeFile(wb, fx);
  await p.evaluate(() => { location.hash = "#/inventory"; }); await t(3000);
  await p.locator(".main .combo-ctl").first().click(); await t(200); await p.keyboard.type("Hagion"); await t(250); await p.locator('.combo-item:has-text("Hagion")').first().click(); await t(1500);
  const pick = p.locator(".cpt-join-pick").first(); console.log("ticked for Hagion:", await pick.locator("input").isChecked()); await p.screenshot({ path: path.join(OUT, "1-option-on-for-hagion.png") });
  await p.locator('input[type="file"]').first().setInputFiles(fx); await t(3000);
  await p.locator(".cpt-join-pick").first().scrollIntoViewIfNeeded(); await p.locator(".cpt-join").evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 170)); await t(500);
  console.log(await p.locator(".cpt-join").innerText()); await p.screenshot({ path: path.join(OUT, "2-joined-before-loading.png") });
  await p.locator('.cpt-join select').first().selectOption("visit"); await t(1200); await p.screenshot({ path: path.join(OUT, "2b-any-claim-number.png") }); await p.locator('.cpt-join select').first().selectOption("number"); await t(1200);
  await p.setViewportSize({ width: 390, height: 844 }); await t(600); await p.locator(".cpt-join").scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(OUT, "5-phone.png") }); await p.setViewportSize({ width: 1440, height: 900 }); await t(500);
  await p.locator('.main button.btn.primary:has-text("Load")').first().click(); await t(6000); await p.screenshot({ path: path.join(OUT, "3-after-load.png") });
  const id = await p.evaluate(async () => (await window.__rpc("claims.list", { q: "IN-7a1004", page_size: 5 })).rows[0].id);
  await p.evaluate((x) => { location.hash = "#/claim?claim_id=" + x; }, id); await t(4000); await p.screenshot({ path: path.join(OUT, "4-claim-open.png") });
  const det = p.locator('text=/Full claim details/i').first(); if (await det.count()) { await det.click(); await t(1500); await p.screenshot({ path: path.join(OUT, "4b-claim-lines.png") }); }
  console.log("errors:", errs); await b.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
