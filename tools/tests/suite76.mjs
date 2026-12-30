/* Suite 76: the security batch the owner approved (2.121.0 / page 2.135.0). 1. wrong passwords are counted per address in front of
   each account's lock, and a lock clears by itself after an hour; 2. name searches are limited per address, and sign-in answers
   never show whether an email has an account (password and code alike); 3. the test email is the admin's, to their own or a
   company address, five a day; 4. passwords move to PBKDF2 (when PASSWORD_PBKDF2 is on) at the next sign-in, old passwords and old
   sessions keep working through it, sessions are kept as hashes, a missing or default PEPPER stops sign-in on the live server and a
   changed one refuses cleanly; 5. CORS only for the app's address (and this computer); 6. the page's library scripts carry their
   integrity hash; 7. meta.info keeps the domains and the sender for the signed-in; 8. Allocate says when the pool was cut at 20,000;
   9. production rows OneDrive refused are kept and written once by the hourly job. Made-up people, clients and claims only
   (Testpatient; S76- claim numbers); a fake Microsoft Graph and a fake mail hook. */
import fs from "fs"; import path from "path"; import crypto from "crypto";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const IST = 330 * 60000, atIST = (iso, hm) => Date.parse(iso + "T" + hm + ":00Z") - IST;
// the clock: Wednesday 9 Dec 2026, 10:00 India time, moving on a millisecond a read
let NOW = atIST("2026-12-09", "10:00");
const realNow = Date.now; Date.now = () => ++NOW;
const H = 3600000;
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");

// ---- a fake Microsoft Graph (folders, files, worksheets) whose writes can be made to fail, and a mail hook ----
const OD = { items: new Map(), seq: 0, books: new Map(), failWrites: false };
const mk = (name, parent, kind) => { const id = "it" + (++OD.seq); const it = { id, name, parent, kind, webUrl: "https://od.example/" + id }; OD.items.set(id, it);
  if (kind === "file") OD.books.set(id, { n: 1, sheets: [{ id: "s1", name: "Sheet1", rows: [] }] }); return it; };
const child = (parent, name) => [...OD.items.values()].find((x) => x.parent === parent && x.name.toLowerCase() === name.toLowerCase());
const out = (it) => ({ id: it.id, name: it.name, webUrl: it.webUrl, parentReference: { driveId: "d1" }, ...(it.kind === "folder" ? { folder: {} } : { file: {} }) });
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const colNum = (s) => [...s].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
const graph = async (url, init) => {
  const m = (init && init.method) || "GET"; const u = new URL(url); const pth = decodeURIComponent(u.pathname.replace(/^\/v1\.0/, ""));
  let r;
  if (m === "POST" && (r = pth.match(/^\/users\/[^/]+\/drive\/root\/children$/))) { const b = JSON.parse(init.body); if (child("root", b.name)) return J({}, 409); return J(out(mk(b.name, "root", "folder")), 201); }
  if (m === "GET" && (r = pth.match(/^\/users\/[^/]+\/drive\/root:\/(.+)$/))) { const it = child("root", r[1]); return it ? J(out(it)) : J({}, 404); }
  if (m === "POST" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/children$/))) { const b = JSON.parse(init.body); if (child(r[1], b.name)) return J({}, 409); return J(out(mk(b.name, r[1], "folder")), 201); }
  if (m === "POST" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/createLink$/))) return J({ link: { webUrl: "https://purview.sharepoint.example/share/" + r[1] } });
  if (m === "PUT" && (r = pth.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+):\/content$/))) { if (child(r[1], r[2])) return J({}, 409); return J(out(mk(r[2], r[1], "file")), 201); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+?):?$/))) { const it = child(r[1], r[2].replace(/:$/, "")); return it ? J(out(it)) : J({}, 404); }
  const bk = (id) => OD.books.get(id), sh = (b, sid) => b && b.sheets.find((x) => x.id === sid);
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets$/))) return J({ value: bk(r[1]).sheets.map((x) => ({ id: x.id, name: x.name })) });
  if (m === "POST" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/add$/))) { const b = bk(r[1]); const nm = JSON.parse(init.body).name;
    if (b.sheets.some((x) => x.name.toLowerCase() === nm.toLowerCase())) return J({ error: { message: "exists" } }, 409); const s = { id: "s" + (++b.n), name: nm, rows: [] }; b.sheets.push(s); return J({ id: s.id, name: s.name }); }
  if (m === "PATCH" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)$/))) { const s = sh(bk(r[1]), r[2]); s.name = JSON.parse(init.body).name; return J({ id: s.id, name: s.name }); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/usedRange/))) { const s = sh(bk(r[1]), r[2]); const n = Math.max(1, s.rows.length);
    return J({ rowCount: n, address: s.name + "!A1:AE" + n, values: s.rows.length ? s.rows : [[""]] }); }
  if (m === "PATCH" && pth.includes("/range(")) {
    if (OD.failWrites) return J({ error: { message: "The workbook is locked for editing" } }, 423);
    if ((r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/range\(address='([A-Z]+)(\d+):[A-Z]+\d+'\)\/format\//))) return J({});
    if ((r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/range\(address='([A-Z]+)(\d+):[A-Z]+\d+'\)$/))) {
      const s = sh(bk(r[1]), r[2]), at = Number(r[4]) - 1, c0 = colNum(r[3]) - 1, body = JSON.parse(init.body);
      body.values.forEach((row, i) => { const cur = s.rows[at + i] || []; row.forEach((v, k) => { cur[c0 + k] = v; }); s.rows[at + i] = cur; }); return J({}); }
  }
  return J({ error: "fake graph: no route " + m + " " + pth }, 404);
};
const mails = [];
const fetchMock = async (url, init) => {
  if (url.includes("login.microsoftonline.com")) return J({ access_token: "t" });
  if (url.includes("graph.microsoft.com")) return graph(url, init);
  if (url.includes("mail-hook.test")) { mails.push(JSON.parse(init.body)); return new Response("ok"); }
  if (/brahmastra_(roster|wfm|live|floor|holidays)/.test(url)) return J({ ok: false, error: "not here" }, 404);
  return new Response("nope", { status: 500 });
};
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|OneDrive|5 PM)/.test(String(a[0]))) return; _log(...a); };

const rig = await makeRig({ envExtra: { MS_TENANT_ID: "t", MS_CLIENT_ID: "c", MS_CLIENT_SECRET: "s", EMAIL_PROVIDER: "webhook", EMAIL_WEBHOOK_URL: "https://mail-hook.test/send", EMAIL_API_KEY: "x".repeat(40),
  APP_URL: "https://purview-healthcare.github.io/brahmastra/" }, fetchMock });
const DB = rig.backend.env.DB, L = rig.liveEnv;
const sql = (q, ...a) => DB.prepare(q).bind(...a).run(), q = async (s, ...a) => (await DB.prepare(s).bind(...a).all()).results, q1 = async (s, ...a) => (await q(s, ...a))[0];
// a call as the page makes it, from an address (Cloudflare's CF-Connecting-IP) and a page (Origin)
const call = async (op, payload = {}, { ip = "198.51.100.10", token = "", origin = "" } = {}) => {
  const res = await rig.backend.fetch("http://localhost/api", { method: "POST", body: JSON.stringify({ op, payload }),
    headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip, ...(token ? { Authorization: "Bearer " + token } : {}), ...(origin ? { Origin: origin } : {}) } });
  let body = {}; try { body = await res.clone().json(); } catch (e) {}
  return { status: res.status, body, headers: res.headers, ok: res.status === 200 };
};
await call("meta.info");
const pwOf = (who) => sha("pw-" + who);
const adminTok = (await call("auth.login", { email: "supervisor@purview-healthcare.com", passHash: sha("brahmastra-demo") })).body.token;
const A = (op, p) => call(op, p, { token: adminTok });
let seq = 0;
// someone with a password kept the way given (kind: old, a single SHA-256 round with this server's pepper; olddefault, with the
// default pepper written in worker.js; none, no password yet)
const PEPPER = "local-demo-pepper", DEFAULT_PEPPER = "brahmastra-change-this-pepper";
const person = async (name, kind = "old", o = {}) => { const id = "u76-" + (++seq), email = name.toLowerCase().replace(/[^a-z]/g, ".") + "@purview-healthcare.com", salt = "salt" + seq;
  const ph = pwOf(email), hash = kind === "none" ? "" : sha(`${salt}:${ph}:${kind === "olddefault" ? DEFAULT_PEPPER : PEPPER}`);
  await sql(`INSERT INTO users (id, email, name, role, active, capacity, created_at, source, pass_salt, pass_hash, projects_json, department, designation, shift) VALUES (?,?,?,?,?,35,?,?,?,?,?,?,?,?)`,
    id, email, name, o.role || "user", o.active === 0 ? 0 : 1, NOW, "manual", salt, hash, JSON.stringify(o.projects || []), "AR", o.role === "supervisor" ? "Team Lead" : "AR Biller", "09:00-18:00");
  return { id, email, ph }; };
const login = (p, o = {}) => call("auth.login", { email: p.email, passHash: o.pw || p.ph }, o);

S("1. Wrong passwords: counted per address in front of each account's lock; a lock clears by itself after an hour");
{
  const ppl = []; for (let i = 0; i < 13; i++) ppl.push(await person("Pat Person" + String.fromCharCode(65 + i)));
  // 50 wrong passwords from one address on 13 accounts (4 on eleven of them, 3 on two: none locked)
  for (let i = 0; i < 50; i++) await login(ppl[i % 13], { pw: sha("wrong" + i), ip: "203.0.113.7" });
  const counts = (await q(`SELECT failed_logins FROM users WHERE id IN (${ppl.map(() => "?").join(",")})`, ...ppl.map((p) => p.id))).map((r) => r.failed_logins);
  ok("50 wrong passwords from one address are each counted on their account (none locked: 4 or 3 each)", counts.reduce((a, b) => a + b, 0) === 50 && counts.every((c) => c <= 4), counts);
  const next = await login(ppl[12], { pw: sha("wrong-51"), ip: "203.0.113.7" });
  const after = (await q1("SELECT failed_logins, locked_at FROM users WHERE id = ?", ppl[12].id));
  ok("the 51st from that address in the hour is not checked: 429, \"from this network\", and not counted on the account", next.status === 429 && /from this network/.test(next.body.error) && after.failed_logins === 3 && !after.locked_at, [next, after]);
  const right = await login(ppl[12], { ip: "203.0.113.7" });
  ok("from that address even the right password waits for the hour (nothing is checked from there)", right.status === 429, right);
  const elsewhere = await login(ppl[12], { ip: "192.0.2.44" });
  ok("from another address the person signs in as usual (the right password gives its try back and clears the count)", elsewhere.ok && elsewhere.body.token && (await q1("SELECT failed_logins FROM users WHERE id = ?", ppl[12].id)).failed_logins === 0, elsewhere);
  // a right password gives the address its try back
  const fresh = await person("Rita Right");
  for (let i = 0; i < 60; i++) await login(fresh, { ip: "198.51.100.77" });
  const w = await login(fresh, { pw: sha("nope"), ip: "198.51.100.77" });
  ok("60 right passwords from one address count nothing: a wrong one after them is still a plain wrong password (4 tries left)", w.status === 401 && /4 tries left/.test(w.body.error), w);
  // the lock clears after an hour
  const lk = await person("Lou Locked");
  for (let i = 0; i < 5; i++) await login(lk, { pw: sha("bad" + i), ip: "192.0.2.50" });
  const locked = await login(lk, { ip: "192.0.2.50" });
  ok("five wrong passwords lock the account: the right one is refused (423), the message says for an hour", locked.status === 423 && /locked for an hour/.test(locked.body.error), locked);
  NOW += 59 * 60000;
  const still = await login(lk, { ip: "192.0.2.50" });
  ok("59 minutes later it is still locked there", still.status === 423, still);
  NOW += 2 * 60000;
  const open = await login(lk, { ip: "192.0.2.50" });
  const row = await q1("SELECT failed_logins, locked_at FROM users WHERE id = ?", lk.id);
  ok("an hour after the lock it has cleared by itself: the right password signs in, the count starts again", open.ok && open.body.token && row.failed_logins === 0 && !row.locked_at, [open, row]);
  NOW += 2 * H;   // the addresses' hour is over
}

S("2. Name searches are limited per address; sign-in answers never show whether an email has an account");
{
  let last;
  for (let i = 0; i < 600; i++) { last = await call("auth.lookup", { q: "Pat" }, { ip: "203.0.113.20" }); if (!last.ok) break; }
  ok("600 name searches from one address in an hour are answered", last.ok && last.body.matches.length > 0, last);
  const over = await call("auth.lookup", { q: "Pat" }, { ip: "203.0.113.20" });
  ok("the 601st is refused (429) with a plain message", over.status === 429 && /Too many name searches from this network/.test(over.body.error), over);
  const other = await call("auth.lookup", { q: "Pat" }, { ip: "203.0.113.21" });
  ok("another address is not held back", other.ok && other.body.matches.length > 0, other);
  NOW += H + 1000;
  const later = await call("auth.lookup", { q: "Pat" }, { ip: "203.0.113.20" });
  ok("after the hour that address searches again", later.ok, later);
  // a wrong password: an account, an email with none, a switched-off account and one with no password answer alike
  const real = await person("Vera Real"), off = await person("Otto Off", "old", { active: 0 }), nopw = await person("Nina Nopass", "none");
  const ghost = { email: "ghost.nobody@purview-healthcare.com", ph: sha("x") };
  const answers = [];
  for (const p of [real, ghost, off, nopw]) { const seen = []; for (let i = 0; i < 6; i++) { const r = await login(p, { pw: sha("wrong-" + i), ip: "198.51.100." + (100 + answers.length) }); seen.push(r.status + " " + r.body.error); } answers.push(seen); }
  ok("wrong passwords: the same answers for an account, an email with no account, a switched-off account and one with no password (4, 3, 2, 1 tries left, then locked)",
    answers.every((a) => JSON.stringify(a) === JSON.stringify(answers[0])) && /^401 That email or password doesn't match\. 4 tries left/.test(answers[0][0]) && /^423 /.test(answers[0][4]) && /^423 /.test(answers[0][5]), answers.map((a) => a[0] + " | " + a[4]));
  // a code: the same answer for an email with no account, and nothing is sent to it
  L.DEMO = false;
  const before = mails.length;
  const a1 = await call("auth.sendOtp", { email: "vera.real@purview-healthcare.com" }, { ip: "192.0.2.80" }), a2 = await call("auth.sendOtp", { email: "ghost.nobody@purview-healthcare.com" }, { ip: "192.0.2.80" });
  const a3 = await call("auth.sendOtp", { email: "otto.off@purview-healthcare.com" }, { ip: "192.0.2.80" });
  const sentTo = mails.slice(before).map((m) => m.to);
  ok("Email code: an email with no account and a switched-off one get exactly the answer a real account gets (no 404)", a1.ok && a2.ok && a3.ok && JSON.stringify(Object.keys(a1.body).sort()) === JSON.stringify(Object.keys(a2.body).sort())
    && a1.body.sent === true && a2.body.sent === true && a3.body.sent === true, [a1.body, a2.body, a3.body]);
  ok("a code really goes to the account only (one email, to Vera)", sentTo.length === 1 && sentTo[0] === "vera.real@purview-healthcare.com", sentTo);
  const b1 = await call("auth.sendOtp", { email: "vera.real@purview-healthcare.com" }, { ip: "192.0.2.80" }), b2 = await call("auth.sendOtp", { email: "ghost.nobody@purview-healthcare.com" }, { ip: "192.0.2.80" });
  ok("asked again at once, both are paced the same way (429, the same message)", b1.status === 429 && b2.status === 429 && b1.body.error === b2.body.error, [b1, b2]);
  const v2 = await call("auth.verifyOtp", { email: "ghost.nobody@purview-healthcare.com", code: "123456" }, { ip: "192.0.2.81" });
  ok("a code typed for the email with no account says doesn't match, as for anyone (never \"never sent\")", v2.status === 401 && /doesn't match/.test(v2.body.error), v2);
  L.DEMO = true;
  NOW += H;
}

S("3. The test email: the admin only, to their own or a company address, five a day");
{
  const lead = await person("Tom Teamlead", "old", { role: "supervisor" });
  const lt = (await login(lead, { ip: "192.0.2.90" })).body.token;
  let r = await call("email.test", { to: lead.email }, { token: lt });
  ok("a team lead cannot send one", r.status === 403 && /Only the admin/.test(r.body.error), r);
  r = await A("email.test", { to: "someone@outside-example.org" });
  ok("the admin cannot send one to an outside address", r.status === 400 && /your own address or a company address/.test(r.body.error), r);
  const sent = []; for (let i = 0; i < 5; i++) sent.push((await A("email.test", { to: i % 2 ? "supervisor@purview-healthcare.com" : "vera.real@purview-healthcare.com" })).status);
  r = await A("email.test", {});
  ok("five a day go out (to their own and a company address); the sixth waits for tomorrow", sent.every((s) => s === 200) && r.status === 429 && /5 test emails were sent today/.test(r.body.error), [sent, r]);
  NOW = atIST("2026-12-10", "10:00");
  r = await A("email.test", {});
  ok("the next day it works again", r.ok, r);
}

S("4. Passwords: PBKDF2 at the next sign-in, old passwords and sessions keep working, PEPPER required");
{
  // with PASSWORD_PBKDF2 on: an old password signs in and is kept as PBKDF2 from then on
  L.PASSWORD_PBKDF2 = "on";
  const o = await person("Olga Old"), d = await person("Dina Default", "olddefault");
  const r1 = await login(o, { ip: "192.0.2.100" });
  const h1 = (await q1("SELECT pass_hash FROM users WHERE id = ?", o.id)).pass_hash;
  ok("an old password (one SHA-256 round) signs in, and is kept as PBKDF2 of 100,000 rounds", r1.ok && /^pbkdf2\$100000\$[0-9a-f]{64}$/.test(h1), [r1.status, h1]);
  const r2 = await login(o, { ip: "192.0.2.100" }), r3 = await login(o, { pw: sha("not it"), ip: "192.0.2.100" });
  ok("the same password signs in again (PBKDF2), a wrong one still does not", r2.ok && r3.status === 401, [r2.status, r3.status]);
  const r4 = await login(d, { ip: "192.0.2.100" });
  const h4 = (await q1("SELECT pass_hash FROM users WHERE id = ?", d.id)).pass_hash;
  ok("a password set with the default pepper (before PEPPER) signs in, and is kept as PBKDF2 with this server's PEPPER", r4.ok && /^pbkdf2\$/.test(h4) && (await login(d, { ip: "192.0.2.100" })).ok, [r4.status, h4]);
  // a new password is PBKDF2 straight away
  const nu = await person("Neil New", "none");
  const fp = await call("auth.firstPassword", { user_id: nu.id, passHash: nu.ph }, { ip: "192.0.2.101" });
  ok("a first password is kept as PBKDF2", fp.ok && /^pbkdf2\$/.test((await q1("SELECT pass_hash FROM users WHERE id = ?", nu.id)).pass_hash), fp);
  // switched off again: a PBKDF2 password still signs in (and goes back to the single round)
  L.PASSWORD_PBKDF2 = "";
  const r5 = await login(o, { ip: "192.0.2.102" });
  ok("with PASSWORD_PBKDF2 off, a PBKDF2 password still signs in", r5.ok && !/^pbkdf2/.test((await q1("SELECT pass_hash FROM users WHERE id = ?", o.id)).pass_hash), r5.status);
  ok("off by default: an old password stays one round, so sign-in costs what it did (the Workers Free plan's 10 ms)", !/^pbkdf2/.test((await q1("SELECT pass_hash FROM users WHERE id = 'u76-1'")).pass_hash));
  // PEPPER: the default with DEMO off stops sign-in cleanly; a changed one refuses cleanly
  L.DEMO = false; L.PEPPER = undefined;
  let r = await login(o, { ip: "192.0.2.103" });
  const s1 = await call("auth.sendOtp", { email: o.email }, { ip: "192.0.2.103" });
  ok("live with no PEPPER: sign-in and codes refuse to start (503) with the admin's fix", r.status === 503 && /PEPPER secret is not set/.test(r.body.error) && s1.status === 503, [r, s1.status]);
  L.PEPPER = DEFAULT_PEPPER;
  r = await login(o, { ip: "192.0.2.103" });
  ok("live with the default pepper written in worker.js: the same", r.status === 503, r);
  ok("someone already signed in keeps working (only the sign-in operations stop)", (await A("auth.me")).ok);
  L.PEPPER = "a-different-pepper-than-before";
  const hb = (await q1("SELECT pass_hash FROM users WHERE id = ?", o.id)).pass_hash;
  r = await login(o, { ip: "192.0.2.104" });
  ok("a changed PEPPER: the password no longer matches (401, a plain message, no server error) and nothing is rewritten", r.status === 401 && /doesn't match/.test(r.body.error) && (await q1("SELECT pass_hash FROM users WHERE id = ?", o.id)).pass_hash === hb, r);
  L.PEPPER = PEPPER; L.DEMO = true;
  // sessions: kept as their hash; an old session (kept as the token itself) works and is kept as its hash from then on
  const t = (await login(o, { ip: "192.0.2.105" })).body.token;
  const rowsTok = await q("SELECT token FROM sessions WHERE token = ?", t), rowsKey = await q("SELECT token FROM sessions WHERE token = ?", sha("session:" + t));
  ok("a new session is kept as the SHA-256 of its token, never the token", rowsTok.length === 0 && rowsKey.length === 1, [rowsTok.length, rowsKey.length]);
  const oldTok = "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4";
  await sql("INSERT INTO sessions (token, user_id, created_at, expires_at, via) VALUES (?,?,?,?,?)", oldTok, o.id, NOW, NOW + 20 * H, "password");
  const me = await call("auth.me", {}, { token: oldTok });
  ok("a session from before (kept as the token) still works", me.ok && me.body.user.id === o.id, me.status);
  ok("and is kept as its hash from then on", !(await q1("SELECT token FROM sessions WHERE token = ?", oldTok)) && !!(await q1("SELECT token FROM sessions WHERE token = ?", sha("session:" + oldTok))));
  ok("it keeps working after that", (await call("auth.me", {}, { token: oldTok })).ok);
  const stolen = (await q1("SELECT token FROM sessions WHERE user_id = ? LIMIT 1", o.id)).token;
  const st = await call("auth.me", {}, { token: stolen });
  ok("a hash read from the sessions table is no token (401)", st.status === 401, st.status);
  const out = await call("auth.logout", {}, { token: t });
  ok("sign out ends the session", out.ok && (await call("auth.me", {}, { token: t })).status === 401);
}

S("5. CORS: only the app's own address (and this computer)");
{
  const app = await call("meta.info", {}, { origin: "https://purview-healthcare.github.io" });
  const evil = await call("meta.info", {}, { origin: "https://evil.example" });
  const local = await call("meta.info", {}, { origin: "http://localhost:8080" });
  ok("the app's address is allowed", app.headers.get("access-control-allow-origin") === "https://purview-healthcare.github.io" && app.headers.get("vary") === "Origin", app.headers.get("access-control-allow-origin"));
  ok("another site is not (the answer names only the app's address)", evil.headers.get("access-control-allow-origin") === "https://purview-healthcare.github.io", evil.headers.get("access-control-allow-origin"));
  ok("a page on this computer is (development, the demo)", local.headers.get("access-control-allow-origin") === "http://localhost:8080", local.headers.get("access-control-allow-origin"));
  const pre = await rig.backend.fetch("http://localhost/api", { method: "OPTIONS", headers: { Origin: "https://evil.example", "Access-Control-Request-Method": "POST" } });
  ok("the preflight answers the same way, with the methods and headers", pre.status === 204 && pre.headers.get("access-control-allow-origin") === "https://purview-healthcare.github.io" && /POST/.test(pre.headers.get("access-control-allow-methods")), pre.status);
  const keep = L.APP_URL; L.APP_URL = "";
  const any = await call("meta.info", {}, { origin: "https://evil.example" });
  ok("with no APP_URL set, any page, as before", any.headers.get("access-control-allow-origin") === "*", any.headers.get("access-control-allow-origin"));
  L.APP_URL = keep;
  const err = await call("no.such.op", {}, { origin: "https://purview-healthcare.github.io" });
  ok("an error answer carries the header too (the page can read it)", err.status === 404 && err.headers.get("access-control-allow-origin") === "https://purview-healthcare.github.io", err.status);
}

S("6. The library scripts carry their integrity hash (from the exact files)");
{
  const html = fs.readFileSync(path.join(REPO, "index.html"), "utf8"), N = path.join(REPO, "tools", "node_modules");
  const files = [["lib/react-18.2.0.min.js", "react/umd/react.production.min.js"], ["lib/react-dom-18.2.0.min.js", "react-dom/umd/react-dom.production.min.js"]];
  for (const [cdn, local] of files) {
    const want = "sha512-" + crypto.createHash("sha512").update(fs.readFileSync(path.join(N, local))).digest("base64");
    const tag = (html.match(new RegExp(`<script src="${cdn.replace(/[./]/g, (c) => "\\" + c)}"[^>]*>`)) || [""])[0];
    ok(`${cdn}: the very file of tools' package, with its SHA-512`, tag.includes(`integrity="${want}"`) && fs.readFileSync(path.join(REPO, cdn)).equals(fs.readFileSync(path.join(N, local))), tag);
  }
  // page 2.314.0: SheetJS is kept in the app itself (0.18.5 on cdnjs has known holes), the very file of tools' package
  const xl = fs.readFileSync(path.join(REPO, "lib", "xlsx-0.20.3.full.min.js")), xlTag = (html.match(/<script src="lib\/xlsx-0\.20\.3\.full\.min\.js"[^>]*>/) || [""])[0];
  ok("SheetJS 0.20.3 from Brahmastra's own lib, with its hash, the same file as in tools", xlTag.includes(`integrity="sha512-${crypto.createHash("sha512").update(xl).digest("base64")}"`) && xl.equals(fs.readFileSync(path.join(N, "xlsx/dist/xlsx.full.min.js"))), xlTag);
  ok("the old SheetJS is gone from the page", !/xlsx\/0\.18/.test(html));
  const h2 = fs.readFileSync(path.join(REPO, "lib/html2canvas-1.4.1.min.js")), page = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
  ok("the picture tool is kept in the app too, with its hash (2.317.0)", h2.equals(fs.readFileSync(path.join(N, "html2canvas/dist/html2canvas.min.js"))) && page.includes(`sc.integrity = "sha512-${crypto.createHash("sha512").update(h2).digest("base64")}"`));
  ok("nothing is loaded from a script library site any more", !/cdnjs|unpkg|jsdelivr/.test(html + page + fs.readFileSync(path.join(REPO, "lib/local-backend.js"), "utf8")));
}

S("7. meta.info: the allowed domains and the sender mailbox only for the signed-in");
{
  L.EMAIL_PROVIDER = "graph"; L.MS_SENDER = "mailer@purview-healthcare.com"; L.EMAIL_FROM = "Brahmastra <mailer@purview-healthcare.com>";
  const out = (await call("meta.info")).body, inn = (await A("meta.info")).body;
  ok("signed out: whether codes are on, but no domains, sender or provider", out.email === true && out.domains.length === 0 && out.email_sender === "" && out.email_from === "" && out.email_provider === "", out);
  ok("signed in: the domains and the sender", inn.domains.length > 0 && inn.email_sender === "mailer@purview-healthcare.com" && inn.email_provider === "graph", inn);
  L.EMAIL_PROVIDER = "webhook"; delete L.MS_SENDER; delete L.EMAIL_FROM;
}

S("8. Allocate says when the pool was cut at 20,000 open claims");
{
  const big = "c76-big", small = "c76-small";
  for (const [id, name] of [[big, "Big Test Clinic"], [small, "Small Test Clinic"]])
    await sql("INSERT INTO clients (id, name, code, active, follow_up_days, created_at, team_json, targets_json, roster_names_json) VALUES (?,?,'',1,30,?,'[]','{}',?)", id, name, NOW, JSON.stringify([name]));
  await sql(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 20005)
    INSERT INTO claims (id, client_id, match_key, claim_no, patient, payer, dos, balance, priority, tier, status_class, state, created_at, updated_at, alt_key)
    SELECT 'kb76-' || i, ?, 'kb:' || i, 'S76-B' || i, 'Testpatient, Big' || i, 'Aetna', '2026-10-01', 100 + i % 500, i % 97, 'Medium', 'denied', 'open', ?, ?, '76' || i FROM n`, big, NOW, NOW);
  for (let i = 0; i < 5; i++) await sql("INSERT INTO claims (id, client_id, match_key, claim_no, patient, payer, dos, balance, priority, tier, status_class, state, created_at, updated_at, alt_key) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    "ks76-" + i, small, "ks:" + i, "S76-S" + i, "Testpatient, Small" + i, "Aetna", "2026-10-01", 120, 10, "Medium", "denied", "open", NOW, NOW, "77" + i);
  const b = (await A("claims.eligible", { client_id: big, scored: true, today: "2026-12-10" })).body, s = (await A("claims.eligible", { client_id: small, scored: true, today: "2026-12-10" })).body;
  ok("20,005 open claims: the first 20,000 (highest priority first), and the answer says it was cut", b.claims.length === 20000 && b.capped === true && b.max === 20000, { n: b.claims.length, capped: b.capped });
  ok("5 open claims: all of them, not cut", s.claims.length === 5 && s.capped === false, { n: s.claims.length, capped: s.capped });
  const src = fs.readFileSync(path.join(REPO, "app", "app.jsx"), "utf8");
  ok("Allocate shows it plainly: \"Showing the first 20,000 open claims\"", /setPoolCapped\(!!r\.capped\)/.test(src) && /poolCapped \? <div className="small amber-ink">Showing the first \{fmtInt\(pool\.length\)\} open claims/.test(src));
  await sql("DELETE FROM claims WHERE client_id IN (?, ?)", big, small);
}

S("9. Production rows OneDrive refused are kept and written by the hourly job, once each");
{
  L.DEMO = false;
  const cid = "c76-od", biller = await person("Bea Biller", "old", { projects: [{ name: "Folder Test Clinic" }] });
  await sql("INSERT INTO clients (id, name, code, active, follow_up_days, created_at, team_json, targets_json, roster_names_json) VALUES (?,?,'',1,30,?,?,'{}',?)", cid, "Folder Test Clinic", NOW, JSON.stringify([biller.id]), JSON.stringify(["Folder Test Clinic"]));
  const ks = []; for (let i = 0; i < 2; i++) { ks.push("kod76-" + i); await sql(`INSERT INTO claims (id, client_id, match_key, claim_no, patient, payer, dos, balance, priority, tier, status_class, state, assigned_to, assigned_at, created_at, updated_at, alt_key)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,'assigned',?,?,?,?,?)`, ks[i], cid, "kod:" + i, "S76-OD" + i, "Testpatient, Folder" + i, "Aetna", "2026-10-01", 140, 30, "Medium", "denied", biller.id, NOW - H, NOW, NOW, "78" + i); }
  const bt = (await login(biller, { ip: "192.0.2.120" })).body.token;
  const work = { saag: { status: "Claim In Process", sub_status: "Need to allow some time", action: "EOB not Available/Requested EOB", bucket: "Payer", effective: "Pending-Collectible Insurance" },
    note: { source: "Portal", findings: "Claim is in process per the payer portal, EOB requested", action: "follow up" } };
  const hourly = async () => { const ps = []; await rig.worker.default.scheduled({ cron: "17 * * * *", scheduledTime: NOW }, { ...rig.backend.env, ...L, DB }, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const arRows = () => { const f = [...OD.items.values()].find((x) => x.kind === "file" && /^AR Production - Folder Test Clinic/.test(x.name)); if (!f) return []; return OD.books.get(f.id).sheets.flatMap((s) => s.rows).filter((r) => r.some((v) => /S76-OD/.test(String(v)))); };
  await hourly();   // the client's folders
  OD.failWrites = true;
  const r = await call("queue.complete", { id: ks[0], ...work, today: "2026-12-10" }, { token: bt });
  await sleep(300);
  const box = await q("SELECT id, scope, tries, done_at FROM od_outbox WHERE client_id = ?", cid);
  const st = JSON.parse((await q1("SELECT value_json FROM settings WHERE key = ?", "workbook_status:" + cid)).value_json);
  ok("the entry is saved; OneDrive refused its row: the row is kept (one, waiting), the client's status says 1 waiting", r.ok && box.length === 1 && box[0].scope === "ar" && !box[0].done_at && st.ok === false && st.waiting === 1, [r.status, box, st]);
  ok("nothing reached the file yet", arRows().length === 0);
  await hourly();
  const box2 = await q1("SELECT tries, done_at, taken_at FROM od_outbox WHERE client_id = ?", cid);
  ok("the hourly job tries again while OneDrive still refuses: still waiting (tried twice), not taken", !box2.done_at && box2.tries === 2 && !box2.taken_at, box2);
  OD.failWrites = false;
  await hourly();
  const rowsNow = arRows(), box3 = await q1("SELECT done_at FROM od_outbox WHERE client_id = ?", cid);
  const st3 = JSON.parse((await q1("SELECT value_json FROM settings WHERE key = ?", "workbook_status:" + cid)).value_json);
  ok("once OneDrive takes it, the hourly job writes the row: exactly one row for the claim in this month's file, marked written, 0 waiting", rowsNow.length === 1 && rowsNow[0].includes("S76-OD0") && !!box3.done_at && st3.waiting === 0, [rowsNow.length, box3, st3]);
  await hourly(); await hourly();
  ok("later runs do not write it again (still one row)", arRows().length === 1, arRows().length);
  // the same row kept twice (the same id) is one row
  OD.failWrites = true;
  await call("queue.complete", { id: ks[1], ...work, today: "2026-12-10" }, { token: bt });
  await sleep(300);
  const id1 = (await q1("SELECT id FROM od_outbox WHERE client_id = ? AND done_at IS NULL", cid)).id;
  await sql("INSERT OR IGNORE INTO od_outbox (id, client_id, scope, at, row_json) SELECT id, client_id, scope, at, row_json FROM od_outbox WHERE id = ?", id1);
  ok("a row is kept once by its id (the claim and the entry's time)", (await q("SELECT id FROM od_outbox WHERE id = ?", id1)).length === 1 && /^ar:kod76-1:\d+$/.test(id1), id1);
  // two hourly runs at the same moment write it once
  OD.failWrites = false;
  await Promise.all([hourly(), hourly()]);
  ok("two hourly runs at the same moment write the waiting row once", arRows().filter((x) => x.includes("S76-OD1")).length === 1, arRows().length);
  // a desk's row (Payment posting) waits the same way, by its hand-off: written to the desk's own tab
  const deskRow = ["Folder Test Clinic", "UIDX", 46300, "Testpatient, Folder0", "S76-OD0", "Aetna", "", "", 0, 140, "CHK-1", 46300, "EFT", 46300, 100, 90, 10, "CO-45", 0, 0, 0, 0, 0, 50, "", "", 46300, "E1", "Pia Poster", "Completed: payment posted", ""];
  await sql("INSERT INTO od_outbox (id, client_id, scope, at, row_json, tries) VALUES (?,?,?,?,?,1)", "desk:h76-1:complete:" + NOW, cid, "posting", NOW, JSON.stringify(deskRow));
  await hourly();
  const pf = [...OD.items.values()].find((x) => x.kind === "file" && /^Payment posting Production - Folder Test Clinic/.test(x.name));
  const tab = pf && OD.books.get(pf.id).sheets.find((s) => s.name === "Payment posting");
  ok("a Payment posting row kept by its hand-off is written to the desk's tab of the month's file, once", tab && tab.rows.filter((x) => x.includes("CHK-1")).length === 1 && !!(await q1("SELECT done_at FROM od_outbox WHERE id LIKE 'desk:h76-1:%'")).done_at, tab && tab.rows.length);
  L.DEMO = true;
}

S("Versions");
{
  const fs2 = await import("fs"), path2 = await import("path"), { REPO: R } = await import("./rig.mjs");
  const verOf = (re, t) => ((re.exec(t) || [])[1] || "0.0.0").split(".").map(Number), atLeast = (v, w) => v[0] !== w[0] ? v[0] > w[0] : v[1] !== w[1] ? v[1] > w[1] : v[2] >= w[2];
  const w = fs2.readFileSync(path2.join(R, "worker.js"), "utf8"), a = fs2.readFileSync(path2.join(R, "app", "app.jsx"), "utf8");
  ok("server 2.121.0 or later, page 2.135.0 or later", atLeast(verOf(/const VERSION = "(\d+\.\d+\.\d+)"/, w), [2, 121, 0]) && atLeast(verOf(/const APP_VERSION = "(\d+\.\d+\.\d+)"/, a), [2, 135, 0]));
}

Date.now = realNow;
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
for (const f of failed) console.log("FAILED: [" + f.section + "] " + f.name);
process.exit(failed.length ? 1 : 0);
