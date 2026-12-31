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
      await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, reason, note, created_at, due_at, done_at, done_by_name) VALUES (?,?,?,'submission','assistance',?,?,?,?,?,'Demo Submitter')", "tst" + i, c.id, cid, ["Patient name or DOB mismatch", "Missing claim data"][i % 2], "Made-up note " + (i + 1), now - 86400000, now, now - (i + 1) * 3600000); }
    await window.__flush();
  });
  await p.evaluate(() => { location.hash = "#/attention?tab=desk:submission"; }); await p.reload(); await t(4000);
  const rows = () => p.locator(".attn-lay table.t tbody tr:has(button)").count(), n0 = await rows(); ok("4 claims sent back by Submission", n0 === 4, n0);
  await p.locator('.attn-lay button:text-is("Review")').first().click(); await t(700);
  ok("the person who sent it is named and picked (no AR biller)", /The person who sent it: Demo Submitter \(Submission\)/.test((await p.innerText(".modal")).replace(/\s+/g, " ")), await p.innerText(".modal"));
  const boxes = p.locator(".modal textarea"); for (const [i, w] of [[1, "The claim, the card on file and the payer portal"], [2, "The name on the claim does not match the insurance card"], [3, "Ask the client for the right patient name and date of birth"]]) await boxes.nth(i).fill(w);
  await shot("0-who-sent-it");
  await p.click('.modal label.check:has-text("Client assistance")'); await t(300);
  ok("not sent before what is needed is picked", await p.locator('.modal button:has-text("Save review and send")').isDisabled());
  await p.locator(".modal .combo-ctl").first().click(); await t(300); await shot("1-what-is-needed"); await p.locator(".combo-item").first().click(); await t(300); await shot("2-client-assistance");
  await p.click('.modal button:has-text("Save review and send")'); await t(1800); ok("it left the list", await rows() === 3, await rows());
  ok("the numbers on the left follow", /By Submission\s*3/.test(await p.innerText(".attn-lay")) && /Client requests to send\s*1/.test(await p.innerText(".attn-lay")));
  await p.click('.attn-cat:has-text("Client requests to send")'); await t(1500); ok("it is in Client requests to send", await rows() === 1 && /Need corrected demographics/.test(await p.innerText(".attn-lay table.t")), await rows()); await t(4000); await shot("3-client-requests-to-send");
  await p.locator('.attn-lay button:has-text("Open claim")').first().click(); await t(1500); await shot("4-claim");
  console.log("errors:", errs.slice(0, 5)); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
