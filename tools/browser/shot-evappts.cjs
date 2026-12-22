/* Pictures of EV > Upload appointments (2.210.0) (not a check; run by hand). Made-up people only, a fake OneDrive. */
const { chromium } = require("playwright");
const fs = require("fs"); const path = require("path");
const { prepareDemo, serve, routeCdn, REPO } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
(async () => {
  const { fakeOneDrive, rawReport } = await import("../tests/evmonth-kit.mjs");
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = 8779; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const js = path.join(__dirname, "..", "..", "app", "app-test.js"); fs.writeFileSync(js, fs.readFileSync(js, "utf8").replace("DEMO:true,", 'MS_TENANT_ID:"t",MS_CLIENT_ID:"c",MS_CLIENT_SECRET:"s",DEMO:true,'));
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 2 }), p = await ctx.newPage(); await routeCdn(p);
  const OD = fakeOneDrive(), cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
  await p.route(/login\.microsoftonline\.com/, (r) => r.fulfill({ headers: cors, contentType: "application/json", body: '{"access_token":"t"}' }));
  await p.route(/graph\.microsoft\.com/, (r) => { const q = r.request(); if (q.method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors }); const x = OD.call(q.url(), q.method(), /content/.test(q.url()) ? q.postDataBuffer() : q.postData()); return r.fulfill({ status: x.status, headers: cors, contentType: "application/json", body: x.body }); });
  await p.route(/supabase\.co|brahmastra_live|script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: '{"ok":false}' }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms);
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  await p.evaluate(async () => { const c = (await window.__rpc("clients.list")).clients[0], me = (await window.__rpc("auth.me")).user; await window.__sql("UPDATE clients SET name = 'NAEC', od_name = '', scope_json = '[\"ar\",\"ev\"]', ev_mode = 'person', ev_lead = ? WHERE id = ?", me.id, c.id); });
  const FIRST = ["Maria", "David", "Asha", "John", "Rosa", "Peter", "Nina", "Omar"], LAST = ["Sample", "Example", "Testcase", "Placeholder", "Demo", "Mockup"], VIS = ["92004 - Comprehensive Exam - New Pt", "92014 - Comprehensive Exam - Existing", "92012 - Intermediate Exam - Exist Pt"], INS = ["EyeMed/AETNA", "", "", "Davis Vision/Fidelis Care New York", "", "1199 Local Benefit Fund"];
  const list = []; for (let i = 0; i < 60; i++) { const day = "2027-01-" + String(4 + Math.floor(i / 6)).padStart(2, "0"), time = 10 + (i % 6) + ":15"; list.push(i % 12 === 11 ? [day, time, "Non-patient Appt", "", "Not Specified", "Scheduled"] : [day, time, `${LAST[i % 6]}, ${FIRST[(i * 5 + Math.floor(i / 8)) % 8]}`, `${1 + (i % 12)}/${1 + (i % 28)}/${1950 + i}`, VIS[i % 3], i % 13 === 7 ? "Canceled" : "Scheduled", INS[i % 6], i % 6 === 2 ? "Eyefinity scheduled - online\nSelected Insurance: VSP" : ""]); }
  await p.evaluate(() => { location.hash = "#/dentalev"; }); await t(3500);
  await p.click('button.chip:has-text("Upload appointments")'); await t(800);
  const upload = async (l) => { await p.setInputFiles('input[aria-label="Raw PMS report"]', { name: "EV_PMS Report.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: Buffer.from(rawReport(l)) }); await p.waitForSelector("text=Upload to the sheet", { timeout: 20000 }); await t(600); };
  const shot = (n) => p.screenshot({ path: path.join(OUT, n), fullPage: true });
  await upload(list.slice(0, 40)); await shot("1-check.png");
  await p.click('button.btn.primary:has-text("Upload to the sheet")'); await p.waitForSelector("text=Please start working", { timeout: 20000 }); await t(4200); await shot("2-added.png");
  await upload(list); await shot("3-next-day.png"); console.log("names on the page?", /Testcase|Placeholder|Mockup/.test(await p.innerText("body")));
  await p.setViewportSize({ width: 390, height: 844 }); await t(500); await shot("4-phone.png");
  console.log("wide?", await p.evaluate(() => document.documentElement.scrollWidth), "errors:", errs.slice(0, 5));
  await b.close(); process.exit(0);
})();
