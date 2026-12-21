/* Pictures of the Fax entry ledger on the Submission desk page (not a check; run by hand). Made-up people and patients only. */
const { chromium } = require("playwright");
const path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care";
const FEED = [P({ emp_id: "M1", name: "Joseph Manager", position: "Manager", email: "joseph@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, reports_to: "Joseph Manager", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "PHC300", name: "Quin Submit", position: "Team Lead", department: "Submission", project: SUN, reports_to: "Joseph Manager", email: "quin@purview-healthcare.com" }),
  P({ emp_id: "PHC301", name: "Sia Submitter", department: "Submission", project: SUN, reports_to: "Quin Submit", email: "sia@purview-healthcare.com" }),
  P({ emp_id: "PHC401", name: "Dee Entry", department: "Submission", project: SUN, reports_to: "Quin Submit", email: "dee@purview-healthcare.com" }),
  P({ emp_id: "PHC402", name: "Raj Entry", department: "Submission", project: SUN, reports_to: "Quin Submit", email: "raj@purview-healthcare.com" })];
(async () => {
  const PORT = 8772; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route("https://qhbgshnqugxqiwdywsas.supabase.co/**", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, rows: FEED }) }));
  await p.route(/brahmastra_live/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.route(/script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms);
  const open = async (hash) => { await p.evaluate((h) => { location.hash = h; }, hash); await t(2500); };
  const as = async (tk) => { await p.evaluate(async (tk) => { await window.__flush(); window.__setToken(tk); }, tk); await p.reload(); await t(3500); };
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const tok = await p.evaluate(async (FEED) => {
    const rpc = window.__rpc, sha = window.__sha, sql = window.__sql;
    await rpc("roster.syncShastra");
    const out = { admin: sessionStorage.getItem("brahmastra2:token") };
    for (const f of FEED) { const k = f.email.split("@")[0]; const m = (await rpc("auth.lookup", { q: f.name.split(" ")[0] })).matches.find((x) => x.name === f.name);
      await rpc("auth.firstPassword", { user_id: m.id, passHash: await sha("pw") }).catch(() => {}); out[k] = (await rpc("auth.login", { email: f.email, passHash: await sha("pw") })).token; }
    window.__setToken(out.admin);
    const us = (await rpc("users.list")).users; const U = (n) => us.find((u) => u.name === n).id;
    const sun = (await rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
    await rpc("clients.saveResponsibility", { client_id: sun.id, dept: "submission", mode: "person", lead: U("Quin Submit") });
    await rpc("clients.saveDeskTeam", { client_id: sun.id, dept: "submission", team: [U("Sia Submitter"), U("Dee Entry"), U("Raj Entry")] });
    // the month's Fax entry ledger and its rows as Brahmastra keeps them after a sync (the demo has no OneDrive)
    const now = Date.now(), month = new Date().toISOString().slice(0, 7), lid = "fax-demo";
    await sql("INSERT INTO ledgers (id, client_id, kind, month, title, drive_id, item_id, name, path, web_url, mode, history, created_at, created_by_name, last_sync_at, last_sync_by, sync_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,0,?,?,?,?,?)",
      lid, sun.id, "fax", month, "December 2026", "d1", "it1", "Fax Entry Ledger - Sunrise Eye Care - December 2026.xlsx", "Brahmastra Clients › Sunrise Eye Care › Production › Submission › Fax Entry Ledger - Sunrise Eye Care - December 2026.xlsx",
      "https://purview.sharepoint.example/share/fax", "live", now, "Tina Lead", now - 90000, "Brahmastra", JSON.stringify({ ok: true, rows: 14, acted: 2 }));
    const R = [[3, "PHC401", "desk", "", ""], [4, "PHC401", "submitted", "Submitted", "PHC301"], [5, "PHC401", "submitted", "Submitted", "PHC301"], [6, "PHC402", "client", "Need Client Assistance", "PHC301"],
      [7, "PHC402", "submitted", "Submitted", "PHC300"], [8, "PHC401", "problem", "", ""], [9, "PHC402", "back", "Need AR Assistance", "PHC301"], [10, "PHC401", "pending", "Pending", "PHC301"],
      [11, "PHC402", "desk", "", ""], [12, "PHC402", "problem", "", ""], [13, "PHC401", "submitted", "Submitted", "PHC301"], [14, "PHC402", "desk", "", ""], [15, "PHC401", "desk", "", ""], [16, "PHC402", "submitted", "Submitted", "PHC300"]];
    const prob = { 8: "DOS missing", 12: "Type must be Vision or Medical; Page No. missing" };
    for (const [n, emp, st, dec, sub] of R)
      await sql("INSERT INTO ledger_rows (ledger_id, rid, row_no, hash, data_json, emp_id, next_step, result, problem, status, first_at, updated_at, sup_dec, sup_emp) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        lid, "F" + n, n, "h" + n, JSON.stringify({ "Patient Name": "Testpatient " + n }), emp, dec, st === "problem" ? "Needs fixing: not sent" : "Sent to the Submission desk", prob[n] || "", st, now, now, dec, sub);
    await window.__flush();
    out.sun = sun.id; return out;
  }, FEED);
  // 1 the supervisor (Quin, Submission team lead)
  await as(tok.quin);
  await open("#/handoffs"); await t(1500);
  await p.screenshot({ path: path.join(OUT, "1-supervisor-strip.png") });
  await p.click('.fax-strip button:has-text("Show counts")'); await t(800);
  await p.locator(".fax-strip").first().screenshot({ path: path.join(OUT, "2-supervisor-counts.png") });
  // 3 data entry (Dee)
  await as(tok.dee);
  await open("#/handoffs"); await t(1500);
  await p.click('.fax-strip button:has-text("Show counts")').catch(() => {}); await t(800);
  await p.screenshot({ path: path.join(OUT, "3-data-entry-view.png") });
  // 4 the client card's Ledgers (Tina, the AR team lead)
  await as(tok.tina);
  await open("#/clients?client_id=" + tok.sun); await t(2000);
  const led = p.locator('.od-box:has-text("Ledgers")').first(); await led.scrollIntoViewIfNeeded().catch(() => {}); await t(500);
  await led.screenshot({ path: path.join(OUT, "4-client-card-ledgers.png") }).catch((e) => console.log("card:", e.message));
  console.log("errors:", errs.slice(0, 5));
  await b.close(); process.exit(0);
})();
