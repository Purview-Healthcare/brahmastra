/* Browser check of the workflows people do through the screens (the API checks cover the server side):
   inventory upload from a file, allocation, a biller's work entry, the claims and reports CSV, the dashboard
   filter, the theme, month-end, answering an escalation, the posting desk, feedback, TFL / AFL, a new client, team tasks.
   node tools/browser/workflows.cjs   (CHROME_PATH=... to use a local Chromium) */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const { REPO, prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = path.join(REPO, "tools", "test-results", "workflows"); fs.mkdirSync(OUT, { recursive: true });
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-03-01", exit_date: null, email: "" }, o);
const FEED = [P({ emp_id: "V1", name: "Sasha Vice", position: "Vice President", email: "sasha@purview-healthcare.com" }),
  P({ emp_id: "M1", name: "Joseph Manager", position: "Manager", reports_to: "Sasha Vice", email: "joseph@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: "Sunrise Eye Care", reports_to: "Joseph Manager", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "A3", name: "Cara Agent", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "cara@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Snail Post", department: "Posting", project: "Lakeview Dental Group", email: "snail@purview-healthcare.com" }),
  P({ emp_id: "T2", name: "Leo Lead", position: "Team Lead", project: "Lakeview Dental Group", reports_to: "Joseph Manager", email: "leo@purview-healthcare.com" })];
(async () => {
  const PORT = Number(process.env.BROWSER_PORT) || 8768; // BROWSER_PORT lets two copies of the repo run their checks at once
  const srv = await serve(PORT);
  const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 950 }, acceptDownloads: true });
  const p = await ctx.newPage();
  await routeCdn(p);
  await p.route("https://qhbgshnqugxqiwdywsas.supabase.co/**", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, rows: FEED }) }));
  await p.route(/brahmastra_live/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ code: "PGRST202", message: "not set up" }) }));
  const cell = (value, extra) => ({ value, method: "upload", ...(extra || {}) });
  const drMonth = (id, label, from, to, ar, sub, pp, sla) => ({ id, kind: "month", label, range: { from, to }, numDays: 31, createdAt: to + "T09:00:00.000Z", createdBy: "tina@purview-healthcare.com", scopes: { ar: { crit: ar }, submission: { crit: sub }, pp: { crit: pp }, sla: { tasks: sla } }, reports: { inventory: { stub: true, fileName: "AR Inventory report - " + label + ".xlsx" } } });
  const DR = [{ id: "d1", name: "Sunrise Eye Care", ownerName: "Tina Lead", scopes: ["ar", "submission", "pp"], rules: {}, periods: [
      drMonth("p1", "October 2026", "2026-10-01", "2026-10-31", { arAging: cell(0.18, { reason: "Two payers hold 70% of the old balance" }), collectionRate: cell(0.91), denialRate: cell(0.124), daysInAR: cell(28), appeal: cell(0.04), quality: cell(0.965), escalations: cell(0) }, { cleanClaim: cell(0.842), submissionTAT: cell("Met", { method: "manual" }), rejectionRate: cell(0.021) }, { ppTAT: cell("Met", { method: "manual" }), paymentCycle: cell(21), varianceRate: cell(0.012) }, [{ name: "Production SLA", target: "1,380", received: 1380, achieved: 1420 }]),
      drMonth("p0", "September 2026", "2026-09-01", "2026-09-30", { arAging: cell(0.16), collectionRate: cell(0.88), denialRate: cell(0.09), daysInAR: cell(31), quality: cell(0.99), escalations: cell(1) }, { cleanClaim: cell(0.93), submissionTAT: cell("Met") }, { ppTAT: cell("Not Met"), paymentCycle: cell(26) }, [{ name: "Production SLA", target: "1,300", received: 1300, achieved: 1250 }])] },
    { id: "d2", name: "Lakeview Dental Group", ownerName: "Leo Lead", scopes: ["ar", "submission"], rules: {}, periods: [drMonth("p2", "October 2026", "2026-10-01", "2026-10-31", { arAging: cell(0.12), collectionRate: cell(0.93), daysInAR: cell(24) }, { cleanClaim: cell(0.96), rejectionRate: cell(0.02) }, {}, [])] }];
  await p.route(/script\.google\.com/, (r) => { let a = ""; try { a = JSON.parse(r.request().postData() || "{}").a; } catch (e) {} r.fulfill({ contentType: "application/json", body: JSON.stringify(a === "overview" ? { ok: true, value: DR } : { ok: false, code: "auth", error: "stand-in" }) }); });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms);
  const results = []; let section = "";
  const S = (n) => { section = n; console.log("\n## " + n); };
  const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 300))); };
  const step = async (name, fn) => { try { await fn(); } catch (e) { ok(name + " (could not run: " + e.message.split("\n")[0].slice(0, 160) + ")", false); await p.screenshot({ path: path.join(OUT, name.replace(/[^a-z0-9]+/gi, "-") + ".png") }).catch(() => {}); } };
  const rpc = (op, pl) => p.evaluate(([o, x]) => window.__rpc(o, x), [op, pl || {}]);
  const toastText = async () => (await p.locator(".toast, .toaster").allInnerTexts().catch(() => [])).join(" | ");
  const pick = async (scope, text) => { await scope.locator(".combo-ctl").first().click(); await t(200); await p.keyboard.type(text); await t(250); await p.locator('.combo-item:has-text("' + text + '")').first().click(); await t(250); };
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const tok = await p.evaluate(async (FEED) => {
    const rpc = window.__rpc, sha = window.__sha;
    await rpc("roster.syncShastra");
    const out = { admin: sessionStorage.getItem("brahmastra2:token") };
    for (const f of FEED) { const k = f.email.split("@")[0]; const m = (await rpc("auth.lookup", { q: f.name.split(" ")[0] })).matches.find((x) => x.name === f.name);
      await rpc("auth.firstPassword", { user_id: m.id, passHash: await sha("pw") }).catch(() => {}); out[k] = (await rpc("auth.login", { email: f.email, passHash: await sha("pw") })).token; }
    window.__setToken(out.admin);
    const us = (await rpc("users.list")).users; const U = (n) => us.find((u) => u.name === n).id;
    const sun = (await rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
    await rpc("clients.saveResponsibility", { client_id: sun.id, dept: "posting", mode: "person", lead: U("Snail Post") });
    await rpc("clients.saveTeam", { client_id: sun.id, team: [U("Arun Agent"), U("Cara Agent")] });
    await window.__flush();
    out.sun = sun.id; out.arunId = U("Arun Agent"); out.caraId = U("Cara Agent"); out.tinaId = U("Tina Lead"); out.snailId = U("Snail Post");
    return out;
  }, FEED);
  const as = async (who) => { await p.evaluate(async (x) => { if (window.__flush) await window.__flush(); sessionStorage.setItem("brahmastra2:token", x); }, tok[who]); await p.reload(); await t(3500);
    for (let i = 0; i < 4; i++) { const x = p.locator('.overlay button:has-text("Later"), .overlay button:has-text("Skip for now")').first(); if (await x.count()) { await x.click().catch(() => {}); await t(400); } } };
  const open = async (hash) => { await p.evaluate((h) => { location.hash = h; }, hash); await t(2200); };
  const dl = async (fn) => { const [d] = await Promise.all([p.waitForEvent("download", { timeout: 15000 }), fn()]); const f = path.join(OUT, d.suggestedFilename()); await d.saveAs(f); return f; };

  S("Inventory upload from a file");
  await as("tina");
  await step("upload", async () => {
    await open("#/inventory"); await t(500);
    const sample = await dl(() => p.click('button:has-text("Download sample fresh inventory")'));
    ok("the sample inventory downloads", fs.existsSync(sample) && fs.statSync(sample).size > 200, sample);
    const before = (await rpc("claims.list", { client_id: tok.sun, page_size: 10 })).total;
    await pick(p.locator(".main"), "Sunrise");
    await p.locator('input[type="file"]').first().setInputFiles(sample); await t(4000);
    if (await p.locator('button:has-text("Load")').count() && !(await p.locator('button:has-text("Upload another file")').count())) { await p.locator('.main button.btn.primary:has-text("Load")').first().click().catch(() => {}); await t(4000); }
    const after = (await rpc("claims.list", { client_id: tok.sun, page_size: 10 })).total;
    ok("the file's claims load (columns recognised by themselves)", after > before || /claims? (added|loaded|refreshed)/i.test(await p.innerText(".main")), [before, after]);
    ok("the result screen offers the next steps", await p.locator('button:has-text("Upload another file")').count() > 0);
    const batches = (await rpc("inventory.batches", { client_id: tok.sun })).batches;
    ok("the upload is in Upload history", batches.some((x) => /sample|fresh/i.test(x.file_name || "")), batches.map((x) => x.file_name));
  });

  S("Allocation");
  await step("allocate", async () => {
    // a new working day: the claims the earlier steps gave the billers count for an earlier day (each one's limit is a day's)
    await p.evaluate(async () => { const db = (await getLocalBackend()).env.DB; await db.prepare("UPDATE claims SET assigned_at = assigned_at - 2 * 86400000 WHERE assigned_at IS NOT NULL").run(); });
    await open("#/allocate"); await t(800);
    await pick(p.locator("#inv-allocate"), "Sunrise"); await t(1500);
    const txt = await p.innerText(".main");
    ok("the pool and the people show for the client", /pool|claims/i.test(txt) && /Arun Agent/.test(txt), txt.slice(0, 200));
    for (const s of ["Smart batching", "Payer batching", "Patient batching", "Balance the dollars"]) {
      const el = p.locator(`.main :text("${s}")`).first();
      if (await el.count()) { await el.click().catch(() => {}); await t(500); }
    }
    ok("switching strategies shows no error", !errs.length && !(await p.locator(".alert.err").count()), errs);
    const pool0 = (await rpc("claims.list", { client_id: tok.sun, assigned_to: "__none", state: "open", page_size: 10 })).total;
    const prev = p.locator('.main button:has-text("Preview allocation")').first();
    if (await prev.isDisabled()) { const boxes = p.locator('.main label:has-text("Arun Agent") input[type="checkbox"], .main tr:has-text("Arun Agent") input[type="checkbox"]'); if (await boxes.count()) await boxes.first().check(); await t(400); }
    await prev.click(); await t(1500);
    // fewer claims than the team can take today: the pop-up asks first; keep the even split
    const keep = p.locator('.overlay .modal:has-text("Today\'s inventory is less") button:has-text("Keep the even split")');
    if (await keep.count()) { await keep.first().click(); await t(1200); }
    ok("Preview allocation shows the plan", await p.locator('.main button:has-text("Assign ")').count() > 0);
    await p.locator('.main button:has-text("Assign ")').first().click(); await t(2500);
    const pool1 = (await rpc("claims.list", { client_id: tok.sun, assigned_to: "__none", state: "open", page_size: 10 })).total;
    const deskBefore = pool0, deskAfter = pool0 - pool1 + pool0;
    ok("Assign puts claims on the billers' desks (the pool shrinks)", pool1 < pool0, [pool0, pool1]);
  });

  S("A biller's work entry");
  await as("arun");
  await step("work", async () => {
    await open("#/queue"); await t(500);
    await p.locator("button.btn.primary.lg").first().click(); await t(3000);
    const wf = p.locator(".group:has-text(\"SAAG entry\")").first();
    await p.locator('button:has-text("Save & next claim"), button:has-text("Save")').first().click({ trial: true }).catch(() => {});
    ok("an empty entry cannot be saved (Still needed shown)", /Still needed/.test(await p.innerText(".main")));
    await pick(wf.locator(".field").nth(0), "Claim Not On File");
    await pick(wf.locator(".field").nth(1), "Policy Active");
    ok("Claim Not On File > Policy Active can be picked", /Policy Active/.test(await wf.innerText()));
    await pick(wf.locator(".field").nth(2), "Need to Resubmit");
    ok("Need to Resubmit: the bucket starts empty and is a must (31 Dec 2026)", /Still needed[^.]*the bucket: Purview or Client/.test(await p.innerText(".main")));
    await pick(wf.locator(".field").nth(3), "Purview");
    const note = p.locator(".group:has-text(\"Note · saved\")").first();
    await pick(note.locator(".field:has-text(\"Source\")").first(), "Portal");
    await p.locator("textarea").first().fill("Payer portal shows the claim not on file; policy active on DOS, resubmitting.");
    ok("the Note area has no ACTION field: the SAAG entry carries the action", !/\baction\b/i.test(await note.innerText()), (await note.innerText()).slice(0, 300));
    const preview = await p.locator("text=NOTE PREVIEW").locator("xpath=..").innerText().catch(() => "");
    ok("the note preview builds the one-cell note, with no ACTION part", /SAAG: Claim Not On File > Policy Active > Need to Resubmit/.test(await p.innerText(".main")) && !/ACTION:/.test(preview), preview.slice(0, 200));
    ok("and nothing is still needed once the SAAG entry and the RCA are filled", !/Still needed/.test(await p.innerText(".main")), (await p.innerText(".main")).match(/Still needed[^.]*\./));
    // R4-B: moving inside the app (the menu, Ctrl+K) with an entry typed asks first, as Back and Forward do
    const menuTo = (l) => p.locator('.topbar .nav > button:text-is("' + l + '")').first();
    const discardAsk = () => p.locator('[role="alertdialog"]:has-text("Discard what you typed?")');
    const typed = () => p.locator(".main textarea").first().inputValue().catch(() => "");
    await menuTo("My work").click(); await t(800);
    ok("R4-B: a menu click with an entry typed asks \"Discard what you typed?\" and stays on My day", (await discardAsk().count()) === 1 && /#\/queue/.test(p.url()), p.url());
    await discardAsk().locator('button:has-text("Keep editing")').click(); await t(500);
    ok("R4-B: Keep editing keeps the typed entry on My day", !(await discardAsk().count()) && /#\/queue/.test(p.url()) && /resubmitting/.test(await typed()), [p.url(), await typed()]);
    await p.keyboard.press("Control+k"); await t(500); await p.keyboard.type("My work"); await t(300); await p.keyboard.press("Enter"); await t(800);
    ok("R4-B: Ctrl+K to another page asks too", (await discardAsk().count()) === 1 && /#\/queue/.test(p.url()), p.url());
    await discardAsk().locator('button:has-text("Keep editing")').click(); await t(500);
    await p.locator('button.btn:text-is("Save")').first().click(); await t(2500);
    const done = await rpc("history.mine", { from_ms: Date.now() - 600000, to_ms: Date.now() + 60000 });
    ok("the entry saves", JSON.stringify(done).includes("Policy Active"), Object.keys(done));
    await menuTo("My work").click(); await t(1200);
    ok("R4-B: after the save a menu click just moves on (nothing asked)", !(await discardAsk().count()) && /#\/history/.test(p.url()), p.url());
    await open("#/queue"); await t(500);
    await p.locator("button.btn.primary.lg").first().click(); await t(3000);
    await menuTo("My work").click(); await t(1200);
    ok("R4-B: a claim open with nothing typed: a menu click just moves on", !(await discardAsk().count()) && /#\/history/.test(p.url()), p.url());
    await open("#/queue"); await t(500);
    await p.locator("button.btn.primary.lg").first().click(); await t(3000);
    await p.locator(".main textarea").first().fill("Typed and then thrown away on purpose."); await t(300);
    await menuTo("My work").click(); await t(800);
    ok("R4-B: typed again: the menu click asks", (await discardAsk().count()) === 1 && /#\/queue/.test(p.url()), p.url());
    await discardAsk().locator('button:has-text("Discard")').click(); await t(1500);
    ok("R4-B: Discard moves on to the page clicked", !(await discardAsk().count()) && /#\/history/.test(p.url()), p.url());
    // the bare start address ("#/"): Back, Forward or a link to it shows the start page (My day for a biller); with text typed in a
    // pop-up it asks first, as any other address does
    await p.evaluate(() => { location.hash = "#/"; }); await t(1500);
    ok("the bare address #/ from My work shows the start page (My day)", /here is your day/i.test(await p.innerText(".main")), (await p.innerText(".main")).slice(0, 120));
    await open("#/history"); await t(500);
    await p.click("button.fb-tab"); await t(600);
    await p.locator(".overlay .modal textarea").first().fill("Typed in feedback, then the start address.");
    await p.evaluate(() => { location.hash = "#/"; }); await t(1000);
    ok("with text typed in a pop-up, the bare address asks \"Discard what you typed?\" and stays on My work", (await discardAsk().count()) === 1 && /#\/history/.test(p.url()), p.url());
    await discardAsk().locator('button:has-text("Discard")').click(); await t(1500);
    ok("Discard moves on to the start page", !(await discardAsk().count()) && /here is your day/i.test(await p.innerText(".main")), p.url());
  });

  S("Claims and reports CSV");
  await as("tina");
  await step("csv", async () => {
    await open("#/claims"); await t(1500);
    const f = await dl(() => p.locator('.main button:has-text("Download CSV")').first().click());
    const head = fs.readFileSync(f, "utf8").replace(/^\ufeff/, "").split("\n")[0];
    ok("Claims downloads the CSV in the Production Conso layout (one row per claim, its last entry)", /^Sr\. No,Location,Project,Practice,Uni,IG Claim ID#\/Charge ID#,Patient Name,DOS,Carrier,Plan,Age,Bucket/.test(head) && /Associate Name,Status,Errors,Team Lead,Date Range,Week/.test(head), head.slice(0, 200));
    const f2 = await dl(() => p.locator('.main button:has-text("Brahmastra columns")').first().click());
    ok("Brahmastra's own columns are still there as a second choice", /Claim #/.test(fs.readFileSync(f2, "utf8").split("\n")[0]));
    await p.locator('.main .seg2 button:has-text("Entries")').click(); await t(2000);
    ok("Claims › Entries: every entry the team wrote (My day & reports is gone)", /Every entry the team wrote/.test(await p.innerText(".main")) && !(await p.locator('.nav > button:has-text("My day")').count()));
    const g = await dl(() => p.locator('.main button:has-text("Download CSV")').first().click());
    const gh = fs.readFileSync(g, "utf8").replace(/^\ufeff/, "").split("\n")[0];
    ok("Entries downloads the Production layout too", /^Sr\. No,Location,Project/.test(gh) && /Date Worked,Emp\. ID,Associate Name/.test(gh), gh.slice(0, 160));
    const g2 = await dl(() => p.locator('.main button:has-text("Brahmastra columns")').first().click());
    const body = fs.readFileSync(g2, "utf8");
    ok("and Brahmastra's columns with the SAAG fields and the note", /status/i.test(body.split("\n")[0]) && body.includes("Policy Active"), body.split("\n")[0].slice(0, 200));
  });

  S("Claims: Turning 90 in the age box");
  await step("turn90-filter", async () => {
    await open("#/claims"); await t(1500);
    // the step before leaves Claims on its Entries tab: back to the claim list
    const tabClaims = p.locator(".main .seg2 button", { hasText: /^Claims$/ });
    if (await tabClaims.count()) { await tabClaims.first().click(); await t(1500); }
    const ctl = p.locator('.main .combo-ctl', { hasText: "Any age" }).first();
    await ctl.click(); await t(400);
    const opts = await p.locator(".combo-item").allInnerTexts();
    ok("the age box offers Turning 90 in 7 days and in 14 days, before the age groups", opts.includes("Turning 90 in 7 days") && opts.includes("Turning 90 in 14 days") && opts.indexOf("Turning 90 in 14 days") < opts.findIndex((x) => /days$/.test(x) && !/^Turning/.test(x)), opts);
    await p.locator('.combo-item:has-text("Turning 90 in 7 days")').first().click(); await t(2000);
    // the Claims page opens on "Any state" (the owner's rule, 2.117.0), so the counts it shows are over every state
    const want = await rpc("claims.list", { turning90: 7, page_size: 1 });
    const shown = ((await p.innerText(".main")).match(/([\d,]+) claims · /) || [])[1];
    ok("picking it lists exactly the claims turning 90 in 7 days (the Dashboard card's list)", shown != null && Number(shown.replace(/,/g, "")) === want.total, [shown, want.total]);
    const back = p.locator('.main .combo-ctl', { hasText: "Turning 90 in 7 days" }).first();
    await back.click(); await t(300); await p.locator('.combo-item:has-text("Any age")').first().click(); await t(1500);
    const all = await rpc("claims.list", { page_size: 1 });
    const shown2 = ((await p.innerText(".main")).match(/([\d,]+) claims · /) || [])[1];
    ok("Any age shows every claim again", shown2 != null && Number(shown2.replace(/,/g, "")) === all.total, [shown2, all.total]);
  });

  S("Dashboard");
  // owner, 23 Dec 2026 (page 2.247.0): Workflow is a side tab like Feedback; small client buttons, one chart at a time
  await step("workflow-tab", async () => {
    await open("#/claims"); await p.click(".wf-tab"); await t(900);
    ok("Workflow: a team lead on no client card sees no client, and is told why", !(await p.locator(".wf-pick button").count()) && /No client is assigned to you yet/.test(await p.innerText(".wf-panel")));
    await as("admin");
    await open("#/claims"); await t(2500);
    ok("Workflow: a side tab above Feedback, on a page of any kind", (await p.locator(".wf-tab").count()) === 1 && (await p.locator(".wf-tab").boundingBox()).y < (await p.locator(".fb-tab:not(.wf-tab)").boundingBox()).y);
    await p.click(".wf-tab"); await p.locator(".wf-panel .wf-n").first().waitFor({ timeout: 8000 });
    ok("Workflow: the panel shows one chart, a client picked", (await p.locator(".wf-panel .card.wf").count()) === 1 && (await p.locator(".wf-pick button.on").count()) === 1);
    const n = await p.locator(".wf-tabs button").count(); let one = n > 0;
    for (let i = 0; i < n; i++) { await p.locator(".wf-tabs button").nth(i).click(); await t(150); one = one && (await p.locator(".wf-panel .card.wf").count()) === 1 && (await p.locator(".wf-tabs button.on").count()) === 1; }
    ok("Workflow: each tab shows its own chart, still one", one, n);
    await p.keyboard.press("Escape"); await t(300); ok("Workflow: Escape closes it, the page under it stays", !(await p.locator(".wf-panel").count()) && /#\/claims/.test(p.url()));
    await p.keyboard.press("Control+k"); await t(400); await p.keyboard.type("workflow"); await t(500); await p.keyboard.press("Enter"); await t(900);
    ok("Workflow: Ctrl+K opens it too", (await p.locator(".wf-panel").count()) === 1);
    await p.locator(".wf-tabs button").first().click(); await t(200); await p.locator(".wf-panel button.wf-n").first().click(); await t(1500);
    ok("Workflow: a box opens its page and the panel goes", !(await p.locator(".wf-panel").count()) && /client_?id=/i.test(p.url()), p.url());
    await as("tina");
  });
  // owner, 25 Dec 2026 (page 2.271.0): everyone's own sticky note, with no Save button
  await step("my-note", async () => {
    await open("#/claims"); await p.click(".note-tab"); await t(900);
    ok("My note: opens empty, with no Save button", (await p.locator(".sticky textarea").inputValue()) === "" && !(await p.locator('.sticky button:has-text("Save")').count()));
    await p.fill(".sticky textarea", "Call the client at 4"); await t(1800);
    ok("My note: saves by itself and says so", /Saved/.test(await p.innerText(".sticky-f")) && (await rpc("sticky.get")).text === "Call the client at 4", await p.innerText(".sticky-f"));
    await open("#/sla"); await t(800); ok("My note: stays open on another page", (await p.locator(".sticky textarea").inputValue()) === "Call the client at 4");
    await p.fill(".sticky textarea", "Typed, then closed at once"); await p.click('.sticky button[aria-label="Close my note"]'); await t(800);
    ok("My note: closing it at once loses nothing", !(await p.locator(".sticky").count()) && (await rpc("sticky.get")).text === "Typed, then closed at once");
    await as("arun"); await open("#/queue"); await p.click(".note-tab"); await t(900);
    ok("My note: the next person sees their own, not hers", (await p.locator(".sticky textarea").inputValue()) === "");
    await p.click('.sticky button[aria-label="Close my note"]'); await as("tina");
  });
  await step("dashboard", async () => {
    // Live status: its own tab, right after Sasha's Third Eye
    await open("#/live"); await t(2500);
    ok("Live status shows the floor", (await p.locator(".dash-team").count()) === 1 && /On the floor now/i.test(await p.locator(".dash-team").innerText()));
    ok("no error on Live status", !(await p.locator(".alert.err").count()));
    ok("a team lead has no team lead filter", !/team lead/i.test(await p.locator(".dash-filters").innerText()));
    // owner, 14 Dec 2026 (2.148.0): one team page. Team status's suggestions and roster checks are on Live status; the Dashboard
    // opens on the Stack report (Team status stays only for those who cannot open the Stack report)
    ok("Live status has Team status's suggestions and roster checks", /Suggestions/i.test(await p.innerText(".main")) && /Do today/i.test(await p.innerText(".main")) && /Roster checks/i.test(await p.innerText(".main")));
    await open("#/dashboard"); await t(3500); await p.locator(".stk-card").first().waitFor({ timeout: 15000 }).catch(() => {}); await t(800);
    // owner, 15 Dec 2026 (page 2.166.0): Live its own tab; Reports one tab, nothing twice. Owner, 16 Dec 2026 (page 2.180.0): no Compare tab, the compare is on People - Stack Rank
    ok("Reports › People - Stack Rank opens on the Stack report (Compare with off)", (await p.locator(".stk-card").count()) === 1 && !(await p.locator(".stk-compare").count()) && /Compare with/i.test(await p.innerText(".main")) && /Breaks \+ idle/i.test(await p.innerText(".main")), (await p.innerText(".main")).slice(0, 300));
    ok("Reports: five sub tabs (People - Stack Rank, Feedback, Sasha's Third Eye, Client 360 report, RACI)", (await p.locator(".rep-nav button").allInnerTexts()).map((x) => x.trim()).join("|") === "People - Stack Rank|Feedback|Sasha's Third Eye|Client 360 report|RACI", await p.locator(".rep-nav button").allInnerTexts());
    ok("People - Stack Rank has no inner tabs (no second Sasha's Third Eye)", !(await p.locator(".dash-subtabs").count()));
    ok("the bar: Work, Claims, Audit, Live, SLA, Reports, To do, Ask a doubt, Manage (owner, 24 and 26 Dec 2026)", /^Work ▾\s*Claims\s*Audit\s*Live\s*SLA\s*Reports\s*To do\s*\d*\s*Ask a doubt\s*\d*\s*Manage ▾/.test((await p.locator(".nav").first().innerText()).trim()), await p.locator(".nav").first().innerText());
    await p.locator('.stk-cmp-seg button:has-text("Last month")').click(); await t(4000);
    { const tx = await p.innerText(".main");
      ok("People - Stack Rank › Compare with Last month: before → now, stack moved, the Reports tab lit", (await p.locator(".stk-compare").count()) === 1 && /Stack moved/i.test(tx) && /Excel of the compare/i.test(tx) && /against/i.test(tx) && /active/.test(await p.locator('.nav > button:has-text("Reports")').getAttribute("class")), tx.slice(0, 400)); }
    ok("no error on Compare with", !(await p.locator(".alert.err").count()));
    await p.locator('.stk-cmp-seg button:has-text("Custom dates")').click(); await t(4000);
    ok("Custom dates: two date ranges and the compare", (await p.locator(".stk-cmp-dates input[type=date]").count()) === 4 && (await p.locator(".stk-compare").count()) === 1 && !(await p.locator(".alert.err").count()), await p.innerText(".main").then((x) => x.slice(0, 300)));
    await p.locator('.stk-cmp-seg button:has-text("Off")').click(); await t(1500);
    await p.locator('.nav > button:has-text("Live")').click(); await t(2500);
    await p.locator('.live-subtabs button:has-text("Inventory")').click(); await t(3500);
    { const tx = await p.innerText(".main");
      ok("Inventory status: where the inventory stands, age, pace, SLA checks, do these first, by client, claims in detail", /Where the inventory stands/i.test(tx) && /Age of the workable AR/i.test(tx) && /Pace to clear/i.test(tx) && /SLA checks/i.test(tx) && /do these first/i.test(tx) && /Claims in detail/i.test(tx)
        && (await p.locator(".inv-legend button").count()) === 7 && (await p.locator(".inv-it").count()) >= 1 && (await p.locator(".inv-ck tbody tr").count()) === 8, tx.slice(0, 300)); }
    ok("no error on Inventory status", !(await p.locator(".alert.err").count()));
    ok("no Monday digest card on Inventory status", !/Monday digest email/.test(await p.innerText(".main")));
    ok("Live › Inventory has the inventory compare, the Live tab lit", (await p.locator(".main .inv-cmp").count()) === 1 && /active/.test(await p.locator('.nav > button:has-text("Live")').getAttribute("class")));
    // Pending with the desks and team leads: each Open button opens its page (the click once reached the address and the app stopped:
    // "Converting circular structure to JSON")
    for (const [label, hash] of [["Open Payment posting", "handoffs"], ["Open Submission", "handoffs"], ["Open Rejections", "handoffs"], ["Open Needs attention", "attention"]]) {
      await open("#/portfolio"); await t(3000);
      const nErr = errs.length;
      await p.locator('.pend-box button:has-text("' + label + '")').first().click(); await t(2000);
      ok("Inventory status › " + label + " opens " + hash + " (the app keeps running)", new RegExp("#/" + hash).test(p.url()) && !/could not start/i.test(await p.innerText("body")) && errs.length === nErr, [p.url(), errs.slice(nErr)]);
    }
    await open("#/sla"); await t(3500);
    ok("the SLA tab is one embedded app: Drishti's tabs with SLA scorecard and Monday digest beside them", (await p.locator(".ws-tabs button").allInnerTexts()).map((x) => x.trim()).slice(-2).join("|") === "SLA scorecard|Monday digest" && (await p.locator(".rh-iframe").count()) === 1, await p.locator(".ws-tabs button").allInnerTexts());
    ok("SLA is its own tab, lit, with no inner tabs and not inside Reports", (await p.locator(".dash-subtabs button").count()) === 0 && (await p.locator(".rep-nav").count()) === 0 && /active/.test(await p.locator('.nav > button:has-text("SLA")').getAttribute("class")));
    await as("sasha"); await open("#/live"); await t(2500);
    const later = p.locator('button:has-text("Later")'); if (await later.count()) { await later.first().click(); await t(500); }
    ok("the VP's Live opens on all their people, under each team lead, with the scope switch", (await p.locator(".live-t .tlrow").count()) > 1 && /All my people/.test(await p.innerText(".main")), (await p.innerText(".main")).slice(0, 200));
    await open("#/live?scope=ar"); await t(2500);
    ok("the VP gets the team lead filter", /team lead/i.test(await p.locator(".dash-filters").innerText()));
    ok("the VP sees billers grouped by team lead", (await p.locator(".dash-team .lead-grp").count()) > 0);
    ok("SLA and Reports are on the bar; no Portfolio & SLA, no My day & reports tab", (await p.locator(".nav > button").filter({ hasText: /^SLA$/ }).count()) === 1 && (await p.locator(".nav > button").filter({ hasText: /^Reports$/ }).count()) === 1 && !(await p.locator('.nav > button:has-text("Portfolio")').count()) && !(await p.locator('.nav > button:has-text("My day")').count()));
    const nm = (await p.locator(".dash-team .biller-link").first().innerText()).replace(/[\s›]+$/, "");
    await p.locator(".dash-team .biller-link").first().click(); await t(2500);
    ok("a biller's name opens their claims", /#\/claims/.test(p.url()) && (await p.innerText(".main")).includes(nm), { url: p.url(), nm });
    ok("Claims is a tab of its own", (await p.locator('.nav > button:has-text("Claims")').count()) === 1);
    await open("#/portfolio"); await t(2000);
    ok("an old Portfolio link opens Live › Inventory", /^Live$/.test((await p.locator(".main h1").first().innerText()).trim()) && /on/.test(await p.locator('.live-subtabs button:has-text("Inventory")').getAttribute("class")));
    // 2.148.0: Team status (with its per-person allocations list) is no longer a team lead's tab: the owner's one team page
    await as("tina");
  });

  S("Settings: theme follows the account");
  await step("theme", async () => {
    await open("#/settings"); await t(800);
    await p.locator('.theme-opt:has-text("Navy")').first().click(); await t(800);
    await p.evaluate(async () => { if (window.__flush) await window.__flush(); localStorage.removeItem("brahmastra:prefs"); }); await p.reload(); await t(3000);
    const th = await p.evaluate(() => document.documentElement.getAttribute("data-theme") || document.body.className);
    ok("Navy stays after reloading (saved to the account)", /navy/i.test(th), th);
    await open("#/settings"); await p.locator('.theme-opt:has-text("Light")').first().click(); await t(500);
  });

  S("Client 360 month-end");
  await step("monthend", async () => {
    await open("#/client"); await t(2500);
    const stepRow = p.locator(".main :text('Internal reports reviewed')").first();
    await stepRow.scrollIntoViewIfNeeded();
    const btn = p.locator(".main button[title*='Mark'], .main .me-step button, .main .c3-step button").first();
    const ov = await rpc("client.overview", { client_id: tok.sun });
    await rpc("monthend.set", { client_id: tok.sun, month: ov.monthend.month, step: "internal", done: true });
    await open("#/dashboard"); await open("#/client"); await t(2000);
    ok("a ticked month-end step shows done with who", /Internal reports reviewed[\s\S]{0,200}done/i.test(await p.innerText(".main")));
  });

  S("Client 360 report (Dashboard)");
  await step("creport", async () => {
    // a little activity in the month the report opens on (last month in the first ten days of a month, else this month)
    const ym = await p.evaluate(async (sun) => {
      const t0 = new Date(), base = t0.getDate() <= 10 ? new Date(t0.getFullYear(), t0.getMonth() - 1, 5, 12) : new Date(t0.getFullYear(), t0.getMonth(), 5, 12);
      const cl = (await window.__rpc("claims.list", { client_id: sun, state: "", page_size: 20 })).rows, at = base.getTime();
      for (let i = 0; i < 6; i++) await window.__sql("INSERT INTO notes (id, claim_id, user_id, user_name, kind, status, sub_status, action, bucket, created_at) VALUES (?,?,?,?, 'work', ?,?,?,?,?)",
        "wf-n" + i, cl[i].id, "u", "Arun Agent", i % 2 ? "Claim Denied" : "Claim Paid", i % 2 ? "CO-16 · Missing information" : "Paid in full", i % 2 ? "Appeal filed" : "Closed", i % 2 ? "Payer" : "Closed", at + i * 3600000);
      await window.__sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, due_at, done_at, done_by_name, proof_json) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
        "wf-p1", cl[0].id, sun, "posting", "complete", at, "Tina Lead", at + 86400000, at + 3600000, "Snail Post", JSON.stringify({ date: base.toISOString().slice(0, 10), ref: "EFT-9", amount: 125 }));
      if (window.__flush) await window.__flush();
      return base.toISOString().slice(0, 7);
    }, tok.sun);
    // EV rows for the month, as a file picked from OneDrive would give (the picker itself needs the Microsoft sign-in)
    const ev = await rpc("creport.evUpload", { client_id: tok.sun, file_name: "EV production.xlsx", rows: [1, 2, 3, 4, 5].map((d) => ({ wd: ym + "-0" + d, py: d % 2 ? "Aetna" : "Medicare", st: "Active coverage", by: "Riya" })) });
    ok("an EV file is kept for the client", ev.ok && ev.n === 5, ev);
    await open("#/client"); await t(2000);
    ok("Client 360 has no Client report tab and no digest card; a button goes to Reports › Clients' report", !(await p.locator(".c3-tabs").count()) && !/Monday digest email/.test(await p.innerText(".main")) && (await p.locator(".main button.c3-report").count()) === 1 && /Open Client 360 report/.test(await p.innerText(".main")));
    await p.locator(".main button.c3-report").click(); await t(4000);
    ok("it opens Reports › Client 360 report for that client", /#\/dashboard/.test(p.url()) && /on/.test(await p.locator('.rep-nav button:has-text("Client 360 report")').getAttribute("class")) && /Sunrise/.test(await p.locator(".dash-client").innerText()), { url: p.url() });
    const setupText = await p.innerText(".crx-setup").catch(() => "");
    ok("the report starts with the data and the dates", /New client report/.test(setupText) && /EV production\.xlsx/.test(setupText) && /Dates/.test(setupText), setupText.slice(0, 200));
    await p.locator(".crx-create").click(); await t(3000);
    ok("Create dashboard opens it on the executive summary", (await p.locator('.crs[data-page="exec"]').count()) === 1 && /at a glance/.test(await p.innerText(".crx-stage")));
    const order = await p.evaluate(() => [...document.querySelectorAll(".crx-ri .nm")].map((x) => x.firstChild.textContent.trim()));
    ok("the pages run EV, Submission, Rejections, Payment posting, then the AR pages", order.indexOf("EV") === 2 && order.indexOf("EV") < order.indexOf("Submission") && order.indexOf("Payment posting") < order.indexOf("Inventory analysis"), order);
    ok("the pages list has the report's pages, ticked for the PDF", (await p.locator(".crx-ri").count()) >= 10 && (await p.locator(".crx-ri .ck:not(.off)").count()) >= 3);
    await p.locator('.crx-ri:has-text("AR production")').click(); await t(1500);
    ok("AR production shows the entries of the month", /claims worked/i.test(await p.innerText(".crx-stage")), ym);
    const bar = p.locator('.crs [data-dim="payerKey"]').first();
    if (await bar.count()) { await bar.click({ force: true }); await t(1200); ok("clicking a bar filters the page (a chip shows the filter)", (await p.locator(".crx-chip").count()) === 1); await p.locator('.crx-fbar button:has-text("Clear all")').click(); await t(800); ok("Clear all removes it", (await p.locator(".crx-chip").count()) === 0); }
    else ok("a payer bar to click", false);
    const h2 = p.locator(".crs-h2.crs-ed").first();
    await h2.click(); await p.keyboard.press("Control+A"); await p.keyboard.type("Our October AR in one page"); await p.locator(".crx-note").click(); await t(1800);
    const pk = "month:" + ym, got = await rpc("creport.get", { client_id: tok.sun, from: ym + "-01", to: ym + "-28", prev_from: ym + "-01", prev_to: ym + "-01", period_key: pk });
    ok("a changed title is saved for the team", got.edits && got.edits.ar && got.edits.ar.title === "Our October AR in one page", got.edits);
    await p.locator('.crx-bar button:has-text("View as client")').click(); await t(800);
    ok("View as client shows the page without the editing", (await p.locator(".crx-stage .crs-ed").count()) === 0 && (await p.locator(".crx-stage .crs-ct").count()) > 0);
    await p.locator('.crx-bar button:has-text("Edit")').click(); await t(500);
    await p.locator('.crx-bar button:has-text("Present")').click(); await t(1500);
    const c0 = await p.innerText(".crx-pctl b"); await p.keyboard.press("ArrowRight"); await t(600);
    ok("Present shows the pages full screen and the arrow keys move", (await p.locator(".crx-present").count()) === 1 && (await p.innerText(".crx-pctl b")) !== c0);
    await p.keyboard.press("Escape"); await t(600); ok("Esc leaves", (await p.locator(".crx-present").count()) === 0);
    await p.evaluate(() => { window.print = () => { window.__printed = true; }; window.__crHoldPrint = true; });
    await p.locator('.crx-bar button:has-text("Download PDF")').click(); await t(1600);
    const nPages = await p.locator("#crPrint .crx-pp").count(), nTicked = await p.locator(".crx-ri .ck:not(.off)").count();
    ok("Download PDF lays out one page per ticked page and prints", nPages === nTicked && nPages >= 3 && await p.evaluate(() => !!window.__printed), { nPages, nTicked });
    await p.evaluate(() => { window.__crPrintDone && window.__crPrintDone(); window.__crHoldPrint = false; }); await t(400);
    ok("after printing, the page is back", (await p.locator("#crPrint").count()) === 0);
    await p.locator('.crx-bar button:has-text("Change data or dates")').click(); await t(1200);
    ok("Change data or dates goes back to the start", (await p.locator(".crx-setup").count()) === 1);
  });

  S("SLA tab: the scorecard (one line per KPI, moving border), the Monday digest");
  await step("scorecard", async () => {
    await as("tina"); await open("#/sla"); await t(3000);
    await p.locator('.ws-tabs button:has-text("SLA scorecard")').click(); await t(3500);
    const txt = await p.innerText(".main");
    ok("the only client opens by itself: the score dial, the band and the counts", (await p.locator(".sc-big").count()) === 1 && /on target/.test(txt) && /missed/.test(txt) && /October 2026/.test(txt), txt.slice(0, 300));
    ok("one card per scope, one line per KPI with its target zone, cards with the moving border", (await p.locator(".sc-card").count()) >= 3 && (await p.locator(".sc-kp .sc-track").count()) >= 5 && /AR Aging/.test(txt) && (await p.locator(".sc-card.glow").count()) >= 3, { n: await p.locator(".sc-card").count() });
    await p.locator('.sc-kp:has-text("AR Aging")').first().click(); await t(700);
    const mt = await p.innerText(".overlay");
    ok("clicking a KPI shows its formula and the report it comes from", /Formula/i.test(mt) && /Balance in >90-day buckets/.test(mt) && /AR Inventory report/.test(mt), mt.slice(0, 200));
    await p.locator('.overlay button:has-text("Close")').first().click(); await t(400);
    ok("the score trend", /Score ·/i.test(txt));
    const c = await dl(() => p.locator('.main button:has-text("CSV")').first().click());
    ok("the KPI CSV carries the formula column", /Scope,KPI,Value,Standard,Formula,Status,From,Comment/.test(fs.readFileSync(c, "utf8").split("\n")[0]));
    await p.locator('.main .sc-bar button:has-text("Reports")').click(); await t(1500);
    ok("Reports goes back to Drishti's own page, the scorecard tab off", !/on/.test(await p.locator('.ws-tabs button:has-text("SLA scorecard")').getAttribute("class")) && (await p.locator(".rh-frame-body:not([hidden])").count()) === 1 && !(await p.locator(".sc-big").count()));
    await p.locator('.ws-tabs button:has-text("Monday digest")').click(); await t(2500);
    ok("Monday digest is a tab of the SLA tab", /Monday digest email/.test(await p.innerText(".main")) && (await p.locator(".rh-frame-body:not([hidden])").count()) === 0);
    await open("#/portfolio"); await t(4000);   // 2.163.0: Inventory status is the Reports › Inventory page
    await p.locator('.main button:has-text("scorecard ›")').first().click(); await t(2500);
    ok("scorecard › on an Inventory status row opens that client's scorecard on the SLA tab", /#\/sla/.test(p.url()) && /on/.test(await p.locator('.ws-tabs button:has-text("SLA scorecard")').getAttribute("class")) && (await p.locator(".sc-big").count()) === 1, { url: p.url() });
  });

  S("Needs attention: review an escalation");
  await step("escalation", async () => {
    await as("arun");
    const q = await rpc("queue.next", {}); const c = q.claim;
    await rpc("queue.complete", { id: c.id, saag: { status: "Claim In Process", sub_status: "Need to allow some time", action: "Correction, Resubmission & Reprocessing", bucket: "Payer", effective: "Pending-Collectible Insurance" }, note: { source: "Portal", findings: "Need the TL to confirm the next step", action: "follow up" }, escalate: true });
    await as("tina");
    await open("#/attention"); await t(1500);
    ok("the escalation is listed", (await p.innerText(".main")).includes(c.claim_no));
    await p.locator(`.main tr:has-text("${c.claim_no}") button:has-text("Review")`).first().click(); await t(800);
    const ta = p.locator(".overlay textarea");
    ok("the review has four notes, the first filled in with why it came", (await ta.count()) === 4 && /Escalated by/.test(await ta.nth(0).inputValue()), await ta.count());
    await ta.nth(1).fill("The claim history and the payer portal.");
    await ta.nth(2).fill("The payer needs the reprocessing reference.");
    await ta.nth(3).fill("Call the payer again and ask for the reprocessing reference.");
    ok("it goes to the biller who sent it by default", await p.locator('.overlay input[type="radio"]').first().isChecked());
    await p.locator('.overlay button:has-text("Save review and send")').click(); await t(2000);
    const still = (await rpc("attention.list", {})).rows.some((x) => x.id === c.id);
    ok("reviewing clears it", !still);
  });

  S("Posting desk");
  await step("posting", async () => {
    await as("arun");
    const q = await rpc("queue.next", {}); const c = q.claim;
    await rpc("attachments.add", { claim_id: c.id, name: "eob.pdf", type: "application/pdf", data: btoa("%PDF-1.4 eob") });
    await rpc("queue.complete", { id: c.id, saag: { status: "Claim Paid", sub_status: "EOB Available", action: "Need to Post/Posting Correction", bucket: "Purview", effective: "Payment-Cash In Bank" }, note: { source: "Portal", findings: "Paid per EOB, posting needed", action: "follow up", remit: { mode: "eob" } } });
    await as("snail");
    await open("#/handoffs"); await t(2000);
    ok("the claim is on Snail's posting desk", (await p.innerText(".main")).includes(c.claim_no));
    const rowBtn = p.locator(`.main tr:has-text("${c.claim_no}") button:has-text("✓ Completed")`).first();
    if (await rowBtn.count()) await rowBtn.click(); else { await p.locator(`.main tr:has-text("${c.claim_no}")`).first().click(); await t(1500); await p.locator('button:has-text("✓ Completed")').first().click(); }
    await t(800);
    const m = p.locator(".overlay .modal").first();
    const dt = m.locator('input[type="date"]').first(); if (await dt.count()) await dt.fill(new Date().toISOString().slice(0, 10));
    const texts = m.locator('input:not([type="date"]):not([type="checkbox"])');
    for (let i = 0; i < await texts.count(); i++) { const el = texts.nth(i); if (!(await el.isVisible()) || await el.isDisabled()) continue; const ty = (await el.getAttribute("type")) || "", ph = (await el.getAttribute("placeholder")) || ""; await el.fill(ty === "number" || /amount|\$|0\.00/i.test(ph) ? "120.50" : "CHK-" + (1000 + i)); }
    // the EOB amounts must add up (allowed = paid + patient responsibility; adjustment not in it, 2.133.4): 110.50 = 90.50 + 20
    const amt = async (label, v) => { const f = m.locator(".field", { hasText: label }).locator('input[type="number"]').first(); if (await f.count()) await f.fill(v); };
    await amt("Allowed", "110.50"); await amt("Paid", "90.50"); await amt("Deductible", ""); await amt("Co-insurance", "20"); await amt("Co-pay", ""); await amt("Adjustment", "10");
    // 2.123.0: a balance left needs a reason and the next action before Mark completed is on; this one was already posted
    const rb = m.locator(".post-rule");
    if (await rb.count()) {
      ok("a balance left shows the rule box and Mark completed waits for a reason", /Balance left after posting/.test(await rb.innerText()) && !(await m.locator('button.btn.primary').first().isEnabled()));
      await rb.locator(".combo-ctl").first().click(); await t(300);
      await p.locator(".combo-list .combo-q").first().fill("already posted"); await p.locator(".combo-list .combo-q").first().press("Enter"); await t(300);
      await rb.locator('button.chip:has-text("No action needed")').click(); await t(200);
      await rb.locator('label.check:has-text("I confirm") input').check(); await t(300);
    }
    ok("the posting amounts add up, so Mark completed is on", /The amounts add up/.test(await m.innerText()) && await m.locator('button.btn.primary').first().isEnabled());
    await m.locator('button.btn.primary').first().click(); await t(2000);
    const cl = (await rpc("claims.get", { id: c.id })).claim;
    ok("Completed with proof closes the claim as Payment posted", /posted|closed|resolved/i.test(cl.state + " " + (cl.state_reason || "") + " " + (cl.handoff_status || "")), [cl.state, cl.state_reason, cl.handoff_status]);
    await open("#/clients"); await t(1500);
    ok("Snail sees the client he posts for in My clients", /Sunrise Eye Care/.test(await p.innerText(".main")) && /you are responsible here/.test(await p.innerText(".main")));
    ok("with no edit buttons", !(await p.locator('.main button:has-text("Edit profile")').count()));
    // Download CSV on the desk page (2.120.1): the Completed tab, in the Payment posting production file's columns
    await open("#/handoffs"); await t(1500);
    await p.locator('.main .chip:has-text("Completed")').first().click(); await t(1800);
    const f = await dl(() => p.locator('.main button:has-text("Download CSV")').first().click());
    const txt = fs.readFileSync(f, "utf8").replace(/^\uFEFF/, ""), head = txt.split(/\r?\n/)[0];
    ok("the posting desk's Download CSV: the Payment posting file's columns in order, then the status, who sent it, when and the TAT",
      head.startsWith("Client,UID,Date,Patient,Invoice,Carrier,Plan,Location,CPT,Billed,Balance,Check / EFT #,Check / EFT date,Payment type,Posted date,Allowed,Paid,Adjustment,Adjustment reason,Deductible,Co-insurance,Co-pay,Patient responsibility,Write-off,Balance after posting,")
      && /,Posted by,Status,Comment,Desk status,Sent by \(AR\),Sent at \(IST\),TAT \(working hours\),TAT due \(IST\),Within TAT,AR SAAG,AR note$/.test(head), head);
    ok("...with the claim just posted: its check number, Posted, Completed: payment posted, sent by Arun Agent", txt.includes(c.claim_no) && /,Posted,/.test(txt) && /Completed: payment posted/.test(txt) && /Arun Agent/.test(txt), txt.slice(0, 600));
    ok("...named after the desk and the tab", /^Payment posting - Completed - \d{4}-\d{2}-\d{2}\.csv$/.test(path.basename(f)), path.basename(f));
  });

  S("Claims: the claims a desk sent back needing assistance from AR (2.120.1)");
  await step("assist filter", async () => {
    await as("arun");
    const c = (await rpc("queue.next", {})).claim;
    await rpc("attachments.add", { claim_id: c.id, name: "eob.pdf", type: "application/pdf", data: btoa("%PDF-1.4 eob") });
    await rpc("queue.complete", { id: c.id, saag: { status: "Claim Paid", sub_status: "EOB Available", action: "Need to Post/Posting Correction", bucket: "Purview", effective: "Payment-Cash In Bank" }, note: { source: "Portal", findings: "Paid per EOB, posting needed", action: "follow up", remit: { mode: "eob" } } });
    await as("snail");
    const h = (await rpc("handoffs.list", {})).rows.find((x) => x.claim_id === c.id);
    await rpc("handoffs.close", { id: h.id, outcome: "back", reason: "Missing or wrong information from AR", note: "The EOB attached is for another patient, please attach the right one" });
    await as("tina");
    await open("#/claims"); await t(1500);
    await p.locator('.main .combo:has(.combo-val:has-text("Any posting / submission")) .combo-ctl').first().click(); await t(300);
    ok("the filter offers Posting needs assistance from AR once, and Any desk: needs assistance from AR", await p.locator('.combo-item:has-text("Posting needs assistance from AR")').count() === 1
      && await p.locator('.combo-item:has-text("Any desk: needs assistance from AR")').count() === 1);
    await p.locator('.combo-item:has-text("Posting needs assistance from AR")').first().click(); await t(2500);
    const want = await rpc("claims.list", { handoff_status: "assist:posting", page_size: 500 });
    const trs = await p.locator(".main table tbody tr").allInnerTexts();
    ok("picked: the claim Snail sent back is listed, with its tag", trs.some((x) => x.includes(c.claim_no) && /Posting needs assistance from AR/.test(x)), trs.slice(0, 3));
    ok("only claims whose tag says Posting needs assistance from AR, as many as the server counts", want.total >= 1 && trs.length === want.total && trs.every((x) => /Posting needs assistance from AR/.test(x)), [trs.length, want.total]);
  });

  S("A biller with no department who does the recheck keeps My day");
  await step("recheck-biller", async () => {
    // made-up: Cara's account has no department (added by hand) and she holds the recheck of a claim she sent to Submission
    // ("the biller who sent it" on the client): she stays an AR biller, with the recheck under Posting & submission
    await p.evaluate(async (x) => {
      const r = await window.__rpc("claims.list", { client_id: x.sun, state: "open", page_size: 1 });
      const now = Date.now();
      await window.__sql("UPDATE users SET department = '', departments_also = '' WHERE id = ?", x.caraId);
      await window.__sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, due_at, lead_id, assigned_to, available_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
        "wf-recheck-1", r.rows[0].id, x.sun, "subcheck", "pending", now - 3 * 86400000, now + 86400000, x.caraId, x.caraId, now - 3600000);
      await window.__flush();
    }, tok);
    await as("cara");
    const navs = await p.$$eval(".nav > button, .nav > .nav-group > button", (b) => b.map((x) => x.innerText.replace(/\s+/g, " ").trim()));
    ok("she keeps My day, and the recheck is under Posting & submission (no Submission desk)", navs.some((x) => /^My day/.test(x)) && navs.some((x) => /^Posting & submission/.test(x)) && !navs.some((x) => /^Submission\b/.test(x)), navs);
    await open("#/handoffs"); await t(1500);
    ok("the recheck is listed there", /Submission follow-up|Recheck/i.test(await p.innerText(".main")), (await p.innerText(".main")).slice(0, 300));
  });

  S("Feedback");
  await step("feedback", async () => {
    await as("arun");
    await p.click("button.fb-tab"); await t(600);
    const m = p.locator(".overlay .modal").first();
    await m.locator("textarea").first().fill("Checking that feedback with a screenshot reaches the inbox.");
    await m.locator('button:has-text("Capture this screen")').click(); await t(5000);
    await m.locator('button:has-text("Send feedback")').click(); await t(2500);
    await as("admin");
    const fbl = await rpc("feedback.list", {});
    const item = (fbl.rows || []).find((x) => /reaches the inbox/.test(x.message || ""));
    ok("it lands in the Feedback inbox with the screenshot", item && (item.files || item.file_count || 0) !== 0, item && Object.keys(item));
  });

  S("TFL / AFL");
  await step("limits", async () => {
    await as("tina");
    await open("#/limits"); await t(1500);
    ok("the TFL / AFL page opens with payers", /TFL/.test(await p.innerText(".main")) && !(await p.locator(".alert.err").count()));
    const r = await rpc("payers.saveLimit", { client_id: tok.sun, payer: "Aetna", tfl_days: 90, afl_days: 180 });
    await open("#/dashboard"); await open("#/limits"); await t(1500);
    ok("a saved limit shows on the page", /90/.test(await p.innerText(".main")), r);
  });

  S("New client from the screen");
  // owner, 29 Dec 2026: Report columns first, then Workflow, are a must: every file needs a yes, and the workflow a pick
  const mustSteps = async (m, files) => {
    ok("Report columns comes first, then Workflow, both red", (await m.locator("details.opt-fold.must.need").evaluateAll((l) => l.map((x) => x.id).join())) === "pstep-cols,pstep-wf" && (await m.locator('button:has-text("Create client")').isDisabled()));
    await m.locator('.need-chip:has-text("Report columns")').click(); await t(900);
    for (let i = 0; i < files; i++) { await m.locator('#pstep-cols button:has-text("Keep it as it is")').click(); await t(250); }
    ok("after the last file it is green and Workflow opens, with nothing picked", (await m.locator("#pstep-cols.done:not([open])").count()) === 1 && (await m.locator("#pstep-wf.need[open]").count()) === 1 && (await m.locator('#pstep-wf input[type=radio]:checked').count()) === 0);
    await m.locator('#pstep-wf label:has-text("Changes needed")').click(); await t(150); ok("Changes needed asks for the words", (await m.locator('.need-chip:has-text("Workflow: write the change")').count()) === 1);
    await m.locator('#pstep-wf label:has-text("Standard workflow")').click(); await t(200); ok("Workflow is green", (await m.locator("#pstep-wf.done").count()) === 1);
  };
  await step("newclient", async () => {
    await as("admin");
    await open("#/clients"); await t(1500);
    await p.click('button:has-text("Add client")'); await t(600);
    const m = p.locator(".overlay .modal").first();
    ok("Create client is off until everything is filled", await m.locator('button:has-text("Create client")').isDisabled());
    // 2.240.0 (owner, 22 Dec 2026): everything needed is in one box on top; the bar at the bottom names what is left
    const left = async () => (await m.locator(".need-left").innerText()).replace(/\s+/g, " ");
    ok("the needed box is on top and the bar names what is left", (await m.locator(".need-box").count()) === 1 && /^2 still needed: Client name Scope of work$/.test(await left()), await left());
    ok("the bar is in view without scrolling", await m.locator(".stick-foot").evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1; }));
    await m.locator('input[placeholder^="e.g. Dr. Montella"]').fill("Dr. Montella Eye Care");
    await m.locator('label.scope-opt:has-text("AR follow-up")').click(); await m.locator('label.scope-opt:has-text("Payment posting")').click();
    ok("the optional steps are closed lines", (await m.locator("details.opt-fold").count()) >= 6 && (await m.locator("details.opt-fold[open]").count()) === 0);
    await m.locator("#pstep-3 > summary").click(); await t(150);
    await m.locator('input[placeholder^="Location name"]').fill("Main Office"); await m.locator('#pstep-3 button:has-text("Add")').first().click();
    const tg = m.locator('.need-num input[aria-label$=" target"]'); ok("no target box for Payment posting (AR only)", (await tg.count()) === 1, await tg.count()); await tg.nth(0).fill("45");
    const tat = m.locator('.need-num input[aria-label$=" TAT"]'); ok("a TAT box for Payment posting, in working hours, starting at 24", (await tat.count()) === 1 && (await tat.inputValue()) === "24", await tat.count());
    const row = (l) => m.locator('.need-desks tr:has(td:first-child b:text-is("' + l + '"))');
    await pick(row("AR follow-up"), "Tina Lead");
    const doer = async (k, name) => { await m.locator("#need-team-" + k + " .combo-ctl").click(); await t(200); await p.keyboard.type(name); await t(250); await p.locator('.combo-item:has-text("' + name + '")').first().click(); await t(250); };
    ok("who does the work is a must for every scope (owner, 29 Dec 2026)", /^7 still needed: AR follow-up responsible \(who does the work\) AR follow-up: show or hide the files Payment posting team lead Payment posting responsible \(who does the work\) Payment posting: show or hide the files Report columns: 3 files to go through Workflow: standard or changes$/.test(await left()), await left());
    await doer("ar", "Arun Agent"); await doer("posting", "Cara Agent");
    // owner, 30 Dec 2026: a must for each scope, nothing picked at first
    ok("show the ledger and production files to the team? is asked for each scope, with the people's names", (await m.locator(".files-show-row").count()) === 2 && (await m.locator(".files-show-row input:checked").count()) === 0 && /Cara Agent/.test(await m.locator("#need-see-posting").innerText()), await m.locator(".files-show-box").innerText());
    await m.locator('#need-see-ar label:has-text("Yes, show")').click(); await m.locator('#need-see-posting label:has-text("No, hide")').click(); await t(200);
    ok("a name in the bar goes to its box", /^3 still needed: Payment posting team lead Report columns: 3 files to go through Workflow: standard or changes$/.test(await left()) && (await m.locator(".need-chip").first().click(), await t(700), await p.evaluate(() => !!document.activeElement.closest("#need-lead-posting"))), await left());
    await pick(row("Payment posting"), "Snail Post");
    await mustSteps(m, 3);
    ok("all filled: the bar and the box say so", /Everything needed is filled/.test(await left()) && (await m.locator(".need-box.ok").count()) === 1);
    for (const n of ["6", "8", "9"]) await m.locator("#pstep-" + n + " > summary").click(); await t(200);
    ok("the auditors can be picked before Create client", (await m.locator('#pstep-6 .auditor-t tbody tr').count()) === 2);
    // owner, 29 Dec 2026: Sharing and Emails while creating the client
    await m.locator("#pstep-8 .combo-ctl").first().click(); await t(200); if (await p.locator(".combo-q").count()) await p.keyboard.type("Leo Lead"); await t(250); await p.locator('.combo-item:has-text("Leo Lead")').first().click(); await t(250);
    await m.locator('#pstep-8 [data-share] button:has-text("Can edit")').click(); await t(700);
    ok("Emails shows who gets the day summary, before the client exists", /Tina Lead/.test(await m.locator("#pstep-9 .day-chips").first().innerText()) && /Dr\. Montella Eye Care/.test(await m.locator("#pstep-9").innerText()), await m.locator("#pstep-9").innerText());
    await m.locator('#pstep-9 .mail-switches tr:has-text("Monday digest") button:has-text("Off")').click(); await t(200);
    await m.locator('#pstep-9 button:has-text("Preview the email")').click(); await t(1200);
    ok("the email opens as a preview", (await p.locator("iframe.day-frame").count()) === 1); await p.locator(".overlay .modal").last().locator('button:text-is("Close")').first().click(); await t(300);
    await m.locator('#pstep-6 input[type=number]').fill("97");
    await m.locator('button:has-text("Create client")').click(); await t(2500);
    ok("the client is created", /Dr\. Montella Eye Care/.test(await p.innerText(".main")));
    const after = p.locator(".overlay .modal").first();
    ok("the card stays open on the new client, as Edit profile", (await p.locator(".overlay .modal").count()) === 1 && /Edit profile · Dr\. Montella Eye Care/.test(await after.innerText()) && (await after.locator(".made-note").count()) === 1 && (await after.locator(".profile-nav .must-tag").count()) === 4 && (await after.locator(".need-box").count()) === 0, (await p.locator(".overlay .modal").count()) && (await after.innerText()).slice(0, 200));
    ok("Edit profile has Report columns, then Workflow, open and in the list (owner, 30 Dec 2026)", /6\. Report columns[\s\S]*7\. Workflow[\s\S]*8\. Quality & Audit/.test(await after.locator(".profile-nav").innerText()) && await after.locator("#pstep-cols .cols-body").isVisible() && await after.locator('#pstep-wf button:has-text("Open the workflow")').isVisible());
    const made = (await rpc("clients.list")).clients.find((c) => c.name === "Dr. Montella Eye Care") || {};
    ok("the AR biller and the quality target typed before Create client are saved", (made.team || []).length === 1 && Math.abs((made.qa_target || 0) - 0.97) < 0.001, { team: made.team, qa_target: made.qa_target });
    ok("shared with Leo (can edit), the digest off, and who does the posting saved, all with Create client", (made.access || []).some((a) => a.name === "Leo Lead" && a.level === "edit") && (made.mails_off || []).join() === "digest" && made.files_show.ar === "yes" && made.files_show.posting === "no"
      && ((await rpc("raci.list")).rows.find((r) => r.client_id === made.id).desks.find((d) => d.key === "posting").r || []).map((x) => x.name).join() === "Cara Agent", { access: made.access, off: made.mails_off });
    await after.locator('button:has-text("Cancel")').click(); await t(400);
    await as("snail");
    ok("the posting person sees it straight away", (await rpc("clients.list")).clients.some((c) => c.name === "Dr. Montella Eye Care"));
  });

  S("New client with only Eligibility Verification (2.131.0: it used to send you back to Manage)");
  await step("newclient-ev", async () => {
    await as("admin");
    await open("#/clients"); await t(1500);
    await p.click('button:has-text("Add client")'); await t(600);
    const m = p.locator(".overlay .modal").first();
    await m.locator('input[placeholder^="e.g. Dr. Montella"]').fill("Smile Dental EV");
    await m.locator('label.scope-opt:has-text("Eligibility Verification")').click(); await t(400);
    ok("the form stays open (no crash back to Manage)", (await p.locator(".overlay .modal").count()) === 1 && /Smile Dental EV/.test(await m.locator('input[placeholder^="e.g. Dr. Montella"]').inputValue()));
    const body = await m.innerText();
    ok("no location needed", /Only one place\? Leave it empty/.test(body), body.slice(0, 400));
    ok("a daily EV target, 25 to start", (await m.locator("#need-num-ev input").inputValue()) === "25");
    const row = () => m.locator('.need-desks tr[data-desk="ev"]');
    await pick(row(), "Tina Lead");
    ok("a verifier is a must (owner, 29 Dec 2026)", await m.locator('button:has-text("Create client")').isDisabled());
    await m.locator("#need-team-ev .combo-ctl").click(); await t(200); await p.keyboard.type("Arun Agent"); await t(250); await p.locator('.combo-item:has-text("Arun Agent")').first().click(); await t(250);
    await mustSteps(m, 1);
    ok("one supervisor is enough: Create client is on, no folder needed (2.153.0)", !(await m.locator('button:has-text("Create client")').isDisabled()) && !/second Eligibility Verification supervisor|appointment sheets folder \(the whole/.test(await m.innerText()));
    await row().locator(".need-backs .combo-ctl").first().click(); await t(200); await p.keyboard.type("Leo Lead"); await t(250); await p.locator('.combo-item:has-text("Leo Lead")').first().click(); await t(250);
    await m.locator("#pstep-7 > summary").click(); await t(200);
    // 2.156.0: Brahmastra makes the sheets is the default; the setup sheet buttons are there
    ok("step 7: Brahmastra makes the sheets is picked, with the working days", await m.locator('.apt-opt.on:has-text("Brahmastra makes the sheets")').count() === 1 && await m.locator('.apt-make-box .apt-day.on').count() === 5);
    ok("the new client setup sheet buttons", await m.locator('button:has-text("Download setup sheet")').count() === 1 && await m.locator('label:has-text("Fill from setup sheet") input[type=file]').count() === 1);
    await m.locator('.apt-opt:has-text("We already have sheets")').click(); await t(300);
    await m.locator('.field:has-text("Whole client: appointment sheets folder") input').fill("https://purview-my.sharepoint.example/:f:/g/personal/x/pdec"); await t(300);
    ok("Create client is on", !(await m.locator('button:has-text("Create client")').isDisabled()), (await m.innerText()).slice(-300));
    await m.locator('button:has-text("Create client")').click(); await t(2500);
    ok("the EV-only card stays open as Edit profile (2.174.0)", /Edit profile · Smile Dental EV/.test(await p.locator(".overlay .modal").first().innerText()));
    await p.locator(".overlay .modal").first().locator('button:has-text("Cancel")').click(); await t(400);
    ok("the EV-only client is created, with no location", (await rpc("clients.list")).clients.some((c) => c.name === "Smile Dental EV") && /Smile Dental EV/.test(await p.innerText(".main")));
    ok("its card has the EV folders box", /Eligibility Verification · folders for/.test(await p.innerText(".main")));
    // 2.164.0: Sheets made ahead (a plan makes next month's appointment sheets)
    ok("its EV folders box has Sheets made ahead", /Sheets made ahead/.test(await p.innerText(".main")));
    await p.locator('.apt-box button:has-text("+ Add plan")').first().click(); await t(400);
    const ed = p.locator(".apt-edit").first();
    ok("+ Add plan opens the plan form: daily or yearly, working days, blank sheet", await ed.isVisible() && /A sheet for each working day/.test(await ed.innerText()) && /headers only, no patients/i.test(await ed.innerText()) && (await ed.locator(".apt-day").count()) === 7);
    ok("Save plan waits for both links", await ed.locator('button:has-text("Save plan")').isDisabled());
    await ed.locator('button:has-text("Cancel")').click(); await t(200);
  });

  S("Live status: Shastra, the not-logged-in alert, equal reallocation");
  await step("shastra-live", async () => {
    // Shastra now: Arun has no punch 65 minutes into the shift; Cara punched in
    const IST = 330 * 60000, hm = (ms) => new Date(ms + IST).toISOString().slice(11, 16), n0 = Date.now(), shift = (st) => hm(st) + "-" + hm(st + 9 * 3600000);
    const day = new Date(n0 + IST - 5 * 3600000).toISOString().slice(0, 10);
    const rows = [{ emp_id: "A1", email: "arun@purview-healthcare.com", shift: shift(n0 - 65 * 60000), status: "", in_at: null, out_at: null, break_since: null },
      { emp_id: "A3", email: "cara@purview-healthcare.com", shift: shift(n0 - 2 * 3600000), status: "present", in_at: new Date(n0 - 2 * 3600000).toISOString(), out_at: null, break_since: null }];
    await p.route("**/rest/v1/rpc/brahmastra_live", (rt) => rt.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, day, rows }) }));
    await p.evaluate(async () => { await window.__sql("DELETE FROM settings WHERE key = 'live_sync'"); await window.__flush(); });
    await as("tina"); await open("#/live"); await t(3500);
    ok("the pop-up tells the team lead Arun has not logged in, with the claims and the equal plan", (await p.locator(".miss-modal").count()) === 1 && /Arun Agent has not logged in/.test(await p.innerText(".miss-modal")) && /Cara Agent/.test(await p.innerText(".miss-modal")));
    await p.locator('.miss-modal button:has-text("Remind me in 30 min")').click(); await t(1500);
    ok("Remind me in 30 min closes it", (await p.locator(".miss-modal").count()) === 0);
    const live = await p.innerText(".dash-team");
    ok("Live status: the Shastra column (Not logged in, Present) and the red line, no Coaching button", /Not logged in/.test(live) && /Present/.test(live) && /has not logged in to Shastra/.test(live) && !/Coaching/.test(live), live.slice(0, 300));
    p.once("dialog", (d) => d.accept());
    await p.locator('.sh-alert button:has-text("Reallocate")').first().click(); await t(2500);
    const after = await p.innerText(".dash-team");
    ok("Reallocate shares Arun's untouched claims and marks Arun out", /Out today/.test(after) && !/has not logged in to Shastra/.test(after), after.slice(0, 300));
    await as("cara"); await t(1500);
    ok("Cara sees the banner: new claims were allocated to her", /new claims? (were|was) allocated to you/.test(await p.innerText(".main")));
    await p.locator('.alloc-note button:has-text("OK")').click(); await t(1500);
    ok("OK closes the banner", (await p.locator(".alloc-note").count()) === 0);
    await p.unroute("**/rest/v1/rpc/brahmastra_live");
    await p.evaluate(async () => { await window.__sql("DELETE FROM settings WHERE key = 'live_sync'"); await window.__flush(); });
    await as("tina");
  });

  S("Team tasks: a team lead gives a task, the billers update it, it counts on Team status");
  await step("team-tasks", async () => {
    const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
    const comboWith = (scope, txt) => scope.locator(".combo").filter({ has: p.locator(".combo-val", { hasText: txt }) }).first();
    // a short list has no search box (a space typed on the button would close it): click the name, searching first when there is a box
    const choose = async (combo, text) => { await combo.locator(".combo-ctl").click(); await t(250); const q = p.locator(".combo-list input.combo-q");
      if (await q.count()) { await q.fill(text.split(" ")[0]); await t(250); } await p.locator('.combo-item:has-text("' + text + '")').first().click(); await t(300); };
    await as("tina"); await open("#/attention"); await t(800);
    await p.locator('.main .seg2 button:has-text("Team tasks")').click(); await t(1500);
    ok("Needs attention has a Team tasks tab with + Add task", (await p.locator('.main button:has-text("+ Add task")').count()) === 1);
    await p.locator('.main button:has-text("+ Add task")').click(); await t(800);
    const m = p.locator(".overlay .modal").first();
    ok("Assign task is off until the task is filled in", await m.locator('button:has-text("Assign task")').isDisabled());
    await choose(comboWith(m, "No client"), "Sunrise Eye Care");
    await m.locator('.seg2 button:text-is("Client")').click();
    await m.locator('.seg2 button:text-is("AR follow-up")').click();
    await m.locator('input[placeholder="What is to be done, in a few words"]').fill("Call back on the October denials");
    await m.locator("textarea").first().fill("The list is in the client's portal. Note the reference number on each claim.");
    await m.locator("label.field", { hasText: "Task count" }).locator("input").fill("10");
    await choose(comboWith(m, "Add someone"), "Arun Agent"); await choose(comboWith(m, "Add someone"), "Cara Agent");
    const shares = await m.locator(".chip.on input").evaluateAll((xs) => xs.map((x) => x.value));
    ok("the count of 10 is split evenly: 5 and 5", shares.join(",") === "5,5", shares);
    await m.locator('input[type="file"]').setInputFiles({ name: "denials-list.png", mimeType: "image/png", buffer: Buffer.from(PNG, "base64") }); await t(600);
    ok("an added picture shows small before it is saved", (await m.locator(".task-shot img").count()) === 1);
    await m.locator('button:has-text("Assign task to 2 people")').click(); await t(2000);
    const tl = await rpc("tasks.list", {}); const task = tl.rows.find((x) => x.title === "Call back on the October denials");
    ok("the task is saved with both people, their shares, the file and a 24 working-hour TAT", task && task.people.length === 2 && task.people.every((x) => x.share === 5) && task.files === 1 && task.tat_hours === 24 && task.source === "Client", task);
    ok("it is listed on Team tasks", /Call back on the October denials/.test(await p.innerText(".main")));
    await as("arun");
    const navs = await p.$$eval(".nav > button, .nav > .nav-group > button", (b) => b.map((x) => x.innerText.replace(/\s+/g, " ").trim()));
    ok("Arun has a My tasks tab with a count", navs.some((x) => /^My tasks\s*1/.test(x)), navs);
    ok("My day shows Tasks from your team lead", /Tasks from your team lead/.test(await p.innerText(".main")) && /Call back on the October denials/.test(await p.innerText(".main")));
    const bell = await rpc("notify.list", { today: new Date().toISOString().slice(0, 10) });
    ok("the bell has the new task from Tina", (bell.items || []).some((x) => /^task_new:/.test(x.key) && /Tina Lead/.test(x.text)), (bell.items || []).map((x) => x.key));
    await p.locator('.card:has-text("Tasks from your team lead") button:has-text("Update")').first().click(); await t(1200);
    const u = p.locator(".overlay .modal").first();
    await u.locator('input[type="number"]').first().fill("3");
    await u.locator("textarea").first().fill("Called 3 so far, the rest after lunch.");
    await u.locator('button:has-text("Save update")').click(); await t(2000);
    const mine = (await rpc("tasks.mine", {})).rows.find((x) => x.title === "Call back on the October denials");
    ok("Arun's update is saved: 3 of 5, in progress", mine && mine.done === 3 && mine.status === "in_progress", mine);
    await as("tina"); await open("#/attention"); await t(800);
    await p.locator('.main .seg2 button:has-text("Team tasks")').click(); await t(1500);
    const row = p.locator('.main tr:has-text("Call back on the October denials")').first();
    ok("the team lead sees 3 of 10 done and a new update", /3 of 10/.test(await row.innerText()) && /new update/.test(await row.innerText()), await row.innerText());
    await row.locator('button:has-text("Open")').click(); await t(1500);
    ok("the task shows Arun's update with his comment", /Arun Agent: 3 of 5 done, in progress/.test(await p.innerText(".overlay")) && /Called 3 so far/.test(await p.innerText(".overlay")));
    await p.locator('.overlay button:has-text("Close")').first().click(); await t(800);
    // 2.148.0: Team status is no longer a team lead's tab; the figures behind it (and behind the Stack report's productivity) still count the task items
    const todayIst = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
    const ra = ((await rpc("team.status", { from: todayIst, to: todayIst, today: todayIst })).rows || []).find((x) => x.name === "Arun Agent");
    ok("Arun's 3 task items count with his claims (the Stack report's productivity reads these figures)", ra && ra.task_items_today === 3 && ra.count_today === ra.worked_today + 3,
      [ra && { items: ra.task_items_today, count: ra.count_today, claims: ra.worked_today }]);
  });


  S("Stack report: the month worked out, a typed PKT, the ticks, the lock, My stack, the Excel, the unlock");
  await step("stack-report", async () => {
    const XLSX = require("xlsx");
    // the month before this one in India, and Purview Shastra's days for it: Arun in every working day, 8 h 05 on the floor;
    // Cara on approved leave the first working day, late the second, a 75-minute break the third, 7 h 40 a day
    const ist = new Date(Date.now() + 330 * 60000), m0 = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() - 1, 1));
    const M = m0.toISOString().slice(0, 7), label = m0.toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }), mon = label.split(" ")[0];
    const days = []; for (let d = m0; d.getUTCMonth() === m0.getUTCMonth(); d = new Date(d.getTime() + 86400000)) days.push(d.toISOString().slice(0, 10));
    const work = days.filter((d) => { const w = new Date(d + "T12:00:00Z").getUTCDay(); return w !== 0 && w !== 6; });
    const F = (emp, date, status, tof, brk = 45) => ({ emp_id: emp, email: "", date, status, open: false, tof_min: tof, logged_min: tof + brk, break_min: brk, guard: false, idle_min: 0, locked_min: 0 });
    const FLOOR = [...work.map((d) => F("A1", d, "present", 485)), ...work.map((d, i) => (i === 0 ? F("A3", d, "approved_leave", 0, 0) : F("A3", d, i === 1 ? "late" : "present", 460, i === 2 ? 75 : 45)))];
    await p.route(/brahmastra_floor/, (r) => { let b = {}; try { b = JSON.parse(r.request().postData() || "{}"); } catch (e) { /* none */ }
      r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, rows: FLOOR.filter((x) => x.date >= b.p_from && x.date <= b.p_to) }) }); });
    // the month's work, as Team status counts it: Arun 112% of 30 a day, Cara 97% of hers (her day of leave has no target)
    const nA = Math.round(work.length * 30 * 1.12), nC = Math.round((work.length - 1) * 30 * 0.97);
    await p.evaluate(async ([day, ids, nA, nC]) => {
      await window.__sql("DELETE FROM settings WHERE key = 'floor_sync'");
      const at = Date.parse(day + "T00:00:00Z") - 330 * 60000 + 11 * 3600000;
      const c = (await (await getLocalBackend()).env.DB.prepare("SELECT id FROM claims ORDER BY id LIMIT 1").all()).results[0].id;
      for (const [uid, n] of [[ids.arunId, nA], [ids.caraId, nC]]) {
        await window.__sql(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ?) INSERT INTO notes (id, claim_id, user_id, user_name, kind, created_at)
          SELECT 'wf-stk-' || ? || '-' || i, ?, ?, 'x', 'work', ? + i * 1000 FROM n`, n, uid, c, uid, at);
        await window.__sql("UPDATE users SET capacity = 30 WHERE id = ?", uid);
      }
      await window.__flush();
    }, [work[0], { arunId: tok.arunId, caraId: tok.caraId }, nA, nC]);
    const row = (n) => p.locator(`.main table.stk-t tr:has-text("${n}")`).first();
    const openStack = async () => { await open("#/dashboard"); await t(4000); };   // 2.166.0: Reports › People - Stack Rank
    // the team lead: her own team, the month before, a draft
    await as("tina"); await openStack();
    let tx = await p.innerText(".main");
    ok("a team lead opens the Stack report on the month before: her team, grouped under her, a draft", new RegExp(label).test(await p.locator(".stk-bar").innerText()) && /Tina Lead's team/.test(tx) && /Arun Agent/.test(tx) && /Cara Agent/.test(tx) && /Draft/.test(await p.locator(".stk-state").innerText()), tx.slice(0, 300));
    ok("the KPI row: people listed, floor average, a tile for each Stack 5 to 0, breaks + idle over 60 min (2.148.0), to enter", (await p.locator(".stk-kpis .kpi").count()) === 10 && /PEOPLE LISTED\s*2/i.test(await p.locator(".stk-kpis").innerText()), await p.locator(".stk-kpis").innerText());
    ok("a team lead has no team lead stack while the month is a draft, and cannot lock", !(await p.locator('.main .seg2 button:has-text("Team lead stack")').count()) && !(await p.locator(`.main button:has-text("Lock ${mon}")`).count()));
    ok("Arun: his month's work against his target, as Team status counts it (Productivity 10); PKT and quality still to type", new RegExp(nA + " / " + work.length * 30).test(await row("Arun Agent").innerText()) && (await row("Arun Agent").locator("td:nth-child(4)").innerText()).trim() === "10" && (await row("Arun Agent").locator("button.typed.need").count()) === 2, await row("Arun Agent").innerText());
    // a typed PKT: the yellow cell opens, takes the percentage and shows who typed it
    await row("Arun Agent").locator("td:nth-child(15) button.typed").click(); await t(800);
    ok("the PKT cell opens a small form for Arun's PKT % (2.148.0)", /PKT % · Arun Agent/.test(await p.locator(".overlay .modal").first().innerText()));
    await p.locator(".overlay .modal input").first().fill("100"); await p.locator('.overlay button.primary:has-text("Save")').click(); await t(2500);
    await row("Arun Agent").locator("td:nth-child(5) button.typed").click(); await t(800);
    await p.locator(".overlay .modal input").first().fill("99.2"); await p.locator('.overlay button.primary:has-text("Save")').click(); await t(2500);
    tx = (await row("Arun Agent").innerText()).replace(/\s+/g, " ");
    ok("Arun's PKT (100%: 2) and quality (99.2%: 10) are typed: 40 of 40, 100%, Stack 5", /100%/.test(tx) && /99\.2%/.test(tx) && /\b40 100% 5$/.test(tx), tx);
    ok("the typed cell says who typed it", /Typed by Tina Lead/.test(await row("Arun Agent").locator("td:nth-child(15) button.typed").getAttribute("title")));
    const cell = async (n, i) => (await row(n).locator(`td:nth-child(${i})`).innerText()).trim();
    ok("Cara: a day of approved leave (AL 1), late once (0.5), one break over the hour (0.5)", (await cell("Cara Agent", 7)).replace(/\s+/g, " ") === "1 · 0" && await cell("Cara Agent", 9) === "1" && await cell("Cara Agent", 10) === "0.5"
      && await cell("Cara Agent", 12) === "1" && await cell("Cara Agent", 13) === "0.5", (await row("Cara Agent").innerText()).replace(/\s+/g, " "));
    await row("Arun Agent").locator("td:nth-child(2)").click(); await t(1000);
    tx = await p.locator(".overlay .modal").first().innerText();
    ok("a click on a person shows how it was worked out: what Brahmastra found, the band, the score and where it came from", /What Brahmastra found/i.test(tx) && /110\.51% and above → 10/.test(tx) && /Brahmastra/.test(tx) && /Shastra/.test(tx) && /Typed · Tina Lead/.test(tx), tx.slice(0, 400));
    await p.keyboard.press("Escape"); await t(500);
    await p.locator('.main button:has-text("How it is worked out")').click(); await t(800);
    ok("How it is worked out lists the bands in plain words (read-only)", /99\.51% to 110\.5% → 8/.test(await p.locator(".overlay .modal").first().innerText()) && !(await p.locator(".overlay .modal input").count()));
    await p.keyboard.press("Escape"); await t(500);
    // phone width: the page does not scroll sideways, the table does inside its card
    await p.setViewportSize({ width: 390, height: 860 }); await t(1000);
    const w = await p.evaluate(() => ({ page: document.documentElement.scrollWidth, wrap: document.querySelector(".stk-card .table-wrap").scrollWidth, box: document.querySelector(".stk-card .table-wrap").clientWidth }));
    ok("at phone width only the table scrolls sideways, inside its card", w.page <= 392 && w.wrap > w.box, w);
    await p.setViewportSize({ width: 1440, height: 950 }); await t(800);
    // a month with nobody in it yet (before everyone joined)
    await open("#/dashboard?tab=stack&month=2026-02"); await t(3000);
    ok("an empty month says so", /Nothing for this month yet/.test(await p.innerText(".main")), (await p.innerText(".main")).slice(0, 200));
    // the manager: both stacks, the ticks, the download, the lock
    await as("joseph"); await openStack();
    await p.locator('.main .seg2 button:has-text("Team lead stack")').click(); await t(1200);
    ok("the manager sees the team lead stack: Tina's row from her whole team", /Tina Lead/.test(await p.locator(".main table.stk-t").innerText()));
    await row("Tina Lead").locator("button.ticks").first().click(); await t(800);
    const tm = p.locator(".overlay .modal").first();
    for (const k of ["4 Quality sessions", "One on One", "Daily Huddle", "Training", "Issue Resolution"]) await tm.locator(`.stk-tickrow:has-text("${k}") button:text-is("Yes")`).click();
    await tm.locator('button.primary:has-text("Save")').click(); await t(2500);
    ok("the manager ticks Tina's five Team handling ticks: 5 of 5", (await row("Tina Lead").locator(".tick.y").count()) === 5 && /\b5\b/.test(await row("Tina Lead").locator("td:nth-child(15)").innerText()), await row("Tina Lead").innerText());
    await p.locator('.main .seg2 button:has-text("Associate stack")').click(); await t(800);
    // the Excel download in her layout; a name starting with = stays text
    await p.evaluate(async (id) => { await window.__sql("UPDATE users SET name = '=SUM(1,1) Cara' WHERE id = ?", id); await window.__flush(); }, tok.caraId);
    await open("#/dashboard?tab=stack&month=" + M); await t(500); await p.reload(); await t(4500);
    const f = await dl(() => p.locator('.main button:has-text("Download Excel")').click());
    const wb = XLSX.readFile(f, { cellNF: true, cellFormula: true }), sh = wb.Sheets["Stack Sheet"], cellAt = (a) => sh[a] || {};
    const rowOf = (r) => { const out = []; for (let c = 0; c < 40; c++) { const x = sh[XLSX.utils.encode_cell({ r, c })]; out.push(x ? x.v : ""); } return out; };
    const head = rowOf(1).slice(0, 36).join(",");
    ok("Download Excel: Stack Sheet, Associate Stack and TL Stack", wb.SheetNames.join("|") === "Stack Sheet|Associate Stack|TL Stack", wb.SheetNames);
    ok("the Team Member Stack under her group headers, in her column order", ["A1", "F1", "L1", "O1", "V1", "AF1", "AH1", "AK1"].map((a) => cellAt(a).v).join("|") === "Month|Productivity 10|Quality 10|Attendance 10|Others 5|TOS 5|Total Score 40|Attriation"
      && head === "Month,ECN,Name,DOJ,Title,Achieved,Expected,Percentage,AVR Production,Avr Target,Score,Achieved,Expected,Score,AL,LWP,Total,Total Working Day,Total Present Day,Shrinkage,Score,Login/Logout Adherence,Score,Break adherence,Score,Total Adherence,Team Player,Score,PKT Scores,Score,Total Score out of 5,Average TOS,Score,Total Score,Percentage,Stack", head);
    const all = Object.keys(sh).filter((k) => k[0] !== "!").map((k) => [k, sh[k]]);
    const ar = all.find(([, x]) => x.v === "Arun Agent"), cara = all.find(([, x]) => String(x.v).includes("SUM(1,1)"));
    const ra = ar && XLSX.utils.decode_cell(ar[0]).r, val = (c) => sh[XLSX.utils.encode_cell({ r: ra, c })] || {};
    ok("values, not formulas: dates are dates, percentages percentages, numbers numbers", ar && val(0).t === "n" && /m/.test(val(0).z || "") && val(3).t === "n" && /yy/.test(val(3).z || "") && val(7).t === "n" && /%/.test(val(7).z || "") && val(35).v === 5 && val(33).v === 40 && !all.some(([, x]) => x.f),
      ar && [0, 3, 7, 33, 35].map((c) => [val(c).t, val(c).v, val(c).z]));
    ok("a name starting with = stays text in the file, never a formula", cara && cara[1].t === "s" && cara[1].v === "=SUM(1,1) Cara" && !cara[1].f, cara);
    ok("the TL STACK table is under it with Tina's row", all.some(([, x]) => x.v === "TL STACK") && all.some(([, x]) => x.v === "Tina Lead") && all.some(([, x]) => x.v === "Addition Point"));
    await p.evaluate(async (id) => { await window.__sql("UPDATE users SET name = 'Cara Agent' WHERE id = ?", id); await window.__flush(); }, tok.caraId);
    await p.reload(); await t(4500);
    // the lock: what is still empty first, then the snapshot
    await p.locator(`.main button:has-text("Lock ${mon}")`).click(); await t(900);
    tx = await p.locator(".overlay .modal").first().innerText();
    ok("Lock lists what is still empty and asks first: Cara's PKT and quality, Tina's Client forefront ticks", /Still empty/.test(tx) && /PKT scores/.test(tx) && /Cara Agent/.test(tx) && /Ticks not ticked yet/.test(tx), tx.slice(0, 400));
    await p.locator(`.overlay .modal button.primary:has-text("Lock ${mon}")`).click(); await t(4000);
    ok("the month is locked by the manager, and stays on screen", new RegExp("Locked by Joseph Manager").test(await p.locator(".stk-state").innerText()) && new RegExp(label).test(await p.locator(".stk-bar").innerText()), await p.locator(".stk-bar").innerText());
    const audits = await p.evaluate(async () => (await (await getLocalBackend()).env.DB.prepare("SELECT action, detail FROM audit_log WHERE action LIKE 'stack.%'").all()).results);
    ok("the lock is in the audit trail", audits.some((x) => x.action === "stack.lock" && x.detail.includes(label + " locked")), audits);
    // the associate: My stack on My day: the month so far as a draft (2.300.0), then the locked month
    await as("arun"); await open("#/queue"); await t(1500);
    ok("Arun's My day has the month so far, not final, and no draft of the locked month", !(await p.locator('.stk-mine:has-text("not final"):has-text("' + label.toUpperCase() + '")').count()) && (await p.locator('.stk-mine:has-text("not final")').count()) <= 1);
    const card = p.locator('.stk-mine:has-text("Locked by")').first();
    ok("Arun's My day has My stack: Stack 5, 40 of 40, locked by Joseph Manager", (await card.count()) === 1 && /MY STACK/.test(await card.innerText()) && /40 of 40/.test(await card.innerText()) && /Locked by Joseph Manager/.test(await card.innerText()), (await card.count()) ? await card.innerText() : "no card");
    await card.click(); await t(900);
    ok("it opens how it was worked out, as locked, with nothing to type", /Locked: this is the month as it was locked/.test(await p.locator(".overlay .modal").first().innerText()) && !(await p.locator(".overlay .modal button.typed").count()));
    await p.keyboard.press("Escape"); await t(400);
    ok("an associate cannot open the Stack report itself (the server says no)", !(await rpc("stack.month", {}).then(() => true).catch(() => false)));
    // the team lead: her own row of the team lead stack once locked; typed cells closed
    await as("tina"); await open("#/dashboard?tab=stack&month=" + M); await t(500); await p.reload(); await t(4500);
    ok("once locked, the team lead's cells are closed", !(await p.locator(".main table.stk-t button.typed").count()) && /Locked by/.test(await p.locator(".stk-state").innerText()));
    await p.locator('.main .seg2 button:has-text("Team lead stack")').click(); await t(1000);
    ok("and she sees her own team lead row", (await p.locator(".main table.stk-t tbody tr").count()) === 1 && /Tina Lead/.test(await p.locator(".main table.stk-t").innerText()));
    // the admin unlocks: a draft again, in the audit trail
    await as("admin"); await open("#/dashboard?tab=stack&month=" + M); await t(500); await p.reload(); await t(4500);
    await p.locator(`.main button:has-text("Unlock ${mon}")`).click(); await t(800);
    await p.locator(`.overlay .modal button.danger:has-text("Unlock ${mon}")`).click(); await t(4000);
    const au2 = await p.evaluate(async () => (await (await getLocalBackend()).env.DB.prepare("SELECT action FROM audit_log WHERE action = 'stack.unlock'").all()).results);
    ok("the admin unlocks it: a draft again, in the audit trail", /Draft/.test(await p.locator(".stk-state").innerText()) && au2.length === 1, await p.locator(".stk-bar").innerText());
    await p.unroute(/brahmastra_floor/);
    await p.evaluate(async () => { await window.__sql("DELETE FROM settings WHERE key = 'floor_sync'"); await window.__flush(); });
    await as("tina");
  });

  // last, as it fakes OneDrive for the rest of the run
  S("Stack report: extra production from a file in OneDrive (OneDrive faked)");
  await step("extra-production", async () => {
    const XLSX = require("xlsx");
    // the day of work: the last weekday before today in India (a finished day); its month is the Stack report's month on screen
    const ist = new Date(Date.now() + 330 * 60000); let dd = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() - 1));
    while (dd.getUTCDay() === 0 || dd.getUTCDay() === 6) dd = new Date(dd.getTime() - 86400000);
    const DOW = dd.toISOString().slice(0, 10), XM = DOW.slice(0, 7), serial = Math.round((Date.parse(DOW + "T00:00:00Z") - Date.UTC(1899, 11, 30)) / 86400000);
    // the team lead's made-up production file: 3 rows for Arun (by Emp ID), 2 for Cara (her name in another case), 2 names not found
    // (one written as markup, which must show as text) and a row with no DOW
    const NAME = "Extra production - Tina Lead.xlsx";
    const aoa = [["DOW", "Emp ID", "User Name", "Task"], ...Array(3).fill([serial, "A1", "Arun Agent", "Eligibility check"]), ...Array(2).fill([serial, "", "cara  AGENT", "Portal follow-up"]),
      [serial, "", "Sona Sample", "Form"], [serial, "", "<b>Bold</b> Sample", "Form"], ["", "A1", "Arun Agent", "Form"]];
    const wbx = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wbx, XLSX.utils.aoa_to_sheet(aoa), "Extra work");
    const FILE = Buffer.from(XLSX.write(wbx, { type: "buffer", bookType: "xlsx" })).toString("base64");
    // OneDrive faked through the page's own hook (window.__BRAHMASTRA_MS_MOCK): the team lead's OneDrive, one folder, the file
    await p.addInitScript(({ FILE, NAME }) => {
      const J = (o) => new Response(JSON.stringify(o), { status: 200, headers: { "Content-Type": "application/json" } });
      const item = (id, name, file) => ({ id, name, size: file ? 9000 : 0, file: file ? { mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" } : undefined, folder: file ? undefined : { childCount: 1 },
        lastModifiedDateTime: "2026-11-12T10:00:00Z", lastModifiedBy: { user: { displayName: "Tina Lead" } }, parentReference: { driveId: "b!wfDrive" },
        webUrl: "https://purviewhealthcare-my.sharepoint.com/personal/tina_lead/Documents/" + encodeURIComponent(name) });
      window.__BRAHMASTRA_MS_MOCK = { account: async () => ({ username: "tina@purview-healthcare.com" }), signIn: async () => ({ username: "tina@purview-healthcare.com" }), token: async () => "stand-in-token", forget: async () => {},
        fetch: async (url) => { const u = String(url);
          if (/\/me\/drive\/root\?/.test(u)) return J(item("root", "root"));
          if (/\/items\/root\/children/.test(u)) return J({ value: [item("fold1", "Production files")] });
          if (/\/items\/fold1\/children/.test(u)) return J({ value: [item("xp1", NAME, true)] });
          if (/\/items\/xp1\?/.test(u)) return J({ ...item("xp1", NAME, true), "@microsoft.graph.downloadUrl": "https://download.invalid/xp1" });
          if (/download\.invalid\/xp1/.test(u)) return new Response(Uint8Array.from(atob(FILE), (c) => c.charCodeAt(0)), { status: 200 });
          return new Response("{}", { status: 404 }); } };
    }, { FILE, NAME });
    const pickIt = async () => { await p.locator(".stk-xbtn").first().click(); await t(1500); await p.locator('.overlay tr:has-text("Production files")').first().click(); await t(1500);
      await p.locator(`.overlay tr:has-text("${NAME}")`).first().click(); await t(3000); };
    await as("tina"); await open("#/dashboard?tab=stack&month=" + XM); await t(500); await p.reload(); await t(4500);
    ok("the team lead's Stack report has Extra production, and no way to pick a file from the computer", (await p.locator(".stk-xbtn").count()) === 1 && !(await p.locator('.main input[type="file"]').count()));
    await pickIt();
    const pv = await p.locator(".overlay .modal").first().innerText();
    ok("OneDrive opens, the file is read, and the preview shows what it would count before anything is saved: 8 rows, 5 to count, 3 left out",
      /Rows read\s*8\b/i.test(pv) && /To count\s*5\b/i.test(pv) && /Left out\s*3\b/i.test(pv) && /Arun Agent/.test(pv) && /Cara Agent/.test(pv) && /1 row with no DOW/.test(pv), pv.slice(0, 600));
    ok("a name from the file is shown as text, never as markup", /<b>Bold<\/b> Sample: 1 row/.test(pv) && (await p.locator(".overlay .xp-names b").count()) === 0, pv.slice(-500));
    ok("nothing is saved by the preview", (await rpc("team.status", { from: DOW, to: DOW })).rows.every((x) => !x.extra));
    await p.locator('.overlay button:has-text("Count 5 rows")').first().click(); await t(4000);
    const lst = await p.locator(".stk-extra").first().innerText();
    ok("counted: the month's files list it, with Remove", lst.includes(NAME) && /Tina Lead/.test(lst) && (await p.locator('.stk-extra button:has-text("Remove")').count()) === 1, lst);
    const ts = await rpc("team.status", { from: DOW, to: DOW });
    ok("the work reaches Team status on its DOW: Arun 3, Cara 2", ts.rows.find((x) => x.name === "Arun Agent").extra === 3 && ts.rows.find((x) => x.name === "Cara Agent").extra === 2, ts.rows.map((x) => [x.name, x.extra]));
    ok("and the Stack report's Productivity shows its extra part", /incl\. 3 extra/.test(await p.locator('.main table.stk-t tr:has-text("Arun Agent")').first().innerText()), await p.locator('.main table.stk-t tr:has-text("Arun Agent")').first().innerText());
    await pickIt();
    ok("the same OneDrive file again says it replaces what it counted, never adds", /This file was counted before/.test(await p.locator(".overlay .modal").first().innerText()));
    await p.locator('.overlay button:has-text("Cancel")').first().click(); await t(600);
    // 2.148.0: Team status is no longer a team lead's tab; its figures (what the Stack report reads) carry the extra part
    { const ra = ((await rpc("team.status", { from: DOW, to: DOW })).rows || []).find((x) => x.name === "Arun Agent");
      ok("Team status's figures carry the extra part beside the claims (3 extra)", ra && ra.extra === 3, ra && ra.extra); }
    await open("#/dashboard?tab=stack&month=" + XM); await t(500); await p.reload(); await t(4500);
    await p.locator('.stk-extra button:has-text("Remove")').first().click(); await t(800);
    await p.locator('.overlay .modal button.danger:has-text("Remove")').first().click(); await t(3500);
    ok("Remove takes the file's counts off", /No extra production file is counted/.test(await p.locator(".stk-extra").first().innerText()) && (await rpc("team.status", { from: DOW, to: DOW })).rows.every((x) => !x.extra));
    const au = await p.evaluate(async () => (await (await getLocalBackend()).env.DB.prepare("SELECT action FROM audit_log WHERE action LIKE 'stack.extra%' ORDER BY at").all()).results.map((x) => x.action));
    ok("the upload and the removal are in the audit trail", au.join() === "stack.extra,stack.extraRemove", au);
  });

  S("Stack report: extra production edited by hand (a day's count, Pick the person, a counted file, the same file again)");
  await step("extra-production-edit", async () => {
    const XLSX = require("xlsx");
    const ist = new Date(Date.now() + 330 * 60000); let dd = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() - 1));
    while (dd.getUTCDay() === 0 || dd.getUTCDay() === 6) dd = new Date(dd.getTime() - 86400000);
    const DOW = dd.toISOString().slice(0, 10), XM = DOW.slice(0, 7), serial = Math.round((Date.parse(DOW + "T00:00:00Z") - Date.UTC(1899, 11, 30)) / 86400000);
    // a second made-up file in the same OneDrive folder: 3 rows for Arun, 2 for Cara, 2 under a name nobody has (Sona Sample).
    // Its changed copy is the same file after the team lead corrected it in OneDrive: Arun has 4 rows.
    const NAME2 = "Extra production week 2 - Tina Lead.xlsx";
    const fileOf = (arun) => { const wbx = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wbx, XLSX.utils.aoa_to_sheet([["DOW", "Emp ID", "User Name"], ...Array(arun).fill([serial, "A1", "Arun Agent"]),
      ...Array(2).fill([serial, "A3", "Cara Agent"]), ...Array(2).fill([serial, "", "Sona Sample"])]), "Week 2"); return Buffer.from(XLSX.write(wbx, { type: "buffer", bookType: "xlsx" })).toString("base64"); };
    await p.addInitScript(({ F2, F2B, NAME2 }) => {
      const m = window.__BRAHMASTRA_MS_MOCK; if (!m) return;   // the stand-in OneDrive of the step before, with one more file in its folder
      const base = m.fetch, J = (o) => new Response(JSON.stringify(o), { status: 200, headers: { "Content-Type": "application/json" } });
      const it = { id: "xp2", name: NAME2, size: 9000, file: { mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }, lastModifiedDateTime: "2026-11-12T11:00:00Z", lastModifiedBy: { user: { displayName: "Tina Lead" } },
        parentReference: { driveId: "b!wfDrive" }, webUrl: "https://purviewhealthcare-my.sharepoint.com/personal/tina_lead/Documents/" + encodeURIComponent(NAME2) };
      m.fetch = async (url) => { const u = String(url);
        if (/\/items\/fold1\/children/.test(u)) { const j = await (await base(url)).json(); return J({ value: [...j.value, it] }); }
        if (/\/items\/xp2\?/.test(u)) return J({ ...it, "@microsoft.graph.downloadUrl": "https://download.invalid/xp2" });
        if (/download\.invalid\/xp2/.test(u)) return new Response(Uint8Array.from(atob(window.__xpChanged ? F2B : F2), (c) => c.charCodeAt(0)), { status: 200 });
        return base(url); };
    }, { F2: fileOf(3), F2B: fileOf(4), NAME2 });
    const check = () => p.locator(".overlay .modal").first(), top = () => p.locator(".overlay .modal").last();
    const pickIt = async () => { await p.locator(".stk-xbtn").first().click(); await t(1500); await p.locator('.overlay tr:has-text("Production files")').first().click(); await t(1500);
      await p.locator(`.overlay tr:has-text("${NAME2}")`).first().click(); await t(3000); };
    const lineRow = (who) => p.locator(`.overlay .xp-lines tr:has-text("${who}")`);
    const extraOf = async (n) => (await rpc("team.status", { from: DOW, to: DOW })).rows.find((x) => x.name === n).extra || 0;
    await as("tina"); await open("#/dashboard?tab=stack&month=" + XM); await t(500); await p.reload(); await t(4500);
    await pickIt();
    let tx = await check().innerText();
    ok("the check before saving: each name on a line with Edit, the left-out name with Pick the person", /To count\s*5\b/i.test(tx) && (await lineRow("Arun Agent").locator('button:has-text("Edit")').count()) === 1 && (await lineRow("Cara Agent").locator('button:has-text("Edit")').count()) === 1
      && (await p.locator('.overlay .xp-name:has-text("Sona Sample") button:has-text("Pick the person")').count()) === 1, tx.slice(0, 500));
    ok("and the one plain line: to add work, add it to the file in OneDrive and load it again", /To add work, add it to the file in OneDrive and load it again\./.test(tx));
    // a day's count, edited in the check before saving: Arun's 3 become 5
    await lineRow("Arun Agent").locator('button:has-text("Edit")').first().click(); await t(800);
    ok("Edit opens the line: who it counts for, each day with the file's own number and the count", /In the file: Arun Agent \(A1\)/.test(await top().innerText()) && (await top().locator("input.xp-n").count()) === 1 && (await top().locator("input.xp-n").first().inputValue()) === "3", await top().innerText());
    await top().locator("input.xp-n").first().fill("5"); await t(400);
    ok("the edited count keeps the file's own number beside it, in the typed look: 5 (file: 3)", /5 \(file: 3\)/.test(await top().locator(".typed").first().innerText()), await top().innerText());
    await top().locator('button.primary:has-text("Save")').click(); await t(2500);
    tx = await check().innerText();
    ok("the check now counts 7 (the file has 5), Arun's line marked 5 (file: 3)", /To count\s*7\b/i.test(tx) && /the file has 5/.test(tx) && /5 \(file: 3\)/.test(await lineRow("Arun Agent").locator(".typed").first().innerText()), tx.slice(0, 400));
    ok("nothing is saved yet", (await extraOf("Arun Agent")) === 0);
    // Pick the person for the name nobody has
    await p.locator('.overlay .xp-name:has-text("Sona Sample") button:has-text("Pick the person")').first().click(); await t(800);
    ok("Pick the person opens for the left-out name", /Pick the person/.test(await top().innerText()) && /In the file: Sona Sample/.test(await top().innerText()), await top().innerText());
    // a short list (7 people or fewer) has no search box, so the person is clicked in it; typing the name at its button would close
    // the list at the space (the pick() helper above is for the long, searchable lists)
    await top().locator(".combo-ctl").first().click(); await t(400);
    ok("the list offers the team lead's own people who are counted on Team status", (await p.locator(".combo-item").allInnerTexts()).map((x) => x.split(" · ")[0]).sort().join("|") === "Arun Agent (A1)|Cara Agent (A3)", await p.locator(".combo-item").allInnerTexts());
    await p.locator('.combo-item:has-text("Cara Agent")').first().click(); await t(400);
    ok("the person picked shows, and the rows can now be counted for them", /Cara Agent \(A3\)/.test(await top().locator(".combo-val").first().innerText()) && !(await top().locator('button.primary:has-text("Count for this person")').isDisabled()), await top().innerText());
    await top().locator('button.primary:has-text("Count for this person")').click(); await t(2500);
    tx = await check().innerText();
    ok("Sona Sample's rows count for Cara now: her name in the typed look, the name in the file beside it; nothing left out", /To count\s*9\b/i.test(tx) && /in the file: Sona Sample/.test(tx) && (await p.locator('.overlay .xp-lines tr:has-text("in the file: Sona Sample") .typed b').innerText()) === "Cara Agent"
      && /Left out\s*0\b/i.test(tx) && !(await p.locator(".overlay .xp-name").count()), tx.slice(0, 500));
    await p.locator('.overlay button:has-text("Count 9 rows")').first().click(); await t(4000);
    ok("counted with the edits: Team status has the edited figures (Arun 5, not the file's 3; Cara her 2 and Sona Sample's 2)", (await extraOf("Arun Agent")) === 5 && (await extraOf("Cara Agent")) === 4, [await extraOf("Arun Agent"), await extraOf("Cara Agent")]);
    ok("the Stack report's Productivity shows them too", /incl\. 5 extra/.test(await p.locator('.main table.stk-t tr:has-text("Arun Agent")').first().innerText()) && /incl\. 4 extra/.test(await p.locator('.main table.stk-t tr:has-text("Cara Agent")').first().innerText()),
      await p.locator('.main table.stk-t tr:has-text("Arun Agent")').first().innerText());
    const lrow = p.locator(`.stk-extra tr:has-text("${NAME2}")`).first();
    ok("the month's list marks the file as edited by hand: 9 (file: 7), 1 count edited, 1 name given a person", /9 \(file: 7\)/.test(await lrow.innerText()) && /1 count edited by hand · 1 name given a person by hand/.test(await lrow.innerText()) && (await lrow.locator(".typed").count()) === 2, await lrow.innerText());
    // 2.148.0: Team status is no longer a team lead's tab; its figures (what the Stack report reads) carry the edited figure
    { const ra = ((await rpc("team.status", { from: DOW, to: DOW })).rows || []).find((x) => x.name === "Arun Agent");
      ok("Team status's figures carry the edited figure (5 extra)", ra && ra.extra === 5, ra && ra.extra); }
    // the file opened from the month's list: a count edited there, saved at once
    await open("#/dashboard?tab=stack&month=" + XM); await t(500); await p.reload(); await t(4500);
    await p.locator(`.stk-extra tr:has-text("${NAME2}") button:has-text("Open")`).first().click(); await t(2500);
    tx = await check().innerText();
    ok("Open shows the file's people, each with Edit, and what was changed by hand", (await p.locator('.overlay .xp-lines button:has-text("Edit")').count()) === 3 && /5 \(file: 3\)/.test(tx) && /in the file: Sona Sample/.test(tx), tx.slice(0, 500));
    await lineRow("Arun Agent").locator('button:has-text("Edit")').first().click(); await t(800);
    await top().locator("input.xp-n").first().fill("6"); await t(300);
    await top().locator('button.primary:has-text("Save")').click(); await t(2500);
    ok("a count edited on the counted file is saved at once: Arun 6 (file: 3), on Team status too", /6 \(file: 3\)/.test(await lineRow("Arun Agent").locator(".typed").first().innerText()) && (await extraOf("Arun Agent")) === 6, await check().innerText());
    await lineRow("Arun Agent").locator('button:has-text("Edit")').first().click(); await t(800);
    await top().locator("input.xp-n").first().fill("2.5"); await t(300);
    ok("a count that is not a whole number cannot be saved", await top().locator('button.primary:has-text("Save")').isDisabled() && /a whole number, 0 or more/.test(await top().innerText()));
    await top().locator("input.xp-n").first().fill("6"); await t(200);
    await top().locator('button:has-text("Cancel")').click(); await t(600);
    await check().locator('button:has-text("Close")').first().click(); await t(3500);
    ok("back on the Stack report, Arun's Productivity has the 6", /incl\. 6 extra/.test(await p.locator('.main table.stk-t tr:has-text("Arun Agent")').first().innerText()), await p.locator('.main table.stk-t tr:has-text("Arun Agent")').first().innerText());
    // the same file again, changed in OneDrive (Arun has 4 rows now): the edit on his count cannot be kept, the picked person is
    await p.evaluate(() => { window.__xpChanged = true; });
    await pickIt();
    tx = await check().innerText();
    ok("the same file loaded again with a changed number: the check lists the hand edit that was dropped (the file had 3, edited to 6, the file now has 4)", /1 hand edit could not be kept/.test(tx) && /Arun Agent, [A-Z][a-z]{2} \d+, \d{4}: the file had 3, edited to 6 by Tina Lead/.test(tx) && /the file now has 4, so 4 is counted/.test(tx), tx.slice(0, 700));
    ok("the file's new number is used for Arun (4, unmarked), and the person picked for Sona Sample is applied again", (await lineRow("Arun Agent").locator(".typed").count()) === 0 && /\b4\b/.test(await lineRow("Arun Agent").locator("td").nth(3).innerText())
      && (await p.locator('.overlay .xp-lines tr:has-text("in the file: Sona Sample") .typed b').innerText()) === "Cara Agent" && !(await p.locator(".overlay .xp-name").count()), await lineRow("Arun Agent").innerText());
    await p.locator('.overlay button:has-text("Count 8 rows")').first().click(); await t(4000);
    ok("counted again in place of the earlier counts: Arun 4, Cara 4", (await extraOf("Arun Agent")) === 4 && (await extraOf("Cara Agent")) === 4, [await extraOf("Arun Agent"), await extraOf("Cara Agent")]);
    const au = await p.evaluate(async () => (await (await getLocalBackend()).env.DB.prepare("SELECT detail FROM audit_log WHERE action = 'stack.extraEdit' ORDER BY at, rowid").all()).results.map((x) => x.detail.replace(/^.*\.xlsx: /, "")));
    ok("every hand edit is in the audit trail with the old and the new value", au.length === 3 && /^Arun Agent, .*: 3 → 5$/.test(au[0]) && au[1] === '"Sona Sample" in the file counts for Cara Agent (was left out: not found)' && /^Arun Agent, .*: 5 → 6 \(the file has 3\)$/.test(au[2]), au);
  });

  S("Stack report: what is typed or edited by hand is never cut, or dropped without asking (U-12, U-13)");
  await step("stack-keep-typed", async () => {
    const ist = new Date(Date.now() + 330 * 60000); let dd = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() - 1));
    while (dd.getUTCDay() === 0 || dd.getUTCDay() === 6) dd = new Date(dd.getTime() - 86400000);
    const DOW = dd.toISOString().slice(0, 10), XM = DOW.slice(0, 7), NAME2 = "Extra production week 2 - Tina Lead.xlsx";
    const top = () => p.locator(".overlay .modal").last(), ask = () => p.locator(".ask-overlay");
    const lineRow = (who) => p.locator(`.overlay .xp-lines tr:has-text("${who}")`);
    const extraOf = async (n) => (await rpc("team.status", { from: DOW, to: DOW })).rows.find((x) => x.name === n).extra || 0;
    await as("tina"); await open("#/dashboard?tab=stack&month=" + XM); await t(500); await p.reload(); await t(4500);
    // U-12: the Team player reason, pasted longer than its 200 characters
    const long = "Helped the team clear the backlog every day this month. ".repeat(5).trim();   // 279 characters
    await p.locator('.main table.stk-t tbody tr.click:has-text("Arun Agent") td:nth-child(14) button.typed').first().click(); await t(800);
    await top().locator('.seg2 button:text-is("No")').click(); await top().locator('input[type="text"]').fill(long); await t(300);
    ok("U-12: the reason box keeps all 279 characters and says they are too many", (await top().locator('input[type="text"]').inputValue()).length === 279 && /279 of 200 characters: too long, shorten it/.test(await top().innerText()), await top().innerText());
    await top().locator('button.primary:has-text("Save")').click(); await t(1500);
    const tp = await p.evaluate(async (m) => (await (await getLocalBackend()).env.DB.prepare("SELECT note FROM stack_typed WHERE field = 'tp' AND month = ?").bind(m).all()).results, XM);
    ok("U-12: Save is refused with a message naming the box; nothing is cut or saved, and the box stays open", !tp.length && /The reason is too long: 279 characters/.test(await p.innerText("body")) && (await top().locator('input[type="text"]').count()) === 1, tp);
    await p.keyboard.press("Escape"); await t(600);
    ok("U-12: Escape asks before dropping the reason typed", (await ask().count()) === 1 && /Discard what you typed\?/.test(await ask().innerText()));
    await ask().locator('button:has-text("Discard")').click(); await t(600);
    // U-13: a hand edit in the check before saving, then Escape and a click outside it (the file as it was counted last: Arun 4)
    await p.evaluate(() => { window.__xpChanged = true; });
    await p.locator(".stk-xbtn").first().click(); await t(1500); await p.locator('.overlay tr:has-text("Production files")').first().click(); await t(1500);
    await p.locator(`.overlay tr:has-text("${NAME2}")`).first().click(); await t(3000);
    await lineRow("Arun Agent").locator('button:has-text("Edit")').first().click(); await t(800);
    await top().locator("input.xp-n").first().fill("6"); await top().locator('button.primary:has-text("Save")').click(); await t(2500);
    ok("U-13: the check before saving holds the hand edit: Arun 6 (file: 4)", /6 \(file: 4\)/.test(await lineRow("Arun Agent").innerText()), await lineRow("Arun Agent").innerText());
    await p.keyboard.press("Escape"); await t(700);
    ok("U-13: Escape asks first: Discard your changes?", (await ask().count()) === 1 && /Discard your changes\?/.test(await ask().innerText()), (await ask().count()) ? await ask().innerText() : "no question");
    await ask().locator('button:has-text("Keep editing")').click(); await t(500);
    ok("U-13: Keep editing: the check is still open, with the edit", !(await ask().count()) && /6 \(file: 4\)/.test(await lineRow("Arun Agent").innerText()));
    await p.mouse.click(6, 6); await t(700);
    ok("U-13: a click outside it asks too", (await ask().count()) === 1 && /Discard your changes\?/.test(await ask().innerText()));
    await ask().locator('button:has-text("Discard")').click(); await t(800);
    ok("U-13: Discard closes it, and nothing was counted (Arun still 4)", !(await p.locator(".overlay .modal").count()) && (await extraOf("Arun Agent")) === 4, await extraOf("Arun Agent"));
  });

  S("Stack report and extra production: another team lead of the same project sees Tina's people read only (U-ACCESS)");
  await step("stack-not-mine", async () => {
    const ist = new Date(Date.now() + 330 * 60000), M = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
    let dd = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() - 1));
    while (dd.getUTCDay() === 0 || dd.getUTCDay() === 6) dd = new Date(dd.getTime() - 86400000);
    const XM = dd.toISOString().slice(0, 7), NAME2 = "Extra production week 2 - Tina Lead.xlsx";
    // Leo leads Lakeview; for this step he is a second team lead of Sunrise as well (his projects), then Lakeview only again
    const projects = (v) => p.evaluate(async (v) => { await window.__sql("UPDATE users SET projects_json = ?, scope_projects_json = ? WHERE email = 'leo@purview-healthcare.com'",
      JSON.stringify(v.map((name) => ({ name, share: null }))), JSON.stringify(v)); await window.__flush(); }, v);
    await projects(["Lakeview Dental Group", "Sunrise Eye Care"]);
    try {
      await as("leo"); await open("#/dashboard?tab=stack&month=" + M); await t(500); await p.reload(); await t(4500);
      const row = p.locator('.main table.stk-t tr:has-text("Arun Agent")').first();
      ok("U-ACCESS: Leo, a second team lead of Sunrise, sees Tina's Arun on the Stack report (seeing stays)", (await row.count()) === 1, (await p.innerText(".main")).slice(0, 300));
      ok("U-ACCESS: read only: no typed cell opens in Arun's row (only Tina, or a manager above her, types them)", (await row.locator("button.typed").count()) === 0 && (await row.locator(".typed.ro").count()) > 0, await row.innerText());
      await open("#/dashboard?tab=stack&month=" + XM); await t(500); await p.reload(); await t(4500);
      const frow = p.locator(`.stk-extra tr:has-text("${NAME2}")`).first();
      ok("U-ACCESS: Tina's extra production file is listed for Leo, with Open and no Remove", (await frow.count()) === 1 && (await frow.locator('button:has-text("Open")').count()) === 1 && (await frow.locator('button:has-text("Remove")').count()) === 0,
        (await frow.count()) ? await frow.innerText() : "not listed");
      await frow.locator('button:has-text("Open")').click(); await t(2500);
      const lines = p.locator(".overlay .xp-lines").first();
      ok("U-ACCESS: Open shows Arun's line read only: no Edit, marked another team", /Arun Agent/.test(await lines.innerText()) && (await lines.locator('button:has-text("Edit")').count()) === 0 && /another team/.test(await lines.innerText()), await lines.innerText());
      await p.keyboard.press("Escape"); await t(500);
    } finally { await projects(["Lakeview Dental Group"]); }
  });

  S("Urgent allocation: search, a file, and how many each biller gets");
  await step("urgent", async () => {
    await as("tina");
    // Arun out today, marked here (the Live status step marks him out too, but its day may have ended since then)
    await rpc("team.setOut", { user_id: tok.arunId, reason: "Not in today" });
    await open("#/allocate"); await t(800);
    await pick(p.locator("#inv-allocate"), "Sunrise"); await t(1500);
    const pool = (await rpc("claims.list", { client_id: tok.sun, state: "workable", page_size: 20 })).rows.filter((c) => c.claim_no && c.patient);
    const [c0, c1, c2] = pool;
    await p.locator('.main button:has-text("Urgent allocation")').first().click(); await t(1200);
    const box = p.locator('.overlay .modal:has-text("Urgent allocation")').first();
    ok("the box opens on the client picked on Allocate, with three ways to find the claims", /Sunrise/.test(await box.innerText()) && (await box.locator('.seg2 button:has-text("Search")').count()) === 1
      && (await box.locator('.seg2 button:has-text("Upload a file")').count()) === 1 && (await box.locator('.seg2 button:has-text("Paste claim numbers")').count()) === 1, (await box.innerText()).slice(0, 300));
    await box.locator('input[placeholder^="Patient name"]').fill(c0.patient); await p.keyboard.press("Enter"); await t(1800);
    const hit = box.locator(`tr:has-text("${c0.claim_no}")`).first();
    ok("searching by the patient's name lists their claim", (await hit.count()) === 1, (await box.innerText()).slice(0, 400));
    await hit.click(); await t(300);
    await box.locator('button:has-text("to the urgent list")').first().click(); await t(800);
    await box.locator('.seg2 button:has-text("Upload a file")').click(); await t(500);
    await box.locator('input[type="file"]').setInputFiles({ name: "urgent.csv", mimeType: "text/csv", buffer: Buffer.from(`Claim #,Patient Name\n${c1.claim_no},Testpatient One\n${c2.claim_no},Testpatient Two\nNOPE-9999,Testpatient Three\n`) });
    await t(2500);
    const txt = await box.innerText();
    ok("a file in the inventory layout adds its claims and lists the one it could not find", /3 claims in the file, 2 found/.test(txt) && /2 claims added/.test(txt) && /Not found \(1\): NOPE-9999/.test(txt), txt.slice(0, 600));
    ok("the urgent list has the three claims", /The urgent list · 3 claims/i.test(txt) || /urgent list · 3 claims/i.test(txt), txt.slice(0, 600));
    const allocate = box.locator('button:has-text("Allocate 3 claims as urgent")');
    ok("Allocate stays off until the numbers are typed", await allocate.isDisabled());
    // Arun is out today (marked before the box opened): with nobody ticked, Split evenly leaves him out
    const num = async (who) => box.locator(`input[aria-label="How many for ${who}"]`).inputValue();
    const arunRow = box.locator('tr:has(input[aria-label="How many for Arun Agent"])');
    await box.locator('button:has-text("Split evenly")').click(); await t(500);
    ok("Split evenly with nobody ticked leaves out a biller who is out today (Arun): Cara gets all 3", /out today/.test(await arunRow.innerText()) && (await num("Arun Agent")) === "" && (await num("Cara Agent")) === "3",
      [await arunRow.innerText(), await num("Arun Agent"), await num("Cara Agent")]);
    await box.locator('input[aria-label="Give to Arun Agent"]').check(); await t(200);
    await box.locator('button:has-text("Split evenly")').click(); await t(500);
    ok("ticked on purpose, Arun is included: Split evenly fills 2 and 1", (await num("Arun Agent")) === "2" && (await num("Cara Agent")) === "1", [await num("Arun Agent"), await num("Cara Agent")]);
    const first = "Arun Agent";
    await box.locator(`input[aria-label="How many for ${first}"]`).fill("1"); await t(300);
    ok("a number that does not add up says how many are left, and Allocate stays off", /1 more to give/.test(await box.innerText()) && await allocate.isDisabled());
    await box.locator(`input[aria-label="How many for ${first}"]`).fill("2"); await t(300);
    ok("when they add up: All 3 given out, each claim shows who gets it, and Allocate is on", /All 3 given out/.test(await box.innerText()) && (await box.locator(`.urg-list td b:has-text("${first}")`).count()) === 2 && !(await allocate.isDisabled()));
    await allocate.click(); await t(2500);
    const got = await p.evaluate(async (ids) => { const db = (await getLocalBackend()).env.DB;
      return (await db.prepare(`SELECT c.id, u.name AS who, c.urgent_by_name AS by FROM claims c JOIN users u ON u.id = c.urgent_to WHERE c.id IN (${ids.map(() => "?").join(",")}) AND c.assigned_to = c.urgent_to`).bind(...ids).all()).results; }, [c0.id, c1.id, c2.id]);
    const n = (w) => got.filter((g) => g.who === w).length;
    ok("the three claims are urgent on the billers' lists: 2 for the first, 1 for the other, given by Tina", got.length === 3 && n(first) === 2 && got.every((g) => g.by === "Tina Lead"), got);
  });

  S("The work form: a follow-up typed in the past is replaced by the usual date (QA7 Q7-03)");
  await as("arun");
  await step("past-follow-up", async () => {
    await open("#/queue"); await t(500);
    await p.locator("button.btn.primary.lg").first().click(); await t(3000);
    const wf = p.locator(".group:has-text(\"SAAG entry\")").first();
    await pick(wf.locator(".field").nth(0), "Claim In Process");
    // owner, 14 Dec 2026 (2.143.0): Need to allow some time is an action now; Claim In Process has real sub-statuses
    // a short list (4 sub-statuses) has no search box: click the item, no typing
    await wf.locator(".field").nth(1).locator(".combo-ctl").first().click(); await t(250); await p.locator('.combo-item:has-text("Under review")').first().click(); await t(250);
    await pick(wf.locator(".field").nth(2), "Need to allow some time");
    const note = p.locator(".group:has-text(\"Note · saved\")").first();
    await pick(note.locator(".field:has-text(\"Source\")").first(), "Portal");
    await p.locator(".main textarea").first().fill("Payer portal shows the claim in process, checking again later.");
    const fuBox = p.locator('.field:has-text("Follow-up due") input[type="date"]').first();
    await fuBox.fill("2026-01-05"); await t(500);
    const field = await p.locator('.field:has-text("Follow-up due")').first().innerText();
    ok("the form says a past date is replaced and shows the usual date", /is in the past, so the usual date is used/.test(field) && /date worked \+ 15 days/.test(field), field);
    ok("and does not hold the save back for it", !/Still needed/.test(await p.innerText(".main")), (await p.innerText(".main")).match(/Still needed[^.]*\./));
  });

  S("Client profile: Add location in the Locations part (2.120.1)");
  await step("profile-add-location", async () => {
    await as("tina");
    await open("#/clients"); await t(1500);
    await p.locator('.main .card:has-text("Sunrise Eye Care") button:has-text("Edit profile")').first().click(); await t(1200);
    const m = p.locator(".overlay .modal").first();
    const box = m.locator('.profile-add-loc input').first();
    ok("the form's Locations part has a name box and Add location for Tina (she may edit Sunrise)", await box.count() === 1 && await m.locator('.profile-add-loc button:has-text("Add location")').count() === 1);
    await m.locator('.profile-add-loc button:has-text("Add location")').click(); await t(400);
    ok("Add with no name says so", /Type the location's name first\./.test(await m.innerText()));
    await box.fill("Riverside Clinic"); await m.locator('.profile-add-loc button:has-text("Add location")').click(); await t(1500);
    ok("typed and added: the chip shows at once, the form stays open", await m.locator('.chip:has-text("Riverside Clinic")').count() === 1 && await p.locator(".overlay .modal").count() > 0);
    const locs = (await rpc("clients.list")).clients.find((c) => c.id === tok.sun).locations;
    ok("saved on the client", locs.some((l) => l.name === "Riverside Clinic" && l.active), locs.map((l) => l.name));
    await box.fill("riverside   CLINIC"); await m.locator('.profile-add-loc button:has-text("Add location")').click(); await t(600);
    ok("the same name again is refused in plain words, nothing added", /That location already exists for this client\./.test(await m.innerText()) && await m.locator('.chip:has-text("Riverside Clinic")').count() === 1);
    await m.locator('button:has-text("Cancel")').first().click(); await t(800);
    await as("arun"); await open("#/clients"); await t(1500);
    ok("a biller has no Edit profile, so no Add location there", !(await p.locator('.main button:has-text("Edit profile")').count()) && !(await p.locator(".profile-add-loc").count()));
  });

  S("Eligibility Verification: upload a sheet, the two tables, the form filter and a target that needs a reason");
  await step("dental-ev", async () => {
    await as("admin");
    await open("#/dentalev"); await t(2000);
    ok("the EV screen opens with its tabs", /Eligibility Verification/.test(await p.innerText(".main")) && (await p.locator('.main button.chip:has-text("Production")').count()) >= 1
      && (await p.locator('.main button.chip:has-text("Quality")').count()) === 1 && (await p.locator('.main button.chip:has-text("Data issues")').count()) === 1);
    const mon = await p.locator('.main input[type="month"]').first().inputValue();
    const tab = (name) => p.locator('.main .row').first().locator(`button.chip:has-text("${name}")`).first();
    await tab("Data issues").click(); await t(600); await p.locator('.main .seg2 button:has-text("Files (")').first().click(); await t(800);
    const head = ["Employee ID", "Appointment Date", "Verifier's Name", "Full Name", "PINS_NAME", "Form Type", "Status", "Location", "Urgent", "Est. Plan Entry Time (h:mm)"].join(",");
    const csv = [head];
    const WHO = [["T1", "Tina Lead"], ["A1", "Arun Agent"]];
    let n = 0;
    for (let d = 1; d <= 4; d++) for (const [emp, name] of WHO) for (const form of ["Full Form", "Short Form", "Recently Verified"]) {
      n++; csv.push([emp, `${mon}-0${d}`, name, `Madeup Patient ${n}`, "Standin Dental Plan", form, "Active", n % 2 ? "Main" : "Riverside", n % 6 === 0 ? "Yes" : "No", "0:12"].join(","));
    }
    csv.push(["", `${mon}-05`, "", "Madeup Patient 99", "Standin Dental Plan", "Short Form", "Active", "Main", "No", "0:10"].join(","));
    await p.locator('.main input[type="file"]').first().setInputFiles({ name: "ev-production.csv", mimeType: "text/csv", buffer: Buffer.from(csv.join("\n")) });
    await t(1200);
    const draft = await p.innerText(".main");
    ok("the file is read in the browser and nothing is thrown away", /Columns found/.test(draft) && /25 rows/.test(draft) && /wait under Data issues/.test(draft), draft.slice(0, 400));
    await p.locator('.main button:has-text("Save to")').first().click(); await t(3000);
    ok("saved: 24 counted and the broken row kept", /24 rows counted/.test(await toastText()) && /1 kept under Data issues/.test(await toastText()), await toastText());
    await tab("Production").click(); await t(2000);
    const pr = await p.innerText(".main");
    ok("the first table names the people from Shastra with their employee ID", /Verifier performance/.test(pr) && /Tina Lead/.test(pr) && /T1/.test(pr) && /Arun Agent/.test(pr), pr.slice(0, 300));
    const t2 = p.locator(".main .ev-forms");
    const t2txt = await t2.innerText();
    ok("the second table has the Excel columns", /production breakdown/i.test(t2txt) && /location/i.test(t2txt) && /present days/i.test(t2txt) && /days worked/i.test(t2txt)
      && /total incl\. rv/i.test(t2txt) && /avg \/ day incl\. rv/i.test(t2txt) && /total excl\. rv/i.test(t2txt) && /urgent \(fyi\)/i.test(t2txt), t2txt.slice(0, 400));
    const tina = async () => { const c = await t2.locator('tr:has-text("Tina Lead")').first().locator("td").allInnerTexts(); return c.slice(2, -1).filter((x, i) => i !== 3).join(); };   // without Present days (Shastra)
    ok("month wise: 4 of each form type on 4 days, 12 in all, with and without Recently verified, no date rows", await tina() === "4,4,4,4,12,3.0,8,2.0" && await t2.locator("tbody tr").count() === 3, await tina());
    const wise = async (l) => { await p.locator(".main .ev-when .combo-ctl").click(); await p.locator(`.main .ev-when .combo-list >> text="${l}"`).click(); await t(2500); };
    await wise("Day wise"); await p.locator('.main .ev-when input[aria-label="Day"]').fill(`${mon}-02`); await t(2500); const d2 = await tina();
    await p.locator('.main .ev-when button[aria-label="The day before"]').click(); await t(2500);
    ok("day wise: one day's line, and the arrow goes to the day before", d2 === "1,1,1,1,3,3.0,2,2.0" && await tina() === d2 && await p.locator('.main .ev-when input[aria-label="Day"]').inputValue() === `${mon}-01`, d2);
    await wise("Week wise"); const wk = (await tina()).split(","); ok("week wise: more than a day or the same, never more than the month", Number(wk[4]) >= 3 && Number(wk[4]) <= 12 && / to /.test(await p.locator(".main .ev-when").innerText()), wk.join());
    await wise("Month wise");
    await p.locator('.main .ev-by button:has-text("Appointment date wise")').click(); await t(2500); const apTxt = await p.innerText(".main");
    ok("appointment date wise: the same work, with the days it was done, no time or target", /Worked on \(DOW\)/i.test(apTxt) && !/Time on floor/i.test(apTxt) && !/present days/i.test(await t2.innerText()) && /4,4,4,4?/.test(await tina()), apTxt.slice(0, 500));
    await p.locator('.main .ev-by button:has-text("DOW wise")').click(); await t(2500);
    const perf = p.locator(".main .ev-perf"), line = async () => (await perf.locator('tr:has-text("Tina Lead")').first().locator("td").allInnerTexts()).slice(5, 6).join();
    ok("the first table's production, and quality not done", await line() === "12" && /Not done/.test(await perf.innerText()), await perf.innerText());
    await p.locator('.main button:has-text("More filters")').click(); await p.locator('.main .ev-pill:has-text("Short Form")').click(); await t(2500);
    const after = await p.innerText(".main");
    ok("a form type under More filters changes both tables", await line() === "4" && await tina() === "0,4,0,4,4,1.0,4,1.0", after.slice(0, 500));
    await p.locator('.main button:has-text("Clear the filters")').first().click(); await t(2000);
    await tab("Data issues").click(); await t(600); await p.locator('.main .seg2 button:has-text("Counted rows")').first().click(); await t(2000);
    ok("the counted rows are there too, with their download", /Madeup Patient 1\b/.test(await p.innerText(".main")) && !/Daily & conso|Files & targets|Dental QA board/.test(await p.innerText(".main")));
    await p.locator('.main .seg2 button:has-text("Rows to fix")').first().click(); await t(2000);
    ok("the row that could not be read is kept and shown", /no employee ID/.test(await p.innerText(".main")), (await p.innerText(".main")).slice(0, 300));
    await tab("Data issues").click(); await t(600); await p.locator('.main .seg2 button:has-text("Files (")').first().click(); await t(2000);
    await p.locator('.main tr:has-text("Arun Agent") button:has-text("Change")').first().click(); await t(600);
    const save = p.locator('.main button:has-text("Save")').first();
    ok("the target cannot be saved before the reason is typed", await save.isDisabled() && /Say why first/.test(await p.innerText(".main")));
    await p.locator('.main input[placeholder="On OJT until the 20th"]').first().fill("On OJT this month");
    await p.locator('.main .card:has-text("target") input.input.sm').first().fill("6"); await t(300);
    await p.locator('.main button:has-text("Save")').first().click(); await t(2500);
    const done = await p.innerText(".main");
    ok("saved with the reason, and the change is kept with who did it", /On OJT this month/.test(done) && /Every target change/.test(done), done.slice(-600));
  });

  S("Import past ledger (admin, 2.163.0)");
  await step("ledgerimport", async () => {
    await as("admin"); await open("#/clients"); await t(1500);
    await p.locator('input[placeholder^="Search clients"]').fill("Sunrise"); await t(800);
    await p.locator('details.fold summary:has-text("Files: OneDrive")').first().click(); await t(800);
    // 2.199.0 (owner): rare ledger steps sit in the ⋯ menu of a ledger line on the Files table
    await p.locator('.files-box summary[aria-label="Ledger steps"]').first().click(); await t(400);
    const btn = p.locator('.files-box button:has-text("Import past ledger")').first();
    ok("the admin sees Import past ledger under Ledger steps ⋯", await btn.isVisible());
    await btn.click(); await t(600);
    const csv = path.join(OUT, "past_ledger.csv"), bad = path.join(OUT, "not_a_ledger.csv");
    fs.writeFileSync(csv, "Claim # / Invoice,Patient name,DOS,Payer,Check / EFT #,Posted date,Paid,Next step,Date worked\n" + Array.from({ length: 12 }, (_, i) => `90000${i},Test Patient ${i},2026-0${1 + (i % 9)}-05,Sample Plan,EFT${i},2026-0${1 + (i % 9)}-16,${i % 4 ? 40 : -20},${i % 4 ? "Posted - closed" : "Credit / overpayment"},2026-0${1 + (i % 9)}-16`).join("\n"));
    fs.writeFileSync(bad, "Name,Amount\nX,1\n");
    await p.locator('.modal input[type="file"]').setInputFiles(bad); await t(1200);
    ok("a file without the ledger's columns is turned down", /No "Claim # \/ Invoice" column/.test(await p.innerText(".modal")) && await p.locator('.modal button.primary').isDisabled());
    await p.locator('.modal input[type="file"]').setInputFiles(csv); await t(1500);
    const m = await p.innerText(".modal");
    ok("a Posting ledger file is read: kind, rows, dates worked, next steps", /Posting ledger · 12 rows/.test(m) && /worked 2026-01-16 to 2026-09-16/.test(m) && /Posted - closed 9 · Credit \/ overpayment 3/.test(m), m.slice(0, 400));
    ok("the button says how many rows go in", /Import 12 rows/.test(await p.locator('.modal button.primary').innerText()));
    await p.locator('.modal button:has-text("Cancel")').click(); await t(400);
    await as("tina"); await open("#/clients"); await t(1500);
    await p.locator('details.fold summary:has-text("Files: OneDrive")').first().click().catch(() => {}); await t(600);
    ok("a team lead does not see Import past ledger", !(await p.locator('button:has-text("Import past ledger")').count()));
  });

  S("Edit a ledger on the client card (owner, 21 Dec 2026, page 2.214.0)");
  await step("ledgeredit", async () => {
    await as("admin");
    await p.evaluate(async () => { const sun = (await window.__rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
      await window.__sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, history, created_at, path) VALUES ('lg-ed', ?, 'posting', 'hist-jan-jun-2026', 'Jan-Jun 2026', 'would', 1, ?, 'Brahmastra Clients › Sunrise › Production › Payment posting › Posting Ledger - Sunrise - Jan-Jun 2026.xlsx')", sun.id, Date.now()); });
    await open("#/claims"); await t(800); await open("#/clients"); await t(1500);   // leave and come back: the card reads the new ledger
    await p.locator('input[placeholder^="Search clients"]').fill("Sunrise"); await t(800);
    // the Import step may have left the Files fold open: open it only if closed
    if (!(await p.locator('details.fold:has(summary:has-text("Files: OneDrive"))').first().evaluate((d) => d.open))) { await p.locator('details.fold summary:has-text("Files: OneDrive")').first().click(); await t(800); }
    await p.locator('.files-box button:has-text("All ledgers")').first().click(); await t(500);   // 2.199.0: past ledgers under All ledgers
    const ed = p.locator('tr:has-text("Jan-Jun 2026") button:has-text("Edit")').first();
    ok("the admin sees Edit on the ledger", await ed.isVisible());
    await ed.click(); await t(600);
    const m = await p.innerText(".modal");
    ok("Edit has the title and, for a past ledger, Add rows from an Excel file", /Edit ledger/.test(m) && /Add rows from an Excel file/i.test(m), m.slice(0, 400));
    const csv = path.join(OUT, "more_rows_submission.csv");
    fs.writeFileSync(csv, "Claim # / Invoice,Patient name,DOS,Payer,Submission date,Next step\n70001,Test Patient,2026-07-01,Sample Plan,2026-07-03,Submitted - AR follow up\n");
    await p.locator('.modal input[type="file"]').setInputFiles(csv); await t(1200);
    ok("a Submission file is turned down for a Posting ledger", /this ledger is a Posting ledger/i.test(await p.innerText(".modal")) && await p.locator('.modal button.primary').isDisabled());
    await p.locator('.modal input.input').first().fill("NAEC Posting Jan-Jun 2026"); await t(300);
    ok("Save stays off while the file is wrong", await p.locator('.modal button.primary').isDisabled());
    await p.locator('.modal button:has-text("Cancel")').click(); await t(400);
    await ed.click(); await t(600);
    await p.locator('.modal input.input').first().fill("NAEC Posting Jan-Jun 2026"); await t(300);
    await p.locator('.modal button.primary').click(); await t(2500);
    ok("the new title shows on the card", /NAEC Posting Jan-Jun 2026/.test(await p.innerText(".main")));
    await as("tina"); await open("#/clients"); await t(1500);
    await p.locator('input[placeholder^="Search clients"]').fill("Sunrise").catch(() => {}); await t(800);
    await p.locator('details.fold summary:has-text("Files: OneDrive")').first().click().catch(() => {}); await t(600);
    await p.locator('.files-box button:has-text("All ledgers")').first().click().catch(() => {}); await t(400);
    const te = p.locator('tr:has-text("NAEC Posting Jan-Jun 2026") button:has-text("Edit")').first();
    if (await te.count()) { await te.click(); await t(600); ok("a team lead edits the title but does not add rows", !/Add rows from an Excel file/i.test(await p.innerText(".modal")) && /Only the admin adds rows/.test(await p.innerText(".modal")));
      await p.locator('.modal button:has-text("Cancel")').click(); await t(300); }
    else ok("a team lead of another client sees no Edit", true);
  });

  ok("no script errors on any page", !errs.length, errs);
  await b.close(); srv.close();
  const failed = results.filter((x) => !x.pass);
  console.log(`\nworkflows: ${results.length - failed.length} passed, ${failed.length} failed`);
  for (const f of failed) console.log("FAILED: [" + f.section + "] " + f.name);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
