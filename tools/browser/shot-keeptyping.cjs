/* Pictures + checks of two things (owner, 30 Dec 2026; run by hand): typing on a claim comes back after a power cut, and "Show the ledger and
   production files to the team?" on Edit profile, with what a submitter then sees. Made-up people and claims only. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots", SUN = "Sunrise Eye Care";
const P = (emp_id, name, position, department, reports_to) => ({ emp_id, name, position, function: "Operations", department, also_in_departments: "", status: "Working", project: SUN, also_on_projects: "", reports_to, shift: "", location: "Pune", doj: "2026-01-05", email: name.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com" });
const FEED = [P("M1", "Joseph Manager", "Manager", "AR", ""), P("S1", "Quin Submit", "Team Lead", "Submission", "Joseph Manager"), P("S2", "Sia Submitter", "Agent", "Submission", "Quin Submit"), P("A1", "Arun Lead", "Team Lead", "AR", "Joseph Manager"), P("A2", "Asha Biller", "Agent", "AR", "Arun Lead")];
const iso = (d) => new Date(d + 5.5 * 3600000).toISOString().slice(0, 10);
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = 8788; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage(); await routeCdn(p);
  await p.route(/supabase\.co/, (r) => { const u = r.request().url(); return r.fulfill({ contentType: "application/json", body: JSON.stringify(u.includes("holidays") ? { ok: true, holidays: [] } : { ok: true, rows: u.includes("brahmastra_roster") ? FEED : [] }) }); });
  await p.route(/script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: "{}" }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.setDefaultTimeout(8000);
  const t = (ms) => p.waitForTimeout(ms); let bad = 0;
  const ok = (n, c, x) => { console.log((c ? "PASS " : "FAIL ") + n + (c || x === undefined ? "" : " -> " + String(x).slice(0, 500))); if (!c) bad++; };
  const shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png") }), main = () => p.innerText(".main");
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const T = iso(Date.now()), Y = iso(Date.now() - 86400000);
  const { tok, sun, hid } = await p.evaluate(async ({ FEED, T, Y }) => {
    const rpc = window.__rpc, sha = window.__sha, sql = window.__sql; await rpc("roster.syncShastra");
    const tok = {}, us = (await rpc("users.list")).users, U = (n) => us.find((u) => u.name === n).id;
    for (const f of FEED) { await rpc("auth.firstPassword", { user_id: U(f.name), passHash: await sha("pw") }); tok[f.emp_id] = (await rpc("auth.login", { email: f.email, passHash: await sha("pw") })).token; }
    const c = (await rpc("clients.list")).clients.find((x) => /Sunrise/.test(x.name));
    await rpc("clients.saveResponsibility", { client_id: c.id, dept: "submission", mode: "person", lead: U("Quin Submit") }); await rpc("clients.saveDeskTeam", { client_id: c.id, dept: "submission", team: [U("Sia Submitter")] });
    await sql("UPDATE clients SET scope_json = ?, targets_json = ?, ar_mode = 'person', ar_lead = ? WHERE id = ?", JSON.stringify(["ar", "submission"]), JSON.stringify({ ar: 40 }), U("Arun Lead"), c.id);
    await sql("DELETE FROM ledgers WHERE client_id = ? AND kind = 'submission'", c.id);
    await sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, web_url, path, created_at) VALUES ('lgs', ?, 'submission', ?, 'Submission', 'live', 'https://od.example/x', 'Brahmastra Clients/x', ?)", c.id, T.slice(0, 7), Date.now());
    const NM = ["Alex Sample", "Blair Example", "Casey Demo"], row = (id, no, next, day) => sql("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_no, emp_id, emp_name, next_step, status, first_at, updated_at, work_day, category) VALUES ('lgs',?,?,?,?,'S2','Sia Submitter',?,?,?,?,?,'Regular submission')", id, no,
      JSON.stringify({ "Claim # / Invoice": "TST-" + no, "Patient name": NM[no % 3], DOS: Y, Payer: "Blue Test Plan", Billed: 120, Status: next ? "Submitted" : "", Comment: next ? "Sent on the portal" : "" }), "TST-" + no, next, next ? "recorded" : "todo", Date.now(), Date.now(), day);
    for (let q = 0; q < 4; q++) await row("o" + q, 7000 + q, "Submitted - AR follow up", Y); for (let q = 0; q < 2; q++) await row("t" + q, 8000 + q, "Submitted - AR follow up", T); for (let q = 0; q < 4; q++) await row("p" + q, 9100 + q, "", "");
    const cl = (await sql("SELECT id FROM claims WHERE client_id = ? LIMIT 1", c.id)), cid = (cl.results || cl)[0].id;
    await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, due_at, assigned_to) VALUES ('hk1', ?, ?, 'submission', 'assigned', ?, ?, ?)", cid, c.id, Date.now(), Date.now() + 86400000, U("Sia Submitter"));
    await window.__flush(); return { tok, sun: c.id, hid: "hk1" };
  }, { FEED, T, Y });
  const as = async (k, hash) => { await p.evaluate((x) => { window.__setToken(x); sessionStorage.setItem("brahmastra2:token", x); }, tok[k]); await p.reload(); await t(3000); await p.evaluate((h) => { location.hash = h; }, hash); await t(3000); await p.addStyleTag({ content: ".help-bot,.banner{display:none!important}" });
    const g = p.locator('.overlay button:has-text("Start my day")').first(); if (await g.count()) { await g.click(); await t(600); await p.evaluate((h) => { location.hash = h; }, hash); await t(2500); } };
  const H = "#/handoffs?board=ledger&client_id=" + sun, TXT = "Sent on the payer portal. Batch no. DEMO-48213, portal shows received.", m = p.locator(".overlay .modal").first();
  const row = () => p.locator('table.t tbody tr:has-text("TST-9102")').first(), open = async () => { await row().locator('button:has-text("Update status")').click(); await t(700); }, keys = () => p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("brahmastra2:typing:")).length);
  const box = m.locator('textarea[aria-label="Comment"]'), fill = async () => { await m.locator('input[aria-label="Submitted"]').check(); await m.locator('select[aria-label="Mode"]').selectOption("Portal"); await box.fill(TXT); await t(300); };
  await as("S2", H); await open();
  ok("a fresh claim: nothing restored, nothing kept", !/Restored|Typing kept/.test(await m.innerText()) && !(await keys()));
  await fill(); ok("says it is kept", /Typing kept on this computer/.test(await m.innerText()));
  // page 2.346.0: locked in the browser; typing an older page kept open is locked at the next sign-in
  const raw = () => p.evaluate(() => JSON.stringify(Object.entries(localStorage))); ok("nobody can read it in the browser's storage", !(await raw()).includes("DEMO-48213") && /typing:[^"]*","\{\\"at\\":\d+,\\"c\\":/.test(await raw()), (await raw()).slice(0, 400));
  await p.evaluate((txt) => { const k = Object.keys(localStorage).find((x) => x.startsWith("brahmastra2:typing:")); localStorage.setItem(k, JSON.stringify({ at: Date.now(), v: { step: "submitted", mode: "Portal", cm: txt } })); }, TXT);
  await as("S2", H); ok("after the power cut the claim is marked", /Not finished/.test(await row().innerText()), await row().innerText()); await shot("1-not-finished");
  await open(); ok("the typing is back", /Restored what you were typing/.test(await m.innerText()) && (await box.inputValue()) === TXT && (await m.locator('input[aria-label="Submitted"]').isChecked()) && (await m.locator('select[aria-label="Mode"]').inputValue()) === "Portal"); await shot("2-restored");
  ok("an older page's open typing is locked now", !(await raw()).includes("DEMO-48213"));
  await as("S1", H); ok("another person on the same computer sees none of it", !/Not finished/.test(await main()));
  await as("S2", H); await open(); await m.locator('button:has-text("Start again")').click(); await t(300); ok("Start again clears it", !/Restored/.test(await m.innerText()) && (await box.inputValue()) === "" && !(await keys()));
  await fill(); await m.locator('button:text-is("Cancel")').click(); await t(500); const conf = p.locator('.overlay button:has-text("Discard")').first(); if (await conf.count()) await conf.click(); await t(400);
  ok("Cancel clears it", !(await keys()) && !/Not finished/.test(await main()));
  await open(); await fill(); await m.locator('button:text-is("Save")').click(); await t(2500); ok("Save clears it", !(await keys()) && !(await p.locator(".overlay .modal").count()), await keys());
  // the Completed box of a claim AR sent, with the batch ID
  await as("S2", "#/handoffs?client_id=" + sun); const hr = () => p.locator("table.desk-t tbody tr").first(), comp = async () => { await hr().locator('button:has-text("Complete")').first().click(); await t(700); }, ref = m.locator(".field:has-text('Batch or claim ID') input");
  await comp(); await ref.fill("DEMO-BATCH-7"); await m.locator("textarea").fill("Resent with the corrected code"); await t(300); await shot("3-completed-box");
  await as("S2", "#/handoffs?client_id=" + sun); ok("AR claims: marked too", /Not finished/.test(await hr().innerText()), await hr().innerText()); await comp();
  ok("the batch ID and comment are back", (await ref.inputValue()) === "DEMO-BATCH-7" && (await m.locator("textarea").inputValue()) === "Resent with the corrected code" && /Files are not kept/.test(await m.innerText())); await shot("4-completed-restored");
  await as("S2", "#/handoffs?client_id=" + sun); ok("still there after a second cut", (await keys()) === 1, hid);
  await p.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.startsWith("brahmastra2:typing:")), v = JSON.parse(localStorage.getItem(k)); v.at -= 4 * 86400000; localStorage.setItem(k, JSON.stringify(v)); }); await as("S2", H); ok("gone after 3 days", !(await keys()));
  // page 2.346.0: a page printed, and what an embedded page (Third Eye, Drishti) prints or saves, is in the Audit trail
  await p.route("**/frame-test.html", (r) => r.fulfill({ contentType: "text/html", body: "<body><button id=b>x</button></body>" }));
  await p.evaluate(() => { const f = document.createElement("iframe"); f.id = "ft"; f.src = "/frame-test.html"; document.body.appendChild(f); }); await t(2500);
  await p.evaluate(async () => { const w = document.getElementById("ft").contentWindow, d = w.document, a = d.createElement("a"); a.href = w.URL.createObjectURL(new w.Blob(["x"])); a.download = "Made-up score.xlsx"; a.click(); w.saved = 1; const c = d.createElement("a"); c.href = a.href; c.download = "Made-up two.pdf"; c.dispatchEvent(new w.MouseEvent("click")); window.dispatchEvent(new Event("beforeprint")); });
  await t(1500); const lines = await p.evaluate(async () => { const r = await window.__sql("SELECT action, detail FROM audit_log WHERE action LIKE 'export.%' ORDER BY rowid"); return (r.results || r).map((x) => x.action + "|" + x.detail); });
  ok("the embedded page's files and a print are in the Audit trail, once each", lines.filter((x) => /Made-up score\.xlsx/.test(x)).length === 1 && lines.filter((x) => /Made-up two\.pdf/.test(x)).length === 1 && lines.filter((x) => /^export\.print\|.*Brahmastra/.test(x)).length === 1, JSON.stringify(lines));
  // the question on Edit profile
  await as("S2", H); ok("not answered: every row and the Excel", /Everyone's rows/.test(await main()) && /Open ledger in OneDrive/.test(await main()));
  await as("M1", "#/clients?client_id=" + sun); await p.locator('button:has-text("Edit profile")').first().click(); await t(1200);
  ok("Edit profile asks it, scope by scope, nothing picked", (await m.locator(".files-show-row").count()) >= 2 && !(await m.locator(".files-show-row input:checked").count()));
  await m.locator('#need-see-submission label:has-text("No, hide")').click(); await m.locator(".files-show-box").scrollIntoViewIfNeeded(); await t(300); await shot("5-edit-profile");
  await m.locator('button:has-text("Save profile")').first().click(); await t(2500);
  const kept = await p.evaluate(async (id) => (await window.__rpc("clients.list")).clients.find((c) => c.id === id).files_show, sun); ok("saved", kept.submission === "no", JSON.stringify(kept) + (await p.locator(".alert.err").allInnerTexts()).join());
  await as("S2", H); let tx = await main(); ok("No: pending and done today only, no Excel", /Done today/.test(tx) && !/Everyone's rows|(?<!🔒 )Open ledger in OneDrive|Copy path/u.test(tx), tx.slice(0, 600)); await shot("6-no-submitter");
  await as("S2", "#/history"); tx = await main(); ok("My work: a count a day", /my production by date/i.test(tx) && !/TST-/.test(tx), tx.slice(0, 500)); await shot("7-my-work");
  await as("S2", "#/files"); ok("Files: none", /No clients yet/.test(await main()));
  await as("S1", H); ok("the team lead still sees every row and the Excel", /TST-7000/.test(await main()) && /Open ledger in OneDrive/.test(await main()));
  console.log("errors:", errs.slice(0, 5)); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})().catch((e) => { console.log("FAIL stopped: " + e.message.split("\n").slice(0, 6).join(" | ")); process.exit(1); });
