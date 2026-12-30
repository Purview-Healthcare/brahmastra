/* Suite 281 (owner, 30 Dec 2026: "whatever gaps you will find fiix all of them"; 2.296.0 / page 2.346.0): unsaved typing is locked in the browser, prints and the files of
   Third Eye and Drishti are in the Audit trail, the admin hears of unusual use, the test's made-up people are not on the sign-in page. Made-up people only. */
import fs from "fs";
import { makeRig, REPO } from "./rig.mjs";
process.setMaxListeners(50);
const results = []; const ok = (name, cond, info) => { results.push(!!cond); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 400))); };
const R = await makeRig({ clockAt: Date.UTC(2026, 10, 10, 4, 10) }), { sha, as, tryOp, liveEnv, backend, worker } = R, D = "@purview-healthcare.com", pub = as(null), db = backend.env.DB;
const all = async (q, ...a) => (await db.prepare(q).bind(...a).all()).results, run = (q, ...a) => db.prepare(q).bind(...a).run();
const admin = as((await pub("auth.login", { email: "supervisor" + D, passHash: await sha("brahmastra-demo") })).token);
liveEnv.DEMO = false; const now = Date.now();
const person = async (id, name, source = "manual") => { await run("INSERT INTO users (id, email, name, role, active, created_at, source, department) VALUES (?,?,?,'user',1,?,?,'AR')", id, id + D, name, now, source); const t = "tok-" + id + "x".repeat(40); await run("INSERT INTO sessions (token, user_id, created_at, expires_at, via) VALUES (?,?,?,?,'password')", t, id, now, now + 9e9); return as(t); };
const una = await person("una", "Una Biller"), uma = await person("uma", "Uma Biller"); await person("wft-u-bi", "Una Testperson", "test");

console.log("\n## The key of the typing");
const k1 = (await una("auth.typingKey")).key, k2 = (await una("auth.typingKey")).key, k3 = (await uma("auth.typingKey")).key;
ok("each person has their own, the same every time", /^[0-9a-f]{64}$/.test(k1) && k1 === k2 && k1 !== k3);
let r = await tryOp(() => pub("auth.typingKey")); ok("nobody gets one signed out", !r.ok && r.status === 401, r);
const secret = (await all("SELECT value_json FROM settings WHERE key = 'typing_secret'"))[0].value_json;
ok("what it is made from is shown to nobody, the admin too", !JSON.stringify(await admin("settings.get")).includes(JSON.parse(secret)));
await tryOp(() => admin("settings.save", { settings: { typing_secret: "x" } })); ok("and nobody can change it", (await una("auth.typingKey")).key === k1);

console.log("\n## The Audit trail");
await una("export.log", { name: "Claims · Brahmastra", print: true }); await una("export.log", { name: "Drishti: score.xlsx" }); await una("export.log", { name: "Claims.csv", rows: 12 });
const log = (await all("SELECT action, detail FROM audit_log WHERE user_id = 'una' AND action LIKE 'export.%' ORDER BY rowid")).map((x) => x.action + "|" + x.detail);
ok("a print, a file from Drishti with no row count, a CSV with one", JSON.stringify(log) === JSON.stringify(["export.print|Claims · Brahmastra", "export.page|Drishti: score.xlsx", "export.page|Claims.csv · 12 rows"]), log);

console.log("\n## Unusual use");
const hourly = async () => { const wait = []; await worker.default.scheduled({ cron: "7 * * * *", scheduledTime: Date.now() }, backend.env, { waitUntil: (p) => wait.push(p) }); await Promise.all(wait); };
const told = () => all("SELECT user_id, text FROM user_notices WHERE kind = 'security'");
const opens = async (id, n) => { for (let i = 0; i < n; i++) await run("INSERT INTO audit_log (id, at, user_id, user_name, action, detail) VALUES (?,?,?,?,'claim.view',?)", id + i + Math.random(), Date.now() - 60000, id, id, "c" + i); };
await opens("uma", 200); await opens("wft-u-bi", 300); await hourly(); ok("a busy hour is not unusual, and the test's people are not counted", !(await told()).length, await told());
await opens("uma", 60); await hourly(); let t = await told(); ok("the admin is told who, and how much", t.length === 1 && /Uma Biller opened 260 claims and claim files/.test(t[0].text), t);
await hourly(); ok("not again the next hour", (await told()).length === 1);

console.log("\n## The sign-in page");
const names = (await pub("auth.lookup", { q: "una" })).matches.map((m) => m.name); ok("the test's made-up people are not on it", names.includes("Una Biller") && !names.includes("Una Testperson"), names);
r = await tryOp(async () => pub("auth.loginById", { user_id: "wft-u-bi", passHash: await sha("x") })); ok("and cannot be signed in to", !r.ok && r.status === 401, r);

console.log("\n## The page");
const P = fs.readFileSync(REPO + "/app/app.jsx", "utf8");
ok("typing goes into the browser only locked", (P.match(/localStorage\.setItem\(k, JSON\.stringify\(\{ at: x\.at, c: b64of\(all\) \}\)\)/g) || []).length === 1 && !/setItem\(TYPE_KEY/.test(P));
const bad = results.filter((x) => !x).length; console.log(`\n${results.length - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
