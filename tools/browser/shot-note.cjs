/* Pictures + checks of My note, the sticky note (owner, 25 Dec 2026; run by hand). Made-up people only. */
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
  const get = () => p.evaluate(async () => (await window.__rpc("sticky.get")).text), val = () => p.locator(".sticky textarea").inputValue(), foot = () => p.innerText(".sticky-f");
  const over = (a, b) => a && b && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  // every kind of login: the tab is there, clear of the other tabs, and the note saves by itself
  for (const [k, n, words] of [["AD", "admin", "Ask Shreya about the January folders"], ["A1", "ar-lead", "Today\n1. Huddle at 10\n2. Check the 5 PM allocation\n3. Call the client about the open requests"], ["A2", "biller", "Portal is slow after 6 PM, do the portal claims first"], ["O2", "poster", "Two checks still to match"], ["S2", "submitter", "Recheck the 3 claims from Tuesday"], ["E1", "ev-lead", "January sheets: check the plan names"]]) {
    await as(k, "", ""); await shot("tab-" + n);
    const tab = await p.locator(".note-tab").boundingBox(); let hit = false; for (const x of await p.locator(".fb-tab").all()) hit = hit || over(tab, await x.boundingBox());
    ok(n + ": the tab, clear of Feedback and Workflow", tab && !hit && tab.y + tab.height < 900, tab);
    await p.click(".note-tab"); await t(900); ok(n + ": empty at first", (await val()) === "");
    await p.locator(".sticky textarea").pressSequentially(words, { delay: 5 }); await t(1600); ok(n + ": saved by itself", /Saved/.test(await foot()) && (await get()) === words, await foot()); await shot("note-" + n);
  }
  await as("A1", "", ""); await t(500); ok("open again after signing in again, words there", /Huddle at 10/.test(await val()));
  const b0 = await p.locator(".sticky").boundingBox(); await p.mouse.move(b0.x + 60, b0.y + 14); await p.mouse.down(); await p.mouse.move(b0.x - 300, b0.y - 150, { steps: 6 }); await p.mouse.up(); await t(300);
  const b1 = await p.locator(".sticky").boundingBox(); ok("dragged", Math.abs(b1.x - (b0.x - 360)) < 3, [b0, b1].map((x) => x.x).join()); await p.reload(); await t(3500); const b2 = await p.locator(".sticky").boundingBox(); ok("stays where it was put", Math.abs(b2.x - b1.x) < 3 && Math.abs(b2.y - b1.y) < 3);
  // the server cannot be reached: it says so, keeps the words and saves when it is back
  await p.evaluate(() => { window.__ok = Object.getOwnPropertyDescriptor(Response.prototype, "ok"); Object.defineProperty(Response.prototype, "ok", { configurable: true, get: () => false }); });
  await p.locator(".sticky textarea").press("End"); await p.locator(".sticky textarea").pressSequentially(" (offline)", { delay: 5 }); await t(1500); ok("cannot save: it says so, the words stay", /Not saved yet/.test(await foot()) && /offline/.test(await val()), await foot()); await shot("not-saved");
  await p.evaluate(() => { Object.defineProperty(Response.prototype, "ok", window.__ok); }); await t(6500); ok("back: saved by itself", /Saved/.test(await foot()) && /offline/.test(await get()), await foot());
  // changed on another computer meanwhile: both are kept
  await p.evaluate(async () => { const n = await window.__rpc("sticky.get"); await window.__rpc("sticky.save", { text: "From my other computer", base: n.at, tab: "other" }); });
  await p.locator(".sticky textarea").press("End"); await p.locator(".sticky textarea").pressSequentially(" and here", { delay: 5 }); await t(2500);
  const both = await get(); ok("typed in two places: both kept", /From my other computer/.test(both) && /and here/.test(both) && (await val()) === both, both);
  for (const th of ["navy", "gold"]) { await p.evaluate((x) => document.documentElement.setAttribute("data-theme", x), th); await t(300); await shot("theme-" + th); }
  await p.locator(".sticky textarea").press("Escape"); await t(300); ok("Escape closes it", !(await p.locator(".sticky").count()));
  await as("A2", "", "#/history"); await p.setViewportSize({ width: 390, height: 844 }); await t(800); await shot("phone"); const ph = await p.locator(".sticky").boundingBox(); ok("phone: inside the screen", ph.x >= 0 && ph.x + ph.width <= 390 && ph.y + ph.height <= 844, JSON.stringify(ph));
  await p.click('.sticky button[aria-label="Close my note"]'); await t(300); await shot("phone-tab"); const pt = await p.locator(".note-tab").boundingBox(); for (const x of await p.locator(".fb-tab").all()) ok("phone: tabs clear of each other", !over(pt, await x.boundingBox()));
  // signing out right after typing keeps the words
  await p.setViewportSize({ width: 1440, height: 900 }); await p.click(".note-tab"); await t(800); await p.fill(".sticky textarea", "Last words"); await p.click(".top-tools .me-name"); await p.click('.menu button:has-text("Sign out")'); await t(2000);
  tok.A2 = await p.evaluate(async () => { const r = await window.__rpc("auth.login", { email: "tara.trainee@purview-healthcare.com", passHash: await window.__sha("pw") }); await window.__flush(); return r.token; });
  await as("A2", "", ""); ok("signed out right after typing: kept", (await get()) === "Last words", await get());
  ok("no page error", !errs.length, errs.join(" | ")); await b.close(); console.log(bad ? bad + " failed" : "all passed"); process.exit(bad ? 1 : 0);
})();
