/* Pictures of the denial EOB upload on the Posting ledger (not a check; run by hand). Made-up people and claims only. */
const { chromium } = require("playwright");
const fs = require("fs"); const path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-03-01", email: "" }, o);
const SUN = "Sunrise Eye Care";
const FEED = [P({ emp_id: "M1", name: "Joseph Manager", position: "Manager", email: "joseph@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, reports_to: "Joseph Manager", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "D3", name: "Pat Postlead", position: "Team Lead", department: "Posting", project: SUN, reports_to: "Joseph Manager", email: "pat@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Pia Poster", department: "Posting", project: SUN, reports_to: "Pat Postlead", email: "pia@purview-healthcare.com" })];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = 8772; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route("https://qhbgshnqugxqiwdywsas.supabase.co/**", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, rows: FEED }) }));
  await p.route(/brahmastra_live/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.route(/script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms);
  const open = async (hash) => { await p.evaluate((h) => { location.hash = h; }, hash); await t(2500); };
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
    await rpc("clients.saveResponsibility", { client_id: sun.id, dept: "posting", mode: "person", lead: U("Pia Poster") });
    const cs = (await rpc("claims.list", { client_id: sun.id, state: "open", page_size: 50 })).rows.filter((c) => c.claim_no).slice(0, 4);
    const now = Date.now(), month = new Date(now + 330 * 60000).toISOString().slice(0, 7);
    await window.__sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at, path) VALUES ('lg-pic', ?, 'posting', ?, 'December 2026', 'live', ?, 'Brahmastra Clients/Sunrise Eye Care/Production/Payment posting/Posting ledger - December 2026.xlsx')", sun.id, month, now);
    const row = (i, c, next, reason, code, comment, paid, res, status) => window.__sql(`INSERT INTO ledger_rows (ledger_id, rid, row_no, hash, data_json, claim_id, claim_no, location, emp_id, emp_name, next_step, result, status, first_at, updated_at, work_day)
      VALUES ('lg-pic', ?, ?, 'h', ?, ?, ?, 'Main', 'D1', 'Pia Poster', ?, ?, ?, ?, ?, ?)`, "P" + i, i + 3, JSON.stringify({ "Claim # / Invoice": c.claim_no, "Patient name": c.patient, "DOS": c.dos, "Payer": c.payer, "Billed": c.balance,
        "Paid": paid, "Next step": next, "Reason": reason, "Denial code (CARC / RARC)": code, "Comment": comment, "Check / EFT #": paid ? "EFT77120" : "" }), c.id, c.claim_no, next, res, status, now, now, month + "-21");
    await row(0, cs[0], "Denial", "Claim denied", "CO-197", "Denied, no prior auth (made-up)", 0, "Supervisor review: denial EOB missing (save it in the Denial EOB folder, Claim # in the file name)", "review");
    await row(1, cs[1], "Denial", "Claim denied", "CO-16", "Missing info (made-up)", 0, "Supervisor review: denial EOB missing (save it in the Denial EOB folder, Claim # in the file name)", "review");
    await row(2, cs[2], "Posted - closed", "", "", "Paid in full (made-up)", 120, "Posted: AR to review and close", "closed");
    await row(3, cs[3], "Need AR assistance", "Underpayment", "", "Paid less than fee schedule (made-up)", 40, "Supervisor review: poster asks AR assistance", "review");
    const eobPath = "Brahmastra Clients › Sunrise Eye Care › Production › Payment posting › Denial EOBs";
    await window.__sql("UPDATE clients SET od_prod_json = ? WHERE id = ?", JSON.stringify({ eob: { id: "f-eob", link: "https://purview.sharepoint.example/eob", path: eobPath } }), sun.id);
    out.cs0 = cs[0].claim_no;
    await window.__flush();
    return out;
  }, FEED);
  // 1 the poster's Ledger board: Denial rows say the EOB is missing
  await p.evaluate((tk) => { window.__setToken(tk); sessionStorage.setItem("brahmastra2:token", tk); }, tok.pia); await p.reload(); await t(3000);
  await open("#/handoffs"); await t(1500);
  await p.click('.seg2 button:has-text("Ledger")'); await t(2500);
  await p.click('button:has-text("Hide console")').catch(() => {}); await t(500);
  await p.screenshot({ path: path.join(OUT, "1-poster-denial-eob-missing.png"), fullPage: true });
  // 2 the poster saved the EOB in the folder; the next sync found it (here: put in by hand, the demo has no OneDrive)
  await p.evaluate(async (tok) => { await window.__sql("INSERT INTO ledger_eobs (ledger_id, rid, item_id, claim_id, name, web_url, size, at) VALUES ('lg-pic','P0','it-1','',?, 'https://purview.sharepoint.example/eob/1', 52000, ?)", tok.cs0 + " CO-197.pdf", Date.now());
    await window.__sql("UPDATE ledger_rows SET result = 'Supervisor review: denial, EOB in the folder' WHERE ledger_id = 'lg-pic' AND rid = 'P0'"); await window.__flush(); }, tok);
  await p.reload(); await t(3000); await open("#/handoffs"); await t(1500);
  await p.click('.seg2 button:has-text("Ledger")'); await t(2500);
  await p.click('button:has-text("Hide console")').catch(() => {}); await t(500);
  await p.locator(".table-wrap").first().scrollIntoViewIfNeeded(); await t(300);
  await p.screenshot({ path: path.join(OUT, "2-poster-eob-found.png") });
  // 3 the supervisor: chip, blocked row
  await p.evaluate((tk) => { window.__setToken(tk); sessionStorage.setItem("brahmastra2:token", tk); }, tok.admin); await p.reload(); await t(3000);
  await open("#/handoffs?board=ledger"); await t(1500);
  await p.click('.seg2 button:has-text("Ledger")').catch(() => {}); await t(2500);
  await p.click('button:has-text("Hide console")').catch(() => {}); await t(400);
  await p.click('.ledger-tab:has-text("Supervisor review")').catch(() => {}); await t(800);
  await p.locator('input[aria-label="Pick row 3"]').check().catch(() => {}); await p.locator('input[aria-label="Pick row 4"]').check().catch(() => {}); await t(400);
  await p.screenshot({ path: path.join(OUT, "3-supervisor-review.png") });
  await p.click('button:has-text("Do each row\'s action")').catch(() => {}); await t(800);
  const m = p.locator(".modal").first(); await m.locator("textarea, input[type=text]").first().fill("Checked the denial, AR to appeal (made-up)").catch(() => {});
  await m.locator("button.primary").first().click().catch(() => {}); await t(2500);
  await p.screenshot({ path: path.join(OUT, "4-supervisor-done-one-skipped.png") });
  await p.locator('.modal button:has-text("Done")').first().click().catch(() => {}); await t(1500);
  // 5 the client card's Ledgers box: the folder's path
  const sunId = await p.evaluate(async () => (await window.__rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name)).id);
  await open("#/clients?client_id=" + sunId); await t(2500);
  const card = p.locator(".card", { has: p.locator("text=Sunrise Eye Care") }).filter({ hasText: "Files: OneDrive" }).last();
  await card.locator("text=Files: OneDrive, ledgers, QA tracker").first().click().catch((e) => console.log("files:", e.message)); await t(1500);
  const box = p.locator('text=Denial EOB folder').first(); await box.scrollIntoViewIfNeeded().catch(() => {}); await t(500);
  await p.screenshot({ path: path.join(OUT, "5-client-card-eob-folder.png") });
  console.log("errors:", errs.slice(0, 5));
  await b.close(); process.exit(0);
})();
