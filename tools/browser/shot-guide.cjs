/* Pictures + checks of the Guide side tab (owner, 24 Dec 2026; run by hand). Made-up people only. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots", SUN = "Sunrise Eye Care";
const P = (emp_id, name, position, department, reports_to, status = "Working", doj = "2024-01-05") => ({ emp_id, name, position, function: "Operations", department, also_in_departments: "", status, project: SUN, also_on_projects: "", reports_to, shift: "", location: "Pune", doj, email: name.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com" });
const iso = (d) => d.toISOString().slice(0, 10), now = new Date(Date.now() + 5.5 * 3600000), back = (n) => iso(new Date(now.getTime() - n * 86400000));
const FEED = [P("M1", "Joseph Manager", "Manager", "AR", ""), P("S1", "Quin Submit", "Team Lead", "Submission", "Joseph Manager"), P("S2", "Sia Submitter", "Agent", "Submission", "Quin Submit"), P("S3", "Ravi Submitter", "Agent", "Submission", "Quin Submit"), P("S4", "Meera Submitter", "Agent", "Submission", "Quin Submit"), P("S5", "Neel Submitter", "Agent", "Submission", "Quin Submit"),
  P("O1", "Paula Postlead", "Team Lead", "Posting", "Joseph Manager"), P("O2", "Percy Poster", "Agent", "Posting", "Paula Postlead"), P("A1", "Arun Lead", "Team Lead", "AR", "Joseph Manager"), P("E1", "Esha Evlead", "Team Lead", "EV", "Joseph Manager"), P("A2", "Tara Trainee", "Agent", "AR", "Arun Lead", "Training", back(50)), P("A3", "Omar Newjoiner", "Agent", "AR", "Arun Lead", "OJT", back(38))];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = Number(process.env.PORT || 8787); await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, acceptDownloads: true }); const p = await ctx.newPage(); await p.clock.install({ time: new Date(iso(now) + "T09:00:00Z") });   // 2:30 PM in India, so today's feedback is still to send
  await routeCdn(p);
  await p.route(/supabase\.co/, (r) => { const u = r.request().url(), q = (() => { try { return JSON.parse(r.request().postData() || "{}"); } catch (e) { return {}; } })();
    return r.fulfill({ contentType: "application/json", body: JSON.stringify(u.includes("holidays") ? { ok: true, holidays: [] } : { ok: true, rows: u.includes("brahmastra_roster") ? FEED : [] }) }); });
  await p.route(/script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: "{}" }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms); let bad = 0;
  const ok = (n, c, x) => { console.log((c ? "PASS " : "FAIL ") + n + (c || x === undefined ? "" : " -> " + String(x).slice(0, 500))); if (!c) bad++; };
  const shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png") });
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const admin = await p.evaluate(() => sessionStorage.getItem("brahmastra2:token") || localStorage.getItem("brahmastra2:token"));
  const tok = await p.evaluate(async (FEED) => { const rpc = window.__rpc, sha = window.__sha; await rpc("roster.syncShastra"); const out = {}, us = (await rpc("users.list")).users;
    for (const f of FEED) { const id = us.find((u) => u.name === f.name).id; try { await rpc("auth.firstPassword", { user_id: id, passHash: await sha("pw") }); out[f.emp_id] = (await rpc("auth.login", { email: f.email, passHash: await sha("pw") })).token; } catch (e) { out[f.emp_id] = "ERR " + e.message; } }
    await window.__flush(); return out; }, FEED);
  tok.AD = admin; console.log(Object.entries(tok).map(([k, v]) => k + ":" + String(v).slice(0, 12)).join(" "));
  const as = async (k, theme, hash) => { await p.evaluate(async (x) => { window.__setToken(x); const me = (await window.__rpc("auth.me")).user; localStorage.setItem("brahmastra2:morning:" + me.id, new Date(Date.now() + 19800000).toISOString().slice(0, 10)); sessionStorage.setItem("brahmastra2:token", x); }, tok[k]); await p.reload(); await t(3000); await p.evaluate(([th, h]) => { if (th) document.documentElement.setAttribute("data-theme", th); if (h) location.hash = h; }, [theme, hash]); await t(3000); };
  const names = async () => p.$$eval(".gd-g", (g) => g.map((x) => x.querySelector("h2").innerText + ": " + [...x.querySelectorAll(".gd-f b")].map((b) => b.innerText).join(", ")).join("\n"));
  const open = async () => { await p.click(".gd-tab"); await p.waitForSelector(".gd-panel"); await t(500); };
  if (process.env.SARTHI) for (const [k, n, g, f] of [["A1", "lead", "Run your team", "Set daily targets"], ["A2", "biller", "Work claims", "Skip a claim for now"]]) {
    await as(k, "gold", k === "A1" ? "#/dashboard" : ""); await p.click(".help-fab"); await t(600); await shot("s-" + n + "-ask"); await p.click('.help-seg button:has-text("Everything")'); await t(300); await shot("s-" + n + "-all"); ok(n + ": the groups", (await p.locator(".help-gt").count()) > 4);
    await p.click(`.help-gt:has-text("${g}")`); await t(300); await p.click(`.help-gl .help-t:has-text("${f}")`); await t(300); await p.locator(".help-item.on").scrollIntoViewIfNeeded(); await shot("s-" + n + "-one"); ok(n + ": steps", (await p.locator(".help-item.on ol li").count()) > 1);
    await p.click('.help-item.on button:has-text("Show me the way")'); await t(900); ok(n + ": the way", await p.locator(".sg-tip").count()); await p.keyboard.press("Escape"); await t(300);
  }
  else for (const [k, th, hash, n] of (process.env.ONLY ? (x) => x.filter((r) => process.env.ONLY.split(",").includes(r[0])) : (x) => x)([["A1", "gold", "#/dashboard", "lead"], ["A2", "gold", "", "biller"], ["O1", "gold", "", "posting-lead"], ["S2", "gold", "", "submission-person"], ["E1", "gold", "", "ev-lead"], ["AD", "gold", "#/dashboard", "admin"]])) {
    await as(k, th, hash); await shot(n + "-closed"); await open(); ok(n + ": the list is there", (await p.locator(".gd-f").count()) > 5, await p.innerText(".gd-panel")); console.log(await names());
    const bad2 = []; for (let i = 0, c = await p.locator(".gd-f").count(); i < c; i++) { await p.locator(".gd-f").nth(i).click(); const x = await p.innerText(".gd-d"); if (!/\n/.test(x) || (await p.locator(".gd-d ol li").count()) < 1) bad2.push(x.split("\n")[0]); if (!(await p.locator(".gd-d .help-way").count()) && k !== "AD") console.log("   no path: " + x.split("\n")[0]); }
    ok(n + ": every feature has steps", !bad2.length, bad2.join(", ")); await p.locator(".gd-f").first().click(); await p.evaluate(() => { document.querySelector(".gd-panel").scrollTop = 0; }); await shot(n + "-open");
    if (k === "A1") { await p.click('.gd-f:has-text("Set daily targets")'); await p.evaluate(() => { document.querySelector(".gd-panel").scrollTop = 0; }); await shot("lead-picked"); await p.click('.gd-pick, .wf-pick button:has-text("Run your team")'); await p.click('.gd-f:has-text("Set daily targets")'); await t(200); await shot("lead-group");
      await p.fill(".gd-q", "target"); await t(300); await shot("lead-search"); await p.fill(".gd-q", ""); await p.click('.wf-pick button:has-text("Run your team")'); await p.click('.gd-f:has-text("Set daily targets")'); await p.click('.gd-d button:has-text("Show me the way")'); await t(900); await shot("lead-way"); }
    if (k === "AD" || k === "A1" || k === "A2") { await p.keyboard.press("Escape"); await t(300); if (!(await p.locator(".gd-panel").count())) await open(); await p.setViewportSize({ width: 1440, height: 2600 }); await t(400); const hh = await p.evaluate(() => Math.ceil(document.querySelector(".gd-body").getBoundingClientRect().bottom + 24)); await p.setViewportSize({ width: 1440, height: hh }); await t(400); await shot(n + "-full"); await p.setViewportSize({ width: 1440, height: 900 }); }
    if (k === "A2") { await p.setViewportSize({ width: 390, height: 844 }); await t(500); await shot("biller-phone"); const o = await p.evaluate(() => { const e = document.querySelector(".gd-panel"); return e.scrollWidth - e.clientWidth; }); ok("phone: nothing runs off the side", o <= 0, o); await p.setViewportSize({ width: 1440, height: 900 }); }
  }
  ok("no page error", !errs.length, errs.join(" | ")); await b.close(); console.log(bad ? bad + " failed" : "all passed"); process.exit(bad ? 1 : 0);
})();
