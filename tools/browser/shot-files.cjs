/* Pictures of the client card's Files table (2.199.0) (not a check; run by hand). Made-up people and claims only. */
const { chromium } = require("playwright");
const fs = require("fs"); const path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-03-01", email: "" }, o);
const SUN = "Sunrise Eye Care";
const FEED = [P({ emp_id: "M1", name: "Joseph Manager", position: "Manager", email: "joseph@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, reports_to: "Joseph Manager", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "D3", name: "Pat Postlead", position: "Team Lead", department: "Posting", project: SUN, reports_to: "Joseph Manager", email: "pat@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Pia Poster", department: "Posting", project: SUN, reports_to: "Pat Postlead", email: "pia@purview-healthcare.com" })];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = 8776; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route("https://qhbgshnqugxqiwdywsas.supabase.co/**", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, rows: FEED }) }));
  await p.route(/brahmastra_live/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.route(/script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms);
  const open = async (hash) => { await p.evaluate((h) => { location.hash = h; }, hash); await t(2500); };
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  await p.evaluate(async () => {
    const rpc = window.__rpc;
    const sun = (await rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
    const R = "Brahmastra Clients › Sunrise Eye Care", L = (k) => "https://purview.sharepoint.example/" + k;
    const sc = { ar: { id: "f1", link: L("ar"), path: R + " › Production › AR" }, posting: { id: "f2", link: L("p"), path: R + " › Production › Payment posting" }, submission: { id: "f3", link: L("s"), path: R + " › Production › Submission" },
      rejection: { id: "f4", link: L("r"), path: R + " › Production › Rejections" }, qa_ar: { id: "f5", link: L("qa"), path: R + " › QA › QA AR" }, qa_ev: { id: "f6", link: L("qe"), path: R + " › QA › QA EV" },
      qa_posting: { id: "f7", link: L("qp"), path: R + " › QA › QA Posting" }, qa_submission: { id: "f8", link: L("qs"), path: R + " › QA › QA Submission" }, eob: { id: "f9", link: L("eob"), path: R + " › Production › Payment posting › Denial EOBs" } };
    await window.__sql("UPDATE clients SET od_prod_json = ?, od_link = ?, od_inventory_link = ?, od_name = 'Sunrise Eye Care', od_drive_id = 'd1', od_folder_id = 'f0', scope_json = ? WHERE id = ?", JSON.stringify(sc), L("top"), L("inv"), JSON.stringify(["ar", "posting", "submission", "rejection"]), sun.id);
    const now = Date.now(), month = new Date(now + 330 * 60000).toISOString().slice(0, 7);
    await window.__sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at, path, web_url, item_id, drive_id, last_sync_at) VALUES ('lg-p', ?, 'posting', ?, 'December 2026', 'live', ?, ?, ?, 'i1', 'd1', ?)", sun.id, month, now, R + " › Production › Payment posting › Posting Ledger - Sunrise Eye Care - December 2026.xlsx", L("pl"), now - 120000);
    await window.__sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at, path, web_url, item_id, drive_id, last_sync_at) VALUES ('lg-s', ?, 'submission', ?, 'December 2026', 'would', ?, ?, ?, 'i2', 'd1', ?)", sun.id, month, now, R + " › Production › Submission › Submission Ledger - Sunrise Eye Care - December 2026.xlsx", L("sl"), now - 240000);
  });
  const sunId = await p.evaluate(async () => (await window.__rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name)).id);
  await open("#/clients?client_id=" + sunId); await t(2500);
  const card = p.locator(".card", { has: p.locator("text=Sunrise Eye Care") }).filter({ hasText: "Files: OneDrive" }).last();
  await card.locator("text=Files: OneDrive, ledgers, QA").first().click().catch((e) => console.log("files:", e.message)); await t(1800);
  const box = card.locator(".files-box").first(); await box.scrollIntoViewIfNeeded().catch(() => {}); await t(500);
  await box.screenshot({ path: path.join(OUT, "1-files-table.png") });
  await box.locator('tr[data-line="eob"] button:has-text("Edit")').click(); await t(900);
  await p.locator(".modal").first().screenshot({ path: path.join(OUT, "2-edit-path.png") }).catch(async () => p.screenshot({ path: path.join(OUT, "2-edit-path.png") }));
  await p.keyboard.press("Escape"); await t(400);
  await box.locator('summary[aria-label="Ledger steps"]').click(); await t(500);
  await box.screenshot({ path: path.join(OUT, "3-ledger-more-menu.png") });
  console.log("errors:", errs.slice(0, 5));
  await b.close(); process.exit(0);
})();
