/* Pictures + checks of Ask a doubt (owner, 26 Dec 2026; run by hand). Made-up people only. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots", SUN = "Sunrise Eye Care";
const P = (emp_id, name, position, department, reports_to) => ({ emp_id, name, position, function: "Operations", department, also_in_departments: "", status: "Working", project: SUN, also_on_projects: "", reports_to, shift: "", location: "Pune", doj: "2024-01-05", email: name.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com" });
const FEED = [P("V1", "Vera Vice", "Vice President", "AR", ""), P("M1", "Joseph Manager", "Manager", "AR", "Vera Vice"), P("A1", "Arun Lead", "Team Lead", "AR", "Joseph Manager"), P("A2", "Tara Trainee", "Agent", "AR", "Arun Lead"), P("O1", "Paula Postlead", "Team Lead", "Posting", "Joseph Manager"), P("O2", "Percy Poster", "Agent", "Posting", "Paula Postlead"), P("E1", "Eli Verifier", "Agent", "Eligibility Verification", "Joseph Manager")];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = Number(process.env.PORT || 8791); await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }); await ctx.grantPermissions(["clipboard-read", "clipboard-write"]); const p = await ctx.newPage();
  await routeCdn(p);
  await p.route(/supabase\.co/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify(r.request().url().includes("holidays") ? { ok: true, holidays: [] } : { ok: true, rows: r.request().url().includes("brahmastra_roster") ? FEED : [] }) }));
  await p.route(/script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: "{}" }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); const t = (ms) => p.waitForTimeout(ms); let bad = 0;
  const ok = (n, c, x) => { console.log((c ? "PASS " : "FAIL ") + n + (c || x === undefined ? "" : " -> " + String(x).slice(0, 400))); if (!c) bad++; }, shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png") });
  await p.goto(url); await t(2500); await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const tok = await p.evaluate(async (FEED) => { const rpc = window.__rpc, sha = window.__sha; await rpc("roster.syncShastra"); const out = {}, us = (await rpc("users.list")).users;
    const cs = (await rpc("claims.list", { limit: 5 })).rows || []; out.claims = cs.map((c) => ({ id: c.id, no: c.claim_no })); const tara = us.find((u) => u.name === "Tara Trainee").id;
    for (const c of out.claims) await window.__sql("UPDATE claims SET assigned_to = ?, state = 'assigned' WHERE id = ?", tara, c.id); await window.__sql("UPDATE clients SET roster_names_json = ?", JSON.stringify(["Sunrise Eye Care"]));
    for (const f of FEED) { await rpc("auth.firstPassword", { user_id: us.find((u) => u.name === f.name).id, passHash: await sha("pw") }); out[f.emp_id] = (await rpc("auth.login", { email: f.email, passHash: await sha("pw") })).token; } await window.__flush(); return out; }, FEED);
  const as = async (k, hash, theme = "gold") => { await p.evaluate(async (x) => { window.__setToken(x); const me = (await window.__rpc("auth.me")).user; localStorage.setItem("brahmastra2:morning:" + me.id, new Date(Date.now() + 19800000).toISOString().slice(0, 10)); sessionStorage.setItem("brahmastra2:token", x); }, tok[k]); await p.evaluate((h) => { location.hash = h; }, hash); await p.reload(); await t(2500); await p.evaluate((th) => document.documentElement.setAttribute("data-theme", th), theme); await t(400); };
  const [c1, c2] = tok.claims, badge = () => p.locator('.nav button:has-text("Ask a doubt")').innerText();
  // the biller: a claim by its link, a second one in the words
  await as("A2", "#/doubts"); ok("the page opens", await p.locator("h1").innerText() === "Ask a doubt"); ok("the manager is not on the list", !/Joseph/.test(await p.innerText(".dq")));
  const link = await p.evaluate((id) => location.origin + location.pathname + "#/claim?claim_id=" + id, c1.id);
  await p.fill('input[aria-label^="Paste a claim link"]', link); await t(900); ok("a pasted link puts the claim in", (await p.innerText(".dq-claim")).includes(c1.no), await p.innerText(".dq"));
  await p.fill('textarea[aria-label="Your doubt"]', "Denied for no prior auth, but the portal shows an auth number. Corrected claim or appeal? Same as"); await p.click('button:has-text("Add claim link")'); await p.locator('input[aria-label="Paste a claim link, or type a claim number"]').last().fill(c2.no); await t(900); await shot("0-find"); await p.click(".dq-find button"); await t(300);
  ok("its number goes into the words", (await p.inputValue('textarea[aria-label="Your doubt"]')).includes(c2.no)); await shot("1-ask");
  await p.click('button:has-text("Send to Arun Lead")'); await t(1200); ok("on My doubts, waiting", /Waiting 1/.test(await p.innerText(".dq"))); await shot("2-asked");
  // the team lead
  await as("A1", "#/doubts"); ok("the number on the tab", /1/.test(await badge()), await badge()); await p.fill('textarea[aria-label="Your answer"]', "Send a corrected claim with the auth number in box 23."); await shot("3-team-lead");
  await p.click('.dq-msg .dq-link'); await t(1500); ok("a claim's number opens the claim", (await p.innerText("body")).includes("Copy link")); await shot("4-claim-open"); await p.locator('button:has-text("Copy link")').first().click(); ok("Copy link gives the claim's link", /#\/claim\?claim_id=/.test(await p.evaluate(() => navigator.clipboard.readText()))); await p.locator('.claim-drawer button:has-text("Close"), .overlay button:has-text("Close"), .hist button:has-text("Close")').first().click(); await t(500);
  ok("what was typed is still there", /box 23/.test(await p.inputValue('textarea[aria-label="Your answer"]')));
  await p.click('button:has-text("Send up to Joseph Manager")'); await t(1200); ok("gone from the team lead's list", /No doubts waiting/.test(await p.innerText(".main")));
  await p.click('button:has-text("Ask my manager")'); await t(300); ok("the team lead asks the manager", /Send to Joseph Manager/.test(await p.innerText(".dq"))); await shot("5-lead-asks");
  await as("M1", "#/doubts"); await shot("6-manager"); await p.fill('textarea[aria-label="Your answer"]', "Corrected claim."); await p.click('button:has-text("Send answer")'); await t(1200);
  // a manager asks anyone (30 Dec 2026)
  await p.click('.chip:has-text("I asked")'); await t(300); ok("a manager gets every user", /Your team \(5\)/.test(await p.innerText(".dq")) && /Everyone else/.test(await p.innerText(".dq")), await p.innerText(".dq")); ok("the person above is picked first", /Send to Vera Vice/.test(await p.innerText(".dq"))); await p.click('button:has-text("General")'); await t(4000); await shot("10-manager-everyone");
  await p.fill('input[aria-label="Search all users"]', "posting"); await t(300); await shot("11-manager-search"); await p.click('.dq-all .dq-per:has-text("Percy Poster")'); await p.fill('textarea[aria-label="Your doubt"]', "Is the November EOB batch posted?"); await t(200); await shot("12-manager-picked");
  await p.click('button:has-text("Send to Percy Poster")'); await t(1200); ok("sent to a user", /With Percy Poster/.test(await p.innerText(".dq")));
  await as("O2", "#/doubts", "navy"); ok("the user has it to answer", /Asked to me 1/.test(await p.innerText(".main")) && /Joseph Manager asked/.test(await p.innerText(".main")), await p.innerText(".main")); await shot("13-user-answers"); await p.fill('textarea[aria-label="Your answer"]', "Yes, on Monday."); await p.click('button:has-text("Send answer")'); await t(1200);
  for (const th of ["", "navy", "gold"]) { await as("A2", "#/doubts", th); await shot("7-answered-" + (th || "light")); } ok("the answer, and the number on the tab", /New answer/.test(await p.innerText(".dq")) && /1/.test(await badge()));
  await p.setViewportSize({ width: 390, height: 844 }); await t(500); await shot("8-phone"); ok("phone: nothing wider than the screen", await p.evaluate(() => document.documentElement.scrollWidth <= 391), await p.evaluate(() => document.documentElement.scrollWidth)); await p.setViewportSize({ width: 1440, height: 900 });
  await p.click('button:has-text("Got it")'); await t(1000); ok("closed, no number left", !/\d/.test(await badge()));
  await as("A2", "#/claim?claim_id=" + c1.id); await t(1200); ok("a claim's link opens the claim", (await p.innerText("body")).includes(c1.no)); await shot("9-link-opens");
  await as("E1", "#/doubts"); ok("a verifier with no team lead is told", /No team lead is set/.test(await p.innerText(".main"))); await as("O2", "#/doubts"); ok("a poster asks Posting's lead", /Send to Paula Postlead/.test(await p.innerText(".main")));
  ok("no page error", !errs.length, errs.join(" | ")); await b.close(); console.log(bad ? bad + " failed" : "all passed"); process.exit(bad ? 1 : 0);
})();
