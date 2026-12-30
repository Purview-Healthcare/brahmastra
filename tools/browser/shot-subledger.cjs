/* Pictures + checks of "Upload inventory and assign" on the Submission desk (owner, 22 and 29 Dec 2026, NAEC; run by hand).
   Made-up people and patients only. OneDrive is a fake (the same as tests/suite201). Patient names are made up. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const XLSX = require("../node_modules/xlsx");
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
  P({ emp_id: "PHC303", name: "Mona Submitter", department: "Submission", project: SUN, reports_to: "Quin Submit", email: "mona@purview-healthcare.com" })];
// the inventory as the client sends it (made up)
const PAYERS = [["EYEMED", "EYEMED MANUAL PLAN", "Vision"], ["AETNA", "AETNA MEDICARE", "Medical"], ["DAVIS VISION", "DAVIS VISION", "Vision"], ["VSP", "VSP CHOICE", "Vision"], ["UNITED HEALTHCARE", "UHC COMMUNITY PLAN", "Medical"]];
const INV = [["UID", "Claim No", "Order No", "Service Date", "Service Provider", "Office", "Auth Number", "Patient Name", "Patient DOB", "Insured ID", "Carrier", "Plan", "InsReceivable", "PatReceivable", "Paid Amount", "Notes", "Location", "Type"]];
for (let i = 1; i <= 24; i++) { const [c, pl, ty] = PAYERS[i % 5]; INV.push([(47100000 + i) + "-" + c + "-DOWNTOWN", String(47100000 + i), String(66100000 + i), "12/" + String(1 + (i % 12)).padStart(2, "0") + "/2026", "Dr Test", "Downtown", "", "Testpatient Inv" + i, "01/01/1980", "X" + i, c, pl, 90 + i * 7, 0, 0, "", "Downtown", ty]); }
INV.push(["47100001-AETNA-DOWNTOWN", "47100001", "66100001", "12/02/2026", "Dr Test", "Downtown", "", "Testpatient Inv1", "01/01/1980", "X1", "AETNA", "AETNA MEDICARE", 97, 0, 0, "", "Downtown", "Medical"]);
const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(INV), "Sheet1");
const FILE = "/tmp/Sunrise Inventory 12.22.2026.xlsx"; XLSX.writeFile(wb, FILE);
// the team's Master Conso (made up): UID, status, comment and type; some claims of the file are not in it
const MH = ["UID", "Claim No", "Trim", "Order No", "Service Date", "Patient Name", "Insurance", "InsReceivable", "Location", "Type", "Old Status", "Allocation Date", "Allocation", "DOW", "Worked by", "Inventory Status", "Comment", "Category"];
const MR = (n, pay, ty, st, day, by, cm) => [`${n}-${pay}-DOWNTOWN`, String(n), "", "", "12/02/2026", "Testpatient Conso", pay, 100, "Downtown", ty, "Inflow", day, by, day, by, st, cm, ""];
const CONSO = [MH, MR(47100008, "VSP", "Vision", "EV Assistance", "12/14/2026", "Mona", "Plan not active on the portal, EV to check"), MR(47100011, "AETNA", "Medical", "Client Responsibility", "12/15/2026", "Ravi", "Need the referral from the office"), MR(47100012, "DAVIS VISION", "Vision", "Not Submitted", "12/11/2026", "Sia", "Portal was down"), MR(47100012, "DAVIS VISION", "Vision", "Pending", "12/16/2026", "Sia", "Member ID does not match")];
for (let i = 0; i < 5; i++) for (const [c, , ty] of PAYERS) CONSO.push(MR(47200000 + i * 10 + PAYERS.findIndex((x) => x[0] === c), c, ty, "Submitted", "12/01/2026", "Mona", "Sent on the portal"));
const wm = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wm, XLSX.utils.aoa_to_sheet(CONSO), "Sheet1"); const CFILE = "/tmp/Sunrise Master Conso.xlsx"; XLSX.writeFile(wm, CFILE);
(async () => {
  const PORT = 8776; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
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
  const ok = (n, c) => { console.log((c ? "PASS " : "FAIL ") + n); if (!c) bad++; };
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
    await sql("UPDATE clients SET submission_backup = ? WHERE id = ?", U("Ravi Submitter"), sun.id);
    await sql("UPDATE clients SET code = 'NAEC' WHERE id = ?", sun.id);
    const loc = await rpc("clients.list"); await window.__flush(); return { ...out, sun: sun.id };
  }, FEED);
  await p.evaluate(async (tk) => { await window.__flush(); window.__setToken(tk); }, tok.quin); await p.reload(); await t(3500);
  await p.evaluate(() => { document.documentElement.setAttribute("data-theme", "gold"); location.hash = "#/handoffs"; }); await t(3000);
  const btn = p.locator('button:has-text("Upload inventory and assign")');
  ok("no client picked: no inventory button", await btn.count() === 0);
  await p.screenshot({ path: path.join(OUT, "0-desk-no-client.png"), clip: { x: 0, y: 0, width: 1440, height: 330 } });
  await p.evaluate((id) => { location.hash = "#/clients"; setTimeout(() => { location.hash = "#/handoffs?client_id=" + id; }, 300); }, tok.sun); await t(3500);
  ok("NAEC picked: the button shows", await btn.count() === 1);
  await p.screenshot({ path: path.join(OUT, "1-desk-button.png"), clip: { x: 0, y: 0, width: 1440, height: 330 } });
  await btn.click(); await t(2500);
  const modal = p.locator(".modal").last();
  ok("the box is fixed to the client", (await modal.innerText()).includes(SUN) && await modal.locator(".combo-ctl").count() === 0);
  // where some claims stand before the upload: with AR, with the client, rejected, submitted (made up)
  await p.evaluate(async ([sun]) => { const q = window.__sql, now = Date.now();
    const ar = (n, payer, bucket, note) => q("INSERT INTO claims (id, client_id, match_key, claim_no, patient, payer, dos, billed, balance, state, last_bucket, last_note, last_worked_on, created_at, updated_at) VALUES (?,?,?,?,?,?,'2026-12-05',100,100,'open',?,?,'2026-12-18',1,1)", "arx" + n, sun, "claim:" + n, String(n), "Testpatient Inv", payer, bucket, note);
    await ar(47100005, "EYEMED", "Payer", "Called EyeMed, claim not on file. Asked AR to check the member ID."); await ar(47100010, "EYEMED", "Payer", "Waiting for the EOB from the portal."); await ar(47100001, "AETNA", "Client", "Client to send the referral.");
    await q("INSERT INTO ledgers (id, client_id, kind, month, title, drive_id, item_id, name, path, web_url, mode, history, created_at, created_by_name) VALUES ('past1', ?, 'submission', '2026-01~x', 'Jan-Dec 2026', 'd1', '', 'past.xlsx', '', 'https://od.example/past', 'would', 1, ?, 'x')", sun, now);
    const old = (i, n, payer, next, why, c) => q("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_no, next_step, status, result, work_day, emp_id, emp_name, first_at, updated_at) VALUES ('past1',?,?,?,?,?,'kept','Kept','2026-12-10','PHC303','Mona Submitter',?,?)", "P" + i, i, JSON.stringify({ Payer: payer, Reason: why, Comment: c }), String(n), next, now, now);
    await old(1, 47100002, "DAVIS VISION", "Rejected - fix and resubmit", "Subscriber / member ID invalid", "Portal rejected it, member ID not found"); await old(2, 47100007, "DAVIS VISION", "On hold", "Authorization missing", "No auth on file"); await old(3, 47100003, "VSP", "Submitted - AR follow up", "", "Sent on the VSP portal"); await old(4, 47100006, "AETNA", "Need client assistance", "Need signature or documents", "Asked the office for the signed form"); await window.__flush(); }, [tok.sun]);
  await modal.screenshot({ path: path.join(OUT, "2-box-open.png") });
  await modal.locator('[aria-label="Master Conso file"]').setInputFiles(CFILE); await t(3000);
  ok("the Master Conso is read", /Master Conso: Sunrise Master Conso\.xlsx · 28 claims/.test(await modal.innerText()));
  ok("its rows are in Conso Dec 2026 (page 2.301.0)", /Conso Dec 2026[^\n]*: 29 rows added/.test(await modal.innerText()));
  await modal.screenshot({ path: path.join(OUT, "2b-master-conso.png") });
  await modal.locator('[aria-label="Submission inventory file"]').setInputFiles(FILE); await t(4000);
  const card = (l) => modal.locator(".claim-card", { hasText: l }), n = async (l) => Number((await card(l).locator(".cc-n").innerText()));
  ok("cards by status", await n("All claims") === 24 && await n("Pending with AR") === 2 && await n("Pending with client") === 3 && await n("Unable to submit") === 3 && await n("With EV or Posting") === 1 && await n("Submitted already") === 1 && await n("Fresh claims") === 14);
  ok("Medical or Vision on every claim", await modal.locator('[aria-label="Claim type"] option[value="none"]').count() === 0 && await modal.locator("tbody .badge.blue").count() > 5);
  ok("nothing given by itself", /Put 14 claims in the ledger/.test(await modal.innerText()));
  await modal.screenshot({ path: path.join(OUT, "3-old-status.png") });
  await modal.locator('[aria-label="Claim type"]').selectOption("Medical"); await t(300); await modal.screenshot({ path: path.join(OUT, "3b-medical.png") }); await modal.locator('[aria-label="Claim type"]').selectOption("");
  const pickAll = modal.locator('[aria-label="Pick every claim shown"]'), give = async (who) => { await modal.locator('[aria-label="Give to"]').selectOption(typeof who === "string" ? who : { label: await modal.locator('[aria-label="Give to"] option').filter({ hasText: who }).first().innerText() }); await modal.locator('button.primary:has-text("Give")').click(); await t(400); };
  // DOW: the day it was last worked, a column and a filter
  ok("DOW column", (await modal.locator("thead").innerText()).toUpperCase().includes("DOW") && await modal.locator("tbody td.nowrap", { hasText: "Dec 10, 2026" }).count() > 0);
  await modal.locator('[aria-label="Group by"]').selectOption("dow"); await t(300); await modal.screenshot({ path: path.join(OUT, "14-dow.png") });
  await modal.locator('[aria-label="DOW filter"]').selectOption("custom"); await modal.locator('[aria-label="DOW from"]').fill("2026-12-10"); await modal.locator('[aria-label="DOW to"]').fill("2026-12-15"); await t(400);
  ok("DOW filter: only the ones worked then", await n("All claims") > 0 && await n("All claims") < 10); await modal.screenshot({ path: path.join(OUT, "14b-dow-filter.png") });
  await modal.locator('[aria-label="DOW filter"]').selectOption(""); await modal.locator('[aria-label="Group by"]').selectOption("payer"); await t(300);
  // many statuses at once: by the Status filter and by the cards, then one press picks them all
  await modal.locator('[aria-label="Status filter"]').click(); const st = modal.locator('[aria-label="Statuses to show"]');
  await st.locator('label:has-text("Pending with AR") input').check(); await st.locator('label:has-text("Fresh claims") input').check(); await t(300);
  await modal.screenshot({ path: path.join(OUT, "4a-status-filter.png") }); await st.locator('button:has-text("Done")').click();
  ok("two statuses at once", await modal.locator('button:has-text("Pick all 16 shown")').count() === 1 && await modal.locator(".claim-card.on").count() === 2);
  await card("Unable to submit").click(); await modal.locator('button:has-text("Pick all 19 shown")').click(); await t(200);
  ok("all of them are picked", /19 picked/.test(await modal.innerText())); await modal.screenshot({ path: path.join(OUT, "4b-many-picked.png") });
  await card("All claims").click(); ok("All claims clears the statuses and the ticks", await modal.locator(".claim-card.on").count() === 1 && /0 picked/.test(await modal.innerText()));
  await card("Unable to submit").click(); await pickAll.click(); await t(200); await modal.screenshot({ path: path.join(OUT, "4-pick-by-status.png") });
  await give(/Mona/);
  await card("Unable to submit").click(); await card("Fresh claims").click(); await modal.locator('[aria-label="Payer"]').selectOption("VSP"); await t(200); await pickAll.click(); await give(/Sia/);
  await modal.locator('[aria-label="Payer"]').selectOption(""); await modal.locator('[aria-label="Group by"]').selectOption("patient"); await modal.locator('[aria-label^="Pick all of Testpatient"]').first().click(); await give(/Ravi/);
  await modal.locator('[aria-label="Group by"]').selectOption("payer"); await modal.locator('[aria-label="Pick all of UNITED HEALTHCARE"]').click(); await give("__even");
  await card("All claims").click(); await t(300); await modal.screenshot({ path: path.join(OUT, "5-given.png") });
  const go = modal.locator('.modal-foot button.primary, button.primary:has-text("Assign ")').last(), m = Number((await go.innerText()).match(/\d+/)[0]);
  await go.click(); await t(6000);
  ok("done message", /Claims assigned\. Please start working\./.test(await modal.innerText()));
  await modal.screenshot({ path: path.join(OUT, "6-assigned.png") });
  const nameOf = (id) => (OD.items.get(id) || {}).name || "", book = [...OD.books].filter(([id]) => !/Conso/.test(nameOf(id))).map(([, x]) => x).find((x) => x.kind === "submission" && x.sheets), rows = book ? book.sheets.Ledger.slice(2).filter((r) => r && r.some((v) => v !== "" && v != null)) : [];
  ok("the given and the other fresh ones are in the ledger", rows.length > m && rows.length === 17); console.log("     rows", rows.length, "given", m);
  // two claims AR sent, given to Mona; one was sent before
  await p.evaluate(async ([sun]) => { const q = window.__sql, now = Date.now(), H = 3600000;
    const h = (id, n, st, at, done) => q("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, saag_action, due_at, assigned_to, done_at, done_by_name, note) SELECT ?, id, client_id, 'submission', ?, ?, 'Bea Biller', 'Need to Resubmit', ?, (SELECT id FROM users WHERE name = 'Mona Submitter'), ?, ?, ? FROM claims WHERE client_id = ? AND state = 'open' AND claim_no <> '' AND claim_no NOT LIKE '471%' ORDER BY claim_no LIMIT 1 OFFSET " + n, id, st, at, now + 20 * H, done, done ? "Sia Submitter" : "", done ? "Sent on the portal, no answer yet" : "", sun);
    await h("hz1", 0, "complete", now - 200 * H, now - 150 * H); await h("hz2", 0, "assigned", now - 2 * H, null); await h("hz3", 1, "assigned", now - 2 * H, null); }, [tok.sun]);
  // the submitter: only their own claims first, with the earlier work
  await p.evaluate(async ([sun]) => { await window.__sql("UPDATE ledgers SET last_sync_at = NULL"); const l = (await window.__rpc("ledger.list", { client_id: sun })).ledgers.find((x) => x.kind === "submission" && !x.history); await window.__rpc("ledger.sync", { id: l.id }); await window.__flush(); }, [tok.sun]).catch((e) => console.log("sync: " + e.message)); await t(1500);
  await p.evaluate(async (tk) => { await window.__flush(); window.__setToken(tk); location.hash = "#/handoffs"; }, tok.mona); await p.reload(); await t(3500);
  await p.evaluate((id) => { location.hash = "#/queue"; setTimeout(() => { location.hash = "#/handoffs?board=ledger&client_id=" + id; }, 300); }, tok.sun); await t(4500);
  const mt = await p.innerText(".main"); ok("Pending is picked and holds only their own", await p.locator('[aria-label="My claims"] .chip.on:text-matches("^Pending 3$")').count() === 1 && /47100002/.test(mt) && !/47100003/.test(mt));
  await p.screenshot({ path: path.join(OUT, "7-submitter.png") });
  const tabs = p.locator('[aria-label="Desk board"] button'), names = (await tabs.allInnerTexts()).join("|"); ok("the user's two tabs with counts", /^AR claims \d+\|Regular submissions 3$/.test(names)); console.log("     tabs", names);
  ok("no AR claim in Regular submissions", await p.locator('table.t tbody .badge:text-is("AR submission")').count() === 0);
  ok("Worked before on the claims given again", await p.locator('table.t tbody .badge:has-text("Worked before")').count() === 3 && /DOW Dec 10, 2026/.test(mt));
  await tabs.nth(0).click(); await t(2500); ok("AR claims: the one sent before says so", await p.locator('table.t tbody .badge:has-text("Worked before")').count() === 1); await p.screenshot({ path: path.join(OUT, "15-ar-claims.png"), fullPage: true });
  await tabs.nth(1).click(); await t(2500);
  ok("Claim type is in the sheet", book.sheets.Ledger[1].includes("Claim type") && rows.every((r) => /^(Medical|Vision)$/.test(book.sheets.Ledger.find((x) => x && x[0] === r[0])[book.sheets.Ledger[1].indexOf("Claim type")])));
  await p.locator('button:has-text("History")').first().click(); await t(1500);
  ok("Earlier work shows the old note", /Portal rejected it|No auth on file/.test(await p.locator(".modal").last().innerText()));
  await p.locator(".modal").last().screenshot({ path: path.join(OUT, "8-earlier-work.png") });
  // the submitter sets the status in Brahmastra
  await p.keyboard.press("Escape"); await t(500); await p.locator('button:has-text("Update status")').first().click(); await t(500); const um = p.locator(".modal").last(), sv = um.locator('button:has-text("Save")');
  ok("the claim's details and old notes are there; Save waits for the status and comment", /Davis|DAVIS/.test(await um.innerText()) && /Before: /.test(await um.innerText()) && await sv.isDisabled());
  await um.locator('[aria-label="Need supervisor assistance"]').check(); await um.locator('textarea').fill("Member ID is not on the portal, which one do we use?"); await t(300); await um.screenshot({ path: path.join(OUT, "9-update-supervisor.png") });
  await um.locator('[aria-label="Submitted"]').check(); await um.locator('[aria-label="Mode"]').selectOption("Portal"); await um.locator('textarea').fill("Sent on the portal, confirmation 5512"); await t(300); await um.screenshot({ path: path.join(OUT, "10-update-submitted.png") });
  await um.locator('[aria-label="Not submitted"]').check(); await um.locator('[aria-label="Reason"]').selectOption("Authorization missing"); await um.locator('textarea').fill("No authorization on file, asked the office"); await t(300); await um.screenshot({ path: path.join(OUT, "13-not-submitted.png") });
  await um.locator('[aria-label="Submitted"]').check(); await um.locator('textarea').fill("Sent on the portal, confirmation 5512");
  await sv.click(); await t(3500); ok("saved: one claim fewer to work", /Pending 2[\s\S]*Done today 1/.test(await p.locator('[aria-label="My claims"]').innerText()));
  await p.locator('button:has-text("Update status")').first().click(); await t(400); await um.locator('[aria-label="Need supervisor assistance"]').check(); await um.locator('textarea').fill("Which member ID do we use?"); await sv.click(); await t(3500);
  await p.locator('[aria-label="My claims"] .chip:has-text("Done today")').click(); await t(400); await p.screenshot({ path: path.join(OUT, "10b-completed.png") });
  await p.locator('.claim-card:has-text("Waiting for the supervisor")').click(); await t(500); ok("waiting for the supervisor", /Which member ID do we use/.test(await p.innerText(".main"))); await p.screenshot({ path: path.join(OUT, "11-after.png") });
  // the client card's Submission supervisor
  await p.evaluate(async ([sun]) => { await window.__sql("UPDATE clients SET submission_lead = (SELECT id FROM users WHERE name = 'Quin Submit') WHERE id = ?", sun); }, [tok.sun]);
  await p.evaluate(async (tk) => { await window.__flush(); window.__setToken(tk); location.hash = "#/handoffs"; }, tok.quin); await p.reload(); await t(3500);
  await p.evaluate((id) => { location.hash = "#/clients"; setTimeout(() => { location.hash = "#/handoffs?board=ledger&client_id=" + id; }, 300); }, tok.sun); await t(4500);
  ok("the supervisor has the submitter's two tabs (owner, 30 Dec 2026)", /^AR claims( \d+)?\|Regular submissions( \d+)?$/.test((await p.locator('[aria-label="Desk board"] button').allInnerTexts()).join("|")));
  await p.locator('.claim-card:has-text("Waiting for the supervisor")').click(); await t(600); await p.screenshot({ path: path.join(OUT, "12-supervisor.png") });
  ok("the supervisor sees it and picks an action", await p.locator('[aria-label^="Action for row"]').count() === 1);
  console.log("errors:", errs.slice(0, 5)); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})();
