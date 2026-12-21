/* Pictures of the Claims page cards (not a check; run by hand). Made-up claims only (Load sample data). */
const { chromium } = require("playwright");
const path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
(async () => {
  const PORT = 8773; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route(/brahmastra_live|supabase\.co|script\.google\.com/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms);
  const open = async (hash) => { await p.evaluate((h) => { location.hash = h; }, hash); await t(2500); };
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  // give some claims out yesterday and today, so every card has a number
  await p.evaluate(async () => {
    const rpc = window.__rpc; const us = (await rpc("users.list")).users.filter((u) => u.role === "user" && u.active);
    const open = (await rpc("claims.list", { state: "open", page_size: 60 })).rows;
    await rpc("alloc.reassign", { ids: open.slice(0, 24).map((r) => r.id), user_id: us[0].id });
    await rpc("alloc.reassign", { ids: open.slice(24, 40).map((r) => r.id), user_id: us[1].id });
  });
  for (const th of (process.env.THEMES || "gold,light").split(",")) {
    await p.evaluate((th) => { document.documentElement.setAttribute("data-theme", th); if (th === "light") document.documentElement.removeAttribute("data-theme"); }, th);
    await open("#/claims"); await t(1500);
    await p.screenshot({ path: path.join(OUT, `cards-${th}.png`), clip: { x: 0, y: 0, width: 1440, height: 560 } });
    if (th === (process.env.THEMES || "gold,light").split(",")[0]) {
      await p.click('.claim-card:has-text("Assigned today")'); await t(1800);
      await p.screenshot({ path: path.join(OUT, `cards-${th}-picked.png`), clip: { x: 0, y: 0, width: 1440, height: 900 } });
      await p.click('.claim-card:has-text("Total inventory")'); await t(1200);
    }
  }
  console.log("errors:", errs.slice(0, 5));
  await b.close(); process.exit(0);
})();
