/* Pictures + checks of "Upload inventory to the ledger" on the Submission desk (owner, 22 Dec 2026, NAEC; run by hand).
   Made-up people and patients only. OneDrive is a fake (the same as tests/suite201). Fails if a patient name shows on the page. */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const XLSX = require("../node_modules/xlsx");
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
  P({ emp_id: "PHC303", name: "Mona Submitter", department: "Submission", project: SUN, reports_to: "Quin Submit", email: "mona@purview-healthcare.com" })];
// the inventory as the client sends it (made up)
const PAYERS = [["EYEMED", "EYEMED MANUAL PLAN", "Vision"], ["AETNA", "AETNA MEDICARE", "Medical"], ["DAVIS VISION", "DAVIS VISION", "Vision"], ["VSP", "VSP CHOICE", "Vision"], ["UNITED HEALTHCARE", "UHC COMMUNITY PLAN", "Medical"]];
const INV = [["UID", "Claim No", "Order No", "Service Date", "Service Provider", "Office", "Auth Number", "Patient Name", "Patient DOB", "Insured ID", "Carrier", "Plan", "InsReceivable", "PatReceivable", "Paid Amount", "Notes", "Location", "Type"]];
for (let i = 1; i <= 24; i++) { const [c, pl, ty] = PAYERS[i % 5]; INV.push(["U" + i, String(47100000 + i), String(66100000 + i), "12/" + String(1 + (i % 12)).padStart(2, "0") + "/2026", "Dr Test", "Downtown", "", "Testpatient Inv" + i, "01/01/1980", "X" + i, c, pl, 90 + i * 7, 0, 0, "", "Downtown", ty]); }
INV.push(["U1", "47100001", "66100001", "12/02/2026", "Dr Test", "Downtown", "", "Testpatient Inv1", "01/01/1980", "X1", "AETNA", "AETNA MEDICARE", 97, 0, 0, "", "Downtown", "Medical"]);
const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(INV), "Sheet1");
const FILE = "/tmp/Sunrise Inventory 12.22.2026.xlsx"; XLSX.writeFile(wb, FILE);
(async () => {
  const PORT = 8776; await serve(PORT); const url = prepareDemo({ base: "http://localhost:" + PORT });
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
  const ok = (n, c) => { console.log((c ? "PASS " : "FAIL ") + n); if (!c) bad++; };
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
    await sql("UPDATE clients SET submission_backup = ? WHERE id = ?", U("Ravi Submitter"), sun.id);
    await sql("UPDATE clients SET code = 'NAEC' WHERE id = ?", sun.id);
    const loc = await rpc("clients.list"); await window.__flush(); return { ...out, sun: sun.id };
  }, FEED);
  await p.evaluate(async (tk) => { await window.__flush(); window.__setToken(tk); }, tok.quin); await p.reload(); await t(3500);
  await p.evaluate(() => { document.documentElement.setAttribute("data-theme", "gold"); location.hash = "#/handoffs"; }); await t(3000);
  const btn = p.locator('button:has-text("Upload inventory to the ledger")');
  ok("no client picked: no inventory button", await btn.count() === 0);
  await p.screenshot({ path: path.join(OUT, "0-desk-no-client.png"), clip: { x: 0, y: 0, width: 1440, height: 330 } });
  await p.evaluate((id) => { location.hash = "#/clients"; setTimeout(() => { location.hash = "#/handoffs?client_id=" + id; }, 300); }, tok.sun); await t(3500);
  ok("NAEC picked: the button shows", await btn.count() === 1);
  await p.screenshot({ path: path.join(OUT, "1-desk-button.png"), clip: { x: 0, y: 0, width: 1440, height: 330 } });
  await btn.click(); await t(2500);
  const modal = p.locator(".modal").last();
  ok("the box is fixed to the client", (await modal.innerText()).includes(SUN) && await modal.locator(".combo-ctl").count() === 0);
  ok("no biller picker: the client card's people are named", await modal.locator('input[type="checkbox"]').count() === 0 && /Goes to:/.test(await modal.innerText()));
  await modal.screenshot({ path: path.join(OUT, "1b-box-open.png") });
  await modal.locator('input[type="file"]').setInputFiles(FILE); await t(4000);
  const txt = await modal.innerText();
  ok("24 new claims to add, 1 listed twice", /24 new claims to add/.test(txt) && /1 listed twice/.test(txt));
  ok("no patient names on the page", !/Testpatient/.test(txt));
  await modal.screenshot({ path: path.join(OUT, "2-preview-split.png") });
  await modal.locator('button:has-text("Add 24 claims to the ledger")').click(); await t(6000);
  const txt2 = await modal.innerText();
  ok("done message", /Claims added to this sheet\. Please start working\./.test(txt2));
  ok("the ledger's place", /OneDrive › /.test(txt2));
  ok("no patient names after", !/Testpatient/.test(txt2));
  await modal.screenshot({ path: path.join(OUT, "3-added.png") });
  const book = [...OD.books.values()].find((x) => x.kind === "submission" && x.sheets);
  const rows = book ? book.sheets.Ledger.slice(2).filter((r) => r && r.some((v) => v !== "" && v != null)) : [];
  ok("24 rows in the fake OneDrive ledger", rows.length === 24);
  fs.writeFileSync(path.join(OUT, "ledger-rows.json"), JSON.stringify({ head: book && book.sheets.Ledger[1], rows }, null, 1));
  // the same file again after the ledger was read, one claim worked: its ledger status shows
  if (book) { const H = book.sheets.Ledger[1].map((h) => String(h).replace(/ \*$/, "")), at = book.sheets.Ledger.findIndex((r) => r && String(r[0]) === "47100001");
    for (const [h, v] of [["Submission date", 46377], ["Mode", "Electronic"], ["Status", "Submitted"], ["Next step", "Submitted - AR follow up"], ["Date worked", 46377]]) book.sheets.Ledger[at][H.indexOf(h)] = v; }
  await p.evaluate(async ([tk, sun, back]) => { window.__setToken(tk); await window.__sql("UPDATE ledgers SET last_sync_at = NULL"); const l = (await window.__rpc("ledger.list", { client_id: sun })).ledgers.find((x) => x.kind === "submission"); await window.__rpc("ledger.sync", { id: l.id }); await window.__flush(); window.__setToken(back); }, [tok.sia, tok.sun, tok.quin]).catch((e) => console.log("sync: " + e.message)); await t(3000);
  await p.reload(); await t(3500); await btn.click(); await t(2500); await modal.locator('input[type="file"]').setInputFiles(FILE); await t(4000);
  const txt3 = await modal.innerText();
  ok("left out claims show their ledger status", /by ledger status/.test(txt3) && /Submitted - AR follow up/.test(txt3) && /New inventory: to work/.test(txt3) && !/Testpatient/.test(txt3));
  await modal.screenshot({ path: path.join(OUT, "4-ledger-status.png") });
  console.log("errors:", errs.slice(0, 5)); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})();
