/* Pictures + checks of Delete on a To do task (owner, 27 Dec 2026; run by hand). Sample data only. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = Number(process.env.PORT || 8787); await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }), p = await ctx.newPage(); await routeCdn(p);
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms); let bad = 0; const ok = (n, c, x) => { console.log((c ? "PASS " : "FAIL ") + n + (c || x === undefined ? "" : " -> " + String(x).slice(0, 400))); if (!c) bad++; };
  const shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png"), clip: { x: Math.max(0, bx.x - 40), y: 0, width: Math.min(bx.width + 80, 1280 - Math.max(0, bx.x - 40)), height: 640 } }); let bx;
  await p.goto(url); await t(3000); await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  await p.evaluate(async () => { const r = window.__rpc, me = (await r("auth.me")).user; localStorage.setItem("brahmastra2:morning:" + me.id, new Date(Date.now() + 19800000).toISOString().slice(0, 10));
    for (const x of ["Call the clinic about the fee schedule", "Send the January leave plan", "Ask IT for a headset"]) await r("bell.add", { text: x }); await r("bell.add", { text: "Weekly count", remind: "tomorrow", repeat: "week" }); await window.__flush(); });
  await p.reload(); await t(4000); await p.addStyleTag({ content: ".help-bot{visibility:hidden!important}" });
  const lines = () => p.locator(".bell-menu .bell-t").allInnerTexts(), del = (x) => p.locator(`.bell-line:has-text("${x}") button.del`), H = (x) => p.locator(`.bell-line:has-text("${x}")`).evaluate((e) => e.getBoundingClientRect().height);
  await p.click(".bell-tab>button"); await t(600); bx = await p.locator(".bell-menu").boundingBox(); const l0 = await lines(), num = await p.innerText(".bell-tab>button"); ok("a Delete on every own task", (await p.locator(".bell-line button.del").count()) === 3, l0.join("|")); await shot("1-delete-on-each-task");
  // the effect, frame by frame: the animation is held at a moment
  // (the page waits 480 ms, then takes the line off: here it waits 9 s, so the pictures are in time)
  await p.evaluate(() => { const st = window.setTimeout; window.__st = st; window.setTimeout = (f, ms, ...r) => st(f, ms === 480 ? 9000 : ms, ...r); });
  const h0 = await H("January leave"); const seek = (ms) => p.evaluate((m) => document.getAnimations().filter((a) => /^bell/.test(a.animationName)).forEach((a) => { a.pause(); a.currentTime = m; }), ms);
  await del("January leave").evaluate((e) => { window.__hold = setInterval(() => document.getAnimations().filter((a) => /^bell/.test(a.animationName) && a.playState === "running").forEach((a) => { a.pause(); window.__held = true; }), 1); e.click(); });
  for (let i = 0; i < 60 && !(await p.evaluate(() => window.__held)); i++) await t(20); const hs = [];
  for (const [i, ms] of [150, 280, 390].entries()) { await seek(ms); hs.push(await H("January leave").catch(() => -1)); await shot("2-effect-" + (i + 1)); }
  ok("the line squeezes in, then closes up", hs[0] === h0 && hs[2] >= 0 && hs[2] < h0 / 2, [h0, ...hs].join()); await p.evaluate(() => clearInterval(window.__hold)); await p.waitForSelector(".bell-undo"); await t(400);
  ok("gone, with Undo", !(await lines()).includes("Send the January leave plan") && /Deleted: Send the January leave plan/.test(await p.innerText(".bell-undo"))); ok("the number on the tab goes down", (await p.innerText(".bell-tab>button")) !== num); await shot("3-deleted-with-undo");
  await p.click(".bell-undo button"); await t(1500); ok("Undo brings it back, full height", (await lines()).join() === l0.join() && (await H("January leave")) === h0 && !(await p.locator(".bell-undo").count()), (await lines()).join("|"));
  // GIF=1: the frames of a delete and an Undo, with a pointer drawn in; frames.txt says how long each one stays (for ffmpeg's concat)
  if (process.env.GIF) {
    const dir = path.join(OUT, "gif"), list = []; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    await p.evaluate(() => { const c = document.createElement("div"); c.id = "ptr"; c.style.cssText = "position:fixed;z-index:9999;pointer-events:none;left:0;top:0"; c.innerHTML = '<svg width="22" height="26" viewBox="0 0 22 26"><path d="M2 2l0 19 5-5 4 8 4-2-4-8 7 0z" fill="#111" stroke="#fff" stroke-width="1.6"/></svg>'; document.body.appendChild(c); });
    const at = (x, y, down) => p.evaluate(([x, y, d]) => { const c = document.getElementById("ptr"); c.style.transform = `translate(${x}px,${y}px) scale(${d ? 0.8 : 1})`; }, [x, y, down]), clip = { x: bx.x - 14, y: bx.y - 50, width: bx.width + 26, height: 500 };
    const f = async (sec) => { const n = String(list.length).padStart(3, "0") + ".png"; await p.screenshot({ path: path.join(dir, n), clip }); list.push([n, sec]); }, mid = async (l) => { const r = await l.boundingBox(); return [r.x + r.width / 2 - 3, r.y + r.height / 2 - 2]; };
    let pos = [bx.x + 330, bx.y + 330]; const move = async (to) => { for (let i = 1; i <= 8; i++) { const k = 1 - (1 - i / 8) ** 2; await at(pos[0] + (to[0] - pos[0]) * k, pos[1] + (to[1] - pos[1]) * k); await f(0.04); } pos = to; await f(0.35); await at(...to, true); await f(0.12); await at(...to); };
    const hold = () => p.evaluate(() => { window.__held = false; window.__hold = setInterval(() => document.getAnimations().filter((a) => /^bell/.test(a.animationName) && a.playState === "running").forEach((a) => { a.pause(); window.__held = true; }), 1); }), play = async (end) => { for (let i = 0; i < 60 && !(await p.evaluate(() => window.__held)); i++) await t(20); for (let ms = 0; ms < end; ms += 40) { await seek(ms); await f(0.05); } await p.evaluate(() => { clearInterval(window.__hold); document.getAnimations().filter((a) => /^bell/.test(a.animationName)).forEach((a) => a.finish()); }); };
    await at(...pos); await f(1); const d = del("January leave"); await move(await mid(d)); await hold(); await d.evaluate((e) => e.click()); await play(460); await p.waitForSelector(".bell-undo"); await t(400); await f(1.5);
    const u = p.locator(".bell-undo button"); await move(await mid(u)); await hold(); await u.evaluate((e) => e.click()); await play(400); await t(500); await f(1.6); await p.evaluate(() => document.getElementById("ptr").remove());
    fs.writeFileSync(path.join(dir, "frames.txt"), list.map(([n, s]) => `file ${n}\nduration ${s}`).join("\n") + `\nfile ${list[list.length - 1][0]}\n`); ok("GIF frames", list.length > 30);
  }
  await p.evaluate(() => { window.setTimeout = window.__st; });
  await del("Send the January").click(); await del("Ask IT").click(); await t(1500); ok("two quick deletes", (await lines()).length === l0.length - 2, (await lines()).join("|")); await del("Call the clinic").click(); await t(1200); ok("list still open", await p.locator(".bell-menu").count()); await shot("4-all-deleted"); await t(8200); ok("Undo goes after 8 seconds", !(await p.locator(".bell-undo").count()));
  await p.locator('.bell-menu>.bell-chips button:has-text("Reminders")').first().click(); await t(300); await shot("5-reminder"); await del("Weekly count").click(); await t(1200); ok("a repeating reminder", !(await lines()).includes("Weekly count"));
  await p.locator('.bell-menu>.bell-chips button:has-text("Notifications")').first().click(); await t(300); ok("no Delete on notifications", !(await p.locator("button.del").count()));
  await p.emulateMedia({ reducedMotion: "reduce" }); await p.evaluate(() => window.__rpc("bell.add", { text: "Plain task" }).then(() => window.__flush())); await p.reload(); await t(4000); await p.setViewportSize({ width: 390, height: 844 }); await t(500); await p.click(".bell-tab>button"); await t(500); await p.locator('.bell-menu>.bell-chips button:has-text("To do")').first().click(); await del("Plain task").click(); await t(1200);
  ok("a phone with less motion: deleted, nothing wider than the list", !(await lines()).includes("Plain task") && await p.evaluate(() => { const m = document.querySelector(".bell-menu"); return m.scrollWidth <= m.clientWidth + 1; })); await p.screenshot({ path: path.join(OUT, "6-phone.png") });
  ok("no page error", !errs.length, errs.join(" | ")); await b.close(); console.log(bad ? bad + " failed" : "all passed"); process.exit(bad ? 1 : 0);
})();
