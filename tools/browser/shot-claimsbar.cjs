/* Pictures of the Claims page's one line on top (not a check; run by hand). Made-up claims only (Load sample data). */
const { chromium } = require("playwright");
const path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
(async () => {
  const PORT = Number(process.env.BROWSER_PORT) || 8774; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1350, height: 800 } }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route(/brahmastra_live|supabase\.co|script\.google\.com/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms);
  const shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png") });
  const rows = () => p.evaluate(() => { const c = document.querySelector(".claims-bar"); return { h: c.offsetHeight, w: c.offsetWidth, rows: new Set([...c.children].map((x) => Math.round(x.getBoundingClientRect().bottom))).size, right: Math.round(c.getBoundingClientRect().right - c.lastElementChild.getBoundingClientRect().right), wide: document.documentElement.scrollWidth > innerWidth }; });
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  await p.evaluate(() => { document.documentElement.setAttribute("data-theme", "navy"); location.hash = "#/claims"; }); await t(3500);
  for (const w of [1920, 1440, 1350, 1335, 1280, 1100, 768, 390]) { await p.setViewportSize({ width: w, height: 800 }); await t(400); console.log(w, JSON.stringify(await rows())); await shot("claims-" + w); }
  await p.setViewportSize({ width: 1350, height: 800 });
  await p.locator(".cb-where .combo-ctl").first().click(); await t(400); await p.locator(".combo-item").nth(1).click(); await t(1500); await shot("client-picked"); console.log("client", JSON.stringify(await rows()));
  await p.click('.claims-bar button:has-text("Entries")'); await t(2500); await shot("entries"); console.log("entries", JSON.stringify(await rows()));
  await p.click('.ent-filters button:has-text("Custom")').catch(() => console.log("no Custom")); await t(1500); await shot("entries-custom");
  await p.click('.claims-bar button:has-text("Priority changes")'); await t(1200); await shot("entries-priority-log"); console.log("log opens on Entries", await p.locator(".modal").count());
  await p.reload(); await t(3000); await p.evaluate(() => { document.documentElement.removeAttribute("data-theme"); }); await t(500); await shot("light");
  console.log("errors:", errs.slice(0, 5));
  await b.close(); process.exit(0);
})();
