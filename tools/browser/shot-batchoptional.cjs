/* Pictures + checks of Completed on Submission and Rejections with no batch / claim ID (owner, 30 Dec 2026; run by hand).
   Made-up people and patients only. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
const REPO = path.resolve(__dirname, "..", "..");
const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
const LAYOUT = JSON.parse(W.match(/const LEDGER_LAYOUT = (\{.*?\});\n/)[1]);
const fake = fs.readFileSync(path.join(REPO, "tools", "tests", "suite201.mjs"), "utf8").match(/\/\/ ---- a fake OneDrive[\s\S]*?\n(?=const P = )/)[0];
const { graph, OD } = new Function("LAYOUT", "Response", fake.replace("J({}, 204)", "J({})") + "\nreturn { graph, OD };")(LAYOUT, Response);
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
(async () => {
  const PORT = 8788; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const appT = path.join(REPO, "app", "app-test.js");
  fs.writeFileSync(appT, fs.readFileSync(appT, "utf8").replace("env:{SHASTRA_FEED_KEY:", 'env:{MS_TENANT_ID:"t",MS_CLIENT_ID:"c",MS_CLIENT_SECRET:"s",SHASTRA_FEED_KEY:'));
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } }); const p = await ctx.newPage(); await routeCdn(p);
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
    await rpc("clients.saveResponsibility", { client_id: sun.id, dept: "submission", mode: "person", lead: U("Quin Submit") });
    const cs = (await rpc("claims.list", { client_id: sun.id, state: "open", page_size: 60 })).rows.filter((c) => c.claim_no).slice(0, 2), now = Date.now() - 300000;
    for (const [i, c] of cs.entries()) await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, saag_action, due_at, lead_id, assigned_to) VALUES (?,?,?,?,'assigned',?,'Bea Biller','Need to Resubmit',?,?,?)", "h" + c.id, c.id, sun.id, i ? "submission" : "rejection", now, now + 86400000, U("Quin Submit"), U("Quin Submit"));
    return { tok: out.quin, nos: cs.map((c) => c.claim_no), ids: cs.map((c) => c.id) };
  }, FEED);
  fs.mkdirSync(OUT, { recursive: true });
  await p.evaluate(async (tk) => { await window.__flush(); window.__setToken(tk); }, tok.tok); await p.reload(); await t(3500);
  await p.evaluate(() => document.documentElement.setAttribute("data-theme", "gold"));
  for (const [i, dept] of ["Rejections", "Submission"].entries()) {
    await p.evaluate(() => { location.hash = "#/handoffs"; }); await t(2500);
    const row = p.locator(`.main tr:has-text("${tok.nos[i]}")`).first();
    if (!(await row.locator('button:has-text("Completed")').count())) { console.log((await p.innerText("body")).slice(0, 1500)); await p.screenshot({ path: OUT + "/dbg.png" }); }
    await row.locator('button:has-text("Completed")').first().click(); await t(900);
    const m = p.locator(".overlay .modal").first(), btn = m.locator('button:has-text("Mark completed")');
    ok(dept + ": the box says optional", /Batch or claim ID \(optional\)/i.test(await m.innerText()));
    if (!i) { ok("Rejections: still waits for the rejection code", !(await btn.isEnabled()));
      await m.locator(".field", { hasText: "Rejection code" }).locator(".combo-ctl").click(); await t(300); await p.locator(".combo-item").filter({ hasText: "Taxonomy" }).first().click(); await t(300); }
    ok(dept + ": Mark completed is on with the ID empty", await btn.isEnabled());
    await m.screenshot({ path: OUT + `/${i + 1}-${dept.toLowerCase()}-id-optional.png` });
    await btn.click(); await t(2000);
    ok(dept + ": saved", !(await p.locator(".overlay .modal").count()));
  }
  await p.locator('.main .chip:has-text("Completed")').first().click(); await t(1800);
  ok("no empty label on the Completed list", !/batch \/ claim ID\s*·/i.test(await p.innerText(".main")));
  await p.screenshot({ path: OUT + "/3-completed-list.png" });
  ok("no page errors", !errs.length, errs);
  await b.close(); process.exit(bad ? 1 : 0);
})();
