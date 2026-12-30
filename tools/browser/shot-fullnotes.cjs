/* Pictures + checks of whole notes (owner, 30 Dec 2026; run by hand). Made-up claims only. */
const { chromium } = require("playwright");
const path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots"; require("fs").mkdirSync(OUT, { recursive: true });
(async () => {
  const PORT = 8797; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route(/brahmastra_live|script\.google\.com|supabase\.co/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); const t = (ms) => p.waitForTimeout(ms); let bad = 0;
  const ok = (n, c, i) => { console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " -> " + String(i).slice(0, 700))); if (!c) bad++; };
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const id = await p.evaluate(async () => {
    const cl = (await window.__rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
    const note = "DOS: 07/22/2026 As per review the claim was billed to Demo Payer and previously got rejected on 08/25/2026 due to a void service for administrative reasons. As per previous follow-up later claim was resubmitted on 09/02/2026 with the corrected CPT. Checked the portal and found the claim processed and paid $112.60 for CPT 99204 and 92015. CPT 92004 denied as this service cannot be billed separately. Called the payer, spoke to the representative, and the denial is correct as both exams were billed for the same day. Asked the client whether to adjust CPT 92004 or send a corrected claim with the records. Client answer is awaited. Next step: if the client agrees, adjust $85.00 and close the claim; if not, send the corrected claim before the filing limit of 01/18/2027. Reference number for the call: DEMO-0001. END OF NOTE.";
    await window.__rpc("inventory.upload", { client_id: cl.id, location_id: null, kind: "worked", file_name: "demo.xlsx", rows_read: 1, final: true, summary: {}, claims: [{ match_key: "claim:demo-9001", claim_no: "DEMO-9001", patient: "Testpatient One", payer: "Demo Payer", dos: "2026-07-22", balance: 85, billed: 245, lines: 1, lines_json: [], file_status: "Partially Paid", file_sub_status: "Under Paid", file_action: "Need Assistance", file_comments: "SUBMITTED", worked_before: 1, last_worked_on: "2026-11-05", follow_up_on: "2026-11-20", raw: { "Claim No": "DEMO-9001", Comment: "SUBMITTED", "AR Comment": note } }] });
    const id = (await window.__rpc("claims.list", { client_id: cl.id, q: "DEMO-9001", page_size: 5 })).rows[0].id;
    await window.__sql("UPDATE claims SET last_note = ?, last_status_code = 'Partially Paid', last_sub_status = 'CPT Missing/Invalid' WHERE id = ?", note, id);
    if (window.__flush) await window.__flush(); return id;
  });
  await t(10000); await p.evaluate((id) => { document.documentElement.setAttribute("data-theme", "light"); location.hash = "#/claim?claim_id=" + id; }, id); await t(3500);
  const T = await p.innerText("body"); ok("Earlier work and Latest work: the whole note", (T.match(/END OF NOTE\./g) || []).length >= 2, T.slice(0, 2500));
  await p.screenshot({ path: path.join(OUT, "1-claim-full-note.png") });
  await p.locator('.overlay button:has-text("Close")').first().click(); await t(600); await p.evaluate(() => { location.hash = "#/claims"; }); await t(2500); await p.locator('text=claim #, patient, account, payer').first().click(); await t(400); await p.keyboard.type("DEMO-9001"); await t(900); await p.keyboard.press("Enter"); await t(2500);
  const row = p.locator('tr:has-text("DEMO-9001")').first(), more = row.locator('button:has-text("Show full note")');
  ok("the list: the start of the note and a button", await more.count() === 1 && !/END OF NOTE/.test(await row.innerText()), await p.innerText("body"));
  if (await more.count()) { await row.scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(OUT, "2-list-short.png") }); await more.click(); await t(400); ok("one press: the whole note, the claim is not opened", /END OF NOTE\./.test(await row.innerText()) && await row.locator('button:has-text("Show less")').count() === 1); await p.screenshot({ path: path.join(OUT, "3-list-full.png") }); }
  await p.setViewportSize({ width: 390, height: 844 }); await t(600); ok("phone: the page does not run over", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  console.log("errors:", errs); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
