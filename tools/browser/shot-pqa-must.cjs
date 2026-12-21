/* Pictures + checks of "what is wrong" being a must on a posting audit error (owner, 21 Dec 2026; run by hand).
   Made-up patients and checks only (Load sample data). Fails if Submit audit is not held back while a Yes has no note. */
const { chromium } = require("playwright");
const path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
(async () => {
  const PORT = 8774; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route(/brahmastra_live|supabase\.co|script\.google\.com/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms); let bad = 0;
  const ok = (n, c) => { console.log((c ? "PASS " : "FAIL ") + n); if (!c) bad++; };
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  await p.evaluate(async () => {
    const rpc = window.__rpc, sql = window.__sql;
    const sun = (await rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
    const us = (await rpc("users.list")).users.filter((u) => u.role === "user" && u.active);
    await sql("UPDATE users SET emp_id = 'PT901' WHERE id = ?", us[0].id);
    const now = Date.now(), today = new Date(now + 330 * 60000).toISOString().slice(0, 10), month = today.slice(0, 7);
    await sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at) VALUES ('lg-p', ?, 'posting', ?, 'This month', 'live', ?)", sun.id, month, now);
    const line = (pat, paid) => ({ "Check / EFT #": "CHK55120", "Check / EFT date": today, Payer: "Aetna", "Payment type": "Check", "Patient name": pat, DOS: "2026-11-02", Billed: 500, Paid: paid, Adjustment: 50, "Patient resp": 0, "Next step": "Posted - closed", "Claim # / Invoice": "T-" + pat.slice(-2) });
    let n = 3; for (const [pat, paid] of [["Test Patient 31", 784], ["Test Patient 44", 120], ["Test Patient 52", 836]])
      await sql("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_no, emp_id, emp_name, next_step, status, first_at, updated_at, work_day) VALUES ('lg-p',?,?,?,?,'PT901','','Posted - closed','closed',?,?,?)", "r" + n, n, JSON.stringify(line(pat, paid)), "T-" + pat.slice(-2), now, now, today), n++;
  });
  await p.evaluate(() => { document.documentElement.setAttribute("data-theme", "gold"); location.hash = "#/deskqa?tab=checks"; }); await t(3000);
  await p.click('button:has-text("Audit check")'); await t(2500);
  const modal = p.locator(".modal").last();
  await modal.locator('input[placeholder="0.00"]').fill("1740");
  const rowOf = (name) => modal.locator(".grid.g2 > div", { hasText: name });
  await rowOf("Payment Application").locator('button:has-text("Yes")').click(); await t(600);
  const sub = modal.locator('button:has-text("Submit audit")');
  const bottom = async (name) => { await modal.evaluate((m) => { for (let e = m; e; e = e.parentElement) e.scrollTop = e.scrollHeight; }); await t(300); await p.screenshot({ path: path.join(OUT, name) }); await modal.evaluate((m) => { for (let e = m; e; e = e.parentElement) e.scrollTop = 0; }); };
  ok("Must tag on the box", await modal.locator(".must-tag").count() > 0);
  ok("Submit held back with an empty what is wrong", await sub.isDisabled());
  ok("footer says write what is wrong", (await modal.innerText()).includes("Write what is wrong on 1 error"));
  await p.screenshot({ path: path.join(OUT, "1-error-marked-box-must.png") }); await bottom("1b-submit-held-back.png");
  await modal.locator("textarea").first().fill("Paid posted to the wrong DOS line"); await t(500);
  ok("Submit open once it is written", !(await sub.isDisabled()));
  await rowOf("Timeliness").locator('button:has-text("FYI")').click(); await t(500);
  ok("FYI box stays optional", !(await sub.isDisabled()));
  await bottom("2-written-submit-open.png");
  await rowOf("Timeliness").locator('button:has-text("No")').click();
  // a second line with an error and no note: the footer points to it
  await modal.locator("tbody tr", { hasText: "Test Patient 52" }).click(); await t(400);
  await rowOf("Balance / Reconciliation").locator('button:has-text("Yes")').click(); await modal.locator("tbody tr", { hasText: "Test Patient 31" }).click(); await t(500);
  ok("held back again for the other line", await sub.isDisabled());
  ok("row marked Write what is wrong", (await modal.locator("tbody tr", { hasText: "Test Patient 52" }).innerText()).includes("Write what is wrong"));
  await p.screenshot({ path: path.join(OUT, "3-other-line-needs-it.png") }); await bottom("3b-go-to-row.png");
  console.log("errors:", errs.slice(0, 5)); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})();
