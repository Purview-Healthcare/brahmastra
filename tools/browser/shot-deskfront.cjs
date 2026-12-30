/* Pictures + checks of a Payment posting / Submission team lead's bar and desk page (owner, 23 Dec 2026; run by hand): the desk is the
   first tab, Claims is inside Work, and the desk's list and numbers are one page. Made-up people and claims only. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots", SUN = "Sunrise Eye Care";
const P = (emp_id, name, position, department, reports_to) => ({ emp_id, name, position, function: "Operations", department, also_in_departments: "", status: "Working", project: SUN, also_on_projects: "", reports_to, shift: "", location: "Pune", doj: "2026-01-05", email: name.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com" });
const FEED = [P("M1", "Joseph Manager", "Manager", "AR", ""), P("S1", "Quin Submit", "Team Lead", "Submission", "Joseph Manager"), P("S2", "Sia Submitter", "Agent", "Submission", "Quin Submit"), P("S3", "Ravi Submitter", "Agent", "Submission", "Quin Submit"),
  P("T1", "Pia Postlead", "Team Lead", "Posting", "Joseph Manager"), P("T2", "Asha Poster", "Agent", "Posting", "Pia Postlead"), P("T3", "Bina Poster", "Agent", "Posting", "Pia Postlead"), P("A1", "Arun Lead", "Team Lead", "AR", "Joseph Manager")];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = 8781; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route(/supabase\.co/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, rows: r.request().url().includes("brahmastra_roster") ? FEED : [] }) }));
  await p.route(/script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: "{}" }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms); let bad = 0;
  const ok = (n, c, x) => { console.log((c ? "PASS " : "FAIL ") + n + (c || x === undefined ? "" : " -> " + String(x).slice(0, 400))); if (!c) bad++; };
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const tok = await p.evaluate(async (FEED) => {
    const rpc = window.__rpc, sha = window.__sha, sql = window.__sql; await rpc("roster.syncShastra");
    const out = {}, us = (await rpc("users.list")).users, U = (n) => us.find((u) => u.name === n).id;
    for (const f of FEED.filter((x) => ["S1", "T1", "A1"].includes(x.emp_id))) { await rpc("auth.firstPassword", { user_id: U(f.name), passHash: await sha("pw") }); out[f.emp_id] = (await rpc("auth.login", { email: f.email, passHash: await sha("pw") })).token; }
    const sun = (await rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
    await rpc("clients.saveResponsibility", { client_id: sun.id, dept: "submission", mode: "person", lead: U("Quin Submit") });
    await rpc("clients.saveResponsibility", { client_id: sun.id, dept: "posting", mode: "person", lead: U("Pia Postlead") });
    const cl = (await rpc("claims.list", { client_id: sun.id, state: "open", page_size: 60 })).rows, now = Date.now(), H = 3600000;
    for (const [i, c] of cl.slice(0, 40).entries()) { const post = i % 2 === 0, who = U(post ? ["Asha Poster", "Bina Poster"][(i >> 1) % 2] : ["Sia Submitter", "Ravi Submitter"][(i >> 1) % 2]), done = i < 24, at = now - (40 - i) * 5 * H, due = at + 48 * H;
      await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, due_at, assigned_to, assigned_at, done_by, done_at) VALUES (?,?,?,?,?,?,'Biller',?,?,?,?,?)", "h" + i, c.id, sun.id, post ? "posting" : "submission", done ? "complete" : "assigned", at, i % 9 === 8 ? at + H : due, who, at, done ? who : null, done ? at + 6 * H : null); }
    await window.__flush(); return out;
  }, FEED);
  const as = async (k, hash) => { await p.evaluate((x) => { window.__setToken(x); sessionStorage.setItem("brahmastra2:token", x); }, tok[k]); await p.reload(); await t(3000); await p.evaluate((h) => { document.documentElement.setAttribute("data-theme", "gold"); location.hash = h; }, hash); await t(3000); await p.addStyleTag({ content: ".help-bot{visibility:hidden!important}" }); };
  const bar = async () => (await p.locator(".nav").first().innerText()).replace(/\d+/g, "").split(/\n+/).map((x) => x.trim()).filter(Boolean).join("|");
  for (const [k, tab, word] of [["S1", "Submission", "Submitted"], ["T1", "Payment posting", "Posted"]]) {
    await as(k, "#/handoffs");
    const n = await bar(); ok(tab + " lead: own desk first, no Claims on the bar", n.replace(/\s*▾/g, "").startsWith(tab + "|Work|Audit|Live|SLA|Reports|To do|Ask a doubt|Manage"), n);
    const bd = (await p.locator('[aria-label="Desk board"] button').allInnerTexts()).join("|"); ok(tab + ": two tabs only", (k === "S1" ? /^AR claims( \d+)?\|Regular submissions( \d+)?$/ : /^AR claims( \d+)?\|Regular postings( \d+)?$/).test(bd), bd);
    const tx = await p.innerText(".main"); ok(tab + ": the team's numbers over the list", /Team numbers/.test(tx) && new RegExp("Received \\d+ · " + word + " \\d+").test(tx) && /Within TAT/i.test(tx), tx.slice(0, 600));
    await p.screenshot({ path: path.join(OUT, k + "-1-desk.png") });
    await p.locator('button:has-text("By day, person, client")').click(); await t(600); const t2 = await p.innerText(".main"); ok(tab + ": the numbers open", /By person/.test(t2) && /By client/.test(t2) && /Why claims needed AR/.test(t2));
    await p.screenshot({ path: path.join(OUT, k + "-2-numbers-open.png"), clip: { x: 0, y: 0, width: 1440, height: 900 } });
    await p.locator('.nav button:has-text("Work")').first().click(); await t(500); const w = await p.locator(".nav").first().innerText(); ok(tab + ": Claims is inside Work", /Needs attention[\s\S]*Claims[\s\S]*Escalation/.test(w), w);
    await p.screenshot({ path: path.join(OUT, k + "-3-work-menu.png"), clip: { x: 0, y: 0, width: 1440, height: 420 } });
    await p.locator('.nav button:has-text("Claims")').first().click(); await t(1500); ok(tab + ": Claims opens from Work", (await p.evaluate(() => location.hash)).startsWith("#/claims"));
    await p.evaluate(() => { location.hash = "#/dashboard?tab=desk"; }); await t(2500); ok(tab + ": the old Dashboard link opens the numbers", /By person/.test(await p.innerText(".main")));
  }
  await as("A1", "#/claims"); const n = await bar(); ok("AR lead: unchanged, Claims on the bar", /^Work\s*▾?\|(▾\|)?Claims\|Audit/.test(n), n);
  await p.evaluate(() => { location.hash = "#/handoffs"; }); await t(3000); const cb = (await p.locator('[aria-label="Desk board"] button').allInnerTexts()).join("|"); ok("the combined page has the same titles, no Desk or Ledger", /^AR claims( \d+)?\|Regular claims( \d+)?$/.test(cb), cb);
  await p.screenshot({ path: path.join(OUT, "A1-1-both-desks.png"), clip: { x: 0, y: 0, width: 1440, height: 560 } });
  ok("no page error", !errs.length, errs.join(" | "));
  await b.close(); console.log(bad ? bad + " failed" : "all passed"); process.exit(bad ? 1 : 0);
})();
