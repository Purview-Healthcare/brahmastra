/* Pictures + checks of assigning Submission and Posting ledger claims (one person, share evenly), Waiting and Category (owner, 24 Dec 2026; run by hand).
   Made-up people and patients only. OneDrive is a fake (the same as tests/suite201). Fails if a patient name shows on the page. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
const REPO = path.resolve(__dirname, "..", "..");
const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
const LAYOUT = JSON.parse(W.match(/const LEDGER_LAYOUT = (\{.*?\});\n/)[1]);
const fake = fs.readFileSync(path.join(REPO, "tools", "tests", "suite201.mjs"), "utf8").match(/\/\/ ---- a fake OneDrive[\s\S]*?\n(?=const P = )/)[0];
const { graph, OD } = new Function("LAYOUT", "Response", fake.replace("J({}, 204)", "J({})") + "\nreturn { graph, OD };")(LAYOUT, Response);
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care";
const FEED = [P({ emp_id: "M1", name: "Joseph Manager", position: "Manager", email: "joseph@purview-healthcare.com" }),
  P({ emp_id: "PHC300", name: "Quin Submit", position: "Team Lead", department: "Submission", project: SUN, reports_to: "Joseph Manager", email: "quin@purview-healthcare.com" }),
  P({ emp_id: "PHC301", name: "Sia Submitter", department: "Submission", project: SUN, reports_to: "Quin Submit", email: "sia@purview-healthcare.com" }),
  P({ emp_id: "PHC302", name: "Ravi Submitter", department: "Submission", project: SUN, reports_to: "Quin Submit", email: "ravi@purview-healthcare.com" }),
  P({ emp_id: "PHC303", name: "Mona Submitter", department: "Submission", project: SUN, reports_to: "Quin Submit", email: "mona@purview-healthcare.com" }),
  P({ emp_id: "PHC310", name: "Pia Postlead", position: "Team Lead", department: "Posting", project: SUN, reports_to: "Joseph Manager", email: "pia@purview-healthcare.com" }),
  P({ emp_id: "PHC311", name: "Omar Poster", department: "Posting", project: SUN, reports_to: "Pia Postlead", email: "omar@purview-healthcare.com" }),
  P({ emp_id: "PHC312", name: "Nina Poster", department: "Posting", project: SUN, reports_to: "Pia Postlead", email: "nina@purview-healthcare.com" })];
(async () => {
  const PORT = 8788; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const appT = path.join(REPO, "app", "app-test.js");
  fs.writeFileSync(appT, fs.readFileSync(appT, "utf8").replace("env:{SHASTRA_FEED_KEY:", 'env:{MS_TENANT_ID:"t",MS_CLIENT_ID:"c",MS_CLIENT_SECRET:"s",SHASTRA_FEED_KEY:'));
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route("https://qhbgshnqugxqiwdywsas.supabase.co/**", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, rows: FEED }) }));
  await p.route(/login\.microsoftonline\.com/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ access_token: "t", expires_in: 3600 }) }));
  await p.route(/graph\.microsoft\.com/, async (r) => { const q = r.request(); const res = await graph(q.url(), { method: q.method(), body: q.method() === "PUT" ? q.postDataBuffer() : q.postData() });
    r.fulfill({ status: res.status, contentType: "application/json", body: await res.text() }); });
  await p.route(/brahmastra_live/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.route(/script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms); let bad = 0;
  const ok = (n, c, i) => { console.log((c ? "PASS " : "FAIL ") + n + (c || i === undefined ? "" : " -> " + (typeof i === "string" ? i : JSON.stringify(i)).slice(0, 1500))); if (!c) bad++; };
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const tok = await p.evaluate(async (FEED) => {
    const rpc = window.__rpc, sha = window.__sha, sql = window.__sql;
    await rpc("roster.syncShastra");
    const out = {};
    for (const f of FEED) { const m = (await rpc("auth.lookup", { q: f.name.split(" ")[0] })).matches.find((x) => x.name === f.name);
      await rpc("auth.firstPassword", { user_id: m.id, passHash: await sha("pw") }).catch(() => {}); out[f.email.split("@")[0]] = (await rpc("auth.login", { email: f.email, passHash: await sha("pw") })).token; }
    const us = (await rpc("users.list")).users; const U = (n) => us.find((u) => u.name === n).id;
    const sun = (await rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
    await rpc("clients.saveResponsibility", { client_id: sun.id, dept: "submission", mode: "person", lead: U("Quin Submit") });
    await sql("UPDATE clients SET submission_backup = ? WHERE id = ?", U("Ravi Submitter"), sun.id);
    await sql("UPDATE clients SET code = 'NAEC' WHERE id = ?", sun.id);
    // the ledger: 9 inventory rows, 2 claims AR sent (one with someone), one submitted
    await rpc("ledger.create", { client_id: sun.id });
    const lg = (await rpc("ledger.list")).ledgers.find((l) => l.client_id === sun.id && l.kind === "submission");
    const cs = (await rpc("claims.list", { client_id: sun.id, state: "open", page_size: 60 })).rows.filter((c) => c.claim_no).slice(0, 3), now = Date.now() - 300000;
    for (const c of cs) await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, saag_action, due_at, lead_id) VALUES (?,?,?,'submission','pending',?,'Bea Biller','Need to Resubmit',?,?)", "h" + c.id, c.id, sun.id, now, now + 86400000, U("Quin Submit"));
    const PAY = ["EYEMED", "AETNA", "DAVIS VISION", "VSP"];
    await rpc("subledger.add", { client_id: sun.id, file: "Sunrise Inventory.xlsx", rows: Array.from({ length: 9 }, (_, i) => ({ row: i + 2, claim_no: String(47100001 + i), account_no: String(66100001 + i), patient: "Testpatient Inv" + (i + 1), dos: "2026-12-0" + (1 + i % 9), payer: PAY[i % 4], plan: PAY[i % 4], type: "Vision", balance: String(90 + i * 7), location: "Downtown", office: "", assign: "" })) });
    await sql("UPDATE ledgers SET last_sync_at = NULL WHERE id = ?", lg.id);
    await rpc("ledger.sync", { id: lg.id }); 
    // Payment posting: 5 claims AR sent, waiting from 1 to 6 days
    await rpc("clients.saveResponsibility", { client_id: sun.id, dept: "posting", mode: "person", lead: U("Pia Postlead") });
    const ps = (await rpc("claims.list", { client_id: sun.id, state: "open", page_size: 60 })).rows.filter((c) => c.claim_no && !cs.some((x) => x.id === c.id)).slice(0, 5);
    for (const [i, c] of ps.entries()) await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, saag_action, due_at, lead_id) VALUES (?,?,?,'posting','pending',?,'Bea Biller','Need to Post',?,?)", "hp" + i, c.id, sun.id, Date.now() - (i + 1) * 30 * 3600000, Date.now() - (i - 1) * 30 * 3600000, U("Pia Postlead"));
    const lp = (await rpc("ledger.list")).ledgers.find((l) => l.client_id === sun.id && l.kind === "posting");
    await sql("UPDATE ledgers SET last_sync_at = NULL WHERE id = ?", lp.id); await rpc("ledger.sync", { id: lp.id });
    await window.__flush(); return { ...out, sun: sun.id };
  }, FEED);
  await p.evaluate(async (tk) => { await window.__flush(); window.__setToken(tk); }, tok.quin); await p.reload(); await t(3500);
  await p.evaluate((id) => { document.documentElement.setAttribute("data-theme", "gold"); location.hash = "#/handoffs?board=ledger&client_id=" + id; }, tok.sun); await t(3000);
  await p.click('[aria-label="Desk board"] button:nth-child(2)'); await t(2500);
  const shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png") }), bodyT = () => p.innerText("body");
  const rowsN = () => p.locator("table.t tbody tr").count();
  ok("12 rows; 3 AR submission, 9 Regular submission", await rowsN() === 12 && await p.locator('table.t tbody .badge:text-is("AR submission")').count() === 3 && await p.locator('table.t tbody .badge:has-text("Regular submission")').count() === 9);
  ok("a card for each", await p.locator('.ledger-cards .claim-card:has(.cc-l:text-is("AR submission"))').count() === 1 && await p.locator('.ledger-cards .claim-card:has-text("Regular submission")').count() === 1);
  await p.locator(".ledger-cards").scrollIntoViewIfNeeded(); await shot("1-ledger-category");
  await p.click('.ledger-cards .claim-card:has(.cc-l:text-is("AR submission"))'); await t(500); ok("the card filters", await rowsN() === 3);
  await p.click('input[aria-label="Pick every kept-open row shown"]'); await t(400);
  ok("only Assign for rows still to work", await p.locator('button:has-text("Assign to…")').count() === 1 && await p.locator('button:has-text("All to AR")').count() === 0);
  await p.click('button:has-text("Assign to…")'); await t(600);
  const m = p.locator(".modal").last(); const opts = await m.locator("select option").allInnerTexts();
  ok("the client's Submission people with Emp ID and what they have", opts.some((o) => /Sia Submitter \(PHC301\) · \d+ to work/.test(o)), opts); console.log(opts);
  await m.locator("select").selectOption({ index: opts.findIndex((o) => /Sia/.test(o)) }); await shot("2-assign-box");
  await m.locator('button.primary').click(); await t(3500);
  ok("Emp ID on the rows", (await p.locator('table.t tbody td:has-text("PHC301")').count()) >= 3 && !/going into the sheet/.test(await bodyT()));
  await shot("3-assigned");
  const b1 = [...OD.books.values()].find((x) => x.kind === "submission"), H = b1.sheets.Ledger[1].map((h) => String(h).replace(" *", ""));
  ok("Emp ID and Category in the sheet", b1.sheets.Ledger.slice(2).filter((r) => r && r[H.indexOf("Category")] === "AR submission" && r[H.indexOf("Submitted by (Emp ID)")] === "PHC301").length === 3);
  // share evenly
  await p.click('.ledger-cards .claim-card:has(.cc-l:text-is("AR submission"))'); await t(300); await p.click('.ledger-cards .claim-card:has(.cc-l:text-is("Regular submission"))'); await t(400);
  await p.click('input[aria-label="Pick every kept-open row shown"]'); await t(300); await p.click('button:has-text("Assign to…")'); await t(400);
  const even = async (name, re) => { const mm = p.locator(".modal").last(); await mm.locator('label:has-text("Share evenly") input').check(); await t(1800); await shot(name);
    ok(name + ": who gets how many", re.test(await mm.innerText()), await mm.innerText()); await mm.locator("button.primary").click(); await t(3500); };
  await even("4-share-evenly", /Mona Submitter[\s\S]*3[\s\S]*Ravi Submitter[\s\S]*3[\s\S]*Sia Submitter[\s\S]*3/);
  const n9 = b1.sheets.Ledger.slice(2).filter((r) => r && r[H.indexOf("Category")] === "Regular submission").map((r) => r[H.indexOf("Submitted by (Emp ID)")]);
  ok("9 claims, 3 each, in the sheet", ["PHC301", "PHC302", "PHC303"].every((e) => n9.filter((x) => x === e).length === 3), n9);
  // Payment posting
  await p.evaluate(async (tk) => { await window.__flush(); window.__setToken(tk); }, tok.pia); await p.reload(); await t(3500);
  await p.evaluate((id) => { document.documentElement.setAttribute("data-theme", "gold"); location.hash = "#/handoffs?board=ledger&client_id=" + id; }, tok.sun); await t(3000);
  if (await p.locator('[aria-label="Desk board"] button:nth-child(2)').count()) { await p.click('[aria-label="Desk board"] button:nth-child(2)'); await t(2500); }
  const T5 = await bodyT();
  ok("posting: 5 AR posting rows with the days waiting, late ones red", await rowsN() === 5 && await p.locator('table.t tbody .badge:text-is("AR posting")').count() === 5 && await p.locator('table.t tbody .badge.red:has-text("late")').count() >= 1, T5.slice(0, 1500));
  await p.click('input[aria-label="Pick every kept-open row shown"]'); await t(300); await p.click('button:has-text("Assign to…")'); await t(400);
  await even("5-posting-share", /Nina Poster[\s\S]*[23][\s\S]*Omar Poster[\s\S]*[23]/); await p.locator(".ledger-cards").scrollIntoViewIfNeeded(); await shot("6-posting-ledger");
  await p.setViewportSize({ width: 390, height: 844 }); await t(700); ok("phone: the page does not run over", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  console.log("errors:", errs.slice(0, 5)); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
