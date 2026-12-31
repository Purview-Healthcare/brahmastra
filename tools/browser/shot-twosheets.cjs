/* Pictures + checks of REC's Submission ledger with two sheets: board, status box, counts by Entered By (owner, 29 Dec 2026; run by
   hand). Made-up people and patients only. OneDrive is a fake (the same as tests/suite237). */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
const REPO = path.resolve(__dirname, "..", "..");
const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
const TWO = JSON.parse(W.match(/const LEDGER_TWO = (\{.*?\});\n/)[1]), TPL2 = W.match(/two: "([^"]{40})/)[1];
const LAYOUT = JSON.parse(W.match(/const LEDGER_LAYOUT = (\{.*?\});\n/)[1]);
const fake = fs.readFileSync(path.join(REPO, "tools", "tests", "suite237.mjs"), "utf8").match(/\/\/ ---- a fake OneDrive[\s\S]*?\n(?=const P = )/)[0];
const { graph, OD } = new Function("LAYOUT", "TWO", "TPL2", "Response", "Buffer", fake.replace("J({}, 204)", "J({})") + "\nreturn { graph, OD };")(LAYOUT, TWO, TPL2, Response, Buffer);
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
const JAN = Date.parse("2027-01-05T05:30:00Z"), OFF = JAN - Date.now(), realNow = Date.now; Date.now = () => realNow() + OFF;
(async () => {
  const PORT = 8790; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const appT = path.join(REPO, "app", "app-test.js");
  fs.writeFileSync(appT, fs.readFileSync(appT, "utf8").replace("env:{SHASTRA_FEED_KEY:", 'env:{MS_TENANT_ID:"t",MS_CLIENT_ID:"c",MS_CLIENT_SECRET:"s",SHASTRA_FEED_KEY:'));
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 }); const p = await ctx.newPage(); await routeCdn(p);
  await p.addInitScript((off) => { const D = Date, now = D.now.bind(D); class N extends D { constructor(...a) { if (a.length) super(...a); else super(now() + off); } } N.now = () => now() + off; window.Date = N; }, OFF);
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
    await rpc("clients.saveResponsibility", { client_id: sun.id, dept: "submission", mode: "person", lead: U("Sia Submitter") });
    await sql("UPDATE clients SET submission_backup = ? WHERE id = ?", U("Quin Submit"), sun.id);
    await sql("UPDATE clients SET code = 'REC' WHERE id = ?", sun.id);
    await rpc("ledger.create", { client_id: sun.id, kind: "submission" });
    const lg = (await rpc("ledger.list")).ledgers.find((l) => l.client_id === sun.id && l.kind === "submission");
    await rpc("ledger.setMode", { id: lg.id, mode: "live", note: "live for the pictures" });
    const cs = (await rpc("claims.list", { client_id: sun.id, state: "open", page_size: 60 })).rows.filter((c) => c.claim_no).slice(0, 3), now = Date.now() - 300000;
    const say = ["Payer says the modifier is missing. Resubmit with modifier 25.", "Denied for wrong member ID. New ID is on the card in the chart.", "Claim not on file. Resubmit, TFL is close."];
    for (const [i, c] of cs.entries()) { await sql("INSERT INTO notes (id, claim_id, user_id, user_name, kind, comment, created_at) VALUES (?,?,'x','Bea Biller','note',?,?)", "n" + i, c.id, say[i], now);
      await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, saag_action, due_at, lead_id) VALUES (?,?,?,'submission','pending',?,'Bea Biller','Need to Resubmit',?,?)", "h" + c.id, c.id, sun.id, now, now + 86400000, U("Quin Submit")); }
    await window.__flush(); return { ...out, sun: sun.id, lg: lg.id };
  }, FEED);
  const book = [...OD.books.values()].find((x) => x.two), S1 = book.sheets[TWO.fresh.name], at = (h) => TWO.fresh.cols.findIndex((c) => c.h === h);
  const day = (n) => Math.floor(Date.now() / 86400000) + 25569 - n, PAY = ["VSP", "AETNA", "DAVIS VISION", "MEDICARE"];
  for (let i = 1; i <= 6; i++) { const o = { "Entry Date": day(0), "Fax Date": day(1), "Entered By (Emp ID)": i % 2 ? "PHC303" : "PHC302", Type: i % 2 ? "Vision" : "Medical", "File Name/Location": "Fax folder / fax-" + i + ".pdf", "Page No.": i === 4 ? "" : String(i), "Auth#": "AU-100" + i, "Primary Ins ID#": "INS-55" + i,
    "Patient name": i === 6 ? "" : "Testpatient Fax" + i, DOB: 29000 + i * 400, DOS: day(6 + i), Location: "Downtown", Payer: PAY[i % 4], Billed: 90 + i * 20 }, r = []; for (const [h, v] of Object.entries(o)) r[at(h)] = v;
    if (i === 1) { r[at("Submission date")] = day(0); r[at("Submission Mode")] = "Electronic"; r[at("Status")] = "Submitted"; r[at("Submission Comments")] = "Sent in the morning batch"; r[at("Submitted by (Emp ID)")] = "PHC301"; }
    if (i === 2) { r[at("Status")] = "Need client assistance"; r[at("Submission Comments")] = "Need the front of the card"; r[at("Submitted by (Emp ID)")] = "PHC301"; } S1.push(r); }
  await p.evaluate(async (id) => { await window.__sql("UPDATE ledgers SET last_sync_at = NULL WHERE id = ?", id); await window.__rpc("ledger.sync", { id }); }, tok.lg);
  await p.evaluate(async (tk) => { await window.__flush(); window.__setToken(tk); }, tok.quin); await p.reload(); await t(3500);
  await p.evaluate((id) => { document.documentElement.setAttribute("data-theme", "gold"); location.hash = "#/handoffs?board=ledger&client_id=" + id; }, tok.sun); await t(3000);
  await p.click('[aria-label="Desk board"] button:nth-child(2)'); await t(2500);
  if (await p.locator('.chip:has-text("Whole ledger")').count()) { await p.locator('.chip:has-text("Whole ledger")').first().click(); await t(600); }
  const shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png") }), bodyT = () => p.innerText("body");
  const T1 = await bodyT(); ok("both sheets on the board, AR's notes and the fax details", /AR sheet/.test(T1) && /Fresh sheet/.test(T1) && /AR notes:/.test(T1) && /modifier 25/.test(T1) && /Ins ID: INS-55/.test(T1) && await p.locator("table.t tbody tr").count() === 9, T1.slice(0, 1500));
  await shot("2-ledger-board"); await p.locator(".table-wrap table.t").first().evaluate((el) => el.scrollIntoView()); await t(400); await shot("3-rows");
  await p.locator('tr:has-text("AR notes:") button:has-text("Update status")').first().click(); await t(700); const m = p.locator(".modal").last(); ok("the submitter reads AR's notes in the box", /AR notes/i.test(await m.innerText())); await shot("4-update-status"); await m.locator('button:has-text("Cancel")').click();
  await p.evaluate(() => { location.hash = "#/handoffs"; }); await t(1500); await p.reload(); await t(3500);
  const pick = p.locator('.fax-pick button'); if (await pick.count()) { await pick.first().click(); await t(2500); }
  if (await p.locator('[aria-label="Desk board"] button:nth-child(1)').count()) { await p.locator('[aria-label="Desk board"] button:nth-child(1)').first().click(); await t(2500); }
  if (await p.locator(".fax-strip").count()) { await p.click('.fax-strip button:has-text("Show counts")'); await t(900); const F = await p.locator(".fax-strip").first().innerText(); ok("counts by Entered By", /Submission ledger/.test(F) && /PHC303/.test(F) && /Rows entered/i.test(F), F); await p.locator(".fax-strip").first().screenshot({ path: path.join(OUT, "5-counts.png") }); } else ok("the counts box is there", false, await bodyT());
  // the supervisor's red box, on the first page and on the desk page (owner, 30 Dec 2026)
  for (const h of ["#/dashboard", "#/handoffs"]) { await p.evaluate((x) => { location.hash = x; }, h); await p.reload(); await t(4000); const bx = p.locator(".ledger-issues"), bt = await bx.count() ? await bx.first().innerText() : "";
    ok("red box on " + h + ": the claim to fix, what, and its Excel row", /2 claims have an issue/.test(bt) && /Patient name missing: 1/.test(bt) && /Page No\. missing: 1/.test(bt) && /Excel row 8/.test(bt) && !/can be worked/.test(bt), bt); await shot("11-red-box" + (h === "#/handoffs" ? "-desk" : "-first-page")); }
  await p.locator(".ledger-issues button:has-text('Patient name missing')").click(); await t(3500); ok("a press shows those claims in the ledger", /Patient name missing/.test(await p.locator(".table-wrap table.t").last().innerText()) && await p.locator(".table-wrap table.t").last().locator("tbody tr").count() === 1, (await p.locator(".table-wrap table.t").last().innerText()).slice(0, 500)); await shot("12-pressed");
  // the submitter's own screen, as NAEC's: AR claims | Regular submissions, then Pending and Completed
  await p.evaluate(async ([sun, id]) => { const q = window.__sql; await q("UPDATE handoffs SET lead_id = (SELECT id FROM users WHERE name = 'Sia Submitter') WHERE client_id = ? AND dept = 'submission'", sun);
    for (let i = 0; i < 2; i++) { await q("UPDATE ledgers SET last_sync_at = NULL WHERE id = ?", id); await window.__rpc("ledger.sync", { id }); } }, [tok.sun, tok.lg]);
  await p.evaluate(async (tk) => { await window.__flush(); window.__setToken(tk); location.hash = "#/handoffs"; }, tok.sia); await p.reload(); await t(3500);
  await p.evaluate((id) => { document.documentElement.setAttribute("data-theme", "gold"); location.hash = "#/queue"; setTimeout(() => { location.hash = "#/handoffs?board=ledger&client_id=" + id; }, 300); }, tok.sun); await t(4500);
  const tabs = p.locator('[aria-label="Desk board"] button'), nm = (await tabs.allInnerTexts()).join("|"), seg = () => p.locator('[aria-label="My claims"]').innerText(); console.log("     tabs", nm, JSON.stringify(await seg()));
  ok("two tabs with counts, as NAEC's", /^AR claims 3\|Regular submissions 3$/.test(nm), nm); ok("Pending: the new claims, given by themselves; Completed: the two with a Status", /Pending 3[\s\S]*Completed 2/.test(await seg()));
  await shot("6-submitter-pending");
  // a claim with an issue cannot be Submitted (owner, 30 Dec 2026): its own box says why and sends it to the supervisor
  S1.push(S1[S1.length - 2].map((x, i) => (i === at("DOS") ? day(-60) : i === at("Patient name") ? "Testpatient Future" : i === at("Row ID") ? "" : x))); await p.evaluate(async (id) => { await window.__sql("UPDATE ledgers SET last_sync_at = NULL WHERE id = ?", id); await window.__rpc("ledger.sync", { id }).catch(() => {}); await window.__flush(); }, tok.lg);
  await p.reload(); await t(4000); if (await tabs.nth(1).count()) { await tabs.nth(1).click(); await t(2500); }
  const fr = p.locator('tr:has-text("Testpatient Future")'); await fr.locator('button:has-text("Update status")').click(); await t(1500); const fm = p.locator(".modal").last(), ft = await fm.innerText();
  ok("a future DOS: the box says it can't be submitted, Submitted is off", /can't be submitted yet: DOS is in the future/.test(ft) && await fm.locator('[aria-label="Submitted"]').isDisabled(), ft.slice(0, 700)); await shot("9-cannot-submit");
  await fm.locator('button:has-text("to the supervisor to fix")').click(); await t(4000); ok("it left Pending for the supervisor", !/Testpatient Future/.test(await p.locator(".table-wrap table.t").last().innerText()));
  // the missing Page No. is typed in the box: Submitted opens, both are saved, the Excel is filled (owner, 30 Dec 2026)
  { const r4 = S1.findIndex((x) => x && x[at("Patient name")] === "Testpatient Fax4"); await p.locator('tr:has-text("Testpatient Fax4") button:has-text("Update status")').click(); await t(1500); const gm = p.locator(".modal").last(), gt = await gm.innerText();
    ok("Page No. missing: can't be submitted yet, a box for it, the short note", /can't be submitted yet: Page No\. missing/.test(gt) && /Add the details below, or ask AR or the client for help/.test(gt) && await gm.locator('[aria-label="Submitted"]').isDisabled(), gt.slice(0, 800)); await shot("13-add-details");
    await gm.locator('button:has-text("Ask the client")').click(); await t(300); ok("Ask the client: the status is picked, the comment says what is missing", await gm.locator('[aria-label="Need client assistance"]').isChecked() && /Page No\. missing/.test(await gm.locator("textarea").inputValue()));
    await gm.locator('[aria-label="Page No."]').fill("12"); await t(300); ok("filled in: Submitted is on", await gm.locator('[aria-label="Submitted"]').isEnabled() && /All filled in/.test(await gm.innerText())); await shot("14-details-filled");
    await gm.locator('button:has-text("Edit other details")').click(); await t(300); ok("the Claim # is not red, a hint says it comes later", /Comes after the claim is submitted/.test(await gm.innerText())); await shot("15-other-details"); await gm.locator('button:has-text("Save only the details")').click(); await t(4000);
    ok("the Excel has the Page No.", String(S1[r4][at("Page No.")]) === "12", S1[r4]); ok("it is a clean new claim now", /Testpatient Fax4[\s\S]*New claim: to work/.test(await bodyT())); }
  await p.locator('[aria-label="My claims"] .chip:has-text("Completed")').click(); await t(600); ok("it says Waiting for the supervisor", /Testpatient Future[\s\S]*Need supervisor assistance[\s\S]*Waiting for the supervisor/.test(await bodyT())); await shot("10-with-supervisor"); await p.locator('[aria-label="My claims"] .chip:has-text("Pending")').click(); await t(600);
  await p.locator('tr:has-text("Testpatient Fax3") button:has-text("Update status")').click(); await t(500); const um = p.locator(".modal").last(); // what is missing, in red, while Save is off (owner, 30 Dec 2026)
  await um.locator('[aria-label="Need AR assistance"]').check(); await um.locator("textarea").fill("Please check the eligibility"); const need = await um.innerText(); ok("Save is off and the box says why", /Can't save yet: pick a reason\./.test(need) && /Pick a reason\. The comment alone is not enough/.test(need) && await um.locator('button:has-text("Save")').isDisabled(), need); await shot("9-status-box-needs");
  await um.locator('[aria-label="Reason"]').selectOption({ index: 1 }); ok("the reason picked: Save is on, no red line", await um.locator('button:has-text("Save")').isEnabled() && !/Can't save yet/.test(await um.innerText()));
  await um.locator('[aria-label="Submitted"]').check(); await um.locator('[aria-label="Mode"]').selectOption("Portal"); await um.locator("textarea").fill("Sent on the payer portal"); await um.locator('button:has-text("Save")').click(); await t(4000);
  ok("a claim with a Status and a comment moves to Completed", /Pending 2[\s\S]*Completed 4/.test(await seg()), await seg());
  await p.locator('[aria-label="My claims"] .chip:has-text("Completed")').click(); await t(500); ok("it is there with the comment", /Testpatient Fax3[\s\S]*Sent on the payer portal/.test(await bodyT())); await shot("7-submitter-completed");
  // the Claim # comes after the claim is submitted (owner, 31 Dec 2026)
  { const r3 = S1.findIndex((x) => x && x[at("Patient name")] === "Testpatient Fax3"), tr = p.locator('tr:has-text("Testpatient Fax3")'); ok("submitted with no Claim #: Add Claim # is there", !S1[r3][at("Claim # / Invoice")] && await tr.locator('button:has-text("Add Claim #")').count() === 1); await tr.scrollIntoViewIfNeeded(); await shot("16-add-claim-no");
    await tr.locator('button:has-text("Add Claim #")').click(); await t(1500); const cm = p.locator(".modal").last(); ok("its box has only the Claim #", await cm.locator(".ledger-details input").count() === 1 && await cm.locator('button:has-text("Save the Claim #")').isDisabled()); await cm.locator('[aria-label="Claim # / Invoice"]').fill("TEST-7003"); await t(200); await shot("17-claim-no-box");
    await cm.locator('button:has-text("Save the Claim #")').click(); await t(5000); ok("the Excel has it, the claim stays submitted, the button is gone", S1[r3][at("Claim # / Invoice")] === "TEST-7003" && /TEST-7003/.test(await tr.innerText()) && /Submitted/.test(await tr.innerText()) && await tr.locator('button:has-text("Add Claim #")').count() === 0, await tr.innerText()); await shot("18-claim-no-saved"); }
  await tabs.nth(0).click(); await t(2500); ok("AR claims: the claims AR sent", await p.locator("table.t tbody tr").count() >= 3); await p.screenshot({ path: path.join(OUT, "8-submitter-ar-claims.png"), fullPage: true });
  await p.setViewportSize({ width: 390, height: 844 }); await t(700); ok("phone: the page does not run over", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  console.log("errors:", errs.slice(0, 5)); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
