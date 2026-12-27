/* Checks and film frames of the theme wipe (owner, 27 Dec 2026; run by hand). Sample data only.
   The animations are stopped and stepped by hand, so every frame is exact. OUT = folder, W / H = window size. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots", W = Number(process.env.W || 1280), H = Number(process.env.H || 720);
(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const PORT = Number(process.env.PORT || 8788); await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const p = await (await b.newContext({ viewport: { width: W, height: H } })).newPage(); await routeCdn(p);
  await p.route(/supabase\.co|script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: '{"ok":true,"rows":[],"holidays":[]}' }));
  if (process.env.STYLE) await p.route(/app-test\.js/, (r) => r.fulfill({ contentType: "application/javascript", body: fs.readFileSync(path.join(__dirname, "..", "..", "app", "app-test.js"), "utf8").replace('WIPE_STYLE="blob"', 'WIPE_STYLE="' + process.env.STYLE + '"') }));   // STYLE=brush or circle films the other looks
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms); let bad = 0, n = 0;
  const ok = (name, c, x) => { console.log((c ? "PASS " : "FAIL ") + name + (c || x === undefined ? "" : " -> " + JSON.stringify(x))); if (!c) bad++; };
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  await t(9000);   // the New Year fireworks after sign in are over
  await p.evaluate(() => { location.hash = "#/settings"; }); await p.waitForSelector(".theme-opt"); await t(1500);
  const anims = () => p.evaluate(() => document.getAnimations().filter((a) => a.effect && /view-transition/.test(a.effect.pseudoElement || "")).length);
  const state = () => p.evaluate(() => ({ theme: document.documentElement.getAttribute("data-theme") || "light", on: document.querySelector(".theme-opt.on .nm").textContent, saved: JSON.parse(localStorage.getItem("brahmastra:prefs")).theme, cls: document.documentElement.className }));
  const frame = () => p.screenshot({ type: "jpeg", quality: 93, path: path.join(OUT, String(n++).padStart(3, "0") + ".jpg") });
  const pick = (l) => p.evaluate((x) => [...document.querySelectorAll(".theme-opt")].find((e) => e.querySelector(".nm").textContent.startsWith(x)).click(), l);
  let was = ["light", "Light"];
  for (const [label, key] of [["Navy", "navy"], ["Gold", "gold"], ["Light", "light"]]) {
    for (let i = 0; i < 20; i++) await frame();
    await p.evaluate(() => { const o = document.startViewTransition; document.startViewTransition = function (f) { document.startViewTransition = o; const v = o.call(document, () => { window.__old = [document.documentElement.getAttribute("data-theme") || "light", document.querySelector(".theme-opt.on .nm").textContent]; return f(); }); window.__held = false;
      v.ready.then(() => setTimeout(() => { window.__a = document.getAnimations().filter((a) => /view-transition/.test((a.effect && a.effect.pseudoElement) || "")); window.__a.forEach((a) => a.pause()); window.__held = true; }, 0)); return v; }; });
    await pick(label); for (let i = 0; i < 100 && !(await p.evaluate(() => window.__held)); i++) await t(30);
    ok(label + ": the wipe plays", (await anims()) >= 1, await anims());
    const old = await p.evaluate(() => window.__old); ok(label + ": the old side is still the old theme", old[0] === was[0] && old[1].startsWith(was[1]), old); was = [key, label];
    const dur = await p.evaluate(() => window.__a[0].effect.getTiming().duration);
    for (let ms = 0; ms <= dur; ms += 100 / 3) { await p.evaluate((x) => window.__a.forEach((a) => { a.currentTime = x; }), ms); await frame(); }
    await p.evaluate(() => { const a = window.__a[0]; a.currentTime = a.effect.getTiming().duration - 1; }); fs.writeFileSync(path.join(OUT, "end-" + key + ".png"), await p.screenshot());
    await p.evaluate(() => window.__a.forEach((a) => a.finish())); await t(600);
    fs.writeFileSync(path.join(OUT, "after-" + key + ".png"), await p.screenshot()); const s = await state(); ok(label + ": theme on, saved, nothing left behind", s.theme === key && s.saved === key && s.on.startsWith(label) && !/wiping/.test(s.cls), s);
  }
  for (let i = 0; i < 6; i++) await frame();
  // two fast clicks: the last one wins, nothing is left behind
  await pick("Navy"); await t(250); await pick("Gold"); await t(2600); let s = await state(); ok("two fast clicks: the last one wins", s.theme === "gold" && s.saved === "gold" && s.on.startsWith("Gold") && !s.cls.includes("wiping"), s);
  ok("saved to the account", (await p.evaluate(async () => (await window.__rpc("auth.me")).user.prefs.theme)) === "gold");
  await pick("Gold"); ok("the same theme again: no wipe", !(await anims()));
  await p.click('.seg2 button:has-text("Larger")'); await t(80); ok("text size: no wipe", !(await anims())); await p.click('.seg2 button:has-text("Normal")'); await t(800);
  await p.emulateMedia({ reducedMotion: "reduce" }); await pick("Light"); s = await state(); ok("less motion: changes at once", s.theme === "light" && !(await anims()), s);
  await p.emulateMedia({ reducedMotion: "no-preference" }); await p.evaluate(() => { document.startViewTransition = undefined; }); await pick("Navy"); await t(50); s = await state(); ok("old browser: changes at once", s.theme === "navy", s);
  ok("no page error", !errs.length, errs); await b.close(); console.log(bad ? bad + " failed" : "all passed", n, "frames"); process.exit(bad ? 1 : 0);
})();
