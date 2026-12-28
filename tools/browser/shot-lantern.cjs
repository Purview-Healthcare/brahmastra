/* Pictures + checks of the New Year sign-in page with lanterns, the wish and its way back (owner, 28 Dec 2026; run by hand). Demo account only. */
const fs = require("fs"), path = require("path"), { chromium } = require("playwright"), { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.argv[2] || path.join(__dirname, "..", "test-results", "lantern"), PORT = 8791; fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const ok = (n, c, i) => { if (!c) bad++; console.log((c ? "  PASS " : "  FAIL ") + n + (c || i === undefined ? "" : " -> " + JSON.stringify(i))); };
const z = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT }), b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const open = async (when, w, h, theme, more = {}) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, ...more }), p = await c.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message)); await routeCdn(p); await p.route(/supabase\.co|script\.google\.com/, (r) => r.fulfill({ status: 404, body: "{}" }));
    await p.addInitScript((t) => { localStorage.setItem("brahmastra:prefs", JSON.stringify({ theme: t })); addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = ".login .card:not(.login-card){display:none!important}"; document.head.append(s); }); }, theme);
    await p.clock.install({ time: new Date(when) }); await p.goto(url); await p.waitForSelector(".ny-lit", { state: "attached", timeout: 30000 }); await z(2600); return p;
  };
  const see = (p, q) => p.locator(q).isVisible(), DAY = "2027-01-01T06:00:00Z", signIn = async (p) => { await p.click('button:has-text("Email & password")'); await p.click('.login-card form button[type=submit]'); await p.waitForSelector(".top-tools", { timeout: 30000 }); };
  const jobs = {
    async before() { const p = await open("2026-12-29T06:00:00Z", 1366, 768, "navy"); ok("before 1 January: firecrackers, no wish", await see(p, ".ny-acts") && !(await see(p, ".ny-wish")) && !(await see(p, ".ny-more"))); await p.click(".ny-light"); await z(2500); await p.screenshot({ path: OUT + "/before.png" }); ok("no fortune before the day", !(await p.locator(".ny-paper").count())); ok("no page errors (before)", !p.errs.length, p.errs); },
    async wish() {
      const p = await open(DAY, 1366, 768, "navy"); ok("1 January: the wish box, no firecrackers yet", await see(p, ".ny-wish") && !(await see(p, ".ny-acts")));
      await p.click(".ny-wish button[type=submit]"); ok("an empty wish does not fly", await see(p, ".ny-wish"));
      await p.fill("#ny-wish", "More time with my family"); await z(300); await p.screenshot({ path: OUT + "/wish-1.png" }); await p.press("#ny-wish", "Enter"); await z(2600); await p.screenshot({ path: OUT + "/wish-2.png" });
      ok("it says the wish is in the sky", /in the sky/.test(await p.innerText(".ny-sent"))); ok("kept in this tab", (await p.evaluate(() => JSON.parse(sessionStorage.getItem("brahmastra:wish")).text)) === "More time with my family");
      await z(8500); ok("then the firecrackers, with Make a wish", await see(p, ".ny-more") && !(await see(p, ".ny-sent"))); await p.click(".ny-acts .ny-light"); await z(5200); ok("a fortune", /fortune for 2027/.test(await p.innerText(".ny-paper"))); await p.screenshot({ path: OUT + "/wish-3.png" });
      await signIn(p); await z(1500); ok("taken from the tab after sign in", (await p.evaluate(() => sessionStorage.getItem("brahmastra:wish"))) === null); ok("does not come back on 1 January", !(await p.locator(".ny-back").count()));
      await p.evaluate(() => window.__flush()); await p.clock.setSystemTime(new Date("2027-12-31T06:00:00Z")); await p.reload(); await z(2500);
      if (await p.locator(".login-card").count()) { await p.screenshot({ path: OUT + "/login-next-year.png" }); await signIn(p); }
      await p.waitForSelector(".ny-back", { timeout: 25000 }); await z(4500); await p.screenshot({ path: OUT + "/back.png" }); ok("31 December 2027: it comes back", /31 December 2027/.test(await p.innerText(".ny-bt")) && /More time with my family/.test(await p.locator(".ny-read").textContent()));
      await p.keyboard.press("Tab"); await p.keyboard.press("Tab"); ok("the keyboard stays inside", await p.evaluate(() => !!document.activeElement.closest(".ny-back"))); await p.click('.ny-back [data-a="yes"]'); await z(900); ok("closed", !(await p.locator(".ny-back").count())); ok("answered: not again", (await p.evaluate(async () => (await window.__rpc("wish.due")).wish)) === null); ok("no page errors (wish)", !p.errs.length, p.errs);
    },
    async sizes() {
      for (const [w, h, th] of [[1280, 600, "gold"], [1920, 1080, "light"], [390, 844, "gold"], [390, 664, "navy"], [360, 740, "light"]]) {
        const p = await open(DAY, w, h, th); await p.fill("#ny-wish", "A calm year, good health and more long walks with my dog"); await z(300); await p.screenshot({ path: `${OUT}/day-${w}x${h}.png` });
        const q = await p.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), f = r(".ny-wish"), x = r(".login .box"); return { under: f.top - x.bottom, end: innerHeight - f.bottom, right: innerWidth - f.right, scroll: document.documentElement.scrollHeight - innerHeight }; }); ok(`${w}x${h}: the wish box is under the box and on the page`, q.under >= -2 && q.end >= 0 && q.right >= 0 && q.scroll <= 0, q);
        await p.click('.ny-wish small button'); await z(900); await p.screenshot({ path: `${OUT}/day-${w}x${h}-crackers.png` }); const a = await p.locator(".ny-acts").boundingBox(); ok(`${w}x${h}: both buttons fit`, a && a.x >= 0 && a.x + a.width <= w && a.y + a.height <= h, a); ok(`${w}x${h}: no page errors`, !p.errs.length, p.errs); await p.context().close();
      }
    },
    async still() { const p = await open(DAY, 1366, 768, "navy", { reducedMotion: "reduce" }); await p.fill("#ny-wish", "Peace"); await p.click(".ny-wish button[type=submit]"); await z(500); ok("reduce motion: the wish works, no firecrackers", /in the sky/.test(await p.innerText(".ny-sent")) && !(await see(p, ".ny-acts"))); await p.screenshot({ path: OUT + "/still.png" }); ok("no page errors (still)", !p.errs.length, p.errs); },
  };
  await Promise.all(Object.entries(jobs).map(([n, f]) => f().catch((e) => ok(n + " ran to its end", false, String(e).slice(0, 400)))));
  await b.close(); console.log(bad ? bad + " failed" : "all passed"); process.exit(bad ? 1 : 0);
})();
