/* Browser check of the parts every page shares: Ctrl+K search, the bell, the phone layout (no page wider than a
   phone) and signing out after a quiet spell (shortened to a few seconds here).   node tools/browser/shell.cjs */
const { chromium } = require("playwright");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
(async () => {
  const PORT = Number(process.env.BROWSER_PORT) || 8767; // BROWSER_PORT lets two copies of the repo run their checks at once
  const srv = await serve(PORT);
  const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const p = await b.newPage({ viewport: { width: 1440, height: 950 } });
  await routeCdn(p);
  await p.addInitScript(() => { window.BRAHMASTRA_IDLE_MIN = 0.15; });   // 9 seconds, the warning in the last 4.5
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms);
  const results = []; const ok = (name, cond, info) => { results.push(!!cond); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 300))); };
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const busy = setInterval(() => p.mouse.move(100 + Math.random() * 200, 300).catch(() => {}), 1500);   // stay active while checking the rest
  for (let k = 0; k < 4; k++) { const x = p.locator('.overlay button:has-text("Later"), .overlay button:has-text("Skip for now")').first(); if (await x.count()) { await x.click().catch(() => {}); await t(400); } }
  await p.keyboard.press("Control+k"); await t(400);
  ok("Ctrl+K opens the search", await p.locator(".cmdk input").count());
  await p.keyboard.type("dash"); await t(300); await p.keyboard.press("Enter"); await t(1200);
  ok("typing a page name and Enter goes there", /#\/dashboard/.test(p.url()) && !(await p.locator(".cmdk").count()), p.url());
  await p.keyboard.press("Control+k"); await t(300); await p.keyboard.type("77"); await t(1500);
  const n = await p.locator(".cmdk-item").count();
  ok("claims are found by number", n > 0, n);
  await p.keyboard.press("Enter"); await t(2000);
  ok("Enter opens the claim", await p.locator('.overlay .modal').count() && !(await p.locator(".cmdk").count()));
  await p.keyboard.press("Escape"); await p.locator('.overlay button:has-text("Close")').first().click().catch(() => {}); await t(500);
  await p.click('button[aria-label^="Notifications"]'); await t(500);
  ok("the bell opens its list", await p.locator(".bell-menu").count());
  await p.click("body", { position: { x: 30, y: 600 } }); await t(300);
  // Everything you can do (page 2.264.0): the groups, one feature opened with its steps, then back to Ask
  await p.click(".help-fab"); await t(400); await p.click('.help-seg button:has-text("Everything you can do")'); await t(200);
  ok("Sarthi lists everything you can do, in groups", (await p.locator(".help-gt").count()) >= 5);
  await p.locator(".help-gt").nth(1).click(); await t(200); await p.locator(".help-gl .help-t").first().click(); await t(200);
  ok("a feature opens with its steps", (await p.locator(".help-gl .help-item.on ol li").count()) >= 2);
  await p.keyboard.press("Escape"); await t(300);
  // Sarthi (page 2.187.0): a plain question, Where to click, and Show me the way lights each button until the page is reached
  await p.click(".help-fab"); await t(400); await p.fill(".help-q", "how do I give claims to billers"); await t(400);
  ok("Sarthi shows where to click for a plain question", /Work\s*›\s*Inventory & allocation/.test(await p.locator(".help-way").first().innerText().catch(() => "")));
  await p.click('.help-body button:has-text("Show me the way")'); await t(700);
  const lit = [];
  for (let k = 0; k < 5 && (await p.locator(".sg-ring").count()); k++) { lit.push((await p.locator(".sg-path li.on").innerText().catch(() => "")).trim()); const bx = await p.locator(".sg-ring").boundingBox(); await p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2); await t(1200); }
  ok("Show me the way lights Work, then Inventory & allocation, and arrives", lit.join(" | ") === "Work | Inventory & allocation" && /#\/inventory/.test(p.url()) && (await p.locator('.sg-h:has-text("You are there")').count()) > 0, { lit, url: p.url() });
  await p.keyboard.press("Escape"); await t(300);
  ok("Esc ends the guide", !(await p.locator(".sarthi-guide").count()));
  await p.setViewportSize({ width: 390, height: 844 });
  const wide = [];
  for (const v of ["dashboard", "live", "attention", "teamtoday", "claims", "inventory", "client", "portfolio", "audit", "team", "clients", "raci", "reports", "templates", "settings"]) {
    await p.evaluate((x) => { location.hash = "#/" + x; }, v); await t(1500);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    if (sw > 392) wide.push(v + " " + sw);
  }
  ok("no page is wider than a phone", !wide.length, wide);
  await p.setViewportSize({ width: 1440, height: 950 });
  clearInterval(busy); await t(800);
  await p.waitForSelector(".idle-warn", { timeout: 9000 }).catch(() => {});
  ok("a quiet spell shows the sign-out warning", await p.locator(".idle-warn").count());
  await p.mouse.move(400, 400); await p.mouse.move(420, 410); await t(300);
  ok("moving the mouse keeps the person signed in", !(await p.locator(".idle-warn").count()) && (await p.locator(".topbar").count()));
  await p.waitForSelector(".topbar", { state: "detached", timeout: 15000 }).catch(() => {});
  // a plain wait (the page's content policy blocks code made from text, which waitForFunction uses)
  for (let i = 0; i < 25 && !/without activity/.test(await p.innerText("body").catch(() => "")); i++) await t(200);
  ok("staying quiet signs them out, and says why", (await p.locator(".topbar").count()) === 0 && /without activity/.test(await p.innerText("body")));
  // a link opened in a new tab (an email's link, a claim's link): the sign-in comes first, then the page the link names (2.279.0)
  await p.goto("about:blank"); await p.goto(url + "#/doubts"); await p.click('button:has-text("Email & password")'); await p.locator('.login form button[type="submit"], .login .btn.primary').first().click();
  await p.waitForSelector(".topbar", { timeout: 15000 }).catch(() => {}); await p.waitForSelector('h1:has-text("Ask a doubt")', { timeout: 6000 }).catch(() => {});
  ok("a link opened while signed out opens its page after the sign-in", await p.locator('h1:has-text("Ask a doubt")').count());
  ok("no script errors", !errs.length, errs);
  await b.close(); srv.close();
  const failed = results.filter((x) => !x).length;
  console.log(`\nshell: ${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
