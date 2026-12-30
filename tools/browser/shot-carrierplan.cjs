/* Pictures of Carrier and Plan as two columns in the desks' Download CSV, and of Plan among a client's report columns (not a check; run by hand;
   server 2.277.0 / page 2.323.0). Made-up claims only. */
const { chromium } = require("playwright"), XLSX = require("xlsx"), path = require("path"), fs = require("fs");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots"; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const PORT = Number(process.env.BROWSER_PORT) || 8796; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 950 }, deviceScaleFactor: 2, acceptDownloads: true }), p = await ctx.newPage(); await routeCdn(p);
  await p.route(/brahmastra_live|script\.google\.com|supabase\.co/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); const t = (ms) => p.waitForTimeout(ms);
  await p.goto(url); await t(3000); await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  console.log(await p.evaluate(async () => {
    const id = (await window.__rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name)).id, h = (await window.__rpc("claims.list", { client_id: id, state: "open", page_size: 12 })).rows.map((c) => ({ claim_id: c.id, client_id: id })), D = Date.now();
    for (let i = 0; i < h.length; i++) await window.__sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, due_at) VALUES (?, ?, ?, 'submission', 'pending', ?, ?)", "cp" + i, h[i].claim_id, id, D - i * 60000, D + 864e5);
    await window.__sql("UPDATE clients SET name = 'NAEC (demo)' WHERE id = ?", id);
    const P = [["BLUE CROSS BLUE SHIELD OF NEW YORK EMPIRE", "HealthPlus"], ["SUPERIOR VISION SERVICES", "Versant Health"], ["EYEMED", "Eyemed Manual Plan"], ["VSP", "VSP CHOICE PLAN"], ["Aetna", "AETNA Choice POS II"]];
    let i = 0; for (const x of h) { const q = P[i % 5]; await window.__sql("UPDATE claims SET claim_no = ?, patient = ?, payer = ?, carrier = ?, plan = ? WHERE id = ?", "DEMO-" + (1001 + i), "Testpatient " + (i + 1), q[0], q[1], q[1], x.claim_id); i++; }
    return h.length + " submission hand-offs, " + h.filter((x) => x.client_id === id).length + " of the first client";
  }));
  await t(9000); await p.reload(); await t(5000);
  await p.evaluate(() => { location.hash = "#/handoffs?type=submission"; }); await t(4000);
  const subTab = p.locator('.main button:has-text("Submission")').first(); if (await subTab.count()) { await subTab.click(); await t(2500); }
  await p.screenshot({ path: path.join(OUT, "0-desk.png") });
  const w = p.waitForEvent("download", { timeout: 30000 }); await p.locator('.main button:has-text("Download CSV")').first().click(); const f = path.join(OUT, "desk.csv"); await (await w).saveAs(f);
  const rows = XLSX.utils.sheet_to_json(XLSX.read(fs.readFileSync(f, "utf8").replace(/^\uFEFF/, ""), { type: "string", raw: true }).Sheets.Sheet1, { header: 1, defval: "" }); console.log(rows[0].join(" | "));
  const at = ["Client", "Date", "Patient", "Invoice", "Carrier", "Plan", "Balance", "Location"].map((h) => rows[0].indexOf(h)).filter((i) => i >= 0), L = (n) => (n > 25 ? "A" + String.fromCharCode(39 + n) : String.fromCharCode(65 + n)), esc = (v) => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;"), on = (i) => ["Carrier", "Plan"].includes(rows[0][i]);
  const pg = await ctx.newPage(); await pg.setContent(`<style>body{font:14px Segoe UI,Arial,sans-serif;margin:0;padding:22px;background:#fff;display:inline-block}h3{margin:0 0 10px}table{border-collapse:collapse;font-size:13px}td,th{border:1px solid #cfd6dd;padding:6px 10px;white-space:nowrap;text-align:left}.l td{background:#f1f3f5;color:#6b7580;text-align:center}th{background:#111B4D;color:#fff}th.f{background:#0B7A75}td.f{background:#e4f5f3}</style><h3>Submission desk, Download CSV (demo data)</h3><table><tr class="l">${at.map((i) => `<td>${L(i)}</td>`).join("")}</tr><tr>${at.map((i) => `<th class="${on(i) ? "f" : ""}">${esc(rows[0][i])}</th>`).join("")}</tr>${rows.slice(1, 9).map((r) => `<tr>${at.map((i) => `<td class="${on(i) ? "f" : ""}">${esc(r[i])}</td>`).join("")}</tr>`).join("")}</table>`);
  await pg.locator("body").screenshot({ path: path.join(OUT, "1-download-csv.png") });
  await p.bringToFront(); await p.evaluate(() => { location.hash = "#/clients"; }); await t(2500); await p.click('button:has-text("Add client")'); await t(800);
  const M = p.locator(".overlay .modal").last(); await M.locator('label.scope-opt:has-text("Submission")').click(); await M.locator('label.scope-opt:has-text("AR follow-up")').click().catch(() => {}); await t(300);
  await M.locator("#pstep-cols > summary").click(); await t(1500); const s = M.locator(".cols-steps button"); console.log((await s.allInnerTexts()).join(" / "));
  await M.locator('.cols-steps button:has-text("Production")').last().click().catch(() => {}); await t(500);
  await M.locator(".xl-head").evaluate((e) => { e.scrollLeft = 99999; }).catch(() => {}); await M.locator("#pstep-cols").screenshot({ path: path.join(OUT, "2-report-columns.png") });
  console.log("errors:", errs); await b.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
