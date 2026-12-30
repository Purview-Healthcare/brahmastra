/* Pictures + checks of Allocate when everyone in today is at today's limit (owner, 30 Dec 2026: "clicked on preview allocation but
   nothing is coming"; run by hand). Made-up people and claims only. */
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots"; fs.mkdirSync(OUT, { recursive: true });
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "Sunrise Eye Care", also_on_projects: "", reports_to: "Tina Lead", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const FEED = [P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", reports_to: "", email: "tina.lead@purview-healthcare.com" }), ...["Arun Agent", "Bela Agent", "Cara Agent"].map((name, i) => P({ emp_id: "A" + (i + 1), name, email: name.toLowerCase().replace(" ", ".") + "@purview-healthcare.com" }))];
(async () => {
  const PORT = 8797; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); p.setDefaultTimeout(8000); await routeCdn(p);
  await p.route(/brahmastra_live/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.route(/script\.google\.com|supabase\.co/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify(/roster/.test(r.request().url()) ? { ok: true, rows: FEED } : { ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms); let bad = 0;
  const ok = (n, c, i) => { console.log((c ? "PASS " : "FAIL ") + n + (c || i === undefined ? "" : " -> " + JSON.stringify(i).slice(0, 900))); if (!c) bad++; };
  const shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png") });
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  await p.evaluate(() => window.__rpc("roster.syncShastra"));
  const team = () => p.evaluate(async () => { const rpc = window.__rpc, sun = (await rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name)); const tt = await rpc("team.today", { client_id: sun.id });
    return { id: sun.id, m: tt.members.map((x) => ({ id: x.id, name: x.name, room: x.room, given: x.given_today, out: x.out })) }; });
  let s = await team(); console.log("team before:", JSON.stringify(s.m));
  await p.evaluate(async (id) => { location.hash = "#/allocate?client_id=" + id; }, s.id); await t(2500);
  if (!(await p.locator('button:has-text("Preview allocation")').count())) { await p.evaluate(() => { location.hash = "#/inventory"; }); await t(2500);
    if (!(await p.locator('button:has-text("Preview allocation")').count())) { const c = p.locator('.field:has-text("Client") .combo-ctl').last(); await c.click(); await t(300); await p.locator('.combo-item:has-text("Sunrise")').first().click(); await t(2500); } }
  // the page is open; then everyone is given their day's limit somewhere else (their limit is what they have, one claim at least)
  await p.evaluate(async ({ id, m }) => { const q = window.__sql, now = Date.now();
    for (const x of m) { const r = (await window.__rpc("claims.list", { client_id: id, state: "open", page_size: 3 })).rows[0]; await q("UPDATE claims SET state = 'assigned', assigned_to = ?, assigned_at = ? WHERE id = ?", x.id, now, r.id); }
    const g = (await window.__rpc("team.today", { client_id: id })).members; for (const x of g) await q("UPDATE users SET assign_per_day = ? WHERE id = ?", x.given_today, x.id); }, s);
  s = await team(); ok("everyone has room for 0", s.m.length > 0 && s.m.every((x) => x.room === 0), s.m);
  await p.click('button:has-text("Preview allocation")'); await t(2500);
  if (await p.locator('.modal').count()) console.log("a pop-up:", (await p.innerText(".modal")).slice(0, 200));
  const card = p.locator(".alloc-full"); ok("the page says why", (await card.count()) === 1 && /everyone is at today's limit/.test(await card.innerText()), await p.innerText("body").then((x) => x.slice(-1500)));
  ok("no empty table, no Assign 0 claims", !(await p.locator('button:has-text("Assign 0")').count()));
  ok("a line for each person in today", (await card.locator("tbody tr").count()) === s.m.filter((x) => !x.out).length);
  await card.scrollIntoViewIfNeeded(); await p.evaluate(() => scrollBy(0, 200)); await t(300); await shot("1-everyone-at-limit");
  await card.locator('button:has-text("Set the numbers myself")').click(); await t(600);
  const inputs = p.locator(".modal input"); await inputs.nth(0).fill("3"); await inputs.nth(1).fill("2"); await t(200); await shot("2-set-the-numbers");
  await p.click('button:has-text("Use these numbers")'); await t(2500);
  ok("the preview gives 5 claims", /5 claims go out/.test(await p.innerText("body"))); await p.locator('button:has-text("Assign 5 claims")').scrollIntoViewIfNeeded(); await shot("3-preview-own-numbers");
  await p.click('button:has-text("Assign 5 claims")'); await t(3000); const a = await team();
  ok("5 claims given, 3 and 2", a.m.reduce((n, x) => n + x.given, 0) === s.m.reduce((n, x) => n + x.given, 0) + 5, a.m);
  await p.setViewportSize({ width: 390, height: 844 }); await t(500); ok("phone: the page does not run over", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  console.log("errors:", errs.slice(0, 5)); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
