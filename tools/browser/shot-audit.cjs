/* Pictures and a check by hand of 2.247.0 / 2.293.0: the Audit trail with downloads and a removed claim file, and the OneDrive sign-in
   (Microsoft's real library, made-up tokens) gone after Sign out while another app's stays. Made-up people and claims only. */
const { chromium } = require("playwright"), path = require("path"), { prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = process.env.OUT || "/tmp/shots"; let bad = 0; const ok = (n, c, i) => { if (!c) bad++; console.log((c ? "  PASS " : "  FAIL ") + n + (c || i === undefined ? "" : " -> " + JSON.stringify(i).slice(0, 700))); };
(async () => {
  const PORT = Number(process.env.BROWSER_PORT) || 8791; const srv = await serve(PORT), url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), ctx = await b.newContext({ viewport: { width: 1360, height: 820 }, deviceScaleFactor: 2, reducedMotion: "reduce", acceptDownloads: true }), p = await ctx.newPage(); await routeCdn(p);
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); const t = (ms) => p.waitForTimeout(ms), open = async (h) => { await p.evaluate((x) => { location.hash = x; }, h); await t(3500); };
  await p.goto(url); await t(3000); await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(2000); if ((await p.innerText("body")).includes("Reports")) break; }
  const list = (a) => p.evaluate((x) => window.__rpc("audit.list", { action: x }).then((r) => r.rows), a);
  const file = async (f) => { const w = p.waitForEvent("download", { timeout: 20000 }); await f(); const d = await w; await t(1500); return d.suggestedFilename(); };
  await open("#/claims"); const names = [];
  names.push(await file(() => p.locator('.main button:has-text("CSV")').first().click()).catch(async () => { console.log((await p.locator(".main button").allInnerTexts()).join(" | ").slice(0, 900)); return "none"; }));
  let rows = await list("export.page"); ok("Claims CSV: one line, with its rows", rows.length === 1 && /rows?/.test(rows[0].detail), [names, rows]);
  await p.evaluate(async () => { const cl = (await window.__rpc("clients.list")).clients[0], c = (await window.__rpc("claims.list", { client_id: cl.id, page_size: 1 })).rows[0], f = (await window.__rpc("attachments.add", { claim_id: c.id, name: "eob.txt", type: "text/plain", data: btoa("x") })).attachment; await window.__rpc("attachments.delete", { id: f.id });
    await window.__rpc("handoffs.export", { scope: "posting" }); await window.__rpc("files.rows", { client_id: cl.id, scope: "ar" }); });
  await open("#/audit"); names.push(await file(() => p.locator('.main button:has-text("Download CSV")').first().click()));
  await open("#/dashboard"); await open("#/audit"); await p.screenshot({ path: path.join(OUT, "audit-all.png") });
  await p.locator(".main select").first().selectOption("export"); await t(1500); await p.screenshot({ path: path.join(OUT, "audit-downloads.png") }); console.log(await p.locator(".main table").innerText());
  await p.locator(".main select").first().selectOption("file.remove"); await t(1500); const rm = await p.locator(".main table").innerText(); ok("the removed file's line says which claim", /Removed a claim file/.test(rm) && /Claim \S+/.test(rm), rm); await p.screenshot({ path: path.join(OUT, "audit-removed.png") });
  // two apps signed in to the same Microsoft account in this browser, Brahmastra and another
  const seed = () => p.evaluate(async () => {
    const mk = window.msal, mine = window.BRAHMASTRA_CONFIG ? window.BRAHMASTRA_CONFIG.MS_CLIENT_ID : "66b15331-dd65-4904-9ec1-12f60e8f837c", b64 = (o) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
    const tid = "11111111-1111-1111-1111-111111111111", uid = "22222222-2222-2222-2222-222222222222", out = {};
    for (const id of [mine, "33333333-3333-3333-3333-333333333333"]) { const meta = JSON.stringify({ authorization_endpoint: "https://login.microsoftonline.com/common/a", token_endpoint: "https://login.microsoftonline.com/common/t", issuer: "https://login.microsoftonline.com/" + tid + "/v2.0", jwks_uri: "https://login.microsoftonline.com/common/k", end_session_endpoint: "https://login.microsoftonline.com/common/l" });
      const cfg = { auth: { clientId: id, authority: "https://login.microsoftonline.com/common", authorityMetadata: meta }, cache: { cacheLocation: "localStorage" } }, now = Math.floor(Date.now() / 1000);
      await mk.loadExternalTokens(cfg, { scopes: ["User.Read"], authority: "https://login.microsoftonline.com/common" }, { token_type: "Bearer", scope: "User.Read", expires_in: 3600, access_token: "made-up", refresh_token: "made-up", id_token: b64({ alg: "none" }) + "." + b64({ aud: id, iss: "https://login.microsoftonline.com/" + tid + "/v2.0", oid: uid, tid, sub: "s", preferred_username: "made.up@example.com", name: "Made Up", exp: now + 3600, iat: now }) + ".x", client_info: b64({ uid, utid: tid }) }, {});
      const a = new mk.PublicClientApplication(cfg); await a.initialize(); a.setActiveAccount(a.getAllAccounts()[0]); out[id === mine ? "mine" : "other"] = !!a.getActiveAccount(); }
    window.__who = async (id) => { const a = new mk.PublicClientApplication({ auth: { clientId: id }, cache: { cacheLocation: "localStorage" } }); await a.initialize(); return { active: !!a.getActiveAccount(), keys: Object.keys(localStorage).filter((k) => k.toLowerCase().includes(id)).length }; };
    window.__mine = mine; return out; });
  const look = () => p.evaluate(async () => ({ mine: await window.__who(window.__mine), other: await window.__who("33333333-3333-3333-3333-333333333333") }));
  const tok = await p.evaluate(() => sessionStorage.getItem("brahmastra2:token"));
  for (const way of ["the server ended the session", "Sign out"]) {
    await seed(); const before = await look(); ok(way + ": signed in to both before", before.mine.active && before.mine.keys > 2 && before.other.active, before);
    if (way === "Sign out") { await p.click(".top-tools .me-name"); await p.click('.menu button:has-text("Sign out")'); }
    else await p.evaluate(async () => { await window.__rpc("auth.logout"); try { await window.__rpc("clients.list"); } catch (e) { /* 401 */ } });
    await t(4000); const after = await look(); ok(way + ": Brahmastra's is gone, the other app's stays", !after.mine.active && after.mine.keys === 0 && after.other.active && after.other.keys === before.other.keys, [before, after]);
    ok(way + ": the sign-in page shows", (await p.locator(".login").count()) > 0);
    if (way !== "Sign out") { await p.evaluate(() => document.querySelector(".login") && 1); const tk = await p.evaluate(async () => (await window.__rpc("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await window.__sha("brahmastra-demo") })).token); await p.evaluate((x) => sessionStorage.setItem("brahmastra2:token", x), tk); await p.evaluate(() => window.__flush()); await p.reload(); await t(5000); }
  }
  ok("no page errors", !errs.length, errs); console.log(names, tok ? "" : "no token"); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
