/* Pictures + checks of the Ledger board: client list, cards, filters, then the rows (owner, 23 Dec 2026; run by hand).
   Made-up people and claims only. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = 8779; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1500, height: 950 } }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route("https://qhbgshnqugxqiwdywsas.supabase.co/**", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, rows: [] }) }));
  await p.route(/brahmastra_live/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.route(/script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms); let bad = 0;
  const ok = (n, c, x) => { console.log((c ? "PASS " : "FAIL ") + n + (c || x === undefined ? "" : " :: " + JSON.stringify(x).slice(0, 500))); if (!c) bad++; };
  const shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png") });
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(1500); if ((await p.innerText("body")).includes("Reports")) break; }
  const names = await p.evaluate(async () => {
    const now = Date.now(), month = new Date(now + 330 * 60000).toISOString().slice(0, 7), sql = window.__sql;
    const cs = (await window.__rpc("clients.list")).clients.slice(0, 3), pay = ["MetLife Dental", "United Concordia", "Delta Dental", "Aetna Dental", "Cigna Dental"];
    let k = 0;
    const led = (id, c, kind, m, title, mode, hist) => sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, history, created_at, last_sync_at, sync_json, path) VALUES (?,?,?,?,?,?,?,?,?,?,?)", id, c.id, kind, m, title, mode, hist, now, now, JSON.stringify({ ok: true, rows: 20 }), "Brahmastra Clients/" + c.name + "/Production/" + kind + "/Ledger - " + title + ".xlsx");
    const row = (lid, i, data, next, status, result, problem) => sql(`INSERT INTO ledger_rows (ledger_id, rid, row_no, hash, data_json, claim_no, location, emp_id, emp_name, next_step, result, status, problem, first_at, updated_at, work_day) VALUES (?,?,?,'h',?,?,?,?,?,?,?,?,?,?,?,?)`,
      lid, "R" + (++k), i + 3, JSON.stringify(data), data["Claim # / Invoice"], i % 2 ? "Downtown" : "Uptown", "T" + (i % 3), ["Sia Submitter", "Ravi Submitter", "Mona Submitter"][i % 3], next, result, status, problem || "", now, now, month + "-" + String(1 + (i % 20)).padStart(2, "0"));
    for (const [n, c] of cs.entries()) {
      await led("s" + n, c, "submission", month, "December 2026", n === 1 ? "would" : "live", 0); await led("p" + n, c, "posting", month, "December 2026", "live", 0);
      for (let i = 0; i < 28 - n * 6; i++) {
        const d = { "Claim # / Invoice": "DEMO" + n + (1000 + i), "Patient name": "Testpatient " + (i + 1), DOS: month + "-02", Payer: pay[i % 5], Billed: 180 + i * 15 }, sub = i % 3 !== 0, fix = i % 9 === 0;
        await row("s" + n, i, { ...d, Status: sub ? "Submitted" : "Pending", "Submission date": sub ? month + "-10" : "", "Submission type": "Fresh claim", ...(n === 0 ? { Responsibility: i % 4 ? "MBC responsibility" : "Office responsibility", "Claim kind": ["Exam", "Glasses"][i % 2] } : {}) }, "Submitted - AR follow up", fix ? "problem" : sub ? "submitted" : "pending", fix ? "Kept open: needs fixing" : sub ? "Submitted: AR to follow up" : "Pending", fix ? "Mode is empty" : "");
        const cb = n === 0 && i % 10 === 5, rv = i % 6 === 1;
        await row("p" + n, i, { ...d, Paid: cb ? -40 : rv ? 0 : 120 + i, "Payment type": cb ? "Charge back" : "EFT", "Posted date": month + "-10" }, rv ? "Need AR assistance" : "Posted - closed", rv ? "review" : fix ? "problem" : "closed", rv ? "Supervisor review: poster asks AR assistance" : fix ? "Kept open: needs fixing" : "Posted: AR to review and close", fix && !rv ? "Allowed is empty" : "");
      }
    }
    await sql("UPDATE ledger_rows SET status = 'decided', result = 'Supervisor: sent to AR team lead', sup_dec = 'Send to AR', sup_note = 'Please check the denial', sup_name = 'Asha Supervisor' WHERE ledger_id = 'p0' AND row_no = 5");
    await led("hist", cs[0], "submission", "hist-jan", "Jan-Nov 2026", "would", 1);
    await window.__flush(); return cs.map((c) => c.name);
  });
  const enter = async () => { await p.reload(); await t(2500); await p.evaluate(() => { document.documentElement.setAttribute("data-theme", "gold"); location.hash = "#/handoffs?board=ledger"; }); await t(2000); await p.click('[aria-label="Desk board"] button:nth-child(2)'); await t(1500); };
  await enter();
  await p.selectOption('select[aria-label="Ledger type"]', "submission"); await t(500);
  ok("more than one client: the client list first, no rows table", await p.locator(".ledger-clients tbody tr").count() === names.length && names.length > 1 && await p.locator(".ledger-cards").count() === 0);
  await shot("1-supervisor-client-list");
  await p.click(`.ledger-clients button[aria-label="Open ${names[0]}"]`); await t(1800);
  const cards = () => p.locator(".ledger-cards .claim-card .cc-l").allInnerTexts(), bodyRows = () => p.locator("table.t tbody tr").count();
  const c0 = (await cards()).map((x) => x.toLowerCase());
  ok("client 1 (MBC / Office process) has its two cards", c0.includes("mbc responsibility") && c0.includes("office responsibility"), c0);
  ok("no charts on the page", await p.locator(".ledger-console").count() === 0);
  ok("28 rows shown", await bodyRows() === 28, await bodyRows());
  await shot("2-submission-ledger");
  await p.click('.ledger-cards .claim-card:has-text("Not submitted yet")'); await t(400);
  const n = Number(await p.locator('.ledger-cards .claim-card.on .cc-n').innerText());
  ok("a card filters the rows to its own count; the others stay put", n === 10 && await bodyRows() === n && (await p.locator('.ledger-cards .claim-card .cc-n').first().innerText()) === "28", [n, await bodyRows()]);
  await shot("3-card-picked");
  // 31 Dec 2026 (NAEC): finished on the desk page, nothing typed in the sheet: counts as submitted, or as sent to AR, not as "Not submitted yet"
  const cardN = async (x) => { const c = p.locator('.ledger-cards .claim-card:has(.cc-l:text-is("' + x + '"))'); return (await c.count()) ? Number(await c.locator(".cc-n").innerText()) : 0; };
  const was = [await cardN("Submitted"), await cardN("Not submitted yet"), await cardN("Sent to AR")];
  await p.evaluate(async () => { for (const [i, no] of [6, 9, 15].entries()) await window.__sql("UPDATE ledger_rows SET status = 'recorded', next_step = '', result = ? WHERE ledger_id = 's0' AND row_no = ?", (i < 2 ? "Done" : "Sent back to AR") + " on the Submission desk", no); await window.__flush(); });
  await p.click('button:has-text("Clear all")'); await enter(); await p.selectOption('select[aria-label="Ledger type"]', "submission"); await t(600);
  if (await p.locator(`.ledger-clients button[aria-label="Open ${names[0]}"]`).count()) { await p.click(`.ledger-clients button[aria-label="Open ${names[0]}"]`); await t(1800); }
  const is = [await cardN("Submitted"), await cardN("Not submitted yet"), await cardN("Sent to AR")];
  ok("2 submitted and 1 sent back on the desk page: the cards count them", is[0] === was[0] + 2 && is[1] === was[1] - 3 && is[2] === was[2] + 1, [was, is]);
  await shot("3b-done-on-desk"); await p.click('.ledger-cards .claim-card:has-text("Not submitted yet")'); await t(300);
  await p.click('button:has-text("Clear all")'); await t(300); await p.click('button:has-text("Breakdown")'); await t(600);
  await shot("4-breakdown-popup");
  await p.locator('.modal .lc-list button:has-text("MetLife")').click(); await t(500);
  ok("a pick in Breakdown filters the ledger and closes", await p.locator(".modal").count() === 0 && await bodyRows() === 6, await bodyRows());
  const pickC = async (n) => { await p.locator(".desk-client .combo-ctl").click(); await t(300); await p.locator('.combo-item:has-text("' + n + '")').first().click(); await t(1500); };   // the client box on top of the desk page
  await pickC(names[1]);
  const c1 = (await cards()).map((x) => x.toLowerCase());
  ok("client 2 (another process): no MBC / Office cards, filters clean", !c1.some((x) => /responsibility/.test(x)) && await bodyRows() === 22, [c1, await bodyRows()]);
  await pickC(names[0]); await p.selectOption('select[aria-label="Ledger type"]', "posting"); await t(1800);
  ok("the type changes, the client stays", (await p.locator(".desk-client .combo-ctl").innerText()).startsWith(names[0]));
  await shot("5-posting-ledger");
  await p.click('.ledger-cards .claim-card:has-text("Supervisor review")'); await t(500);
  ok("Supervisor review: each row has its Action box", await p.locator(".ledger-act").count() === await bodyRows() && await bodyRows() > 0);
  // the Excel's titles, few filters, and "who needs AR assistance" in one pick (owner, 28 Dec 2026)
  await p.click('button:has-text("Clear all")'); await t(300);
  const titles = () => p.locator(".ledger-filt .ledger-f > .tiny").allInnerTexts();
  ok("five boxes, the Excel's titles", JSON.stringify(await titles()) === JSON.stringify(["Search", "Next step", "Supervisor decision", "Brahmastra result", "Payer"]), await titles());
  const optText = await p.locator('select[aria-label="Next step"] option').allInnerTexts();
  ok("Next step says how many need AR assistance", optText.includes("Need AR assistance (5)"), optText);
  await p.selectOption('select[aria-label="Next step"]', "Need AR assistance"); await t(400);
  ok("one pick: the rows that need AR assistance", await bodyRows() === 5, await bodyRows()); await shot("5b-need-ar-assistance");
  await p.click('button:has-text("Clear all")'); await t(300);
  await p.selectOption('select[aria-label="Supervisor decision"]', "Send to AR"); await t(400);
  ok("Supervisor decision filters by the decision, and the row shows it", await bodyRows() === 1 && /Send to AR/.test(await p.locator("table.t tbody tr").first().innerText()), await bodyRows());
  await p.selectOption('select[aria-label="Supervisor decision"]', "__none"); await t(400);
  ok("Not decided yet: every row has its Action box", await p.locator(".ledger-act").count() === await bodyRows() && await bodyRows() > 0, await bodyRows());
  await p.click('button:has-text("Clear all")'); await t(300); await p.click('button:has-text("More filters")'); await t(400);
  ok("More filters: a list with one value is not there", !(await titles()).includes("Payment status") && (await titles()).includes("Location"), await titles()); await shot("5c-more-filters");
  await p.setViewportSize({ width: 390, height: 844 }); await t(600);
  ok("phone: the page does not run over", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await shot("6-phone");
  await p.setViewportSize({ width: 1500, height: 950 });
  await p.evaluate(async () => { await window.__sql("UPDATE ledgers SET active = 0 WHERE id NOT IN ('s0','p0')"); await window.__flush(); }); await enter();
  ok("one client: its ledger opens at once, no client list", await p.locator(".ledger-clients").count() === 0 && await p.locator(".ledger-cards").count() === 1);
  console.log("errors:", errs.slice(0, 5)); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
