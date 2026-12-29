/* Pictures of a claim that kept every column of its file (not a check; run by hand). Made-up claims only. */
const { chromium } = require("playwright");
const path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots"; require("fs").mkdirSync(OUT, { recursive: true });
(async () => {
  const PORT = 8784; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route(/brahmastra_live|script\.google\.com|supabase\.co/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); const t = (ms) => p.waitForTimeout(ms);
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const id = await p.evaluate(async () => {
    const cl = (await window.__rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
    const raw = { "Claim No": "NEW-1001", "Patient Name": "Testpatient One", DOB: "02/03/1950", DOS: "11/03/2026", Payer: "VSP", "Charge Amount": "245", CPT: "92014", Modifier: "25", "Auth#": "AU-5512", "Primary Ins ID#": "453905771", "Group #": "G-204", "Referring doctor": "Dr Sample", "Fax Date": "12/07/2026", "Entry Date": "12/08/2026", "Entered By (Emp ID)": "PHC401", "File Name": "12.07.2026 01", "Page No.": "3", "Office note": "Patient says the plan changed in October. The front desk has a copy of the new card and will fax it with the signed form. Call the office before noon and ask for the billing desk, they keep the old and the new member ID, and the plan's letter about the change is in the same folder as this fax." };
    const lines = [{ cpt: "92014", dos: "2026-11-03", balance: 185, billed: 185 }, { cpt: "92015", dos: "2026-11-03", balance: 60, billed: 60, other: { Modifier: "59", "Auth#": "AU-5513", "Office note": "Second line: refraction" } }];
    await window.__rpc("inventory.upload", { client_id: cl.id, location_id: null, kind: "mixed", file_name: "demo.xlsx", rows_read: 1, final: true, summary: {}, claims: [{ match_key: "claim:new-1001", claim_no: "NEW-1001", patient: "Testpatient One", payer: "VSP", dos: "2026-11-03", cpt: "92014, 92015", billed: 245, balance: 245, lines: 2, lines_json: lines, status_class: "unknown", raw }] });
    return (await window.__rpc("claims.list", { client_id: cl.id, q: "NEW-1001", page_size: 5 })).rows.find((c) => c.claim_no === "NEW-1001").id;
  });
  await t(9000); await p.evaluate((id) => { location.hash = "#/claim?claim_id=" + id; }, id); await t(3500);
  const f = p.locator('button:has-text("Full claim details")').first(); if (await f.count()) { await f.click(); await t(500); }
  const s = p.locator("text=SERVICE LINES").last(); if (await s.count()) await s.scrollIntoViewIfNeeded(); await t(400);
  await p.screenshot({ path: path.join(OUT, "1-claim-with-every-column.png") });
  console.log("errors:", errs); await b.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
