/* Pictures of Apply a review file (not a check; run by hand). Made-up people and claims only. */
const { chromium } = require("playwright");
const path = require("path"); const XLSX = require("xlsx");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-03-01", email: "" }, o);
const SUN = "Sunrise Eye Care";
const FEED = [P({ emp_id: "M1", name: "Joseph Manager", position: "Manager", email: "joseph@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, reports_to: "Joseph Manager", email: "tina@purview-healthcare.com" })];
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
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const tok = await p.evaluate(async (FEED) => {
    const rpc = window.__rpc, sha = window.__sha;
    await rpc("roster.syncShastra");
    const out = { admin: sessionStorage.getItem("brahmastra2:token") };
    for (const f of FEED) { const k = f.email.split("@")[0]; const m = (await rpc("auth.lookup", { q: f.name.split(" ")[0] })).matches.find((x) => x.name === f.name);
      await rpc("auth.firstPassword", { user_id: m.id, passHash: await sha("pw") }).catch(() => {}); out[k] = (await rpc("auth.login", { email: f.email, passHash: await sha("pw") })).token; }
    const sun = (await rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
    const rows = (await rpc("claims.list", { client_id: sun.id, state: "open", page_size: 10 })).rows.slice(0, 4);
    out.sun = sun.id; out.claims = rows.map((c) => [c.claim_no, c.patient, c.dos]); return out;
  }, FEED);
  const H = ["Claim ID(s)", "Patient Name", "DOS", "Insurance", "Charges", "Location", "Status", "Additonal Comment"];
  const C = tok.claims, rows = [H,
    [C[0][0], C[0][1], C[0][2], "VSP", 120, "Main", "Added, open, Pending-TL Review", "Previously closed by supervisor"],
    [C[1][0], C[1][1], C[1][2], "UHC", 210, "Main", "Added, open, Pending-TL Review", "Previously closed by supervisor"],
    [C[2][0], C[2][1], C[2][2], "Humana", 95, "Main", "Added, open, Pending-TL Review", "2025 pending: paid and closed"],
    ["RV-90001", "Test, Rose", "2026-10-02", "Medicaid", 80, "Roselle", "Not in Brahmastra yet", "Roselle: no longer handled"],
    ["RV-90002", "Test, Theo", "2026-11-14", "Aetna", 0, "Main", "Not in Brahmastra yet", "Recently Added in inventory"]];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "RAW"); const fx = path.join(OUT, "review_file_test.xlsx"); XLSX.writeFile(wb, fx);
  await p.evaluate((tk) => window.__setToken(tk), tok.tina);
  await open("#/claims"); await t(1500);
  await p.click('button:has-text("Apply a review file")'); await t(800);
  await p.locator(".modal .combo-ctl").first().click(); await t(200); await p.keyboard.type("Sunrise"); await t(300); await p.locator('.combo-item:has-text("Sunrise")').first().click(); await t(300);
  await p.locator('.modal input[type=file]').setInputFiles(fx); await t(2000);
  await p.screenshot({ path: path.join(OUT, "r1-review-file-answers.png") });
  await p.click('.modal button:has-text("Show the preview")'); await t(2500);
  await p.screenshot({ path: path.join(OUT, "r2-review-file-preview.png") });
  await p.click('.modal button.primary'); await t(2500);
  await p.screenshot({ path: path.join(OUT, "r3-review-file-done.png") });
  console.log("errors:", errs.slice(0, 5));
  await b.close(); process.exit(0);
})();
