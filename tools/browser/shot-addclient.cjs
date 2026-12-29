/* Pictures of Add client: the needed box with who does the work, the Submission auditor, Sharing and Emails (page 2.307.0) (not a check; run by hand).
   Made-up people only. */
const { chromium } = require("playwright");
const fs = require("fs"); const path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
const SUN = "Sunrise Eye Care";
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: SUN, also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2025-03-01", email: "" }, o);
const FEED = [P({ emp_id: "M1", name: "Joseph Manager", position: "Manager", email: "joseph@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", reports_to: "Joseph Manager", email: "tina@purview-healthcare.com" }), P({ emp_id: "A1", name: "Arun Agent", reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "S1", name: "Sam Sublead", position: "Team Lead", department: "Submission", reports_to: "Joseph Manager", email: "sam@purview-healthcare.com" }),
  P({ emp_id: "S2", name: "Nina Submit", department: "Submission", reports_to: "Sam Sublead", email: "nina@purview-healthcare.com" }), P({ emp_id: "S3", name: "Omar Submit", department: "Submission", reports_to: "Sam Sublead", email: "omar@purview-healthcare.com" })];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = 8795; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route("https://qhbgshnqugxqiwdywsas.supabase.co/**", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, rows: FEED }) }));
  await p.route(/brahmastra_live/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" })); await p.route(/script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.setDefaultTimeout(8000);
  const t = (ms) => p.waitForTimeout(ms), pic = async (n) => { await t(350); await p.screenshot({ path: path.join(OUT, n + ".png") }); };
  await p.goto(url); await t(2500);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(1500); if ((await p.innerText("body")).includes("Reports")) break; }
  await p.evaluate(() => window.__rpc("roster.syncShastra")); await p.evaluate(() => window.__flush && window.__flush()); await p.reload(); await t(3000);
  await p.evaluate(() => { location.hash = "#/clients"; }); await t(2000);
  await p.click('button:has-text("Add client")'); await t(600);
  const m = p.locator(".overlay .modal").first(), choose = async (loc, name) => { await loc.click(); await t(150); if (await p.locator(".combo-q").count()) await p.keyboard.type(name); await t(200); await p.locator('.combo-item:has-text("' + name + '")').first().click(); await t(200); };
  try {
    await m.locator('input[placeholder^="e.g. Dr. Montella"]').fill("Hilltop Vision");
    for (const s of ["AR follow-up", "Submission"]) await m.locator('label.scope-opt:has-text("' + s + '")').click();
    await m.locator("#need-num-ar input").fill("40"); await choose(m.locator("#need-lead-ar .combo-ctl"), "Tina Lead"); await choose(m.locator("#need-lead-submission .combo-ctl"), "Sam Sublead");
    await pic("1-responsible-needed");
    await choose(m.locator("#need-team-ar .combo-ctl"), "Arun Agent"); await choose(m.locator("#need-team-submission .combo-ctl"), "Nina Submit"); await pic("2-all-filled");
    await m.locator("#pstep-6 > summary").click(); await m.locator('tr[data-scope="submission"] .combo-ctl').click(); await m.locator("#pstep-6").evaluate((e) => e.scrollIntoView({ block: "start" })); await pic("3-submission-auditor");
    await p.locator('.combo-item:has-text("Omar Submit")').first().click(); await m.locator("#pstep-6 > summary").click();
    await m.locator("#pstep-8 > summary").click(); await m.locator("#pstep-9 > summary").click(); await choose(m.locator("#pstep-8 .combo-ctl"), "Joseph Manager");
    await m.locator('#pstep-9 .mail-switches tr:has-text("Monday digest") button:has-text("Off")').click(); await m.locator("#pstep-8").evaluate((e) => e.scrollIntoView({ block: "start" })); await pic("4-sharing-and-emails");
    await m.locator('button:has-text("Create client")').click(); await t(2500); await pic("5-created");
    console.log(JSON.stringify(await p.evaluate(async () => { const c = (await window.__rpc("clients.list")).clients.find((x) => x.name === "Hilltop Vision"); return c && { access: c.access, off: c.mails_off, aud: c.qa_auditors, team: Object.values(c.team_names), gaps: c.profile_gaps }; })));
    await p.locator('.profile-sub button:has-text("Responsible")').click(); await pic("6-edit-responsible");
    // the team member who audits Submission
    await p.evaluate(async () => { const m = (await window.__rpc("auth.lookup", { q: "Omar" })).matches[0], h = await window.__sha("pw"); await window.__rpc("auth.firstPassword", { user_id: m.id, passHash: h }).catch(() => {}); const r = await window.__rpc("auth.login", { email: "omar@purview-healthcare.com", passHash: h }); await window.__flush(); sessionStorage.setItem("brahmastra2:token", r.token); });
    await p.evaluate(() => { location.hash = "#/qaaudit"; }); await p.reload(); await t(3500); for (const w of ["Later", "Skip for now"]) { const x = p.locator('.overlay button:has-text("' + w + '")').first(); if (await x.count()) await x.click(); }
    await pic("7-member-audit");
  } catch (e) { console.log("stopped: " + e.message.split("\n").slice(0, 6).join(" | ")); await pic("x-stopped"); }
  console.log("errors:", errs.slice(0, 5)); await b.close(); process.exit(0);
})();
