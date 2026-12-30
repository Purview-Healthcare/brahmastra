/* Pictures + checks of Respond on the Feedback inbox and What I reported (owner, 30 Dec 2026; run by hand). Made-up people only. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots", SUN = "Sunrise Eye Care";
const P = (emp_id, name, position, department, reports_to) => ({ emp_id, name, position, function: "Operations", department, also_in_departments: "", status: "Working", project: SUN, also_on_projects: "", reports_to, shift: "", location: "Pune", doj: "2024-01-05", email: name.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com" });
const FEED = [P("M1", "Joseph Manager", "Manager", "AR", ""), P("A1", "Arun Lead", "Team Lead", "AR", "Joseph Manager"), P("F1", "Sweety Sampleton", "Manager", "AR", ""), P("A2", "Tara Biller", "Agent", "AR", "Arun Lead"), P("A3", "Omar Biller", "Agent", "AR", "Arun Lead"), P("A4", "Neha Biller", "Agent", "AR", "Arun Lead"), P("A5", "Ravi Biller", "Agent", "AR", "Arun Lead"), P("O1", "Paula Postlead", "Team Lead", "Posting", "Joseph Manager"), P("O2", "Percy Poster", "Agent", "Posting", "Paula Postlead"), P("S1", "Quin Submit", "Team Lead", "Submission", "Joseph Manager"), P("S2", "Sia Submitter", "Agent", "Submission", "Quin Submit")];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = Number(process.env.PORT || 8787); await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2 }), p = await ctx.newPage(); await routeCdn(p);
  await p.route(/supabase\.co/, (r) => { const q = r.request().url(); return r.fulfill({ contentType: "application/json", body: JSON.stringify(q.includes("holidays") ? { ok: true, holidays: [] } : { ok: true, rows: q.includes("brahmastra_roster") ? FEED : [] }) }); });
  await p.route(/script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: "{}" }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms); let bad = 0; const ok = (n, c, x) => { console.log((c ? "PASS " : "FAIL ") + n + (c || x === undefined ? "" : " -> " + String(x).slice(0, 400))); if (!c) bad++; };
  await p.goto(url); await t(3000); await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 30; i++) { await t(1000); if ((await p.innerText("body")).includes("Reports")) break; }
  const tok = await p.evaluate(async (FEED) => { const rpc = window.__rpc, sha = window.__sha, out = {}; await rpc("roster.syncShastra"); const us = (await rpc("users.list")).users;
    for (const f of FEED) { await rpc("auth.firstPassword", { user_id: us.find((u) => u.name === f.name).id, passHash: await sha("pw") }); out[f.emp_id] = (await rpc("auth.login", { email: f.email, passHash: await sha("pw") })).token; } await window.__flush(); return out; }, FEED);
  const as = async (k) => { await p.evaluate(async (x) => { window.__setToken(x); const me = (await window.__rpc("auth.me")).user; localStorage.setItem("brahmastra2:morning:" + me.id, new Date(Date.now() + 19800000).toISOString().slice(0, 10)); sessionStorage.setItem("brahmastra2:token", x); }, tok[k]); await p.reload(); await t(3500); await p.addStyleTag({ content: ".help-bot{visibility:hidden!important}" }); };
  const shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png") }), go = async (h) => { await p.evaluate((x) => { location.hash = x; }, h); await t(1500); };
  const card = p.locator('.fb-card:has-text("bucket should show Purview")');
  await as("A2"); await p.evaluate(async () => { await window.__rpc("feedback.send", { kind: "bug", message: "When a claim goes to the Payment posting team, the bucket should show Purview until it is posted. Now it shows Closed at once.", page: "My day (#/queue)", version: "2.332.0", screen: "1440x900" }); await window.__flush(); });
  await as("F1"); await go("#/feedback"); await card.waitFor(); await card.locator('button:has-text("Respond")').click(); await t(200);
  ok("empty: Send waits", await card.locator('button:text-is("Send")').isDisabled()); await card.locator("textarea").fill("Thank you, Tara. You are right. A claim now stays with Purview until it is posted, then it shows Closed.");
  await t(200); await shot("1-respond-in-the-inbox"); await go("#/claims"); await go("#/feedback"); ok("typed words stay from page to page", /You are right/.test(await card.locator("textarea").inputValue()));
  await card.locator('button:has-text("Send and mark done")').click(); await t(1200); ok("off New", !(await card.count())); await p.click('.seg2 button:has-text("Done")'); await card.waitFor(); ok("on Done with the response", /Sweety Sampleton responded/.test(await card.innerText()), await card.innerText()); await shot("2-kept-in-the-inbox"); await p.evaluate(() => window.__flush());
  await as("A2"); await p.click(".bell-tab>button"); await t(500); await p.locator('.bell-menu>.bell-chips button:has-text("Notifications")').first().click(); await t(400);
  const line = p.locator('.bell-line:has-text("responded to your feedback")').first(); ok("Tara's To do has it", (await line.count()) === 1, await p.innerText(".bell-menu")); await shot("3-the-person-is-told");
  await line.locator('button').first().click(); await t(1500); ok("it opens What I reported", /What I reported/.test(await p.innerText('.seg2 button.on')) && /You are right/.test(await card.innerText()), await p.innerText("body")); await shot("4-the-person-reads-it");
  await p.click('button.fb-tab:text-is("Feedback")'); await t(500); await p.click('button:has-text("See what you sent")'); await t(500); ok("the Feedback window links there", !(await p.locator('text=Send feedback').count()));
  await p.setViewportSize({ width: 390, height: 844 }); await t(600); ok("a phone: nothing wider than the page", await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)); await shot("5-phone");
  ok("no page error", !errs.length, errs.join(" | ")); await b.close(); console.log(bad ? bad + " failed" : "all passed"); process.exit(bad ? 1 : 0);
})();
