/* Pictures + checks of sorting by every heading on the claim tables of the desks: the ledger (Submission, Posting) and AR claims (owner, 30 Dec
   2026: "need filetrs in all these headers to sort a to z or vuce versA"; run by hand). Made-up people only. The setup is shot-twosheets.cjs's. */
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
const JAN = Date.parse("2027-01-05T05:30:00Z"), OFF = JAN - Date.now(), realNow = Date.now; Date.now = () => realNow() + OFF;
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
    await sql("UPDATE clients SET code = 'REC' WHERE id = ?", sun.id);
    await rpc("ledger.create", { client_id: sun.id, kind: "submission" });
    const lg = (await rpc("ledger.list")).ledgers.find((l) => l.client_id === sun.id && l.kind === "submission");
    await rpc("ledger.setMode", { id: lg.id, mode: "live", note: "live for the pictures" });
    const cs = (await rpc("claims.list", { client_id: sun.id, state: "open", page_size: 60 })).rows.filter((c) => c.claim_no).slice(0, 3), now = Date.now() - 300000;
    const say = ["Payer says the modifier is missing. Resubmit with modifier 25.", "Denied for wrong member ID. New ID is on the card in the chart.", "Claim not on file. Resubmit, TFL is close."];
    for (const [i, c] of cs.entries()) { await sql("INSERT INTO notes (id, claim_id, user_id, user_name, kind, comment, created_at) VALUES (?,?,'x','Bea Biller','note',?,?)", "n" + i, c.id, say[i], now);
      await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, saag_action, due_at, lead_id) VALUES (?,?,?,'submission','pending',?,'Bea Biller','Need to Resubmit',?,?)", "h" + c.id, c.id, sun.id, now, now + 86400000, U("Quin Submit")); }
    await window.__flush(); return { ...out, sun: sun.id, lg: lg.id };
  }, FEED);
  const book = [...OD.books.values()].find((x) => x.two), S1 = book.sheets[TWO.fresh.name], at = (h) => TWO.fresh.cols.findIndex((c) => c.h === h);
  const day = (n) => Math.floor(Date.now() / 86400000) + 25569 - n, PAY = ["VSP", "AETNA", "DAVIS VISION", "MEDICARE"];
  for (let i = 1; i <= 6; i++) { const o = { "Entry Date": day(0), "Fax Date": day(1), "Entered By (Emp ID)": i % 2 ? "PHC303" : "PHC302", Type: i % 2 ? "Vision" : "Medical", "File Name/Location": "Fax folder / fax-" + i + ".pdf", "Page No.": i === 4 ? "" : String(i), "Auth#": "AU-100" + i, "Primary Ins ID#": "INS-55" + i,
    "Patient name": i === 6 ? "" : "Testpatient Fax" + i, DOB: 29000 + i * 400, DOS: day(6 + i), Location: "Downtown", Payer: PAY[i % 4], Billed: 90 + i * 20 }, r = []; for (const [h, v] of Object.entries(o)) r[at(h)] = v;
    if (i === 1) { r[at("Submission date")] = day(0); r[at("Submission Mode")] = "Electronic"; r[at("Status")] = "Submitted"; r[at("Submission Comments")] = "Sent in the morning batch"; r[at("Submitted by (Emp ID)")] = "PHC301"; }
    if (i === 2) { r[at("Status")] = "Need client assistance"; r[at("Submission Comments")] = "Need the front of the card"; r[at("Submitted by (Emp ID)")] = "PHC301"; } S1.push(r); }
  await p.evaluate(async (id) => { await window.__sql("UPDATE ledgers SET last_sync_at = NULL WHERE id = ?", id); await window.__rpc("ledger.sync", { id }); }, tok.lg);
  await p.evaluate(async (tk) => { await window.__flush(); window.__setToken(tk); }, tok.quin); await p.reload(); await t(3500);
  await p.evaluate((id) => { document.documentElement.setAttribute("data-theme", "gold"); location.hash = "#/handoffs?board=ledger&client_id=" + id; }, tok.sun); await t(3000);
  await p.click('[aria-label="Desk board"] button:nth-child(2)'); await t(2500);
  if (await p.locator('.chip:has-text("Whole ledger")').count()) { await p.locator('.chip:has-text("Whole ledger")').first().click(); await t(600); }
  const shot = (n) => p.screenshot({ path: path.join(OUT, n + ".png") }), bodyT = () => p.innerText("body");
  // press every heading twice: up, then down; the column's first lines must be in that order, empty ones last both ways
  const T = () => p.locator(".table-wrap table.t").last();
  const colOf = async (name) => T().evaluate((el, n) => { const i = [...el.querySelectorAll("thead th")].findIndex((x) => x.textContent.replace(/ [▲▼]$/, "") === n); return [...el.querySelectorAll("tbody tr")].map((r) => (r.children[i].innerText || "").split("\n")[0].trim()); }, name);
  const val = (x) => { const d = Date.parse(x); return x === "–" || x === "" || x === "Nobody yet" || /^(DOB:|Update status$)/.test(x) ? null : /^\$/.test(x) ? Number(x.replace(/[$,]/g, "")) : /^[A-Z][a-z]{2} \d+, \d{4}$/.test(x) ? d : /^\d+$/.test(x) ? Number(x) : x.toLowerCase(); };
  const C = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" }), cmp = (a, b) => (typeof a === "number" && typeof b === "number" ? a - b : C.compare(String(a), String(b)));
  const inOrder = (xs, turn) => { const v = xs.map(val), k = v.findIndex((x) => x === null), full = k < 0 ? v : v.slice(0, k); return v.slice(full.length).every((x) => x === null) && full.every((x, i) => !i || turn * cmp(full[i - 1], x) <= 0); };
  const press = async (n) => { await T().locator("thead th.sort").filter({ hasText: n }).first().click(); await t(250); };
  const arrow = (n) => T().locator("thead th.sort").filter({ hasText: n }).first().innerText();
  const every = async (where, exact) => { const names = (await T().locator("thead th.sort").allTextContents()).map((x) => x.replace(/ [▲▼]$/, "")); console.log("     " + where + ": " + names.join(" | "));
    ok(where + ": every heading with words sorts", await T().evaluate((el) => [...el.querySelectorAll("thead th")].every((x) => !x.textContent.trim() || x.classList.contains("sort"))));
    for (const n of names) { await press(n); const a = await T().locator("th[aria-sort=ascending], th[aria-sort=descending]").textContent(), r1 = await T().locator("tbody").innerText(); await press(n); const b2 = await T().locator("th[aria-sort=ascending], th[aria-sort=descending]").textContent();
      ok(where + ": " + n + " turns round", a.startsWith(n) && b2.startsWith(n) && a !== b2, [a, b2]);
      if (exact.includes(n)) { if (/▼/.test(b2) === false) await press(n); const dn = await colOf(n); await press(n); const up = await colOf(n); ok(where + ": " + n + " A to Z and Z to A", inOrder(up, 1) && inOrder(dn, -1), { up, dn }); } } };
  const W0 = await arrow("Waiting"); ok("the longest waiting is on top to start with", /▼/.test(W0), W0);
  await T().evaluate((el) => el.scrollIntoView()); await t(300);
  await press("Patient name"); ok("Patient name: A to Z on the first press", /▲/.test(await arrow("Patient name")) && inOrder(await colOf("Patient name"), 1), await colOf("Patient name")); await shot("1-patient-a-to-z");
  await press("Patient name"); ok("Z to A on the second", /▼/.test(await arrow("Patient name")) && inOrder(await colOf("Patient name"), -1), await colOf("Patient name")); await shot("2-patient-z-to-a");
  await press("Billed"); ok("Billed by the amount, not the letters", inOrder(await colOf("Billed"), 1), await colOf("Billed"));
  await every("Regular submissions", ["Row", "Claim # / Invoice", "Patient name", "DOS", "Billed", "Payer", "Next step", "Brahmastra result", "In AR inventory", "Submitted by"]);
  await T().locator("thead th.sort").filter({ hasText: "Payer" }).first().focus(); await p.keyboard.press("Enter"); await t(250); ok("the keyboard sorts too", /[▲▼]/.test(await arrow("Payer")));
  // AR claims (the desk list)
  await p.locator('[aria-label="Desk board"] button').first().click(); await t(2500);
  await every("AR claims", ["Claim #", "Patient", "Payer", "Balance"]); await press("Patient"); await T().evaluate((el) => el.scrollIntoView()); await t(300); await shot("3-ar-claims");
  // Payment posting's ledger: the same table, with EOB
  await p.evaluate(async ([sun, lg]) => { const q = window.__sql; await window.__rpc("roster.syncShastra").catch(() => {});
    const cols = (await q("SELECT * FROM ledgers WHERE id = ?", lg)), row = (cols.results || cols.rows || cols)[0], k = Object.keys(row); row.id = "LPOST"; row.kind = "posting"; row.two = 0; if ("drive_item" in row) row.drive_item = "x"; if ("item_id" in row) row.item_id = "x";
    await q(`INSERT INTO ledgers (${k.join(",")}) VALUES (${k.map(() => "?").join(",")})`, ...k.map((x) => row[x]));
    const rs0 = await q("SELECT * FROM ledger_rows WHERE ledger_id = ?", lg), rs = rs0.results || rs0.rows || rs0;
    for (const r of rs) { const kk = Object.keys(r); r.ledger_id = "LPOST"; r.rid = "P" + r.rid; if ("id" in r) r.id = "P" + r.id; await q(`INSERT INTO ledger_rows (${kk.join(",")}) VALUES (${kk.map(() => "?").join(",")})`, ...kk.map((x) => r[x])); }
    await window.__flush(); }, [tok.sun, tok.lg]);
  await p.evaluate(async (tk) => { window.__setToken(tk); location.hash = "#/queue"; }, tok.pia); await p.reload(); await t(3500);
  await p.evaluate((id) => { document.documentElement.setAttribute("data-theme", "gold"); location.hash = "#/handoffs?board=ledger&client_id=" + id; }, tok.sun); await t(3000);
  await p.locator('[aria-label="Desk board"] button').nth(1).click(); await t(2500); if (await p.locator('.chip:has-text("Whole ledger")').count()) { await p.locator('.chip:has-text("Whole ledger")').first().click(); await t(600); }
  await every("Regular postings", ["Row", "Patient name", "DOS", "Payer", "Posted by"]); await T().evaluate((el) => el.scrollIntoView()); await press("Patient name"); await shot("4-posting");
  await p.setViewportSize({ width: 390, height: 844 }); await t(700); ok("phone: the page does not run over", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  console.log("errors:", errs.slice(0, 5)); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
