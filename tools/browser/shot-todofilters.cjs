/* Pictures + checks of the To do tab's filters (owner, 26 Dec 2026; run by hand). Made-up people only. */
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
  await p.evaluate(async (now) => { const sql = window.__sql, us = (await window.__rpc("users.list")).users, U = (n) => us.find((u) => u.name === n).id, H = 3600000, q = U("Quin Submit");
    const fb = (k, who, kind, day, due, goal = "") => sql("INSERT OR REPLACE INTO people_fb (id, user_id, kind, day, stage, lead_id, due_at, goal, at) VALUES (?,?,?,?,'observation',?,?,?,?)", k, U(who), kind, day, q, due, goal, now);
    await fb("x1", "Sia Submitter", "day", "2026-01-05", now + 3 * H); await fb("x2", "Ravi Submitter", "day", "2026-01-05", now + 3 * H); await fb("x3", "Ravi Submitter", "day", "2026-01-02", now - 21 * H); await fb("x4", "Sia Submitter", "week", "2026-01-05", now + 72 * H); await fb("x5", "Ravi Submitter", "one", "2026-01-05", now + 48 * H, "Still short after 3 days");
    const td = (k, text, at) => sql("INSERT OR REPLACE INTO user_todos (id, user_id, text, at, remind_at) VALUES (?,?,?,?,?)", k, q, text, now, at); await td("t1", "Call Sunrise Eye Care about the fee schedule", null); await td("t2", "Send the January leave plan", null); await td("t3", "Check the Submission ledger", now + 26 * H);
    await window.__flush(); }, await p.evaluate(() => Date.now()));
  const menu = () => p.innerText(".bell-menu"), lines = () => p.locator(".bell-menu .bell-t").allInnerTexts(), sel = (n, v) => p.selectOption(`.bell-filt select[aria-label="${n}"]`, v), box = () => p.locator(".bell-filt input"), chip = (x) => p.locator(`.bell-menu>.bell-chips button:has-text("${x}")`).first().click();
  await as("S1", "gold", ""); await p.addStyleTag({ content: ".help-bot{visibility:hidden!important}" }); await p.click(".bell-tab>button"); await t(600); ok("filters are there", (await p.locator(".bell-filt select").count()) === 2 && await box().count()); await shot("1-all");
  await chip("To do"); await t(300); const every = await lines(), num = await p.innerText(".bell-tab>button"); await shot("2-to-do"); console.log(every.join(" | ")); console.log((await p.locator('.bell-filt select[aria-label="Type"]').innerText()).replace(/\n/g, ", "));
  await box().fill("ravi"); await t(300); let l = await lines(); ok("find a name", l.length === 3 && l.every((x) => !/Call|Send the/.test(x)), l.join("|")); ok("how many are shown", /3 of \d+ shown/.test(await menu())); await shot("3-find-a-name");
  await p.click('.bell-filt button:has-text("Clear filters")'); await t(200); ok("clear brings all back", (await lines()).length === every.length);
  await sel("When", "late"); await t(200); l = await lines(); ok("late only", l.length === 1 && /missed/.test(l[0]), l.join("|")); await shot("4-late"); await sel("When", "today"); await t(200); l = await lines(); ok("today only", l.length === 1 && /Daily feedback: 2/.test(l[0]), l.join("|")); await sel("When", "");
  await sel("Type", "My own task"); await t(200); ok("my own tasks", (await lines()).length === 2, (await lines()).join("|")); await shot("5-my-own-tasks"); await box().fill("zzz"); await t(200); ok("nothing matches, said so", /Nothing matches these filters/.test(await menu())); ok("the number on the tab stays", (await p.innerText(".bell-tab>button")) === num);
  await p.click('.bell-filt button:has-text("Clear filters")'); await sel("Type", "Daily feedback"); await chip("Reminders"); await t(300); ok("a type not on this chip does not hide its lines", /Check the Submission ledger/.test(await menu())); await chip("To do");
  await sel("Type", "Daily feedback"); await p.fill(".bell-own .input", "Ask IT for a headset"); await p.click('.bell-own button:has-text("Add")'); await t(1500); ok("a new task is not hidden", (await lines()).includes("Ask IT for a headset") && (await lines()).length === every.length + 1);
  await box().fill("sia"); await p.click(".bell-tab>button"); await t(200); await p.click(".bell-tab>button"); await t(300); ok("it opens with everything on it", (await box().inputValue()) === "");
  await chip("Done"); await t(800); ok("no filters on Done", !(await p.locator(".bell-filt").count())); await chip("All");
  await p.setViewportSize({ width: 390, height: 844 }); await t(700); if (!(await p.locator(".bell-menu").count())) { await p.locator(".bell-tab>button").click().catch(() => {}); await t(400); } ok("a phone: nothing wider than the list", await p.evaluate(() => { const m = document.querySelector(".bell-menu"); return !!m && m.scrollWidth <= m.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1; })); await shot("6-phone"); await p.setViewportSize({ width: 1440, height: 900 });
  await as("A2", "", ""); await p.click(".bell-tab>button"); await t(500); await shot("7-biller-light");
  ok("no page error", !errs.length, errs.join(" | ")); await b.close(); console.log(bad ? bad + " failed" : "all passed"); process.exit(bad ? 1 : 0);
})();
