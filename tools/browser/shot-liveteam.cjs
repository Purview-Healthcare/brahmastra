/* Pictures of Live for a team lead who is the EV backup on a client's card, the verifiers reporting to someone else (not a check; run by
   hand). Made-up people only. */
const { chromium } = require("playwright");
const path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
const P = (emp_id, name, o = {}) => Object.assign({ emp_id, name, position: "Agent", function: "Operations", department: "Eligibility Verification", also_in_departments: "", status: "Working", project: "Sunrise Eye Care", also_on_projects: "", reports_to: "Maya Testmanager", shift: "", location: "Pune", doj: "2026-01-05", email: name.split(" ")[0].toLowerCase() + "@purview-healthcare.com" }, o);
const FEED = [P("MG1", "Maya Testmanager", { position: "Manager", department: "AR", reports_to: "" }), P("TL1", "Bela Testlead", { position: "Team Lead", department: "AR" }),
  P("AR1", "Arun Sampleperson", { department: "AR" }), P("AR2", "Bina Sampleperson", { department: "AR" }), P("EV1", "Eva Sampleperson"), P("EV2", "Eli Sampleperson"),
  P("EV3", "Esha Sampleperson"), P("EV4", "Emil Sampleperson"), P("EV5", "Ela Sampleperson"), P("EV6", "Evan Sampleperson")];
(async () => {
  const PORT = Number(process.env.PORT || 8791); await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1360, height: 900 }, reducedMotion: "reduce" }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route("https://qhbgshnqugxqiwdywsas.supabase.co/**", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, rows: FEED }) }));
  await p.route(/brahmastra_(live|floor)/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ code: "PGRST202", message: "not set up" }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); const t = (ms) => p.waitForTimeout(ms);
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const tok = await p.evaluate(async () => {
    const rpc = window.__rpc; await rpc("roster.syncShastra"); const us = (await rpc("users.list")).users, U = (n) => us.find((u) => u.name.startsWith(n));
    const db = (await getLocalBackend()).env.DB, sun = (await rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name)), day = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
    await db.prepare("UPDATE clients SET scope_json = '[\"ar\",\"ev\"]', ev_mode = 'person', ev_lead = ?, ev_backup = ?, team_json = ? WHERE id = ?").bind(U("Maya").id, U("Bela").id, JSON.stringify([U("Arun").id, U("Bina").id]), sun.id).run();
    // only two of the six verifiers have work on the sheets
    for (const [emp, nm, k] of [["EV1", "Eva Sampleperson", 9], ["EV2", "Eli Sampleperson", 5]]) for (let i = 0; i < k; i++) await db.prepare("INSERT INTO dentalev_rows (id, client_id, month, day, emp_id, verifier, user_id, patient, form_type, status, at) VALUES (?,?,?,?,?,?,?,'Test Patient','Full Form','Eligible',1)").bind(emp + i, sun.id, day.slice(0, 7), day, emp, nm, U(nm).id).run();
    await rpc("auth.firstPassword", { user_id: U("Bela").id, passHash: await window.__sha("pw") }); const s = await rpc("auth.login", { email: U("Bela").email, passHash: await window.__sha("pw") }); await window.__flush(); return s.token;
  });
  await p.evaluate((x) => { sessionStorage.setItem("brahmastra2:token", x); localStorage.setItem("brahmastra:prefs", JSON.stringify({ theme: "navy", text: "normal" })); }, tok);
  await p.goto(url + "#/live?scope=all"); await p.reload(); await t(7000);
  for (const w of ["Later", "Skip for now", "Close"]) { const x = p.locator('.overlay button:has-text("' + w + '")').first(); if (await x.count()) { await x.click().catch(() => {}); await t(500); } }
  await p.screenshot({ path: path.join(OUT, (process.env.NAME || "live") + ".png"), fullPage: true });
  console.log("errors:", errs.slice(0, 5), "people:", await p.locator(".live-t tbody tr").count());
  await b.close(); process.exit(0);
})();
