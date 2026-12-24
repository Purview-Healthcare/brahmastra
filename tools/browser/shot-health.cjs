/* Pictures of 2.221.0 / page 2.252.0 (not a check; run by hand): the Team page with days present, Live for Submission, an EV team
   lead's Claims cards, the Data health page, the DOW box. Made-up people and claims only. */
const { chromium } = require("playwright");
const path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
const P = (emp_id, name, o) => Object.assign({ emp_id, name, position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "Sunrise Eye Care", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", exit_date: null, email: name.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com" }, o);
const FEED = [P("MG1", "Maya Testmanager", { position: "Manager" }), P("AR1", "Arun Sampleperson", { reports_to: "Maya Testmanager" }),
  P("SL1", "Suman Samplelead", { position: "Team Lead", department: "Submission", reports_to: "Maya Testmanager" }),
  P("SB1", "Sam Sampleperson", { department: "Submission", reports_to: "Suman Samplelead" }), P("SB2", "Sia Sampleperson", { department: "Submission", reports_to: "Suman Samplelead" }),
  P("EL1", "Evan Samplelead", { position: "Team Lead", department: "Eligibility Verification", reports_to: "Maya Testmanager" }),
  P("EV1", "Eva Sampleperson", { department: "Eligibility Verification", reports_to: "Evan Samplelead" }), P("EV2", "Eli Sampleperson", { department: "Eligibility Verification", reports_to: "Evan Samplelead" })];
(async () => {
  const PORT = Number(process.env.BROWSER_PORT) || 8779; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1360, height: 820 }, deviceScaleFactor: 2, reducedMotion: "reduce" }); const p = await ctx.newPage(); await routeCdn(p);
  // Shastra: the people, and the floor: Sam was on leave two days and worked one half day this month
  await p.route("https://qhbgshnqugxqiwdywsas.supabase.co/**", async (r) => {
    const u = r.request().url(); let body = {}; try { body = JSON.parse(r.request().postData() || "{}"); } catch (e) { body = {}; }
    if (/brahmastra_floor/.test(u)) {
      const rows = []; const wk = []; for (let d = new Date(body.p_from + "T12:00:00Z"); d.toISOString().slice(0, 10) <= body.p_to; d = new Date(d.getTime() + 86400000)) if (d.getUTCDay() % 6) wk.push(d.toISOString().slice(0, 10));
      wk.forEach((date, i) => { for (const emp of ["SB1", "SB2", "EV1", "EV2"]) { const st = emp === "SB1" && (i % 7 === 2 || i % 7 === 5) ? "approved_leave" : emp === "SB1" && i % 7 === 3 ? "half_day_lwp" : "present"; rows.push({ emp_id: emp, email: "", date, status: st, open: false, tof_min: st === "present" ? 480 : st === "half_day_lwp" ? 240 : 0, logged_min: 520, break_min: 40, guard: false, idle_min: 0, locked_min: 0 }); } });
      return r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, rows }) });
    }
    if (/brahmastra_roster/.test(u)) return r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, rows: FEED }) });
    return r.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ code: "PGRST202", message: "not set up" }) });
  });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms), shot = (n, clip) => p.screenshot({ path: path.join(OUT, n + ".png"), ...(clip ? { clip } : {}) });
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const tok = await p.evaluate(async () => {
    const rpc = window.__rpc, admin = sessionStorage.getItem("brahmastra2:token"); await rpc("roster.syncShastra"); const us = (await rpc("users.list")).users, U = (n) => us.find((u) => u.name.startsWith(n));
    const db = (await getLocalBackend()).env.DB, q = (s, ...a) => db.prepare(s).bind(...a).run(), now = Date.now(), iso = (ms) => new Date(ms + 330 * 60000).toISOString().slice(0, 10), today = iso(now), month = today.slice(0, 7);
    const cls = (await rpc("clients.list")).clients, sun = cls.find((c) => /Sunrise/.test(c.name)), c2 = cls.find((c) => c.id !== sun.id);
    const j = (await db.prepare("SELECT scope_json, targets_json FROM clients WHERE id = ?").bind(sun.id).all()).results[0];
    await q("UPDATE clients SET scope_json = ?, targets_json = ? WHERE id = ?", JSON.stringify([...new Set([...JSON.parse(j.scope_json || "[]"), "submission", "ev"])]), JSON.stringify({ ...JSON.parse(j.targets_json || "{}"), submission: 40, ev: 25 }), sun.id);
    const claims = (await rpc("claims.list", { client_id: sun.id, page_size: 40 })).rows;
    await q("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at, last_sync_at, sync_json) VALUES ('lg2', ?, 'submission', ?, 'Month', 'live', ?, ?, '{}')", sun.id, month, now, now - 20 * 60000);
    await q("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at, last_sync_at, sync_json) VALUES ('lg1', ?, 'posting', ?, 'Month', 'live', ?, ?, ?)", sun.id, month, now, now - 50 * 60000, JSON.stringify({ ok: false, error: "The file could not be opened: it was moved or renamed in OneDrive." }));
    if (c2) await q("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at, last_sync_at, sync_json) VALUES ('lg3', ?, 'posting', ?, 'Month', 'live', ?, ?, '{}')", c2.id, month, now, now - 3 * 86400000);
    let n = 0; const led = (lg, emp, day) => { n++; return q("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_no, emp_id, emp_name, next_step, status, first_at, updated_at, work_day) VALUES (?,?,?,'{}',?,?,'','','closed',?,?,?)", lg, "r" + n, n, "T-" + n, emp, now, now, day); };
    for (let d = 1; d <= Number(today.slice(8)); d++) { const day = month + "-" + String(d).padStart(2, "0"), w = new Date(day + "T12:00:00Z").getUTCDay(); if (w === 0 || w === 6) continue;
      for (const [emp, k] of [["SB1", 38], ["SB2", 36]]) for (let i = 0; i < (day === today ? k >> 1 : k); i++) await led("lg2", emp, day);
      for (const [emp, nm, k] of [["EV1", "Eva Sampleperson", 25], ["EV2", "Eli Sampleperson", 21]]) for (let i = 0; i < (day === today ? k >> 1 : k); i++) { n++; await q("INSERT INTO dentalev_rows (id, client_id, month, day, emp_id, verifier, user_id, patient, form_type, status, at) VALUES (?,?,?,?,?,?,?,?,'Full Form','Eligible',1)", "e" + n, sun.id, month, day, emp, nm, U(nm.split(" ")[0]).id, "Test Patient " + n); } }
    for (let i = 0; i < 7; i++) await led("lg2", "SB9", today); for (let i = 0; i < 30; i++) await led("lg1", "PT1", today); if (c2) for (let i = 0; i < 12; i++) await led("lg3", "PT1", today);
    await q("INSERT INTO ev_folders (id, client_id, month, kind, item_id, name, set_at, read_at, read_error, files_n, rows_n, issues_n) VALUES ('f1', ?, ?, 'prod', 'it1', 'EV production sheets', ?, ?, '', 14, 612, 3)", sun.id, month, now, now - 35 * 60000);
    await q("INSERT INTO ev_folders (id, client_id, month, kind, item_id, name, set_at, read_at, read_error, files_n, rows_n) VALUES ('f2', ?, ?, 'qa', 'it2', 'EV QA sheets', ?, ?, '', 2, 40)", sun.id, month, now, now - 2 * 86400000);
    // Sam's desk claims of today, and claims sent to EV
    const ho = (id, c, dept, status, o = {}) => q("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, due_at, done_at, done_by, done_by_name, assigned_to) VALUES (?,?,?,?,?,?,?,?,?,?,?)", id, c.id, sun.id, dept, status, o.created || now - 3600000, o.due || now + 86400000, o.done || null, o.by || null, o.name || "", o.to || null);
    for (let i = 0; i < 6; i++) await ho("hs" + i, claims[i], i % 3 ? "submission" : "rejection", "complete", { done: now - i * 60000, by: U("Sam").id, name: "Sam Sampleperson" });
    for (let i = 0; i < 18; i++) { const old = i % 5 === 4; await ho("he" + i, claims[10 + i], "ev", i < 7 ? "pending" : i < 12 ? "assigned" : "complete", { created: old || i >= 15 ? now - 3 * 86400000 : now - 2 * 3600000, due: old ? now - 86400000 : now + 86400000, done: i >= 12 ? now - 600000 : null, by: i >= 12 ? U("Eva").id : null, name: i >= 12 ? "Eva Sampleperson" : "", to: i >= 7 && i < 12 ? U(i % 2 ? "Eva" : "Eli").id : null }); }
    const inAs = async (nm) => { await rpc("auth.firstPassword", { user_id: U(nm).id, passHash: await window.__sha("pw") }); return (await rpc("auth.login", { email: U(nm).email, passHash: await window.__sha("pw") })).token; };
    const out = { admin, maya: await inAs("Maya"), suman: await inAs("Suman"), evan: await inAs("Evan") };
    window.__setToken(out.maya);
    await rpc("team.setTargets", { kind: "usual", day: month + "-01", reason: "Usual targets for the month", rows: [["Sam", 40], ["Sia", 40], ["Eva", 25], ["Eli", 25]].map(([a, prod]) => ({ user_id: U(a).id, prod })) });
    await window.__flush(); return out;
  });
  const as = async (who, hash, wait = 6000) => { await p.evaluate(([tk, theme]) => { sessionStorage.setItem("brahmastra2:token", tk); localStorage.setItem("brahmastra:prefs", JSON.stringify({ theme, text: "normal" })); }, [tok[who], process.env.THEME || "light"]);
    await p.goto(url + hash); await p.reload(); await t(wait); await p.evaluate((h) => { if (location.hash !== h) location.hash = h; }, hash); await t(1500);
    for (const w of ["Later", "Skip for now", "Close"]) { const x = p.locator('.overlay button:has-text("' + w + '")').first(); if (await x.count()) { await x.click().catch(() => {}); await t(500); } } };
  await as("maya", "#/team"); await p.click('.seg2 button:has-text("Submission")').catch(() => {}); await t(2500); await shot("1-team-days-present");
  await p.click('.seg2 button:has-text("Eligibility Verification")').catch(() => {}); await t(2500); await shot("1b-team-days-present-ev");
  await as("suman", "#/live"); await shot("2-live-submission");
  await as("evan", "#/claims"); await shot("3-ev-lead-claims");
  await p.click('.claim-card:has-text("No verifier yet")').catch(() => {}); await t(2000); await shot("3b-ev-lead-claims-picked");
  await as("admin", "#/health"); await shot("5-data-health"); await p.screenshot({ path: path.join(OUT, "5b-data-health-full.png"), fullPage: true });
  await as("admin", "#/claims"); await shot("6-dow-filter-closed", { x: 0, y: 330, width: 1360, height: 260 });
  const dow = p.locator(".dow-f .combo, .dow-f input, .dow-f button").first(); await dow.click().catch(() => {}); await t(700); await shot("6b-dow-filter-open", { x: 0, y: 330, width: 1360, height: 480 });
  console.log("errors:", errs.slice(0, 5));
  await b.close(); process.exit(0);
})();
