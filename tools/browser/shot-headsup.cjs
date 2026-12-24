/* Pictures + checks of Heads up on the team lead's Dashboard (owner, 24 Dec 2026; run by hand): the manager with every scope, a Submission
   and an AR team lead, the message to a person, a stage, and a phone. Made-up people and claims only. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots", SUN = "Sunrise Eye Care";
const P = (emp_id, name, position, department, reports_to, status = "Working", doj = "2024-01-05") => ({ emp_id, name, position, function: "Operations", department, also_in_departments: "", status, project: SUN, also_on_projects: "", reports_to, shift: "", location: "Pune", doj, email: name.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com" });
const iso = (d) => d.toISOString().slice(0, 10), now = new Date(Date.now() + 5.5 * 3600000), back = (n) => iso(new Date(now.getTime() - n * 86400000));
const FEED = [P("M1", "Joseph Manager", "Manager", "AR", ""), P("S1", "Quin Submit", "Team Lead", "Submission", "Joseph Manager"), P("S2", "Sia Submitter", "Agent", "Submission", "Quin Submit"), P("S3", "Ravi Submitter", "Agent", "Submission", "Quin Submit"), P("S4", "Meera Submitter", "Agent", "Submission", "Quin Submit"), P("S5", "Neel Submitter", "Agent", "Submission", "Quin Submit"),
  P("O1", "Paula Postlead", "Team Lead", "Posting", "Joseph Manager"), P("O2", "Percy Poster", "Agent", "Posting", "Paula Postlead"), P("A1", "Arun Lead", "Team Lead", "AR", "Joseph Manager"), P("A2", "Tara Trainee", "Agent", "AR", "Arun Lead", "Training", back(50)), P("A3", "Omar Newjoiner", "Agent", "AR", "Arun Lead", "OJT", back(38))];
// DAYS starts on the Monday 3 weeks back, so each 5 of them are one week
const FLOOR = [], MON = 21 + ((now.getUTCDay() + 6) % 7), DAYS = Array.from({ length: MON }, (_, i) => back(MON - i)).filter((d) => ![0, 6].includes(new Date(d + "T12:00:00Z").getUTCDay()));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = 8784; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, acceptDownloads: true }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route(/supabase\.co/, (r) => { const u = r.request().url(), q = (() => { try { return JSON.parse(r.request().postData() || "{}"); } catch (e) { return {}; } })();
    return r.fulfill({ contentType: "application/json", body: JSON.stringify(u.includes("holidays") ? { ok: true, holidays: [] } : { ok: true, rows: u.includes("brahmastra_roster") ? FEED : u.includes("brahmastra_floor") ? FLOOR.filter((x) => (!q.p_from || x.date >= q.p_from) && (!q.p_to || x.date <= q.p_to)) : [] }) }); });
  await p.route(/script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: "{}" }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms); let bad = 0;
  const ok = (n, c, x) => { console.log((c ? "PASS " : "FAIL ") + n + (c || x === undefined ? "" : " -> " + String(x).slice(0, 500))); if (!c) bad++; };
  const shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png") });
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const tok = await p.evaluate(async ({ FEED, DAYS }) => {
    const rpc = window.__rpc, sha = window.__sha, sql = window.__sql; await rpc("roster.syncShastra");
    const out = {}, us = (await rpc("users.list")).users, U = (n) => us.find((u) => u.name === n).id;
    for (const f of FEED.filter((x) => ["S1", "S2", "M1", "A1"].includes(x.emp_id))) { await rpc("auth.firstPassword", { user_id: U(f.name), passHash: await sha("pw") }); out[f.emp_id] = (await rpc("auth.login", { email: f.email, passHash: await sha("pw") })).token; }
    const sun = (await rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
    for (const [kind, target, lead] of [["submission", 10, "Quin Submit"], ["posting", 1000, "Paula Postlead"]]) { await rpc("clients.saveResponsibility", { client_id: sun.id, dept: kind, mode: "person", lead: U(lead) }); await rpc("clients.setDeskTarget", { client_id: sun.id, kind, target, reason: "agreed with the client" }); }
    for (const m of new Set(DAYS.map((d) => d.slice(0, 7)))) for (const kind of ["submission", "posting"]) await sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at) VALUES (?,?,?,?,?,'live',?)", kind + m, sun.id, kind, m, kind, Date.now());
    // done a day, by week (oldest first): Sia always on target; Ravi two low weeks; Meera one; Neel on Observation, short
    const PLAN = { S2: [10, 10, 11, 10], S3: [10, 9, 8, 8], S4: [11, 10, 9, 9], S5: [9, 8, 7, 7] }; let k = 0;
    const row = (lg, emp, day, data) => { k++; return sql("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_no, emp_id, next_step, status, first_at, updated_at, work_day) VALUES (?,?,?,?,?,?,'Submitted - AR follow up','closed',?,?,?)", lg + day.slice(0, 7), "r" + k, k + 2, JSON.stringify(data), "TST-" + (70000 + k), emp, Date.now(), Date.now(), day); };
    for (const [i, d] of DAYS.entries()) { const w = Math.min(3, Math.floor(i / 5)); for (const [e, pl] of Object.entries(PLAN)) for (let n = 0; n < pl[w]; n++) await row("submission", e, d, { "Patient name": "Alex Sample" }); await row("posting", "O2", d, { Paid: w < 1 ? 1000 : 780 }); }
    const step = (n, kind, day, note) => sql("INSERT INTO people_steps (id, user_id, kind, day, note, by_id, by_name, at) VALUES (?,?,?,?,?,'','Quin Submit',?)", "st" + (++k), U(n), kind, day, note, Date.now() + k);
    await step("Neel Submitter", "feedback", DAYS[4], "Short on the target"); await step("Neel Submitter", "observation", DAYS[DAYS.length - 6], "Still short after the one-on-one"); await sql("UPDATE users SET qa_stage = 'observation' WHERE id = ?", U("Neel Submitter"));
    await window.__flush(); return out;
  }, { FEED, DAYS });
  const as = async (k, hash) => { await p.evaluate((x) => { window.__setToken(x); sessionStorage.setItem("brahmastra2:token", x); }, tok[k]); await p.reload(); await t(3000); await p.evaluate((h) => { document.documentElement.setAttribute("data-theme", "gold"); location.hash = h; }, hash); await t(3500); await p.addStyleTag({ content: ".help-bot{visibility:hidden!important}" }); };
  const main = () => p.innerText(".main"), hu = () => p.innerText(".heads-up"); let tx;
  await as("M1", "#/dashboard"); await p.waitForSelector(".heads-up table"); await t(1500); tx = await hu(); ok("the manager: every scope on one list", /Percy Poster/.test(tx) && /Tara Trainee/.test(tx) && /Neel Submitter/.test(tx) && !/Sia Submitter/.test(tx), tx); await shot("1-manager");
  await as("S1", "#/dashboard"); await p.waitForSelector(".heads-up table"); await t(1500); tx = await hu(); ok("the Submission team lead: only their people", /May go to PIP/.test(tx) && /May go to Observation/.test(tx) && /Dipping/.test(tx) && !/Percy/.test(tx), tx); await shot("2-team-lead");
  await p.locator(".heads-up tr:has-text('Ravi Submitter') button:has-text('Give heads up')").click(); await t(500); ok("the message is ready to send", /work \d+%/.test(await p.inputValue(".modal textarea"))); await shot("3-give-heads-up"); await p.locator('.modal button:has-text("Send")').click(); await t(2500); ok("then the 3 days of watching", /Watch for 3 working days/.test(await p.innerText(".heads-up tr:has-text('Ravi Submitter')")));
  await p.locator(".heads-up tr:has-text('Neel Submitter') button:has-text('Start PIP')").click(); await t(500); await p.locator(".modal input.input").fill("Still short after 5 days of Observation"); ok("PIP waits for the steps", await p.locator('.modal button:has-text("Save")').isDisabled()); await shot("4-start-pip");
  await p.locator('.modal input[type="checkbox"]').check(); await p.locator('.modal button:has-text("Save")').click(); await t(2500); ok("on PIP, day 1", /Day 1 of 14/.test(await hu())); await shot("5-after");
  await p.setViewportSize({ width: 390, height: 844 }); await t(1200); ok("no sideways scroll on a phone", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await shot("6-phone"); await p.setViewportSize({ width: 1440, height: 900 });
  await as("A1", "#/dashboard"); await p.waitForSelector(".heads-up table"); await t(1500); tx = await hu(); ok("the AR team lead: Training and OJT", /Training/.test(tx) && /OJT/.test(tx), tx); await shot("7-ar-team-lead");
  ok("no page error", !errs.length, errs.join(" | "));
  await b.close(); console.log(bad ? bad + " failed" : "all passed"); process.exit(bad ? 1 : 0);
})();
