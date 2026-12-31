/* Pictures + checks of the box of last month's open submission claims (owner, 31 Dec 2026; run by hand). Made-up people only. OneDrive is a
   fake (the same as tests/suite237). */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
const REPO = path.resolve(__dirname, "..", "..");
const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
const TWO = JSON.parse(W.match(/const LEDGER_TWO = (\{.*?\});\n/)[1]), TPL2 = W.match(/two: "([^"]{40})/)[1];
const LAYOUT = JSON.parse(W.match(/const LEDGER_LAYOUT = (\{.*?\});\n/)[1]);
const fake = fs.readFileSync(path.join(REPO, "tools", "tests", "suite237.mjs"), "utf8").match(/\/\/ ---- a fake OneDrive[\s\S]*?\n(?=const P = )/)[0];
const { graph, OD } = new Function("LAYOUT", "TWO", "TPL2", "Response", "Buffer", fake.replace("J({}, 204)", "J({})") + "\nreturn { graph, OD };")(LAYOUT, TWO, TPL2, Response, Buffer);
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care";
const FEED = [P({ emp_id: "M1", name: "Joseph Manager", position: "Manager", email: "joseph@purview-healthcare.com" }),
  P({ emp_id: "PHC300", name: "Quin Submit", position: "Team Lead", department: "Submission", project: SUN, reports_to: "Joseph Manager", email: "quin@purview-healthcare.com" }),
  P({ emp_id: "PHC301", name: "Sia Submitter", department: "Submission", project: SUN, reports_to: "Quin Submit", email: "sia@purview-healthcare.com" }),
  P({ emp_id: "PHC302", name: "Ravi Submitter", department: "Submission", project: SUN, reports_to: "Quin Submit", email: "ravi@purview-healthcare.com" }),
  P({ emp_id: "PHC303", name: "Mona Submitter", department: "Submission", project: SUN, reports_to: "Quin Submit", email: "mona@purview-healthcare.com" }),
  P({ emp_id: "PHC310", name: "Pia Postlead", position: "Team Lead", department: "Posting", project: SUN, reports_to: "Joseph Manager", email: "pia@purview-healthcare.com" }),
  P({ emp_id: "PHC311", name: "Omar Poster", department: "Posting", project: SUN, reports_to: "Pia Postlead", email: "omar@purview-healthcare.com" }),
  P({ emp_id: "PHC312", name: "Nina Poster", department: "Posting", project: SUN, reports_to: "Pia Postlead", email: "nina@purview-healthcare.com" })];
const JAN = Date.parse("2027-01-04T05:30:00Z"), OFF = JAN - Date.now(), realNow = Date.now; Date.now = () => realNow() + OFF;
(async () => {
  const PORT = 8793; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const appT = path.join(REPO, "app", "app-test.js");
  fs.writeFileSync(appT, fs.readFileSync(appT, "utf8").replace("env:{SHASTRA_FEED_KEY:", 'env:{MS_TENANT_ID:"t",MS_CLIENT_ID:"c",MS_CLIENT_SECRET:"s",SHASTRA_FEED_KEY:'));
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 }); const p = await ctx.newPage(); await routeCdn(p);
  await p.addInitScript((off) => { const D = Date, now = D.now.bind(D); class N extends D { constructor(...a) { if (a.length) super(...a); else super(now() + off); } } N.now = () => now() + off; window.Date = N; }, OFF);
  await p.route("https://qhbgshnqugxqiwdywsas.supabase.co/**", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, rows: FEED }) }));
  await p.route(/login\.microsoftonline\.com/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ access_token: "t", expires_in: 3600 }) }));
  await p.route(/graph\.microsoft\.com/, async (r) => { const q = r.request(); const res = await graph(q.url(), { method: q.method(), body: q.method() === "PUT" ? q.postDataBuffer() : q.postData() });
    r.fulfill({ status: res.status, contentType: "application/json", body: await res.text() }); });
  await p.route(/brahmastra_live/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.route(/script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms); let bad = 0;
  const ok = (n, c, i) => { console.log((c ? "PASS " : "FAIL ") + n + (c || i === undefined ? "" : " -> " + (typeof i === "string" ? i : JSON.stringify(i)).slice(0, 1500))); if (!c) bad++; };
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const tok = await p.evaluate(async (FEED) => {
    const rpc = window.__rpc, sha = window.__sha, sql = window.__sql;
    await rpc("roster.syncShastra");
    const out = {};
    for (const f of FEED) { const m = (await rpc("auth.lookup", { q: f.name.split(" ")[0] })).matches.find((x) => x.name === f.name);
      await rpc("auth.firstPassword", { user_id: m.id, passHash: await sha("pw") }).catch(() => {}); out[f.email.split("@")[0]] = (await rpc("auth.login", { email: f.email, passHash: await sha("pw") })).token; }
    const us = (await rpc("users.list")).users; const U = (n) => us.find((u) => u.name === n).id;
    const sun = (await rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
    await rpc("clients.saveResponsibility", { client_id: sun.id, dept: "submission", mode: "person", lead: U("Sia Submitter") });
    await sql("UPDATE clients SET submission_backup = ? WHERE id = ?", U("Quin Submit"), sun.id);
    await sql("DELETE FROM handoffs");
    for (const month of ["2026-12", "2027-01"]) for (const kind of ["submission", "posting"]) await rpc("ledger.create", { client_id: sun.id, kind, month });
    const lgs = (await rpc("ledger.list", { client_id: sun.id })).ledgers, dec = lgs.find((l) => l.kind === "submission" && l.month === "2026-12"), at = Date.parse("2026-12-22T06:00:00Z");
    const add = (n, emp, status, next, o = {}) => sql("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_no, location, emp_id, emp_name, next_step, result, problem, status, category, first_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", dec.id, "r" + n, n + 2,
      JSON.stringify({ "Claim # / Invoice": "SUN-70" + n, "Patient name": "Testpatient " + "ABCDEFGHIJ"[n], DOS: "2026-12-" + (10 + n), Payer: n % 2 ? "Aetna" : "VSP", Billed: 100 + 10 * n, "Next step": next, ...o }), "SUN-70" + n, "", emp, { PHC301: "Sia Submitter", PHC302: "Ravi Submitter" }[emp] || "", next, status === "todo" ? "New inventory: to work" : status === "problem" ? "Needs fixing" : "", status === "problem" ? "DOB is missing" : "", status, "Regular submission", at, at);
    await add(0, "PHC301", "todo", ""); await add(1, "PHC301", "todo", ""); await add(2, "PHC301", "problem", ""); await add(3, "PHC302", "todo", ""); await add(4, "", "todo", ""); await add(5, "PHC302", "check", "Need supervisor assistance"); await add(6, "PHC301", "submitted", "Submitted - AR follow up");
    const cs = (await rpc("claims.list", { client_id: sun.id, page_size: 10 })).rows; let k = 0;
    const hand = (d, st, who) => sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, assigned_to, created_at, created_by_name, saag_action, due_at) VALUES (?,?,?,'submission',?,?,?,'Bea Biller','Need to Resubmit',?)", "hx" + ++k, cs[k].id, sun.id, st, who, Date.parse(d + "T08:00:00Z"), Date.parse(d + "T08:00:00Z") + 6 * 86400000);
    await hand("2026-12-29", "assigned", U("Sia Submitter")); await hand("2026-12-30", "assigned", U("Ravi Submitter")); await hand("2027-01-04", "assigned", U("Sia Submitter"));
    await window.__flush(); return { ...out, sun: sun.id }; }, FEED);
  const as = async (tk, hash) => { await p.evaluate(async (k) => { await window.__flush(); window.__setToken(k); location.hash = "#/queue"; }, tk); await p.reload(); await t(3500); await p.evaluate((x) => { document.documentElement.setAttribute("data-theme", "gold"); location.hash = x; }, hash); await t(3500); };
  const box = p.locator(".last-month-left"), shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png") }), rowsN = () => p.locator(".main table tbody tr").count();
  await as(tok.quin, "#/dashboard"); let s = await box.innerText(); ok("the supervisor's first page: 8 claims from December", await box.count() === 1 && /8 claims from December are still pending with Submission/.test(s), s); await shot("1-supervisor-first-page");
  await as(tok.quin, "#/handoffs"); ok("one box on the Submission page", await box.count() === 1); await shot("2-supervisor-submission");
  await box.locator("button:has-text('See the claims')").first().click(); await t(3500); ok("it opens December's ledger, the open ones only", /Dec 2026/.test(await p.locator('[aria-label="Ledger"] option:checked').innerText()) && /6/.test(await p.locator('.ledger-cards .on').innerText()) && await rowsN() === 6, [await p.locator('.ledger-cards .on').innerText(), await rowsN()]); await shot("3-see-the-claims");
  await as(tok.sia, "#/handoffs"); s = await box.innerText(); ok("the submitter: her 3 rows and the 2 AR claims of the desk she is Responsible for", /5 claims from December/.test(s), s); await shot("4-submitter");
  await box.locator("button:has-text('See the claims')").first().click(); await t(3500); ok("their own 3 rows", await rowsN() === 3, await rowsN()); await shot("5-submitter-claims");
  await box.locator("button:has-text('See the claims')").nth(1).click(); await t(3500); ok("AR's claims of December only, not January's", await rowsN() === 2, await rowsN()); await shot("6-ar-claims");
  await as(tok.omar, "#/handoffs"); ok("a poster has no box", await box.count() === 0);
  await as(tok.sia, "#/handoffs");
  await p.setViewportSize({ width: 390, height: 844 }); await t(700); ok("phone: the page does not run over", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await shot("7-phone");
  console.log("errors:", errs.slice(0, 5)); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
