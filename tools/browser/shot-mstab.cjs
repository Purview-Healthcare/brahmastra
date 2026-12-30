/* A check by hand of page 2.316.0: Microsoft's real library, its real pop-up sign-in, against a made-up Microsoft. The sign-in lasts
   through a reload, is not seen by another tab, is not in the storage other apps on this address read, and an older version's is removed. */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), { prepareDemo, serve, routeCdn, REPO } = require("./demo.cjs");
let bad = 0; const ok = (n, c, i) => { if (!c) bad++; console.log((c ? "  PASS " : "  FAIL ") + n + (c || i === undefined ? "" : " -> " + JSON.stringify(i).slice(0, 700))); };
const ID = "66b15331-dd65-4904-9ec1-12f60e8f837c", TID = "94be55e5-2194-40e4-9d98-1dcc7e91c268", UID = "22222222-2222-2222-2222-222222222222";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
(async () => {
  const PORT = Number(process.env.BROWSER_PORT) || 8793, srv = await serve(PORT), base = "http://localhost:" + PORT; const url = prepareDemo({ base });
  const root = REPO || path.resolve(__dirname, "..", ".."), f = path.join(root, "demo-test.html");
  fs.writeFileSync(f, require("../csp.cjs").stampCsp(fs.readFileSync(f, "utf8").replace(/MS_REDIRECT_URI: "[^"]*"/, `MS_REDIRECT_URI: "${url}"`).replace("window.__flush =", "window.__ms = msx; window.__flush =")));
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), ctx = await b.newContext(), p = await ctx.newPage(); await routeCdn(p);
  const L = "https://login.microsoftonline.com", M = `${L}/${TID}`, nonces = {}; let n = 0, asked = 0;
  await ctx.route(L + "/**", (r) => {
    const q = r.request(), u = new URL(q.url()), J = (o) => r.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify(o) });
    if (/openid-configuration/.test(u.pathname)) return J({ authorization_endpoint: M + "/oauth2/v2.0/authorize", token_endpoint: M + "/oauth2/v2.0/token", issuer: M + "/v2.0", jwks_uri: M + "/keys", end_session_endpoint: M + "/oauth2/v2.0/logout" });
    if (/discovery\/instance/.test(u.pathname)) return J({ tenant_discovery_endpoint: M + "/v2.0/.well-known/openid-configuration", metadata: [] });
    if (/authorize$/.test(u.pathname)) { asked++; const s = u.searchParams, code = "code" + (++n); nonces[code] = s.get("nonce"); return r.fulfill({ status: 302, headers: { Location: s.get("redirect_uri") + "#code=" + code + "&state=" + encodeURIComponent(s.get("state")) } }); }
    if (/token$/.test(u.pathname)) { const s = new URLSearchParams(q.postData() || ""), now = Math.floor(Date.now() / 1000);
      return J({ token_type: "Bearer", scope: "User.Read Files.ReadWrite.All openid profile", expires_in: 3600, access_token: "made-up-token", refresh_token: "made-up-refresh", client_info: b64({ uid: UID, utid: TID }),
        id_token: b64({ alg: "none", typ: "JWT" }) + "." + b64({ aud: ID, iss: M + "/v2.0", oid: UID, tid: TID, sub: "s", nonce: nonces[s.get("code")], preferred_username: "made.up@example.com", name: "Made Up", exp: now + 3600, iat: now, nbf: now }) + ".x" }); }
    return r.fulfill({ status: 404, body: "" });
  });
  const keys = (pg, s) => pg.evaluate(([s, id]) => Object.keys(window[s]).filter((k) => k.toLowerCase().includes(id)).length, [s, ID]), acct = (pg) => pg.evaluate(() => window.__ms.account().then((a) => (a ? a.username : null)));
  await p.goto(url); await p.waitForTimeout(2500);
  await p.evaluate((id) => { localStorage.setItem("msal.3|old|refreshtoken|" + id + "|", "x"); localStorage.setItem("msal.3|old|refreshtoken|other-app|", "x"); }, ID);
  await p.reload(); await p.waitForTimeout(2500);
  ok("an older version's sign-in is removed, another app's stays", (await keys(p, "localStorage")) === 0 && (await p.evaluate(() => Object.keys(localStorage).filter((k) => k.includes("other-app")).length)) === 1);
  const who = await p.evaluate(() => { document.body.addEventListener("click", () => { window.__r = window.__ms.signIn().then((a) => a.username, (e) => "ERR " + e.message); }, { once: true }); }).then(() => p.mouse.click(5, 5)).then(() => p.evaluate(() => window.__r));
  ok("the pop-up sign-in finishes", who === "made.up@example.com", [who, asked]);
  ok("a token is given", (await p.evaluate(() => window.__ms.token().catch((e) => String(e.message)))) === "made-up-token");
  ok("kept in this tab, nothing of it in the shared storage", (await keys(p, "sessionStorage")) > 0 && (await keys(p, "localStorage")) === 0, [await keys(p, "sessionStorage"), await p.evaluate(() => Object.keys(localStorage))]);
  await p.reload(); await p.waitForTimeout(2500); ok("still signed in after a reload, no new pop-up", (await acct(p)) === "made.up@example.com" && (await p.evaluate(() => window.__ms.token())) === "made-up-token" && asked === 1);
  const p2 = await ctx.newPage(); await p2.goto(url); await p2.waitForTimeout(2500); ok("another tab is not signed in", (await acct(p2)) === null && (await keys(p2, "sessionStorage")) === 0);
  await p.close(); const p3 = await ctx.newPage(); await p3.goto(url); await p3.waitForTimeout(2500); ok("the tab closed: the sign-in is gone", (await acct(p3)) === null);
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
