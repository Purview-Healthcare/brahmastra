/* Pictures + checks of Review › Send it to › Client assistance (owner, 31 Dec 2026; run by hand). Made-up claims only. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = 8811; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const p = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage(); await routeCdn(p);
  await p.route("https://qhbgshnqugxqiwdywsas.supabase.co/**", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, rows: [] }) }));
  await p.route(/brahmastra_live/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.route(/script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); let bad = 0;
  const t = (ms) => p.waitForTimeout(ms), ok = (n, c, x) => { console.log((c ? "PASS " : "FAIL ") + n + (c || x === undefined ? "" : " :: " + JSON.stringify(x).slice(0, 400))); if (!c) bad++; };
  const shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png") });
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(1500); if ((await p.innerText("body")).includes("Reports")) break; }
  await p.evaluate(async () => {
    const sql = window.__sql, now = Date.now(), all = (await window.__rpc("claims.list", { limit: 40 })).rows, cid = all[0].client_id, cs = all.filter((c) => c.client_id === cid).slice(0, 4);
    const u = (await window.__rpc("users.list")).users.find((x) => x.active);
    await sql("UPDATE clients SET submission_mode = 'person', submission_lead = ? WHERE id = ?", u.id, cid);
    for (const [i, c] of cs.entries()) { await sql("UPDATE claims SET assigned_to = NULL, assigned_at = NULL, state = 'in_process', handoff_status = 'submission_back' WHERE id = ?", c.id);
      await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, reason, note, created_at, due_at, done_at, done_by_name) VALUES (?,?,?,'submission','assistance',?,?,?,?,?,'Demo Submitter')", "tst" + i, c.id, cid, ["Patient name or DOB mismatch", "Need client assistance: Missing claim data"][i % 2], i % 2 ? "Submission ledger row " + (380 + i) + ": Missing claim data: Need CPT details | Submission details: Fresh claim" : "Made-up note " + (i + 1), now - 86400000, now, now - (i + 1) * 3600000); }
    await window.__flush();
  });
  await p.evaluate(() => { location.hash = "#/attention?tab=desk:submission"; }); await p.reload(); await t(4000);
  const rows = () => p.locator(".attn-lay table.t tbody tr:has(button)").count(), n0 = await rows(); ok("4 claims sent back by Submission", n0 === 4, n0);
  const at = (w) => p.locator('.attn-lay tbody tr:has-text("' + w + '")').first(), modal = async () => (await p.innerText(".modal")).replace(/\s+/g, " "), on = (w) => p.locator('.modal label.check:has-text("' + w + '") input').isChecked();
  await at("DOB mismatch").locator('button:text-is("Review")').click(); await t(700);
  ok("the person who sent it is named and picked (no AR biller)", /The person who sent it: Demo Submitter \(Submission\)/.test(await modal()) && await on("The person who sent it"), await modal()); await shot("0-who-sent-it");
  await p.click('.modal label.check:has-text("Client assistance")'); await t(200); ok("one line on why is a must", await p.locator('.modal button:has-text("Save review and send")').isDisabled()); await p.click('.modal button:has-text("Cancel")'); await t(500);
  await at("Need client assistance").locator('button:has-text("Open claim")').click(); await t(1500); await p.locator(".claim-review").scrollIntoViewIfNeeded(); ok("the claim page has the next step", /Send to client assistance/.test(await p.innerText(".claim-review")) && /Assign to a biller/.test(await p.innerText(".claim-review")), await p.innerText(".claim-review")); await shot("1-claim-page");
  await p.click('.claim-review button:has-text("Assign to a biller")'); await t(600); ok("Assign to a biller opens on that choice", await on("Another biller")); await p.locator('.modal:not(.wide) button:has-text("Cancel")').last().click(); await t(500);
  await p.click('.claim-review button:has-text("Send to client assistance")'); await t(700);
  ok("client assistance, with the submitter's words", await on("Client assistance") && await p.inputValue('[aria-label="Why client assistance is needed"]') === "Missing claim data: Need CPT details"); await shot("2-client-assistance");
  await p.click('.modal button:has-text("Save review and send")'); await t(1800); ok("the claim page has nothing left to decide", await p.locator(".claim-review").count() === 0); await p.locator('.modal.wide button:text-is("Close")').first().click(); await t(1200); ok("it left the list", await rows() === 3, await rows());
  ok("the numbers on the left follow", /By Submission\s*3/.test(await p.innerText(".attn-lay")) && /Client requests to send\s*1/.test(await p.innerText(".attn-lay")));
  await p.click('.attn-cat:has-text("Client requests to send")'); await t(1500); ok("it is in Client requests to send", await rows() === 1 && /Need CPT details/.test(await p.innerText(".attn-lay table.t")), await rows()); await t(4000); await shot("3-client-requests-to-send");
  await p.locator('.attn-lay button:has-text("Open claim")').first().click(); await t(1500); await shot("4-claim");
  console.log("errors:", errs.slice(0, 5)); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
