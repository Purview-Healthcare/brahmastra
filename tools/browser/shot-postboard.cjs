/* Pictures and a quick check of Payment posting's one dashboard: Team status & Stack Rank (run by hand). Made-up people and money only. */
const { chromium } = require("playwright");
const fs = require("fs"); const path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots";
const SUN = "Sunrise Eye Care", mail = (n) => n.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com";
const P = (emp_id, name, position, reports_to) => ({ emp_id, name, position, function: "Operations", department: "Posting", also_in_departments: "", status: "Working", project: SUN, also_on_projects: "", reports_to, shift: "", location: "Pune", doj: "2026-03-02", exit_date: null, email: mail(name) });
const FEED = [P("M2", "Pam Postmanager", "Manager", ""), P("T2", "Pia Postlead", "Team Lead", "Pam Postmanager"), P("T3", "Raj Postlead", "Team Lead", "Pam Postmanager"),
  P("PT-1", "Asha Testperson", "Agent", "Pia Postlead"), P("PT-2", "Bina Testperson", "Agent", "Pia Postlead"), P("PT-3", "Chand Testperson", "Agent", "Pia Postlead"), P("PT-4", "Dev Testperson", "Agent", "Raj Postlead"), P("PT-5", "Esha Testperson", "Agent", "Raj Postlead")];
const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), month = today.slice(0, 7);
const DAYS = Array.from({ length: Number(today.slice(8)) }, (_, i) => month + "-" + String(i + 1).padStart(2, "0")).filter((d) => ![0, 6].includes(new Date(d + "T12:00:00Z").getUTCDay()));
const RATE = { "PT-1": 1.13, "PT-2": 0.98, "PT-3": 0.88, "PT-4": 1.02, "PT-5": 0.7 }, TOF = { "PT-1": 486, "PT-2": 470, "PT-3": 455, "PT-4": 482, "PT-5": 430 };
const FLOOR = Object.keys(RATE).flatMap((emp, k) => DAYS.map((date, i) => { const st = emp === "PT-3" && i === 4 ? "approved_leave" : emp === "PT-5" && i === 6 ? "absent" : emp === "PT-2" && i === 3 ? "late" : "present", on = st === "present" || st === "late";
  return { emp_id: emp, email: "", date, status: st, open: false, tof_min: on ? TOF[emp] : 0, logged_min: on ? 530 : 0, break_min: on ? (emp === "PT-5" && i % 5 === 0 ? 72 : 40 + k) : 0, guard: false, idle_min: 0, locked_min: 0 }; }));
let bad = 0; const ok = (n, c, x) => { console.log((c ? "  PASS " : "  FAIL ") + n + (c || x === undefined ? "" : " -> " + String(x).slice(0, 500))); if (!c) bad++; };
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const PORT = 8774; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } }); const p = await ctx.newPage(); await routeCdn(p);
  await p.route(/supabase\.co/, (r) => { const u = r.request().url(), body = JSON.parse(r.request().postData() || "{}"), j = (o, status = 200) => r.fulfill({ status, contentType: "application/json", body: JSON.stringify(o) });
    return u.includes("brahmastra_roster") ? j({ ok: true, rows: FEED }) : u.includes("brahmastra_floor") ? j({ ok: true, rows: FLOOR.filter((x) => x.date >= body.p_from && x.date <= body.p_to) }) : u.includes("holidays") ? j({ ok: true, holidays: [] }) : j({}, 404); });
  await p.route(/script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: "{}" }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const t = (ms) => p.waitForTimeout(ms), main = () => p.innerText(".main");
  const shot = async (n) => { await p.addStyleTag({ content: '.help-bot{visibility:hidden!important}' }); return p.screenshot({ path: path.join(OUT, n), fullPage: true }); };
  await p.goto(url); await t(3000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const tok = await p.evaluate(async ({ FEED, DAYS, RATE, month }) => {
    const rpc = window.__rpc, sha = window.__sha; await rpc("roster.syncShastra");
    const admin = sessionStorage.getItem("brahmastra2:token"), out = { admin }, us = (await rpc("users.list")).users, U = (n) => us.find((u) => u.name === n).id, sql = window.__sql;
    for (const f of FEED.filter((x) => ["M2", "T2", "PT-1"].includes(x.emp_id))) { await rpc("auth.firstPassword", { user_id: U(f.name), passHash: await sha("pw") }); out[f.emp_id] = (await rpc("auth.login", { email: f.email, passHash: await sha("pw") })).token; }
    window.__setToken(admin);
    const sun = (await rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name)), now = Date.now();
    await sql("UPDATE clients SET targets_json = ? WHERE id = ?", JSON.stringify({ posting: 4000 }), sun.id);
    await sql("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at) VALUES ('lg-b', ?, 'posting', ?, 'This month', 'live', ?)", sun.id, month, now);
    let n = 0;
    for (const [emp, rate] of Object.entries(RATE)) for (const [i, day] of DAYS.entries()) for (const part of [0.6, 0.4]) { n++;
      await sql("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_no, emp_id, emp_name, next_step, status, first_at, updated_at, work_day) VALUES ('lg-b',?,?,?,?,?,'','Posted - closed','closed',?,?,?)", "r" + n, n + 2, JSON.stringify({ "Check / EFT #": "CHK " + n, Payer: "Test Payer", Paid: Math.round(4000 * rate * part * (0.9 + (i % 3) / 10)) }), "T-" + n, emp, now, now, day); }
    const names = { "PT-1": "Asha Testperson", "PT-2": "Bina Testperson", "PT-4": "Dev Testperson", "PT-5": "Esha Testperson" }, bad = { "PT-1": 0, "PT-2": 2, "PT-4": 1, "PT-5": 5 };
    for (const emp of Object.keys(names)) for (let i = 0; i < 40; i++) await sql("INSERT INTO pqa_lines (id, audit_id, ledger_id, client_id, rid, check_no, poster_id, poster_emp, poster_name, status, submitted_at) VALUES (?,'au','lg-b',?,?,'CHK 1',?,?,?,?,?)", emp + i, sun.id, emp + "x" + i, U(names[emp]), emp, names[emp], i < bad[emp] ? "Error" : "No Error", now - 86400000);
    const cl = (await rpc("claims.list", { client_id: sun.id, state: "open", page_size: 30 })).rows;
    for (const [i, c] of cl.slice(0, 20).entries()) { const emp = ["Asha Testperson", "Bina Testperson", "Chand Testperson", "Dev Testperson", "Esha Testperson"][i % 5], done = i < 14;
      await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, due_at, assigned_to, assigned_at, done_by, done_at) VALUES (?,?,?,'posting',?,?,'Biller',?,?,?,?,?)", "h" + i, c.id, sun.id, done ? "complete" : "assigned", now - 9e6, i === 19 ? now - 6e5 : now + 9e7, U(emp), now - 8e6, done ? U(emp) : null, done ? (i < 6 ? now - 7 * 864e5 : now - 1e6) : null); }
    window.__setToken(out.T2); await rpc("pstack.save", { month, user_id: U("Asha Testperson"), field: "pkt", value: 98 }).catch((e) => { out.err = e.message; });
    await rpc("pteam.saveNote", { user_id: U("Chand Testperson"), comment: "Coaching on charge backs" });
    window.__setToken(admin); await window.__flush(); return out;
  }, { FEED, DAYS, RATE, month });
  if (tok.err) console.log("  note: PKT not saved:", tok.err);
  const as = async (k) => { await p.evaluate((x) => { window.__setToken(x); sessionStorage.setItem("brahmastra2:token", x); }, tok[k]); await p.reload(); await t(3000); await p.evaluate(() => { location.hash = "#/dashboard"; }); await t(3500); };
  // the poster: My stack inside My performance
  await as("PT-1"); let tx = "";
  await p.click('[aria-label="Dashboard"] button:has-text("My stack")'); await t(3500); tx = await main(); ok("My stack inside it: production in $, quality, breaks, time on floor, the supervisor's table, no day by day (owner, 29 Dec 2026)", /This week/.test(tx) && /This month/.test(tx) && /IMPROVE THIS FIRST|Stack 5 is the top/i.test(tx) && /On floor/i.test(tx) && !/Break a day/i.test(tx) && !/Day by day/i.test(tx) && (await p.locator(".main .pboard tbody tr").count()) === 1 && /Attainment/i.test(tx) && /Whole month/.test(tx) && /Custom dates/i.test(tx) && /Posted/i.test(tx) && /\$4,\d{3}|\$4\.\dk/i.test(tx) && !/Bina/.test(tx), tx.slice(0, 1200)); await shot("8-poster-my-stack.png");
  // the posting team lead
  await as("T2"); tx = await main();
  const tabs = (await p.locator('[aria-label="Dashboard"] button').allInnerTexts()).join("|");
  ok("the tabs: one dashboard, Desk dashboard", tabs === "Team status & Stack Rank|Desk dashboard", tabs);
  ok("one table, one row a poster: the work and the stack side by side", (await p.locator(".pboard").count()) === 1 && (await p.locator(".pboard tbody tr").count()) === 7 && /Attainment/i.test(tx) && /PKT %/i.test(tx) && /Stack average/i.test(tx), tx);
  ok("suggestions and Posted by day are still there", /Do today/i.test(tx) && /Posted by day/i.test(tx));
  await p.setViewportSize({ width: 1440, height: 900 }); await t(400); const over = await p.evaluate(() => { const w = document.querySelector(".pboard").parentElement; return w.scrollWidth - w.clientWidth; }); ok("the whole table fits at 1440 wide, no sideways scroll", over <= 1, over); await p.setViewportSize({ width: 1600, height: 900 });
  await shot("1-team-lead-one-dashboard.png");
  await p.locator(".pboard tbody tr").nth(1).locator('button[title="How it was worked out"]').click(); await t(800); ok("the Stack opens how it was worked out", /What Brahmastra found/i.test(await p.innerText("body"))); await shot("2-how-it-was-worked-out.png"); await p.keyboard.press("Escape"); await t(500);
  await p.locator('.pboard button.typed.need').first().click(); await t(700); ok("a yellow cell opens its box", (await p.locator('[role="dialog"]').count()) > 0); await p.keyboard.press("Escape"); await t(400);
  await p.click('.dash-filters button:has-text("Today")'); await t(2500); tx = await main(); ok("Today: the work is today's, the stack stays the month's", /Work · today/i.test(tx) && /still under way/i.test(tx), tx.slice(0, 600));
  await p.evaluate(() => { location.hash = "#/handoffs"; }); await t(3000); const bd = (await p.locator('[aria-label="Desk board"] button').allInnerTexts()).join("|"); ok("the Payment posting tab has no Team · compare", /^AR claims( \d+)?\|Regular postings( \d+)?$/.test(bd), bd); await shot("7-posting-tab-no-compare.png");
  await p.click('.nav > button:has-text("Live")'); await t(3000); tx = await main(); ok("Live is a tab on the bar: the posters right now", /^Live/.test(tx.trim()) && /Asha Testperson/.test(tx) && /Last work seen/i.test(tx) && /active/.test(await p.locator('.nav > button:has-text("Live")').getAttribute("class")), tx.slice(0, 500)); await shot("8-live-tab.png");
  ok("the bar stays one row at 1440", await p.evaluate(async () => { const b = [...document.querySelectorAll(".nav > *")].filter((x) => x.offsetHeight); return Math.max(...b.map((x) => x.offsetTop)) - Math.min(...b.map((x) => x.offsetTop)) < 12; }));
  // the manager, then the admin
  await as("M2"); ok("the manager: both teams in the one table", (await p.locator(".pboard tbody tr").count()) === 7, await main()); await shot("3-manager-both-teams.png");
  await p.click('button:has-text("Team lead stack")'); await t(1000); ok("Team lead stack is still there", /Team handling/i.test(await main())); await p.click('button:has-text("Poster stack")');
  await p.click('.stk-cmp-seg button:has-text("Last week")'); await t(3000); tx = await main(); ok("Compare with Last week: the stack and the desk work on one row", (await p.locator(".stk-compare").count()) === 1 && /Within TAT/i.test(tx) && /Back to AR/i.test(tx) && (await p.locator(".stk-cmp-t tbody tr").nth(1).locator("td").count()) === 15 && /2 → 1/.test((await p.locator(".stk-cmp-t tbody tr").nth(1).locator("td").nth(11).innerText()).replace(/\s+/g, " ")), await p.locator(".stk-cmp-t tbody").innerText());
  await p.setViewportSize({ width: 1440, height: 900 }); await t(400); const ov = await p.evaluate(() => { const w = document.querySelector(".stk-cmp-t").parentElement; return w.scrollWidth - w.clientWidth; }); ok("the compare fits at 1440 wide", ov <= 1, ov); await p.setViewportSize({ width: 1600, height: 900 }); await shot("6-compare-with-desk-work.png");
  await p.click('.stk-cmp-seg button:has-text("Last month")'); await t(3000); ok("Compare with Last month is still there", (await p.locator(".stk-compare").count()) === 1);
  await as("admin"); await p.click('[aria-label="Which team\'s stack"] button:has-text("Payment posting")'); await t(3500); ok("the admin: Reports, Payment posting opens the same dashboard", (await p.locator(".pboard").count()) === 1 && (await p.locator('[aria-label="Payment posting"]').count()) === 0); await shot("4-admin.png");
  await p.evaluate(() => document.documentElement.setAttribute("data-theme", "gold")); await t(500); await shot("5-gold.png");
  await as("PT-1"); ok("a poster still sees only My performance", /My performance/.test(await main()) && /My week against last week/i.test(await main()) && (await p.locator(".pboard").count()) === 0);
  ok("no page errors", !errs.length, errs.join(" | ")); console.log(bad ? bad + " failed" : "all passed"); await b.close(); process.exit(bad ? 1 : 0);
})();
