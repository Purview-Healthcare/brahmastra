/* Pictures of Submission with no follow-up, and the client card with targets only (page 2.353.0) (not a check of the build; run by hand). Made-up people and claims only. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots", SUN = "Sunrise Eye Care";
const P = (emp_id, name, position, department, reports_to) => ({ emp_id, name, position, function: "Operations", department, also_in_departments: "", status: "Working", project: SUN, also_on_projects: "", reports_to, shift: "", location: "Pune", doj: "2026-01-05", email: name.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com" });
const FEED = [P("M1", "Joseph Manager", "Manager", "AR", ""), P("S1", "Quin Submit", "Team Lead", "Submission", "Joseph Manager"), P("S2", "Sia Submitter", "Agent", "Submission", "Quin Submit"), P("S3", "Ravi Submitter", "Agent", "Submission", "Quin Submit"),
  P("T1", "Pia Postlead", "Team Lead", "Posting", "Joseph Manager"), P("T2", "Asha Poster", "Agent", "Posting", "Pia Postlead"), P("T3", "Bina Poster", "Agent", "Posting", "Pia Postlead"), P("A1", "Arun Lead", "Team Lead", "AR", "Joseph Manager")];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = Number(process.env.BROWSER_PORT) || 8781; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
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
    for (const f of FEED.filter((x) => ["S1", "S2", "A1"].includes(x.emp_id))) { await rpc("auth.firstPassword", { user_id: U(f.name), passHash: await sha("pw") }); out[f.emp_id] = (await rpc("auth.login", { email: f.email, passHash: await sha("pw") })).token; }
    const sun = (await rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
    await rpc("clients.saveResponsibility", { client_id: sun.id, dept: "submission", mode: "person", lead: U("Quin Submit") });
    await rpc("clients.saveResponsibility", { client_id: sun.id, dept: "posting", mode: "person", lead: U("Pia Postlead") });
    await sql("UPDATE clients SET ar_mode = 'person', ar_lead = ?, ev_mode = 'person', ev_lead = ?, scope_json = ?, targets_json = ?, resp_team_json = ?, submission_tat_hours = 24, posting_tat_hours = 24 WHERE id = ?", U("Arun Lead"), U("Arun Lead"), JSON.stringify(["ar", "posting", "submission", "ev"]), JSON.stringify({ ar: 40, ev: 25, posting: 5000, submission: 60 }), JSON.stringify({ submission: [U("Sia Submitter")], posting: [U("Asha Poster")] }), sun.id);
    const cl = (await rpc("claims.list", { client_id: sun.id, state: "open", page_size: 60 })).rows, now = Date.now(), H = 3600000;
    for (const [i, c] of cl.slice(0, 6).entries()) { await sql("UPDATE claims SET state = 'in_process', handoff_status = 'with_submission' WHERE id = ?", c.id);
      await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, saag_action, due_at, assigned_to, lead_id, assigned_at) VALUES (?,?,?,'submission','assigned',?,'Aisha Verma','Need to Resubmit',?,?,?,?)", "h" + i, c.id, sun.id, now - 5 * H, now + (6 + i) * H, U("Sia Submitter"), U("Quin Submit"), now - 5 * H); }
    out.sun = sun.id; out.claim = cl[0].id;
    await window.__flush(); return out;
  }, FEED);
  const as = async (k, hash) => { await p.evaluate((x) => { window.__setToken(x); sessionStorage.setItem("brahmastra2:token", x); }, tok[k]); await p.reload(); await t(3000); await p.evaluate((h) => { document.documentElement.setAttribute("data-theme", "gold"); location.hash = h; }, hash); await t(3000); await p.addStyleTag({ content: ".help-bot{visibility:hidden!important}" }); };
  await as("S2", "#/handoffs"); await p.screenshot({ path: path.join(OUT, "1-submitter-before-submitting.png") });
  await p.evaluate(async () => { for (const id of ["h0", "h1", "h2"]) await window.__rpc("handoffs.close", { id, outcome: "complete", proof: { date: new Date(Date.now() + 19800000).toISOString().slice(0, 10), ref: "BATCH-1", mode: "Electronic" } }); await window.__flush(); });
  await p.reload(); await t(3500); let tx = await p.innerText(".main"); ok("the submitter: 3 submitted, only the 3 left to submit are listed", !/recheck|follow-up/i.test(tx.replace(/AR follow-up/gi, "")), (tx.match(/.{0,60}(recheck|follow-up).{0,60}/i) || [])[0]);
  await p.addStyleTag({ content: ".help-bot{visibility:hidden!important}" }); await p.screenshot({ path: path.join(OUT, "2-submitter-after-submitting.png") });
  await as("S1", "#/handoffs"); tx = await p.innerText(".main"); ok("the team lead: no follow-up either", !/recheck|Submission follow-up/i.test(tx)); await p.screenshot({ path: path.join(OUT, "3-team-lead.png") });
  await as("A1", "#/clients?client_id=" + tok.sun); await t(1500); tx = await p.innerText(".main"); ok("the client card: no recheck or Submission follow-up", !/recheck|Submission follow-up/i.test(tx), (tx.match(/.{0,60}(recheck|Submission follow-up).{0,60}/i) || [])[0]); console.log((tx.match(/.{0,80}(target|TAT).{0,80}/gi) || []).slice(0, 12));
  await p.screenshot({ path: path.join(OUT, "4-client-card.png"), fullPage: true });
  ok("no page error", !errs.length, errs.join(" | "));
  await b.close(); console.log(bad ? bad + " failed" : "all passed"); process.exit(bad ? 1 : 0);
})();
