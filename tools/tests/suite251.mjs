/* Suite 251 (owner, 30 Dec 2026, security check points 2, 5 and 6; 2.272.0 / page 2.318.0): the server itself refuses a short password, wherever one is
   set; wrong tries of the current password are counted and lock the account, as at sign-in; the Microsoft sign-in is kept for the tab only.
   Made-up people only. */
import fs from "fs";
import vm from "vm";
import { makeRig, REPO } from "./rig.mjs";
process.setMaxListeners(50);
const results = []; const ok = (name, cond, info) => { results.push(!!cond); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 400))); };
const mails = [];
const R = await makeRig({ clockAt: Date.UTC(2026, 10, 10, 4, 0), envExtra: { EMAIL_WEBHOOK_URL: "https://mail.example/hook" }, fetchMock: async (u, i, real) => {
  if (u.startsWith("https://mail.example/")) { mails.push(JSON.parse(i.body)); return new Response("{}", { status: 200 }); }
  return real(u, i);
} });
const { sha, as, tryOp, liveEnv, backend } = R, D = "@purview-healthcare.com", pub = as(null), db = backend.env.DB;
const row = (email) => db.prepare("SELECT * FROM users WHERE email = ?").bind(email).first();
const login = async (email, pw) => tryOp(async () => pub("auth.login", { email, passHash: await sha(pw) }));
const adminTok = (await login("supervisor" + D, "brahmastra-demo")).r.token, admin = as(adminTok);
liveEnv.DEMO = false;   // from here on, as on the live server

console.log("\n## A short password is refused by the server");
const add = async (first, pass, hashOf = pass) => tryOp(async () => admin("users.save", { first_name: first, last_name: "Test", email: first.toLowerCase() + D, designation: "AR Associate", role: "agent", active: true, passHash: await sha(hashOf), ...(pass === undefined ? {} : { pass }) }));
let r = await add("Shorty", "abc"); ok("adding a person with a 3 character password", !r.ok && /at least 8/.test(r.e), r);
r = await add("Shorty", undefined, "a"); ok("a hash alone, as an old page sends it, is refused with what to do", !r.ok && /Reload it/.test(r.e), r);
r = await add("Shorty", "long enough", "a"); ok("a long password sent with a short one's hash is refused", !r.ok && /did not arrive whole/.test(r.e), r);
r = await add("Shorty", "x".repeat(201)); ok("one of 201 characters is refused", !r.ok && /at most 200/.test(r.e), r);
r = await add("Shorty", 12345678, "12345678"); ok("a number is not taken as a password", !r.ok, r);
ok("nobody was added by any of them", !(await row("shorty" + D)));
r = await add("Asha", "first-pass-1"); ok("a good one is taken", r.ok, r);
const asha = "asha" + D, id = (await row(asha)).id;
for (const [n, p] of [["a", "a"], ["seven", "1234567"]]) { r = await tryOp(async () => admin("users.resetPassword", { id, passHash: await sha(p), pass: p })); ok("reset by the admin to a short one (" + n + ") is refused", !r.ok && /at least 8/.test(r.e), r); }
let t = await login(asha, "first-pass-1"); ok("she signs in with the first one", t.ok, t); const me = as(t.r.token);
const change = async (old, neu, pass = neu) => tryOp(async () => me("auth.changePassword", { oldHash: await sha(old), newHash: await sha(neu), pass }));
r = await change("first-pass-1", "short"); ok("changing to a short one is refused", !r.ok && /at least 8/.test(r.e), r);
r = await change("first-pass-1", "second-pass-2"); ok("changing to a good one works", r.ok, r);
r = await tryOp(async () => pub("auth.signup", { first_name: "New", last_name: "Person", email: "newp" + D, designation: "AR Associate", passHash: await sha("abc"), pass: "abc" })); ok("signing up with a short one is refused", !r.ok, r);
r = await tryOp(async () => pub("auth.completeSetup", { user_id: id, code: "000000", passHash: await sha("abc"), pass: "abc" })); ok("setting one with a code: a short one is refused before the code is looked at", !r.ok && /at least 8/.test(r.e), r);
const W = fs.readFileSync(REPO + "/worker.js", "utf8"), P = fs.readFileSync(REPO + "/app/app.jsx", "utf8");
ok("every place that keeps a new password checks it first (6)", (W.match(/await newPassOk\(env, payload\.pass, payload\.(passHash|newHash)\)/g) || []).length === 6);
const dump = []; for (const x of (await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()).results) dump.push(JSON.stringify((await db.prepare(`SELECT * FROM "${x.name}"`).all()).results));
ok("the typed password is kept nowhere in the database", !/first-pass-1|second-pass-2/.test(dump.join("\n")) && !/first-pass-1|second-pass-2/.test(JSON.stringify(mails)));

console.log("\n## Wrong tries of the current password");
for (let n = 1; n <= 4; n++) { r = await change("wrong-one-" + n, "third-pass-3"); ok("wrong try " + n + " says how many are left", !r.ok && r.e.includes(5 - n + (n === 4 ? " try" : " tries") + " left"), r); }
r = await change("second-pass-2", "third-pass-3"); ok("the right one starts the count again", r.ok && (await row(asha)).failed_logins === 0, r);
for (let n = 1; n <= 5; n++) r = await change("wrong-one-" + n, "fourth-pass-4");
ok("the fifth wrong one locks the account", !r.ok && r.status === 423 && !!(await row(asha)).locked_at, r);
r = await change("third-pass-3", "fourth-pass-4"); ok("the right one does not work while it is locked", !r.ok && r.status === 423, r);
r = await login(asha, "third-pass-3"); ok("nor at sign-in", !r.ok && r.status === 423, r);
const log = (await db.prepare("SELECT action, detail FROM audit_log WHERE user_id = ? AND action IN ('auth.fail','auth.locked')").bind(id).all()).results;
ok("each is in the audit trail, with nothing typed", log.filter((x) => x.action === "auth.fail").length === 8 && log.filter((x) => x.action === "auth.locked").length === 1 && !/wrong-one/.test(JSON.stringify(log)), log);
await db.prepare("UPDATE users SET locked_at = locked_at - 3601000 WHERE id = ?").bind(id).run();
r = await change("third-pass-3", "fourth-pass-4"); ok("an hour later it works again", r.ok && (await login(asha, "fourth-pass-4")).ok, r);
await Promise.all(Array.from({ length: 20 }, (_, n) => change("same-moment-" + n, "fifth-pass-5")));
ok("20 sent at the same moment: five are checked, then it is locked", !!(await row(asha)).locked_at && (await row(asha)).failed_logins === 5, await row(asha).then((x) => x.failed_logins));

console.log("\n## The page");
ok("each place that sets a password sends it", (P.match(/passHash, pass \}/g) || []).length === 2 && /passHash: await sha256Hex\(su\.pw\), pass: su\.pw/.test(P) && /newHash: await sha256Hex\(f\.a\), pass: f\.a/.test(P) && /payload\.pass = pw;/.test(P) && /passHash: await sha256Hex\(pw\), pass: pw/.test(P));
ok("signing in still sends no password, only its hash", !/rpc\("auth\.login[^\n]*pass:/.test(P));
ok("the Microsoft sign-in is kept for the tab", /cache: \{ cacheLocation: "sessionStorage" \}/.test(P) && !/cacheLocation: "localStorage"/.test(P));
{ const store = { "msal.3|u|x|refreshtoken|AAA-1|": "x", "msal.aaa-1.active": "x", "msal.3|u|x|refreshtoken|bbb-2|": "x", "brahmastra:prefs": "x" }; Object.defineProperty(store, "removeItem", { value: (k) => { delete store[k]; } });
  const c = vm.createContext({ localStorage: store, MS_CFG: { clientId: "AAA-1" } }); vm.runInContext(P.match(/const msKeysGone = .*\n/)[0] + P.match(/const msOldGone = .*\n/)[0] + "msOldGone();", c);
  ok("what an older version left goes on opening, other apps' stays", Object.keys(store).join() === "msal.3|u|x|refreshtoken|bbb-2|,brahmastra:prefs" && /\nmsOldGone\(\);\n/.test(P), Object.keys(store)); }
const failed = results.filter((x) => !x).length;
console.log(`\n==== ${results.length - failed} passed, ${failed} failed of ${results.length}`);
process.exit(failed ? 1 : 0);
