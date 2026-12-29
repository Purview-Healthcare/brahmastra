/* Pictures of the Submission workflow chart, standard and by ledger (not a check; run by hand). Made-up names only. */
const { chromium } = require("playwright");
const path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
(async () => {
  const PORT = Number(process.env.BROWSER_PORT) || 8781; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); await routeCdn(p);
  await p.route(/supabase\.co|script\.google\.com/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  p.on("pageerror", (e) => console.log("ERR", e.message));
  await p.goto(url); await p.waitForTimeout(2500);
  const draw = (o) => p.evaluate((o) => { const d = document.getElementById("wfx") || document.body.appendChild(Object.assign(document.createElement("div"), { id: "wfx" })); window.__wfr = window.__wfr || ReactDOM.createRoot(d);
    const c = { id: "x", name: o.name, scope: o.scope, mine: o.scope.map((key) => ({ key, as: o.as || "std" })), people: Object.fromEntries(o.scope.map((k) => [k, { lead: "Sue Supervisor", workers: [] }])), checker: "", tat: { posting: 24, submission: 48, recheck: 24 }, ledger: o.ledger || {}, pms: false };
    window.__wfr.render(React.createElement(WfStandardModal, { key: JSON.stringify(o), c, onClose: () => {} })); }, o);
  for (const [n, o, w] of [["standard", { name: "Demo Clinic", scope: ["submission", "ar"] }], ["phone", { name: "Demo Clinic", scope: ["submission", "ar"] }, 390], ["naec", { name: "NAEC demo", scope: ["ar", "submission", "rejection"], ledger: { submission: true }, as: "lead" }], ["fax", { name: "Fax demo", scope: ["ar", "submission"], ledger: { fax: true }, as: "lead" }], ["rejection", { name: "Rejections demo", scope: ["rejection"] }], ["posting", { name: "Posting demo", scope: ["posting"] }]]) {
    await p.setViewportSize({ width: w || 1366, height: 768 }); await draw(o); await p.waitForTimeout(500);
    const s = p.locator(".wf-tabs button", { hasText: /Submission/ }); if (await s.count()) await s.first().click(); await p.waitForTimeout(300);
    console.log(n, JSON.stringify(await p.evaluate(() => { const s = document.querySelector(".wf-scroll"); return { scroll: s.scrollWidth - s.clientWidth, cut: [...document.querySelectorAll(".wf-n")].filter((x) => x.scrollHeight > x.clientHeight + 1 || [...x.children].some((k) => k.scrollHeight > k.offsetHeight + 2)).map((x) => x.innerText) }; })));
    await p.screenshot({ path: path.join(OUT, n + ".png") });
  }
  await b.close(); process.exit(0);
})();
