/* Pictures of the bucket of a claim sent to Payment posting: the work form, the claim with Posting, the claim posted (feedback of
   30 Dec 2026; run by hand). Made-up people and patients only. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots", PORT = Number(process.env.PORT || 8791);
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care";
const FEED = [P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, email: "tina@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: SUN, reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Pia Poster", department: "Posting", project: SUN, email: "pia@purview-healthcare.com" })];
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 950 } }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route("https://qhbgshnqugxqiwdywsas.supabase.co/**", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, rows: FEED }) }));
  await p.route(/brahmastra_live|script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); const t = (ms) => p.waitForTimeout(ms);
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const d = await p.evaluate(async (FEED) => {
    const rpc = window.__rpc, sha = window.__sha; await rpc("roster.syncShastra"); const tk = {};
    const us = (await rpc("users.list")).users, U = (n) => us.find((u) => u.name === n).id;
    for (const f of FEED) { await rpc("auth.firstPassword", { user_id: U(f.name), passHash: await sha("pw-demo-1") }).catch(() => {}); tk[f.emp_id] = (await rpc("auth.login", { email: f.email, passHash: await sha("pw-demo-1") })).token; }
    const sun = (await rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
    await rpc("clients.saveResponsibility", { client_id: sun.id, dept: "posting", mode: "person", lead: U("Pia Poster") });
    const cs = (await rpc("claims.list", { client_id: sun.id, state: "open", page_size: 60 })).rows.filter((c) => c.claim_no && !c.assigned_to).slice(0, 3);
    await rpc("alloc.apply", { client_id: sun.id, assignments: cs.map((c) => ({ id: c.id, user_id: U("Arun Agent") })) });
    const saag = { status: "Claim Paid", sub_status: "EOB Available", action: "Need to Post/Posting Correction", bucket: "Closed", effective: "AR Closed-Pending Posting" };
    for (const c of cs.slice(0, 2)) { await rpc("attachments.add", { claim_id: c.id, name: "eob.pdf", type: "application/pdf", data: btoa("%PDF-1.4 demo") });
      await rpc("queue.complete", { id: c.id, saag, note: { source: "Portal", findings: "Paid per EOB, please post the payment", remit: { mode: "eob" } } }); }
    const h = (await rpc("handoffs.list", { dept: "posting", view: "open" })).rows.find((x) => x.claim_id === cs[1].id);
    await rpc("handoffs.close", { id: h.id, outcome: "complete", proof: { date: new Date().toISOString().slice(0, 10), ref: "CHK-1", allowed: String(cs[1].balance), paid: String(cs[1].balance), adjustment: "0" }, note: "Posted" });
    await window.__flush();
    return { tk, cs, b: (await rpc("claims.list", { client_id: sun.id, page_size: 300 })).rows.filter((x) => cs.some((c) => c.id === x.id)).map((x) => [x.claim_no, x.state, x.last_bucket, x.last_effective]) };
  }, FEED);
  console.log(JSON.stringify(d.b));
  await p.evaluate((k) => window.__setToken(k), d.tk.T1); await p.reload(); await t(3500);
  for (const [i, nm] of [[0, "2-with-posting"], [1, "3-posted"]]) {
    await p.evaluate((id) => { location.hash = "#/claims?claim=" + id; }, d.cs[i].id); await t(2500);
    if (!(await p.locator(".overlay").count())) { await p.keyboard.press("Control+k"); await t(500); await p.keyboard.type(d.cs[i].claim_no); await t(1500); await p.keyboard.press("Enter"); await t(2500); }
    await p.screenshot({ path: path.join(OUT, nm + ".png") }); await p.keyboard.press("Escape"); await t(600);
  }
  await p.evaluate((k) => window.__setToken(k), d.tk.A1); await p.reload(); await t(3500);
  await p.evaluate(() => { location.hash = "#/myday"; }); await t(2500);
  await p.screenshot({ path: path.join(OUT, "0-day.png") });
  const row = p.locator(`.main tr:has-text("${d.cs[2].claim_no}")`).first(); if (await row.count()) { await row.click(); await t(2500); }
  const pick = async (label, v) => { const f = p.locator(`.field:has-text("${label}") .combo-ctl`).first(); await f.click(); await t(200); await p.keyboard.type(v); await t(300); await p.locator(`.combo-item:has-text("${v}")`).first().click(); await t(400); };
  try { await pick("Status", "Claim Paid"); await pick("Sub-status", "EOB Available"); await pick("Action", "Need to Post"); await p.locator(".desk-note").first().scrollIntoViewIfNeeded(); } catch (e) { console.log("form: " + String(e).slice(0, 300)); }
  await t(500); await p.screenshot({ path: path.join(OUT, "1-form.png") });
  console.log("errors:", errs); await b.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
