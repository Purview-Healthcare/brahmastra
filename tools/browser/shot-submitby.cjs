/* Pictures of "Need to submit: by whom" and its warning (owner, 31 Dec 2026; run by hand). Made-up people and patients only. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots", PORT = Number(process.env.PORT || 8797);
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care";
const FEED = [P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, email: "tina@purview-healthcare.com" }), P({ emp_id: "A1", name: "Arun Agent", project: SUN, reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Mira Submit", department: "Submission", project: SUN, reports_to: "Tina Lead", email: "mira@purview-healthcare.com" }), P({ emp_id: "D2", name: "Pia Post", department: "Payment Posting", project: SUN, reports_to: "Tina Lead", email: "pia@purview-healthcare.com" })];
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
    await rpc("clients.save", { id: sun.id, name: sun.name, profile: { scope: ["ar", "submission", "posting"], targets: { ar: 25, submission: 25, posting: 25 }, tat: {}, resp: { ar: { mode: "person", lead: U("Tina Lead") }, submission: { mode: "person", lead: U("Mira Submit") }, posting: { mode: "person", lead: U("Pia Post") } } } });
    const cs = (await rpc("claims.list", { client_id: sun.id, state: "open", page_size: 60 })).rows.filter((c) => c.claim_no && !c.assigned_to).slice(0, 5);
    await rpc("alloc.apply", { client_id: sun.id, assignments: cs.map((c) => ({ id: c.id, user_id: U("Arun Agent") })) }); const C = (c, status, note, day, by) => ({ claim_no: c.claim_no, payer: c.payer, type: "Medical", status, note, day, by });
    await rpc("subledger.master", { client_id: sun.id, claims: [C(cs[0], "Client Responsibility", "Glasses claim", "2026-08-26", "Test Submitter"), C(cs[1], "Submitted", "Claim submitted through clearing house.", "2026-10-28", "Test Submitter")], last: true, rows_n: 2, file: "demo.xlsx" });
    await window.__flush(); return { tk, cs, sun: sun.id, mira: U("Mira Submit") };
  }, FEED);
  const as = async (k, hash) => { await p.evaluate((x) => window.__setToken(x), d.tk[k]); await p.reload(); await t(3500); await p.evaluate((h) => { location.hash = h; }, hash); await t(2500); };
  await as("A1", "#/myday"); const pick = async (label, v) => { const f = p.locator(`.field:has-text("${label}") .combo-ctl`).first(); await f.click(); await t(200); await p.keyboard.type(v); await t(300); await p.locator(`.combo-item:has-text("${v}")`).first().click(); await t(400); };
  const open = async (i) => { await p.evaluate(() => { location.hash = "#/myday"; }); await t(1500); await p.locator(`.main tr:has-text("${d.cs[i].claim_no}")`).first().click(); await t(2500); };
  const top = () => p.evaluate(() => { const x = [...document.querySelectorAll("h2,h3,.gt")].find((e) => /SAAG entry/i.test(e.textContent)); if (x) x.scrollIntoView({ block: "start" }); window.scrollBy(0, -110); });
  const fill = async (i) => { await open(i); await pick("Status", "Claim Not On File"); await pick("Sub-status", "Exam & Material"); await pick("Action", "Need to submit"); await p.locator("textarea.textarea").first().fill("Payer portal and IVR checked, no claim on file"); await top(); await t(400); };
  const pay = async (i) => { await open(i); await pick("Status", "Claim Paid"); await pick("Sub-status", "EOB Available"); await pick("Action", "Need to Post"); await p.locator('button:has-text("With EOB")').first().click().catch(() => {}); await p.locator("textarea.textarea").first().fill("Paid per the EOB, to post"); await top(); await t(400); };
  const who = (k) => pick("Bucket", k), fresh = () => as("A1", "#/myday");
  await fill(2); await p.locator('.field:has-text("Bucket") .combo-ctl').first().click(); await t(400); await shot("1-submit-pick-bucket"); await p.keyboard.press("Escape"); await who("Purview"); await shot("2-submit-purview"); await who("Client"); await shot("3-submit-client");
  await fresh(); await pay(3); await shot("4-post-pick-bucket"); await who("Purview"); await shot("5-post-purview"); await who("Client"); await shot("6-post-client");
  await fresh(); await fill(0); await shot("7-warning-client"); await p.setViewportSize({ width: 390, height: 850 }); await t(600); await p.locator(".by-whom").scrollIntoViewIfNeeded(); await shot("8-phone"); await p.setViewportSize({ width: 1440, height: 950 });
  await fresh(); await fill(0); await who("Client"); await t(300); const sv = p.locator(".wf-bar button.primary"); console.log("save:", await sv.innerText(), await sv.isEnabled()); await sv.click(); await t(2500);
  console.log(JSON.stringify(await p.evaluate(async (id) => { const c = await window.__rpc("claims.get", { id }); return [c.claim.last_action_code, c.claim.last_bucket, c.handoffs.length, c.notes[0].comment]; }, d.cs[0].id)));
  console.log("errors:", errs); await b.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
