/* Pictures of a client's own way: the two choices on the client card, a paid claim closed in the PMS, a resubmission going to one person, and
   that person's list (owner, 30 Dec 2026; run by hand). Made-up people and patients only. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots", PORT = Number(process.env.PORT || 8797);
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care";
const FEED = [P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, email: "tina@purview-healthcare.com" }), P({ emp_id: "A1", name: "Arun Agent", project: SUN, reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Mira Resubmit", project: SUN, reports_to: "Tina Lead", email: "mira@purview-healthcare.com" })];
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 950 } }), p = await ctx.newPage(); await routeCdn(p);
  await p.route("https://qhbgshnqugxqiwdywsas.supabase.co/**", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, rows: FEED }) }));
  await p.route(/brahmastra_live|script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); const t = (ms) => p.waitForTimeout(ms), shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png") });
  await p.goto(url); await t(3000); await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const d = await p.evaluate(async (FEED) => {
    const rpc = window.__rpc, sha = window.__sha; await rpc("roster.syncShastra"); const tk = {}, us = (await rpc("users.list")).users, U = (n) => us.find((u) => u.name === n).id;
    for (const f of FEED) { await rpc("auth.firstPassword", { user_id: U(f.name), passHash: await sha("pw-demo-1") }).catch(() => {}); tk[f.emp_id] = (await rpc("auth.login", { email: f.email, passHash: await sha("pw-demo-1") })).token; }
    const sun = (await rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
    await rpc("clients.save", { id: sun.id, name: sun.name, profile: { scope: ["ar"], targets: { ar: 25 }, tat: {}, resp: { ar: { mode: "person", lead: U("Tina Lead") } } } });
    const cs = (await rpc("claims.list", { client_id: sun.id, state: "open", page_size: 60 })).rows.filter((c) => c.claim_no && !c.assigned_to).slice(0, 5);
    await rpc("alloc.apply", { client_id: sun.id, assignments: cs.map((c) => ({ id: c.id, user_id: U("Arun Agent") })) }); await window.__flush(); return { tk, cs, sun: sun.id, mira: U("Mira Resubmit") };
  }, FEED);
  const as = async (k, hash) => { await p.evaluate((x) => window.__setToken(x), d.tk[k]); await p.reload(); await t(3500); await p.evaluate((h) => { location.hash = h; }, hash); await t(2500); };
  // the client card, picked by hand
  await as("T1", "#/clients"); const wf = p.locator("details.wf-line:not(.cols-line)").first(); await wf.locator("summary").click(); await t(600);
  await wf.locator('label:has-text("Close the account in the PMS") input').check(); await wf.locator(".way-box .combo-ctl").click(); await t(300); await p.keyboard.type("Mira"); await t(500); await p.locator('.combo-item:has-text("Mira")').first().click(); await t(400);
  await wf.scrollIntoViewIfNeeded(); await shot("1-client-card"); await wf.locator('button:has-text("Save")').click(); await t(2500);
  await wf.locator('button:has-text("Open the workflow")').click(); await t(1200); await shot("2-workflow-chart"); await p.keyboard.press("Escape"); await t(500);
  // the biller: a paid claim, then a resubmission
  await as("A1", "#/myday"); const pick = async (label, v) => { const f = p.locator(`.field:has-text("${label}") .combo-ctl`).first(); await f.click(); await t(200); await p.keyboard.type(v); await t(300); await p.locator(`.combo-item:has-text("${v}")`).first().click(); await t(400); };
  const open = async (i) => { await p.evaluate(() => { location.hash = "#/myday"; }); await t(1500); await p.locator(`.main tr:has-text("${d.cs[i].claim_no}")`).first().click(); await t(2500); };
  try { await open(0); await pick("Status", "Claim Paid"); await pick("Sub-status", "EOB Available"); await pick("Action", "Need to Post"); await p.locator('textarea.textarea').first().fill("Payment received, account closed in the PMS"); await p.locator('label:has-text("I closed this account") input').check(); await p.evaluate(() => { const x = [...document.querySelectorAll("h2,h3,.gt")].find((e) => /SAAG entry/i.test(e.textContent)); if (x) x.scrollIntoView({ block: "start" }); window.scrollBy(0, -110); }); await t(400); await shot("3-paid-claim"); } catch (e) { console.log("paid: " + String(e).slice(0, 400)); await shot("3-paid-claim"); }
  try { await as("A1", "#/myday"); await open(1); await pick("Status", "Claim Denied"); await pick("Sub-status", "COB Issue"); await pick("Action", "Need to Resubmit"); await p.evaluate(() => { const x = [...document.querySelectorAll("h2,h3,.gt")].find((e) => /SAAG entry/i.test(e.textContent)); if (x) x.scrollIntoView({ block: "start" }); window.scrollBy(0, -110); }); await t(400); await shot("4-resubmission"); } catch (e) { console.log("resub: " + String(e).slice(0, 400)); await shot("4-resubmission"); }
  const st = await p.evaluate(async ({ d }) => { const rpc = window.__rpc; const n = { source: "Portal", findings: "Member ID corrected, please send it again" }, S = { status: "Claim Denied", sub_status: "COB Issue", action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" };
    const out = []; for (const c of d.cs.slice(1, 4)) { await rpc("queue.open", { id: c.id }); out.push((await rpc("queue.complete", { id: c.id, saag: S, note: n })).handoff); }
    await rpc("queue.open", { id: d.cs[0].id }); out.push(await rpc("queue.complete", { id: d.cs[0].id, saag: { status: "Claim Paid", sub_status: "EOB Available", action: "Need to Post/Posting Correction", bucket: "Closed", effective: "x" }, note: { source: "Portal", findings: "Payment received", pms_closed: true } })); await window.__flush(); return out; }, { d });
  console.log(JSON.stringify(st)); await as("D1", "#/handoffs"); await shot("5-one-person-list");
  console.log("errors:", errs); await b.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
