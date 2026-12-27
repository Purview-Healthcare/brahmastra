/* Pictures of page 2.280.0 (not a check; run by hand): Data health with Speed, and a page while it loads (grey lines), in the three
   themes and on a phone. Made-up people and claims only. */
const { chromium } = require("playwright");
const path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
(async () => {
  require("fs").mkdirSync(OUT, { recursive: true });
  const PORT = Number(process.env.BROWSER_PORT) || 8791; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const p = await (await b.newContext({ viewport: { width: 1360, height: 820 } })).newPage(); await routeCdn(p);
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); const t = (ms) => p.waitForTimeout(ms);
  await p.goto(url); await t(3000); await p.click('button:has-text("Load sample data")');
  for (let i = 0; i < 20; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  await p.evaluate(async () => {
    const db = (await getLocalBackend()).env.DB, day = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), put = (op, l) => Promise.all(l.map(([b, n]) => db.prepare("INSERT INTO op_speed (day, op, b, n) VALUES (?,?,?,?)").bind(day, op, b, n).run()));
    await put("notify.list", [[2, 5200], [4, 900], [6, 120]]); await put("claims.list", [[3, 1400], [6, 300], [8, 40]]); await put("queue.complete", [[2, 640], [4, 80]]);
    await put("stack.month", [[6, 60], [9, 14], [10, 6], [-1, 1]]); await put("inventory.upload", [[8, 20], [10, 9]]); await put("handoffs.count", [[1, 4800], [2, 300]]); await window.__flush();
  });
  const theme = async (th) => { await p.evaluate((x) => localStorage.setItem("brahmastra:prefs", JSON.stringify({ theme: x, text: "normal" })), th); await p.goto(url + "#/health"); await p.reload(); await t(5000); };
  for (const th of ["light", "navy", "gold"]) { await theme(th); const c = p.locator(".speed-card"); await c.scrollIntoViewIfNeeded(); await t(400); if (!/notify\.list/.test(await c.innerText())) errs.push("no speed rows in " + th); await p.screenshot({ path: path.join(OUT, "speed-" + th + ".png") }); }
  await theme("light"); await p.evaluate(async () => { const be = await getLocalBackend(), f = be.fetch.bind(be); be.fetch = async (...a) => { await new Promise((r) => setTimeout(r, 4000)); return f(...a); }; });
  await p.evaluate(() => { location.hash = "#/audit"; }); await t(1200); if (!(await p.locator(".skel").count())) errs.push("no grey lines while loading"); await p.screenshot({ path: path.join(OUT, "loading.png") });
  await p.setViewportSize({ width: 390, height: 800 }); await p.evaluate(() => { location.hash = "#/health"; }); await t(9000); await p.locator(".speed-card").scrollIntoViewIfNeeded(); await t(300); await p.screenshot({ path: path.join(OUT, "speed-phone.png") });
  const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (wide > 1) errs.push("wider than the phone by " + wide);
  await b.close(); console.log(errs.length ? "PROBLEMS\n" + errs.join("\n") : "ok"); process.exit(errs.length ? 1 : 0);
})();
