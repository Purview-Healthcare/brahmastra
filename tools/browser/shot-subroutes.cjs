/* Pictures of Submission routing (not a check; run by hand). Made-up people and claims only. */
const { chromium } = require("playwright");
const fs = require("fs"); const path = require("path"); const XLSX = require("xlsx");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-03-01", email: "" }, o);
const SUN = "Sunrise Eye Care";
const FEED = [P({ emp_id: "M1", name: "Joseph Manager", position: "Manager", email: "joseph@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, reports_to: "Joseph Manager", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: SUN, reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "S0", name: "Quin Submit", position: "Team Lead", department: "Submission", project: SUN, reports_to: "Joseph Manager", email: "quin@purview-healthcare.com" }),
  P({ emp_id: "S1", name: "Sia Vision", department: "Submission", project: SUN, reports_to: "Quin Submit", email: "sia@purview-healthcare.com" }),
  P({ emp_id: "S2", name: "Pete Medical", department: "Submission", project: SUN, reports_to: "Quin Submit", email: "pete@purview-healthcare.com" }),
  P({ emp_id: "S3", name: "Avi Meridian", department: "Submission", project: SUN, reports_to: "Quin Submit", email: "avi@purview-healthcare.com" })];
(async () => {
  const PORT = 8771; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); await routeCdn(p);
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
    await rpc("clients.saveResponsibility", { client_id: sun.id, dept: "submission", mode: "person", lead: U("Quin Submit") });
    await rpc("clients.subRoutes", { client_id: sun.id, rules: { on: true, vision: U("Sia Vision"), medical: U("Pete Medical"), payers: [{ match: "Meridian", to: U("Avi Meridian") }],
      vision_list: ["VSP", "March Vision", "Davis Vision", "Spectera", "Superior Vision"], either_list: ["BCBS"] } });
    // two AR resubmissions by Arun
    const pool = (await rpc("claims.list", { client_id: sun.id, state: "open", page_size: 50 })).rows.filter((c) => !c.assigned_to).slice(0, 2);
    await rpc("alloc.apply", { client_id: sun.id, assignments: pool.map((c) => ({ id: c.id, user_id: U("Arun Agent") })) });
    await window.__flush();
    out.sun = sun.id; out.pool = pool.map((c) => c.id);
    return out;
  }, FEED);
  // payers on the two AR claims (Spectera, Type Vision; UHC no Type)
  await p.evaluate(async (tok) => { await window.__sql("UPDATE claims SET payer = 'Spectera', raw_json = '{\"Type\":\"Vision\"}' WHERE id = ?", tok.pool[0]); await window.__sql("UPDATE claims SET payer = 'UHC', raw_json = '{}' WHERE id = ?", tok.pool[1]);
    window.__setToken(tok.arun); const sg = { status: "Claim Denied", sub_status: "Correction, Resubmission & Reprocessing", action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" };
    for (const id of tok.pool) { await window.__rpc("queue.open", { id }); await window.__rpc("queue.complete", { id, saag: sg, note: { source: "Portal", findings: "Denied for wrong member ID, corrected and needs resubmission" }, desk: true }); }
    window.__setToken(tok.admin); await window.__flush(); }, tok).catch((e) => console.log("AR resub:", e.message));
  // the file
  const rows = [["UID", "Claim No", "Service Date", "Patient Name", "Carrier", "Plan", "InsReceivable", "Location", "Type"],
    [1, "NS-50211", "12/09/2026", "Test, Anna", "VSP", "VSP Choice", 120, "Main", "Vision"], [2, "NS-50212", "12/10/2026", "Test, Ben", "BCBS", "BCBS PPO", 210, "Main", "Medical"],
    [3, "NS-50213", "12/10/2026", "Test, Cara", "BCBS", "Blue Vision", 95, "Main", "Vision"], [4, "NS-50214", "12/11/2026", "Test, Dev", "Meridian", "Meridian Medicaid", 88, "Main", "Medical"],
    [5, "NS-50215", "12/11/2026", "Test, Eva", "Humana", "Humana Gold", 150, "Main", "Medical"], [6, "NS-50216", "12/12/2026", "Test, Faiz", "BCBS", "BCBS HMO", 60, "Main", ""],
    [7, "NS-50217", "12/12/2026", "Test, Gita", "Davis Vision", "Davis", 70, "Main", ""], [8, "NS-50218", "12/13/2026", "Test, Hari", "Medicaid", "NY Medicaid", 45, "Main", "Medical"],
    [9, "NS-50211", "12/09/2026", "Test, Anna", "VSP", "VSP Choice", 120, "Main", "Vision"]];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "Sheet1"); const fx = path.join(OUT, "REC_new_submission_test.xlsx"); XLSX.writeFile(wb, fx);
  // 1 the client card
  await p.evaluate((tk) => window.__setToken(tk), tok.tina);
  await open("#/clients?client_id=" + tok.sun + "&focus=people"); await t(1500);
  const box = p.locator(".sub-routes").first(); await box.scrollIntoViewIfNeeded(); await t(400);
  await p.screenshot({ path: path.join(OUT, "1-client-card-routing-line.png") });
  await box.locator("button").first().click(); await t(800);
  await p.screenshot({ path: path.join(OUT, "2-routing-rules.png") });
  await p.keyboard.press("Escape"); await t(500);
  // 3 upload preview (as Quin)
  await p.evaluate((tk) => window.__setToken(tk), tok.quin);
  await open("#/handoffs"); await t(1500);
  await p.click('button:has-text("Upload new submission claims")'); await t(800);
  await p.locator(".modal .combo-ctl").first().click(); await t(200); await p.keyboard.type("Sunrise"); await t(300); await p.locator('.combo-item:has-text("Sunrise")').first().click(); await t(300);
  await p.locator('.modal input[type=file]').setInputFiles(fx); await t(2500);
  await p.screenshot({ path: path.join(OUT, "3-upload-preview.png") });
  await p.click('.modal button.primary'); await t(2500);
  await p.screenshot({ path: path.join(OUT, "4-upload-sent.png") });
  await p.click('.modal button:has-text("Close")'); await t(1500);
  await open("#/handoffs"); await t(2000);
  await p.screenshot({ path: path.join(OUT, "5-desk-routed.png"), fullPage: true });
  // 6 Sia's own list
  await p.evaluate((tk) => window.__setToken(tk), tok.sia);
  await open("#/handoffs"); await t(2000);
  await p.screenshot({ path: path.join(OUT, "6-sia-sees-hers.png") });
  console.log("errors:", errs.slice(0, 5));
  await b.close(); process.exit(0);
})();
