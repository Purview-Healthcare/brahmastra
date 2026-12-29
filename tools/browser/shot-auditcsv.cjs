/* Check by hand of 2.256.0 / 2.302.0: Audit > Claims, Download CSV has Score Achieved, Score Deducted, Errors, Error Type and Auditor Comments. Made-up claims only. */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots"; fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const ok = (n, c, i) => { if (!c) bad++; console.log((c ? "  PASS " : "  FAIL ") + n + (c || i === undefined ? "" : " -> " + JSON.stringify(i).slice(0, 900))); };
(async () => {
  const PORT = Number(process.env.BROWSER_PORT) || 8797, srv = await serve(PORT), url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), ctx = await b.newContext({ viewport: { width: 1360, height: 900 }, acceptDownloads: true }); const p = await ctx.newPage(); await routeCdn(p);
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); const t = (ms) => p.waitForTimeout(ms);
  await p.goto(url); await t(3000); await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  // Aisha works two claims first
  await p.evaluate(async () => { const rpc = window.__rpc, mine = sessionStorage.getItem("brahmastra2:token"); window.__setToken((await rpc("auth.login", { email: "aisha@purview-healthcare.com", passHash: await window.__sha("brahmastra-demo") })).token);
    for (let i = 0; i < 2; i++) { const c = (await rpc("queue.next", {})).claim; await rpc("queue.complete", { id: c.id, desk: true, saag: { status: "Claim In Process", sub_status: "Need to allow some time", action: "EOB not Available/Requested EOB", bucket: "Payer", effective: "Pending-Collectible Insurance" }, note: { source: "Portal", findings: "Checked the payer portal, claim on file" } }); }
    window.__setToken(mine); });
  const d = await p.evaluate(async () => { const rpc = window.__rpc, me = await rpc("qaa.me"), r = await rpc("qaa.claims", {}); const free = r.rows.filter((x) => !x.own && !x.audit);
    if (free.length < 2) return { n: free.length, clients: me.clients }; const e = (await rpc("qaa.entry", { note_id: free[0].note_id })).errors.find((x) => x.crit === "M");
    await rpc("qaa.save", { note_id: free[0].note_id, errors: [{ key: e.key, note: "Appeal was needed, a resubmission was sent" }], qa_note: "Read the EOB first", suggestion: "Send the appeal", submit: true }); return { n: free.length, claim: free[0].claim_no, err: e.name }; });
  ok("one claim audited with an error", !!d.err, d);
  await p.evaluate(() => { location.hash = "#/qaaudit"; }); await t(4000);
  if (!(await p.locator('button:has-text("Suggested sample")').count())) { console.log(await p.evaluate(() => location.hash), (await p.locator("nav, .topbar, header").allInnerTexts()).join(" | ").slice(0, 600)); }
  const box = p.locator('select:has(option:text-is("Not audited")):has(option:text-is("Audited or not"))').first(); await box.selectOption(""); await p.click('button:has-text("All claims")'); await t(800);
  const row = p.locator(".card", { has: p.locator('button:has-text("Suggested sample")') }).last(); const w = p.waitForEvent("download"); await row.locator('button:has-text("Download CSV")').click(); const f = path.join(OUT, "audit-claims.csv"); await (await w).saveAs(f);
  const lines = fs.readFileSync(f, "utf8").replace(/^\ufeff/, "").split("\r\n"), mine = lines.find((l) => l.includes(d.claim) && l.includes("Appeal was needed"));
  console.log(lines[0]); console.log(mine);
  ok("the headings", /,Status,Score Achieved,Score Deducted,Errors,Error Type,Auditor Comments,Auditor,/.test(lines[0]), lines[0]);
  ok("the audited claim: score, points off, comments", !!mine && /\d%/.test(mine) && mine.includes(d.err) && mine.includes("Read the EOB first | Suggestion: Send the appeal"), mine);
  ok("no page errors", !errs.length, errs); await p.screenshot({ path: path.join(OUT, "audit-claims.png") });
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
