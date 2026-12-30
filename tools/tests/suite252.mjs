/* Suite 252 (owner, 30 Dec 2026, security check points 4, 7, 8, 12, 13 and 14; 2.273.0 / page 2.319.0): the second sign-in check, the lock that is
   only for the stranger's network, what the public name search shows, the company's domains from the roster, a lead with no projects,
   and the audit trail's new lines and emails. Made-up people and claims only. */
import fs from "fs";
import { makeRig, REPO } from "./rig.mjs";
process.setMaxListeners(50);
const results = []; const ok = (name, cond, info) => { results.push(!!cond); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 500))); };
const D = "@purview-healthcare.com", mails = []; let feed = [], mailDown = false;
const P = (emp_id, name, email, o = {}) => Object.assign({ emp_id, name, position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "Sunrise Eye Care", also_on_projects: "", reports_to: "Tina Lead", shift: "09:00-18:00", email }, o);
feed = [P("T1", "Tina Lead", "tina" + D, { position: "Team Lead", reports_to: "" }), P("A1", "Arun Agent", "arun" + D), P("A2", "Bela Agent", "bela" + D),
  P("A3", "Stray One", "stray@purview-lookalike.com"), P("A4", "Gone One", "g1@purview-old.com", { status: "Resigned" }), P("A5", "Gone Two", "g2@purview-old.com", { status: "Resigned" }),
  P("A6", "Serv One", "s1@purviewservices.com"), P("A7", "Serv Two", "s2@purviewservices.com")];
let NOW = Date.UTC(2026, 10, 10, 4, 0); const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const R = await makeRig({ clockAt: NOW, envExtra: { SECOND_CHECK: "on", SHASTRA_FEED_KEY: "k".repeat(40), EMAIL_PROVIDER: "webhook", EMAIL_WEBHOOK_URL: "https://mail.example/hook" }, fetchMock: async (u, i, real) => {
  if (u.startsWith("https://mail.example/")) { if (mailDown) return new Response("down", { status: 500 }); mails.push(JSON.parse(i.body)); return J({ ok: true }); }
  if (/rpc\/brahmastra_roster/.test(u)) return J({ ok: true, rows: feed }); if (/supabase\.co/.test(u)) return J([]);
  return real(u, i); } });
const { sha, as, tryOp, liveEnv, backend, worker } = R, db = backend.env.DB, pub = as(null);
const q1 = (s, ...a) => db.prepare(s).bind(...a).first(), all = async (s, ...a) => (await db.prepare(s).bind(...a).all()).results;
const from = async (ip, op, payload, token) => { const r = await worker.default.fetch(new Request("https://x.example/api", { method: "POST", headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip, ...(token ? { Authorization: "Bearer " + token } : {}) }, body: JSON.stringify({ op, payload }) }), { ...backend.env, ...liveEnv, DB: db }, { waitUntil() {} }); return { status: r.status, body: await r.json() }; };
const codeOf = () => { const m = mails[mails.length - 1], t = JSON.stringify(m || ""); return (t.match(/code is (\d{6})/) || [])[1]; };
liveEnv.DEMO = false;
const BOSS = "supervisor" + D, H0 = await sha("brahmastra-demo");

console.log("\n## 4. The second sign-in check");
let r = await from("192.0.2.1", "auth.login", { email: BOSS, passHash: H0 }); ok("an old page, which cannot ask for a code, is told to reload", r.status === 403 && /Reload it/.test(r.body.error), r);
r = await from("192.0.2.1", "auth.login", { email: BOSS, passHash: H0, second: true }); const first = r.body;
ok("the admin's right password alone gives no session, only a ticket and a code by email", r.status === 200 && first.second === true && !first.token && !first.user && first.ticket && /•••@/.test(first.email_hint) && !!codeOf(), [r, mails.length]);
ok("and the code is nowhere in the answer", !JSON.stringify(first).includes(codeOf()));
r = await from("192.0.2.1", "auth.second", { user_id: first.user_id, ticket: "f".repeat(48), code: codeOf() }); ok("the right code without the ticket is refused", r.status === 401, r);
r = await from("192.0.2.1", "auth.second", { user_id: first.user_id, ticket: first.ticket, code: codeOf() === "000000" ? "111111" : "000000" }); ok("the ticket with a wrong code is refused", r.status === 401, r);
r = await from("192.0.2.1", "auth.second", { user_id: first.user_id, ticket: first.ticket, code: codeOf() }); const admin = r.body;
ok("both together sign in", r.status === 200 && !!admin.token && !!admin.trust, r);
r = await from("192.0.2.1", "auth.second", { user_id: first.user_id, ticket: first.ticket, code: codeOf() }); ok("neither works twice", r.status === 401, r);
r = await from("192.0.2.1", "auth.login", { email: BOSS, passHash: H0, second: true, trust: admin.trust }); ok("the same browser is not asked again that day", !!r.body.token && !r.body.second, r);
r = await from("192.0.2.1", "auth.login", { email: BOSS, passHash: await sha("wrong"), second: true, trust: admin.trust }); ok("its trust opens nothing without the password", r.status === 401, r);
await db.prepare("UPDATE sign_trust SET until = until - 21 * 3600000 WHERE kind = 'trust'").run();
r = await from("192.0.2.1", "auth.login", { email: BOSS, passHash: H0, second: true, trust: admin.trust }); ok("the next day it is asked again (asked twice within a minute: told to use the code it has)", r.body.second === true && !r.body.token, r);
ok("tickets and trust are kept as hashes", !JSON.stringify(await all("SELECT * FROM sign_trust")).includes(admin.trust));
const A = as(admin.token);

console.log("\n## 14. The company's own domains, from the roster");
r = await tryOp(() => A("roster.syncShastra", {})); ok("the roster is read", r.ok, r);
const dom = (await A("roster.meta")).domains; ok("the domains two or more working people have", dom.join() === "purview-healthcare.com,purviewservices.com", dom);
const add = (email) => tryOp(async () => A("users.save", { first_name: "Hand", last_name: email.split("@")[0], email, role: "supervisor", active: true, passHash: await sha("hand-pass-1"), pass: "hand-pass-1" }));
r = await add("x@evil-purview.com"); ok("an address on somebody else's domain with purview in its name is refused", !r.ok && /purviewservices\.com/.test(r.e), r);
r = await add("y@purview-old.com"); ok("so is one only leavers have", !r.ok, r);
r = await add("hana" + D); ok("one on the company's domain is taken", r.ok, r);
const uid = async (email) => (await q1("SELECT id FROM users WHERE email = ?", email)).id;

console.log("\n## 13. A team lead added by hand with nothing picked");
const cl = await tryOp(() => A("clients.save", { name: "Moonlight Dental", active: true })); if (!cl.ok) await db.prepare("INSERT INTO clients (id, name, created_at) VALUES ('c-moon', 'Moonlight Dental', ?)").bind(Date.now()).run();
await db.prepare("UPDATE users SET must_change = 0 WHERE email = ?").bind("hana" + D).run();
const signIn2 = async (email, pw, ip) => { const a = await from(ip, "auth.login", { email, passHash: await sha(pw), second: true }); return a.body.second ? (await from(ip, "auth.second", { user_id: a.body.user_id, ticket: a.body.ticket, code: codeOf() })).body : a.body; };
const hana = await signIn2("hana" + D, "hand-pass-1", "192.0.2.8"); ok("she signs in with the second check too", !!hana.token, hana);
ok("the admin sees the client, she sees none", (await A("clients.list")).clients.length > 0 && (await as(hana.token)("clients.list")).clients.length === 0);

console.log("\n## 7. A stranger's wrong passwords lock only the stranger out");
const arun = await uid("arun" + D), aPw = await sha("arun-pass-1");
await db.prepare("UPDATE users SET must_change = 0 WHERE id = ?").bind(arun).run();
r = await tryOp(async () => A("users.resetPassword", { id: arun, passHash: aPw, pass: "arun-pass-1" })); await db.prepare("UPDATE users SET must_change = 0 WHERE id = ?").bind(arun).run();
for (let n = 0; n < 5; n++) r = await from("203.0.113.9", "auth.login", { email: "arun" + D, passHash: await sha("guess" + n) });
ok("five wrong ones from the stranger's network: locked there", r.status === 423, r);
r = await from("203.0.113.9", "auth.login", { email: "arun" + D, passHash: aPw }); ok("even the right one is refused there", r.status === 423, r);
r = await from("198.51.100.4", "auth.login", { email: "arun" + D, passHash: aPw }); ok("he signs in from his own network all the same, with no second check (a biller)", r.status === 200 && !!r.body.token, r);
r = await from("203.0.113.9", "auth.login", { email: "arun" + D, passHash: aPw }); ok("the stranger stays locked out after that", r.status === 423, r);
let locked = 0; for (let k = 0; k < 9; k++) for (let n = 0; n < 4; n++) { r = await from("203.0.113." + (20 + k), "auth.login", { email: "arun" + D, passHash: await sha("more" + n) }); if (/too many wrong passwords were typed for it/.test(r.body.error || "")) locked++; }
ok("many networks together get 25 tries an hour, no more", locked === 36 - 20, locked);
const v6 = []; for (let n = 0; n < 6; n++) v6.push((await from("2001:db8:1:2::" + (n + 1), "auth.login", { email: "bela" + D, passHash: await sha("v" + n) })).status);
const same = []; for (let n = 0; n < 6; n++) same.push((await from("2001:db8:1:3::" + (n + 1), "auth.login", { email: "nobody" + D, passHash: await sha("v" + n) })).status);
ok("one network's many IPv6 addresses count as one", v6.join() === "401,401,401,401,423,423" && same.join() === v6.join(), [v6, same]);

console.log("\n## 8. The public name search");
r = await pub("auth.lookup", { q: "arun" }); ok("a name shows with the designation and a part of the email, and nothing else", r.matches.length === 1 && Object.keys(r.matches[0]).sort().join() === "designation,email_hint,id,name", r);
r = await pub("auth.lookup", { q: "a1" }); ok("an Emp ID typed whole finds its person", r.matches.some((m) => m.name === "Arun Agent"), r);
ok("a part of one finds nobody by ID", !(await pub("auth.lookup", { q: "a" + "" })).matches.length && !(await pub("auth.lookup", { q: "t1x" })).matches.length);
const say = []; for (const id of [arun, await uid("bela" + D)]) say.push(await from("198.51.100.77", "auth.loginById", { user_id: id, passHash: await sha("zz") }));
await db.prepare("DELETE FROM auth_hits").run(); say.length = 0; for (const id of [arun, await uid("bela" + D)]) say.push(await from("198.51.100.78", "auth.loginById", { user_id: id, passHash: await sha("zz") }));
ok("a wrong password reads the same for a person with a password and one with none yet", JSON.stringify(say[0]) === JSON.stringify(say[1]) && say[0].status === 401, say);

console.log("\n## 12. The audit trail");
const acts = async (a) => all("SELECT * FROM audit_log WHERE action = ?", a);
const him = (await from("198.51.100.4", "auth.login", { email: "arun" + D, passHash: aPw })).body.token;
r = await from("198.51.100.4", "auth.changePassword", { oldHash: aPw, newHash: await sha("arun-pass-2"), pass: "arun-pass-2" }, him); ok("a changed password is a line", r.status === 200 && (await acts("auth.password")).length === 1, r);
for (let n = 0; n < 3; n++) await A("claims.list", { today: "2026-11-10" }); ok("opening the claim list three times is one line an hour", (await acts("claims.list")).length === 1, await acts("claims.list"));
await from("198.51.100.4", "auth.logout", {}, him); ok("signing out is a line, with who", (await acts("auth.logout")).some((x) => x.user_id === arun));
const cid = (await A("clients.list")).clients[0]; await db.prepare("INSERT INTO claims (id, client_id, claim_no, match_key, created_at, updated_at) VALUES ('k1', ?, 'S252-1', 'claim:s252-1', 1, 1)").bind(cid.id).run();
await db.prepare("INSERT INTO claim_events (id, claim_id, at, kind, text) VALUES ('e1', 'k1', ?, 'note', 'made-up history')").bind(Date.now()).run();
await A("clients.startFresh", { id: cid.id, confirm: cid.name }); const kept = await all("SELECT * FROM claim_events_kept");
ok("Start fresh clears the claim and keeps its history aside", !(await q1("SELECT id FROM claims WHERE id = 'k1'")) && !(await q1("SELECT id FROM claim_events WHERE id = 'e1'")) && kept.length === 1 && kept[0].claim_no === "S252-1" && kept[0].text === "made-up history", kept);
mails.length = 0; for (let k = 0; k < 6; k++) for (let n = 0; n < 5; n++) await from("203.0.113." + (100 + k), "auth.login", { email: "bela" + D, passHash: await sha("w" + n) });
const tick = async () => { const w = []; await worker.default.scheduled({ cron: "17 * * * *" }, { ...backend.env, ...liveEnv, DB: db }, { waitUntil: (p) => w.push(p) }); await Promise.all(w); };
await tick(); const told = mails.filter((m) => /many wrong passwords/.test(JSON.stringify(m))); ok("many locks in an hour: the admin gets one email, with no name in it", told.length === 1 && !/bela/i.test(JSON.stringify(told)), told);
await tick(); ok("not a second one the next hour", mails.filter((m) => /many wrong passwords/.test(JSON.stringify(m))).length === 1);
const keepErr = console.error; console.error = () => {}; await db.prepare("ALTER TABLE audit_log RENAME TO audit_log_away").run(); await from("198.51.100.4", "auth.login", { email: "arun" + D, passHash: await sha("arun-pass-2") }); await from("198.51.100.4", "auth.login", { email: "arun" + D, passHash: await sha("arun-pass-2") });
await db.prepare("DROP TABLE IF EXISTS audit_log").run(); await db.prepare("ALTER TABLE audit_log_away RENAME TO audit_log").run(); console.error = keepErr;
ok("a line that cannot be kept: the admin gets one email", mails.filter((m) => /audit trail missed a line/.test(JSON.stringify(m))).length === 1, mails.map((m) => m.subject));
mailDown = true; await db.prepare("DELETE FROM otps").run(); r = await from("192.0.2.77", "auth.login", { email: BOSS, passHash: H0, second: true }); ok("when emails do not go out, the page says so and still takes a code from a lead", r.body.second === true && !!r.body.note, r);
liveEnv.SECOND_CHECK = "off"; r = await from("192.0.2.77", "auth.login", { email: BOSS, passHash: H0 }); ok("SECOND_CHECK off: the password alone again", !!r.body.token, r);
const page = fs.readFileSync(REPO + "/app/app.jsx", "utf8"); ok("the page has the second step on both password sign-ins", (page.match(/second: true, trust: trustKept\(\)/g) || []).length === 2 && /One more step/.test(page));
const failed = results.filter((x) => !x).length;
console.log(`\n==== ${results.length - failed} passed, ${failed} failed of ${results.length}`);
process.exit(failed ? 1 : 0);
