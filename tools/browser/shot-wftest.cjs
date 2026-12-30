/* Pictures + checks of Manage > Workflow test (owner, 30 Dec 2026; run by hand). First the runs, as the server saves them:
   mkdir -p /tmp/wft && WFT_DUMP=/tmp/wft node tools/tests/suite272.mjs   then   DUMP=/tmp/wft node tools/browser/shot-wftest.cjs
   Made-up people and claims only. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots", DUMP = process.env.DUMP || "/tmp/wft", read = (n) => fs.readFileSync(path.join(DUMP, n + ".json"), "utf8");
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = 8792; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage(); await routeCdn(p);
  await p.route(/supabase\.co/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, rows: [] }) }));
  await p.route(/script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: "{}" }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); const t = (ms) => p.waitForTimeout(ms); let bad = 0;
  const ok = (n, c, x) => { console.log((c ? "PASS " : "FAIL ") + n + (c || x === undefined ? "" : " -> " + String(x).slice(0, 500))); if (!c) bad++; };
  await p.goto(url); await t(3000); await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const see = async (run, last) => { await p.evaluate(async ([run, last]) => { const sql = window.__sql; await sql("DELETE FROM settings WHERE key IN ('wft_run', 'wft_last')");
      if (run) await sql("INSERT INTO settings (key, value_json) VALUES ('wft_run', ?)", run); if (last) await sql("INSERT INTO settings (key, value_json) VALUES ('wft_last', ?)", last); await window.__flush(); }, [run, last]);
    await p.goto(url + "#/wftest"); await p.reload(); await t(3500); await p.evaluate(() => { document.querySelectorAll(".wft button[disabled]").forEach((x) => { x.disabled = false; }); }); return p.innerText(".wft"); };
  const shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png"), fullPage: true });
  let x = await see(null, null); ok("empty: says it runs on the live site only", /live site only/.test(x), x);
  x = await see(read("running"), read("passed")); ok("a run that is on", /Running since/.test(x) && /Testpatient Alpha/.test(x) && /REC way/.test(x), x); await shot("1-running");
  x = await see(null, read("passed")); ok("all right", /All right\./.test(x) && !/✕/.test(x), x); await shot("2-all-right");
  for (const w of ["NAEC way", "All other clients"]) { await p.click(`.wft .chip:has-text("${w}")`); await t(400); x = await p.innerText(".wft"); ok(w + " opens", /Testpatient/.test(x)); } await shot("2b-one-sheet");
  x = await see(null, read("failed")); ok("something wrong: in red, who has it and who should", /Not reported as live/.test(x) && /What should happen/i.test(x) && /✕/.test(x), x); await shot("3-wrong");
  ok("Real clients at the end", /Real clients: who has the open claims/.test(x) && !/Loading/.test(x));
  await p.setViewportSize({ width: 390, height: 844 }); await t(800); const w = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok("fits a phone", w <= 1, w); await shot("4-phone");
  ok("no page error", !errs.length, errs.join(" | ")); await b.close(); console.log(bad ? bad + " failed" : "all passed"); process.exit(bad ? 1 : 0);
})();
