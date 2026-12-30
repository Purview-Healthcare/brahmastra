/* Pictures + checks of the next month's ledgers, made 5 days early: the line on the Submission and Posting desk, the ledger list, the client
   card (owner, 30 Dec 2026; run by hand). Made-up people only. OneDrive is a fake (the same as tests/suite237). */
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
const JAN = Date.parse("2026-12-28T05:30:00Z"), OFF = JAN - Date.now(), realNow = Date.now; Date.now = () => realNow() + OFF;
(async () => {
  const PORT = 8791; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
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
    await sql("UPDATE clients SET code = 'REC' WHERE id = ?", sun.id);
    for (const month of ["2026-12", "2027-01"]) for (const kind of ["submission", "posting"]) await rpc("ledger.create", { client_id: sun.id, kind, month });
    await rpc("clients.saveResponsibility", { client_id: sun.id, dept: "posting", mode: "person", lead: U("Pia Postlead") });
    await window.__flush(); return { ...out, sun: sun.id, raviId: U("Ravi Submitter") };
  }, FEED);
  const as = async (tk, hash) => { await p.evaluate(async (k) => { await window.__flush(); window.__setToken(k); location.hash = "#/queue"; }, tk); await p.reload(); await t(3500); await p.evaluate((x) => { document.documentElement.setAttribute("data-theme", "gold"); location.hash = x; }, hash); await t(3500); };
  const line = p.locator('.next-ledgers'), shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png") });
  await as(tok.sia, "#/handoffs?board=ledger&client_id=" + tok.sun);
  const s = await line.first().innerText(); ok("the submitter sees January's Submission ledger with a button", /Jan 2027/.test(s) && /Sunrise Eye Care/.test(s)  && !/Posting/.test(s), s);
  ok("the button opens the OneDrive file", /^https:/.test(await line.first().locator("a").first().getAttribute("href")));
  const o = await p.locator('[aria-label="Ledger"] option').allInnerTexts(); ok("the list marks the next month, December stays picked", o.some((x) => /Jan 2027 \(next month\)/.test(x)) && /Dec 2026/.test(await p.locator('[aria-label="Ledger"] option:checked').innerText()), o);
  ok("newest month on top", /Jan 2027/.test(o[0]), o); ok("the note is next to Sync now", /Syncs by itself every 5 minutes/.test(await p.locator(".sync-note").first().innerText())); await shot("1-submitter");
  await p.locator('[aria-label="Desk board"] button').first().click(); await t(1500); ok("on AR claims too", await line.count() === 1);
  // the client card says "No, hide" (owner, 30 Dec 2026): every ledger button greyed out, with the reason
  await p.evaluate(async ([sun, r]) => { const sql = window.__sql;
    await sql("UPDATE clients SET resp_team_json = ?, files_show_json = ? WHERE id = ?", JSON.stringify({ submission: [r] }), JSON.stringify({ submission: "no", rejection: "no" }), sun);
    await sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, web_url, path, created_at) VALUES ('LFX',?,'fax','2026-12','Dec 2026','would','https://od.example/fax','x',?)", sun, Date.now()); await window.__flush(); }, [tok.sun, tok.raviId]);
  await as(tok.ravi, "#/handoffs?client_id=" + tok.sun); const tx = await p.innerText(".main"), lk = () => p.locator('.main a[href*="od.example"], .main a[href*="sharepoint"]').count();
  ok("No, hide: the next month's button is greyed out and says why", await line.first().locator("button:disabled").count() === 1 && /No access: this client's card says/.test(await line.first().innerText()), tx.slice(0, 700));
  ok("the Fax entry ledger's button too", await p.locator('.fax-strip button:disabled:has-text("Open ledger")').count() === 1 && await lk() === 0, tx.slice(0, 900)); await shot("3-hidden-ar-claims");
  await p.locator('[aria-label="Desk board"] button').nth(1).click(); await t(2500); ok("Regular submissions: greyed out too, no link", await p.locator('button:disabled:has-text("Open ledger in OneDrive")').count() >= 1 && await lk() === 0); await shot("4-hidden-regular");
  await as(tok.pia, "#/handoffs?client_id=" + tok.sun); ok("the Posting supervisor sees January's Posting ledger", /Jan 2027/.test(await line.first().innerText()), await line.first().innerText().catch(() => "")); await shot("2-posting");
  await p.setViewportSize({ width: 390, height: 844 }); await t(700); ok("phone: the page does not run over", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  console.log("errors:", errs.slice(0, 5)); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
