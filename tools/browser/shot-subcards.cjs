/* Pictures + checks of the Submission tab, the same for everyone (owner, 30 Dec 2026; run by hand): AR claims | Regular submissions for the
   supervisor and the submitter, the cards Total, Past TAT, Open, Closed, and the claims given to nobody yet. Made-up people and claims only. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots", SUN = "Sunrise Eye Care";
const P = (emp_id, name, position, department, reports_to) => ({ emp_id, name, position, function: "Operations", department, also_in_departments: "", status: "Working", project: SUN, also_on_projects: "", reports_to, shift: "", location: "Pune", doj: "2026-01-05", email: name.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com" });
const FEED = [P("M1", "Joseph Manager", "Manager", "AR", ""), P("S1", "Quin Submit", "Team Lead", "Submission", "Joseph Manager"), P("S2", "Sia Submitter", "Agent", "Submission", "Quin Submit"), P("S3", "Ravi Submitter", "Agent", "Submission", "Quin Submit"),
  P("T1", "Pia Postlead", "Team Lead", "Posting", "Joseph Manager"), P("T2", "Asha Poster", "Agent", "Posting", "Pia Postlead"), P("T3", "Bina Poster", "Agent", "Posting", "Pia Postlead"), P("A1", "Arun Lead", "Team Lead", "AR", "Joseph Manager")];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = 8791; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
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
    for (const f of FEED.filter((x) => ["S1", "S2", "S3"].includes(x.emp_id))) { await rpc("auth.firstPassword", { user_id: U(f.name), passHash: await sha("pw") }); out[f.emp_id] = (await rpc("auth.login", { email: f.email, passHash: await sha("pw") })).token; }
    const sun = (await rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
    await rpc("clients.saveResponsibility", { client_id: sun.id, dept: "submission", mode: "person", lead: U("Quin Submit") });
    await rpc("clients.saveResponsibility", { client_id: sun.id, dept: "posting", mode: "person", lead: U("Pia Postlead") });
    await sql("UPDATE clients SET resp_team_json = ? WHERE id = ?", JSON.stringify({ submission: [U("Sia Submitter")] }), sun.id); await sql("DELETE FROM handoffs");
    const cl = (await rpc("claims.list", { client_id: sun.id, state: "open", page_size: 60 })).rows, now = Date.now(), H = 3600000, PT = ["Alex Sample", "Blair Example", "Casey Demo", "Drew Testcase", "Emery Sample", "Finley Demo"];
    for (const [i, c] of cl.slice(0, 34).entries()) { const done = i >= 22, mine = i < 8, who = done || mine ? U("Sia Submitter") : null, late = i % 3 !== 0, at = now - (60 + i) * H;
      await sql("UPDATE claims SET patient = ? WHERE id = ?", PT[i % 6], c.id);
      await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, saag_action, due_at, lead_id, assigned_to, done_by, done_by_name, done_at) VALUES (?,?,?,'submission',?,?,'Bea Biller','Need to Resubmit',?,?,?,?,?,?)", "h" + i, c.id, sun.id, done ? "complete" : who ? "assigned" : "pending", at, done ? now : now + (late ? -5 : 30 + i) * H, U("Quin Submit"), who, done ? who : null, done ? "Sia Submitter" : "", done ? now - 20 * H : null); }
    await window.__flush(); return out;
  }, FEED);
  const as = async (k, hash) => { await p.evaluate((x) => { window.__setToken(x); sessionStorage.setItem("brahmastra2:token", x); }, tok[k]); await p.reload(); await t(3000); await p.evaluate((h) => { document.documentElement.setAttribute("data-theme", "gold"); location.hash = h; }, hash); await t(3000); await p.addStyleTag({ content: ".help-bot{visibility:hidden!important}" }); };
  const cards = async () => (await p.locator(".desk-cards .kpi").allInnerTexts()).map((x) => x.replace(/\s+/g, " ").trim()), seen = {};
  for (const [k, who] of [["S1", "supervisor"], ["S2", "submitter"]]) {
    await as(k, "#/handoffs"); const bd = (await p.locator('[aria-label="Desk board"] button').allInnerTexts()).join("|"); ok(who + ": AR claims 22 | Regular submissions", /^AR claims 22\|Regular submissions/.test(bd), bd);
    const c = seen[k] = await cards(); ok(who + ": Total 34, Past TAT, Open 22, Closed 12", c.length === 4 && /^TOTAL 34 /i.test(c[0]) && /^PAST TAT 14 of the 22 open/i.test(c[1]) && /^OPEN 22 14 not given to anyone yet/i.test(c[2]) && /^CLOSED 12 /i.test(c[3]), c.join(" | "));
    ok(who + ": no stack card", !(await p.locator(".main .stk-mine").count()));
    await p.screenshot({ path: path.join(OUT, "sub-" + who + ".png") });
    await p.locator('.desk-cards .kpi.good').click(); await t(1500); ok(who + ": Closed lists 12", (await p.locator(".desk-t tbody tr").count()) === 12);
    await p.locator('.desk-cards .kpi.bad').click(); await t(1500); ok(who + ": Past TAT lists 14", (await p.locator(".desk-t tbody tr").count()) === 14);
    await p.locator('.desk-cards .kpi >> nth=0').click(); await t(1500); ok(who + ": Total lists 34", (await p.locator(".desk-t tbody tr").count()) === 34); }
  ok("the same numbers for both", seen.S1.join() === seen.S2.join());
  await as("S3", "#/handoffs"); ok("a submitter not on this client: none of them", /^TOTAL 0/i.test((await cards())[0]), (await cards()).join(" | "));
  await as("S2", "#/handoffs"); await p.setViewportSize({ width: 390, height: 844 }); await t(800); const w = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok("fits a phone", w <= 1, w); await p.screenshot({ path: path.join(OUT, "sub-phone.png") });
  ok("no page error", !errs.length, errs.join(" | ")); await b.close(); console.log(bad ? bad + " failed" : "all passed"); process.exit(bad ? 1 : 0);
})();
