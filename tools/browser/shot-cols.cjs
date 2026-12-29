/* Pictures + checks of each client's own report columns: Add client, a lead changing them later, the boxes where the team works, and
   the Excel files as they come out (page 2.313.0; owner, 29 Dec 2026; run by hand). Made-up people and patients only. OneDrive is the
   fake of tests/suite249, which opens the real blank files. */
const { chromium } = require("playwright"); const XLSX = require("xlsx");
const fs = require("fs"), path = require("path");
const { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots", REPO = path.resolve(__dirname, "..", ".."); fs.mkdirSync(OUT, { recursive: true });
const fake = fs.readFileSync(path.join(REPO, "tools", "tests", "suite249.mjs"), "utf8").match(/\/\* ---- a fake OneDrive[\s\S]*?\n(?=const P = )/)[0];
const { graph, OD } = new Function("XLSX", "Response", fake.replace("st === 204 ? null : JSON.stringify(o), { status: st", "JSON.stringify(o), { status: st === 204 ? 200 : st") + "\nreturn { graph, OD };")(XLSX, Response);
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care", mail = (n) => n.toLowerCase().replace(" ", ".") + "@purview-healthcare.com";
const FEED = [["T1", "Tina Lead", "Team Lead", "AR"], ["B1", "Bea Biller", "Agent", "AR"], ["P1", "Pat Postlead", "Team Lead", "Posting"], ["P2", "Omar Poster", "Agent", "Posting"], ["Q1", "Quin Submitlead", "Team Lead", "Submission"], ["U1", "Uma Submitter", "Agent", "Submission"], ["E1", "Eva Evlead", "Team Lead", "Eligibility Verification"]]
  .map(([emp_id, name, position, department]) => P({ emp_id, name, position, department, project: SUN, email: mail(name) }));
const L = (n) => { let s = ""; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const clean = (v) => String(v == null ? "" : v).replace(/\s*\*$/, ""), esc = (v) => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;");
/* an Excel file of the fake OneDrive, drawn: the columns that show, with their real letters */
const book = (re, sheet) => { const f = [...OD.items.values()].find((x) => x.kind === "file" && re.test(x.name)); if (!f) throw new Error("no file " + re + ": " + [...OD.items.values()].map((x) => x.name).join(" | ")); const b = OD.books.get(f.id), s = sheet ? b.sheets[sheet] : Object.values(b.sheets)[0]; return { name: f.name, rows: s.rows.map((r) => [...r]), hidden: new Set(s.hidden) }; };
const xl = (b, { title, note, from = 0, to = 99, fresh = [], date = [], money = [], blank = 2 }) => {
  let hi = 0, n = 0; b.rows.slice(0, 6).forEach((r, i) => { const k = r.filter((v) => v !== "" && v != null).length; if (k > n) { n = k; hi = i; } });
  const H = b.rows[hi].map(clean), at = H.map((h, i) => i).filter((i) => H[i] && !b.hidden.has(i)).slice(from, to);
  const val = (h, v) => (v === "" || v == null ? "" : date.includes(h) && typeof v === "number" ? new Date((v - 25569) * 86400000).toLocaleDateString("en-US", { timeZone: "UTC", month: "2-digit", day: "2-digit", year: "numeric" }) : money.includes(h) ? "$" + Number(v).toLocaleString("en-US", { minimumFractionDigits: 2 }) : v);
  const body = b.rows.slice(hi + 1).filter((r) => r.some((v) => v !== "" && v != null)); while (body.length < blank) body.push([]);
  return `<div class="t">${esc(title)}</div>${note ? `<div class="n">${esc(note)}</div>` : ""}<div class="bar">${esc(b.name)}</div><table><tr class="l"><td></td>${at.map((i) => `<td class="${fresh.includes(H[i]) ? "f" : ""}">${L(i + 1)}</td>`).join("")}</tr><tr><td class="r">${hi + 1}</td>${at.map((i) => `<th class="${fresh.includes(H[i]) ? "f" : ""}">${esc(H[i])}</th>`).join("")}</tr>${body.slice(0, 5).map((r, k) => `<tr><td class="r">${hi + 2 + k}</td>${at.map((i) => `<td class="c">${esc(String(val(H[i], r[i])).slice(0, 34))}</td>`).join("")}</tr>`).join("")}</table>`; };
(async () => {
  const PORT = 8789; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
  const appT = path.join(REPO, "app", "app-test.js"); fs.writeFileSync(appT, fs.readFileSync(appT, "utf8").replace("env:{SHASTRA_FEED_KEY:", 'env:{MS_TENANT_ID:"t",MS_CLIENT_ID:"c",MS_CLIENT_SECRET:"s",SHASTRA_FEED_KEY:'));
  // the demo writes no Production row in OneDrive: here it does, in the fake one (a throwaway copy of worker.js)
  const wT = path.join(REPO, "worker-test.js"); fs.writeFileSync(wT, fs.readFileSync(wT, "utf8").replaceAll('=== "off" || env.DEMO || !env.MS_CLIENT_SECRET', '=== "off" || !env.MS_CLIENT_SECRET'));
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1.5 }), p = await ctx.newPage(); await routeCdn(p);
  await p.route("https://qhbgshnqugxqiwdywsas.supabase.co/**", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, rows: FEED }) }));
  await p.route(/login\.microsoftonline\.com/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ access_token: "t", expires_in: 3600 }) }));
  await p.route(/graph\.microsoft\.com/, async (r) => { const q = r.request(), res = await graph(q.url(), { method: q.method(), body: q.method() === "PUT" ? q.postDataBuffer() : q.postData() }); r.fulfill({ status: res.status, contentType: "application/json", body: await res.text() }); });
  await p.route(/brahmastra_live/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" })); await p.route(/script\.google\.com/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: false }) }));
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); const t = (ms) => p.waitForTimeout(ms); let bad = 0;
  const ok = (n, c, i) => { console.log((c ? "PASS " : "FAIL ") + n + (c || i === undefined ? "" : " -> " + (typeof i === "string" ? i : JSON.stringify(i)).slice(0, 600))); if (!c) bad++; };
  const shot = (n, l) => (l ? l.screenshot({ path: path.join(OUT, n + ".png") }) : p.screenshot({ path: path.join(OUT, n + ".png") }));
  await p.goto(url); await t(3000); await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const tok = await p.evaluate(async (FEED) => {
    const rpc = window.__rpc, sha = window.__sha, sql = window.__sql, out = {}; await rpc("roster.syncShastra");
    for (const f of FEED) { const m = (await rpc("auth.lookup", { q: f.name.split(" ")[0] })).matches.find((x) => x.name === f.name); await rpc("auth.firstPassword", { user_id: m.id, passHash: await sha("pw") }).catch(() => {}); out[f.emp_id] = (await rpc("auth.login", { email: f.email, passHash: await sha("pw") })).token; }
    const us = (await rpc("users.list")).users, U = (n) => us.find((u) => u.name === n).id, sun = (await rpc("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
    await sql("UPDATE clients SET scope_json = '[\"ar\",\"posting\",\"submission\"]' WHERE id = ?", sun.id);
    for (const [d, n] of [["ar", "Tina Lead"], ["posting", "Pat Postlead"], ["submission", "Quin Submitlead"]]) await rpc("clients.saveResponsibility", { client_id: sun.id, dept: d, mode: "person", lead: U(n) });
    await rpc("ledger.create", { client_id: sun.id });
    const cs = (await rpc("claims.list", { client_id: sun.id, state: "open", page_size: 60 })).rows.filter((c) => c.claim_no && !c.assigned_to).slice(0, 3); await rpc("alloc.apply", { client_id: sun.id, assignments: cs.map((c) => ({ id: c.id, user_id: U("Bea Biller") })) });
    await window.__flush(); return { ...out, sun: sun.id, claim: cs[0].id };
  }, FEED);
  const as = async (k, hash) => { await p.evaluate(async (x) => { await window.__flush(); window.__setToken(x); }, tok[k]); await p.reload(); await t(3500); await p.evaluate((h) => { document.documentElement.setAttribute("data-theme", "gold"); location.hash = h; }, hash); await t(2500); };
  const M = () => p.locator(".overlay .modal").last(), step = (s) => M().locator('.cols-steps button:has-text("' + s + '")');
  const chip = (h) => M().locator(".cols-body label.col-chip").filter({ has: p.locator("span", { hasText: new RegExp("^" + h.replace(/[()/$#.]/g, "\\$&") + "$") }) }).first();
  const addCol = async (h, k, o) => { await M().locator('input[placeholder="e.g. Referring doctor"]').fill(h); await M().locator('.field:has-text("What goes in it") select').selectOption(k); if (o) await M().locator('input[placeholder="High, Medium, Low"]').fill(o); await M().locator('button:has-text("+ Add column")').click(); await t(150); };
  // 1. Add client, as the AR team lead
  await as("T1", "#/clients"); await p.click('button:has-text("Add client")'); await t(800);
  await M().locator('input[placeholder^="e.g. Dr. Montella"]').fill("Demo Vision Center");
  for (const s of ["AR follow-up", "Payment posting", "Submission", "Eligibility Verification"]) await M().locator('label.scope-opt:has-text("' + s + '")').click(); await t(200);
  await M().locator("#pstep-wf > summary").evaluate((e) => e.scrollIntoView({ block: "center" })); await t(300); await shot("1-add-client-report-columns-line");
  await M().locator("#pstep-cols > summary").click(); await t(1200); ok("one step a report file of the ticked work", (await M().locator(".cols-steps button").count()) === 6, await M().locator(".cols-steps").innerText());
  await M().locator("#pstep-cols").scrollIntoViewIfNeeded(); await shot("2-ar-standard", M().locator("#pstep-cols"));
  for (const c of ["CPT", "Start Time", "End Time", "Total Duration"]) await chip(c).click(); await addCol("Referring doctor", "text"); await addCol("Priority level", "list", "High, Medium, Low"); await addCol("Promise date", "date");
  ok("4 off, 3 added", /4 off, 3 added/.test(await step("AR").first().innerText())); await M().locator(".xl-head").evaluate((e) => { e.scrollLeft = 99999; }); await shot("3-ar-changed", M().locator("#pstep-cols"));
  await M().locator('#pstep-cols button:has-text("Use these columns")').click(); await t(1000); await shot("3b-next-file"); await step("AR").first().click(); await t(200);
  await addCol("patient name", "text"); ok("a name the file has is refused at once", /already in this file/.test(await M().locator(".cols-body").innerText()));
  for (let i = 0; i < 9 && (await M().locator('#pstep-cols[open]').count()); i++) { await M().locator('#pstep-cols button:has-text("Keep it as it is"), #pstep-cols button:has-text("Use these columns")').first().click(); await t(250); }
  await t(900); await shot("3c-workflow"); await M().locator('#pstep-wf label:has-text("Standard workflow")').click(); await t(200); await M().locator("#pstep-wf > summary").click(); await t(300); await M().locator("#pstep-cols > summary").evaluate((e) => e.scrollIntoView({ block: "center" })); await t(300); await shot("3d-both-done");
  await M().locator('button:has-text("Cancel")').first().click(); await t(500);
  // 2. the same on a client that is there: AR's team lead
  await p.evaluate(async (id) => { const rpc = window.__rpc; const g = async (f) => (await rpc("columns.get", { client_id: id })).files.find((x) => x.file === f).seen;
    await rpc("columns.save", { client_id: id, file: "ar", hide: ["CPT", "Start Time", "End Time", "Total Duration"], add: [{ h: "Referring doctor", k: "text" }, { h: "Priority level", k: "list", o: ["High", "Medium", "Low"] }, { h: "Promise date", k: "date" }], seen: await g("ar") });
    await rpc("columns.save", { client_id: id, file: "submission", hide: ["Payer ID", "CPT"], add: [{ h: "Portal used", k: "text" }, { h: "Due by", k: "date" }], seen: await g("submission") });
    await rpc("columns.save", { client_id: id, file: "posting", hide: ["Write-off"], add: [], seen: await g("posting") }); }, tok.sun); await t(2500);
  const postBefore = book(/^Posting Ledger/, "Ledger");
  // 3. the posting lead changes the Posting ledger from the ledger page
  await as("P1", "#/handoffs?board=ledger&client_id=" + tok.sun); if (await p.locator('.seg2 button:has-text("Ledger")').count()) await p.locator('.seg2 button:has-text("Ledger")').first().click(); await t(2500);
  ok("the posting lead has the Columns button on the ledger", (await p.locator('button:text-is("Columns")').count()) === 1); await shot("4-posting-lead-ledger-button");
  await p.click('button:text-is("Columns")'); await t(1200); ok("it opens on the Posting ledger", (await step("Posting").count()) >= 0 && /Posting ledger/.test(await M().locator(".cols-body").innerText()) && /Tina Lead/.test(await M().locator(".cols-body").innerText()), await M().locator(".cols-body").innerText());
  await chip("Co-pay").click(); await chip("Adjustment code (CARC)").click(); await addCol("Lockbox no", "text"); await addCol("Deposit slip", "text"); await M().locator(".xl-head").evaluate((e) => { e.scrollLeft = 99999; }); await shot("5-posting-lead-changes", M());
  await M().locator('button:has-text("Save and next")').click(); await t(3500); await M().locator('.cols-steps button').nth(1).click(); await t(5500);
  ok("saved by the posting lead, in the Excel file", /Pat Postlead/.test(await M().locator(".cols-body").innerText()) && /In the Excel files/.test(await M().locator(".cols-body").innerText()), await M().locator(".cols-body").innerText()); await shot("6-posting-lead-saved", M());
  await step("AR").first().click(); await t(300); ok("the AR file is only to look at for them", /You can look/.test(await M().innerText()) && (await M().locator('button:has-text("+ Add column")').count()) === 0);
  const postAfter = book(/^Posting Ledger/, "Ledger");
  // 4. the biller's form
  await as("B1", "#/work"); await p.evaluate(async (id) => { await window.__rpc("queue.open", { id }); await window.__flush(); }, tok.claim); await p.reload(); await t(4000);
  if (!(await p.locator(".own-cols").count())) { const c = p.locator('button:has-text("Continue my open claim")').first(); if (await c.count()) await c.click(); await t(2500); }
  ok("the biller sees the three boxes", (await p.locator(".own-cols .field").count()) === 3, (await p.innerText("body")).slice(0, 500));
  await p.evaluate(() => document.documentElement.setAttribute("data-theme", "gold")); const O = p.locator(".own-cols").first(); await O.locator("input").nth(0).fill("Dr. Demo"); await O.locator("select").selectOption("High"); await O.locator('input[type=date]').fill("2027-01-20"); await O.evaluate((e) => e.scrollIntoView({ block: "center" })); await t(300); await shot("7-biller-form");
  await p.evaluate(async (id) => { await window.__rpc("queue.complete", { id, saag: { status: "Claim In Process", sub_status: "Need to allow some time", action: "Follow up after 15 days", bucket: "Payer", effective: "Pending-Payer Response" }, note: { source: "Portal", findings: "Claim is in process with the payer", x: { "Referring doctor": "Dr. Demo", "Priority level": "High", "Promise date": "2027-01-20" } } }); await window.__flush(); }, tok.claim).catch((e) => ok("the biller's entry saves", false, e.message)); await t(2500);
  // 5. Submission: a claim in the ledger
  const sb = [...OD.items.values()].find((x) => /^Submission Ledger/.test(x.name)), S = OD.books.get(sb.id).sheets.Ledger, hi = S.rows.findIndex((r) => r.some((v) => /^Claim # \/ Invoice/.test(String(v)))), HH = S.rows[hi].map(clean);
  const loc = await p.evaluate(async () => (await window.__rpc("clients.list")).clients[0].locations[0].name); for (let i = 1; i <= 3; i++) { const r = Array(HH.length).fill(""); for (const [h, v] of Object.entries({ "Claim # / Invoice": "DEMO-10" + i, "Patient name": "Demo Patient " + i, DOS: 46370 + i, Location: loc, Payer: ["VSP", "Aetna", "EyeMed"][i - 1], Billed: 100 + 35 * i, "Submitted by (Emp ID)": "U1", Comment: "New claim to work", ...(i === 2 ? { "Portal used": "Availity" } : {}) })) r[HH.indexOf(h)] = v; S.rows.push(r); }
  await as("Q1", "#/handoffs?board=ledger&client_id=" + tok.sun); await p.evaluate(async (id) => { const l = (await window.__rpc("ledger.list")).ledgers.find((x) => x.client_id === id && x.kind === "submission"); await window.__sql("UPDATE ledgers SET last_sync_at = NULL WHERE id = ?", l.id); await window.__rpc("ledger.sync", { id: l.id }); await window.__flush(); }, tok.sun);
  await as("U1", "#/handoffs?board=ledger&client_id=" + tok.sun); if (await p.locator('.seg2 button:has-text("Ledger")').count()) await p.locator('.seg2 button:has-text("Ledger")').first().click(); await t(2500);
  const up = p.locator('table.t button:has-text("Update")').first(); ok("the submitter has claims to update", (await up.count()) > 0, (await p.innerText("body")).slice(0, 900));
  if (await up.count()) { await up.click(); await t(700); await M().locator('label:has-text("Submitted")').first().click(); await M().locator('select[aria-label="Mode"]').selectOption("Portal"); await M().locator('textarea').fill("Sent on the payer portal, got the number"); const o = M().locator(".own-cols"); ok("with the two added boxes", (await o.locator(".field").count()) === 2); await o.locator("input").nth(0).fill("Availity"); await o.locator("input").nth(1).fill("2027-01-15"); await o.scrollIntoViewIfNeeded(); await t(200); await shot("8-submitter-form", M()); await M().locator('button:text-is("Save")').click(); await t(3500); }
  // 6. the Excel files
  if (process.env.DBG) { for (const x of OD.items.values()) if (x.kind === "file") console.log(x.name, Object.entries(OD.books.get(x.id).sheets).map(([n, y]) => n + ":" + y.rows.length)); console.log(await p.evaluate(async () => JSON.stringify([await window.__sql("SELECT action, detail FROM audit_log ORDER BY at DESC LIMIT 12"), await window.__sql("SELECT id, workbook_status, workbook_error FROM notes ORDER BY at DESC LIMIT 3").catch((e) => e.message)]))); }
  const pg = await ctx.newPage(), css = "body{font:14px Segoe UI,Arial,sans-serif;margin:22px;color:#1b2430;background:#fff;display:inline-block}.t{font-size:18px;font-weight:700;margin:18px 0 2px}.n{color:#5b6673;margin-bottom:8px}.bar{background:#107C41;color:#fff;padding:6px 12px;font-size:13px;border-radius:6px 6px 0 0}table{border-collapse:collapse;font-size:12px}td,th{border:1px solid #cfd6dd;padding:5px 9px;white-space:nowrap}.l td,.r{background:#f1f3f5;color:#6b7580;text-align:center}th{background:#111B4D;color:#fff;text-align:left}th.f{background:#0B7A75}.l td.f{background:#d3efec;color:#0B7A75;font-weight:700}.c{height:15px}";
  const draw = async (n, html) => { await pg.setContent(`<style>${css}</style><div id="x">${html}</div>`); await pg.locator("body").screenshot({ path: path.join(OUT, n + ".png") }); };
  const arStd = { ...book(/^AR Production/), hidden: new Set() }; arStd.rows = [arStd.rows[0].slice(0, 31)]; const ar = book(/^AR Production/), D = ["DOS", "Date Worked", "Date worked", "Promise date", "Submission date", "Due by"], $ = ["Billed Amount($)", "Balance Amount($)", "Billed"];
  await draw("9-excel-ar-before-after", xl(arStd, { title: "BEFORE: the standard AR report (from column J on)", note: "CPT, Start Time, End Time and Total Duration are there.", from: 9, blank: 1 }) + xl(ar, { title: "AFTER: this client's AR report", note: "N, U, V and W are hidden. The three new columns are at the end, filled from what the biller typed.", from: 9, fresh: ["Referring doctor", "Priority level", "Promise date"], date: D, money: $ }));
  await draw("10-excel-posting-before-after", xl({ ...postBefore, rows: postBefore.rows.slice(0, 2) }, { title: "BEFORE: the Posting ledger as the AR lead set it", from: 8, to: 28, blank: 1 }) + xl({ ...postAfter, rows: postAfter.rows.slice(0, 2) }, { title: "AFTER: the posting lead's change", note: "Adjustment code (CARC) and Co-pay are off. The two new columns are at the end.", from: 8, to: 24, blank: 1 }) + xl({ ...postAfter, rows: postAfter.rows.slice(0, 2) }, { title: "…and the end of the same sheet", from: 30, fresh: ["Lockbox no", "Deposit slip"], blank: 1 }));
  await draw("11-excel-submission", xl(book(/^Submission Ledger/, "Ledger"), { title: "The Submission ledger, start", note: "Payer ID and CPT are off.", to: 14, date: D, money: $ }) + xl(book(/^Submission Ledger/, "Ledger"), { title: "…and its end", note: "Portal used and Due by are what the submitter typed in Brahmastra (or in the sheet).", from: 17, fresh: ["Portal used", "Due by"], date: D }));
  ok("the AR row has what the biller typed", ar.rows.some((r) => r.includes("Dr. Demo") && r.includes("High")), ar.rows[1]); ok("no page errors", !errs.length, errs);
  console.log(bad ? bad + " failed" : "all good"); await b.close(); process.exit(bad ? 1 : 0);
})();
