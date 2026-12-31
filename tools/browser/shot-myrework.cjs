/* Pictures + checks of QA rework to do on My day (owner, 30 Dec 2026; run by hand). Made-up people and patients only. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "Sunrise Eye Care", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2023-01-05", email: "" }, o);
const FEED = [P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", email: "tina@purview-healthcare.com" }), P({ emp_id: "A1", name: "Bea Biller", reports_to: "Tina Lead", email: "bea@purview-healthcare.com" })];
(async () => {
  const PORT = 8791; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route("https://qhbgshnqugxqiwdywsas.supabase.co/**", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, rows: FEED }) }));
  await p.route(/brahmastra_live/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.route(/script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms); let bad = 0;
  const ok = (n, c, i) => { console.log((c ? "PASS " : "FAIL ") + n + (c || i === undefined ? "" : " -> " + JSON.stringify(i).slice(0, 1500))); if (!c) bad++; };
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const d = await p.evaluate(async (FEED) => {
    const rpc = window.__rpc, sha = window.__sha, sql = window.__sql, tk = {};
    await rpc("roster.syncShastra");
    for (const f of FEED) { const m = (await rpc("auth.lookup", { q: f.name.split(" ")[0] })).matches.find((x) => x.name === f.name);
      await rpc("auth.firstPassword", { user_id: m.id, passHash: await sha("pw") }).catch(() => {}); tk[f.email.split("@")[0]] = (await rpc("auth.login", { email: f.email, passHash: await sha("pw") })).token; }
    const us = (await rpc("users.list")).users, bea = us.find((u) => u.name === "Bea Biller").id, sun = (await rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
    const cs = (await rpc("claims.list", { client_id: sun.id, page_size: 60 })).rows.filter((c) => c.claim_no).slice(0, 14), T = Date.now() - 86400000;
    for (const [i, c] of cs.entries()) { await sql("INSERT INTO notes (id, claim_id, user_id, user_name, kind, created_at, status, sub_status, action, comment) VALUES (?,?,?,'Bea Biller','work',?,'Claim Denied','Incorrect Mem ID/DOB/Demo','Need to Resubmit','Test note')", "mr-" + i, c.id, bea, T + i);
      const [st, h, w] = i < 6 ? ["completed", "", ""] : i < 13 ? ["in_process", "with_submission", "With Submission"] : ["in_process", "posting_back", "Payment posted with a balance left"];
      await sql("UPDATE claims SET state = ?, assigned_to = ?, handoff_status = ?, state_reason = ?, last_worked_by = ?, completed_at = ? WHERE id = ?", st, bea, h, w, bea, T, c.id); }
    return { tk, bea };
  }, FEED);
  const as = async (k) => { await p.evaluate(async (x) => { await window.__flush(); window.__setToken(x); }, d.tk[k]); await p.reload(); await t(3500); };
  await as("tina");
  const E = [["insurance_billing", "Sent again with the old member ID."], ["call_probing", "Did not ask the timely filing limit."]];
  await p.evaluate(async (E) => { for (let i = 0; i < 14; i++) await window.__rpc("qaa.save", { note_id: "mr-" + i, errors: [{ key: E[i % 2][0], note: E[i % 2][1] }], qa_note: E[i % 2][1], submit: true }); }, E);
  fs.mkdirSync(OUT, { recursive: true });
  await as("bea"); await p.evaluate(() => { document.documentElement.setAttribute("data-theme", "gold"); location.hash = "#/queue"; }); await t(2500);
  const box = p.locator('[data-tour="my-rework"]');
  ok("14 rows in the box", (await box.locator("tbody tr").count()) === 14); ok("6 to open, 8 to mark fixed", (await box.locator('button:has-text("Open and fix")').count()) === 6 && (await box.locator('button:has-text("Fixed it")').count()) === 8);
  await box.scrollIntoViewIfNeeded(); await box.screenshot({ path: OUT + "/1-all-14-on-my-day.png" });
  await box.locator('button:has-text("Open claim")').first().click(); await t(2000); ok("the claim opens", /Claim profile|Timeline|History/i.test(await p.locator(".overlay").first().innerText())); await p.keyboard.press("Escape"); await t(800);
  await box.locator('button:has-text("Fixed it")').first().click(); await t(600);
  await p.locator(".overlay textarea").fill("Member ID corrected in the note and told Submission."); await p.screenshot({ path: OUT + "/2-fixed-it.png" });
  await p.locator('.overlay button:has-text("Save")').click(); await t(1800);
  ok("13 left", (await box.locator("tbody tr").count()) === 13);
  await box.locator('button:has-text("Open and fix")').first().click(); await t(2000); ok("Open and fix opens the work form", /Work this claim/.test(await p.innerText("body")) && /QA rework: fix/.test(await p.innerText("body")));
  await as("tina"); await p.evaluate(() => { document.documentElement.setAttribute("data-theme", "gold"); location.hash = "#/qaaudit"; }); await t(2500);
  await p.locator('button:has-text("Rework")').first().click(); await t(1800);
  ok("the auditor sees what was fixed", /Member ID corrected in the note/.test(await p.innerText("body"))); await p.screenshot({ path: OUT + "/3-auditor-sees-it.png" });
  ok("no page errors", !errs.length, errs);
  await b.close(); process.exit(bad ? 1 : 0);
})();
