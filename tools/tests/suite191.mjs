/* Suite 191 (owner, 21 Dec 2026): cards above the Claims list, count and $ amount: Total inventory (fresh / worked), Assigned today,
   Worked today, Unassigned, Follow-up due, Overdue. Owner: "overdue means assigned but users done complete" = given to a biller
   before today and still on their list. The cards follow the list's filters, and each card's number is the list's total when
   that card is picked (claims.list card). Made-up data only (the demo seed). */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 900))); };
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
const T0 = Date.UTC(2026, 11, 21, 6, 0);   // Mon 21 Dec 2026, 11:30 India time
const rig = await makeRig({ clockAt: T0 });
const { as, tryOp, sha, app } = rig;
const DB = rig.backend.env.DB, sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
const today = "2026-12-21", dayStart = Date.parse(today + "T00:00:00+05:30");
const users = (await rows("SELECT id FROM users WHERE active = 1 AND role = 'user' ORDER BY email LIMIT 2")).map((u) => u.id);
const cls = await rows("SELECT id FROM claims ORDER BY id");
ok("demo has claims and two billers", cls.length >= 30 && users.length === 2, { n: cls.length, users: users.length });
// a known mix: 4 assigned today (one worked today), 3 assigned yesterday still on the list (overdue), 1 assigned yesterday and
// worked (not overdue), 5 unassigned open, 2 follow-up due
await sql("UPDATE claims SET state = 'closed', assigned_to = NULL, assigned_at = NULL, last_worked_on = '', follow_up_on = '', inventory_kind = 'fresh'");
await sql("DELETE FROM handoffs");
const ids = cls.map((c) => c.id), set = (i, q, ...a) => sql(`UPDATE claims SET ${q} WHERE id = ?`, ...a, ids[i]);
for (const i of [0, 1, 2, 3]) await set(i, "state = 'assigned', assigned_to = ?, assigned_at = ?, balance = 100", users[i % 2], dayStart + 3600000);
await set(3, "state = 'completed', last_worked_on = ?, follow_up_on = '2027-01-05', inventory_kind = 'worked'", today);
for (const i of [4, 5, 6]) await set(i, "state = 'in_progress', assigned_to = ?, assigned_at = ?, balance = 50", users[0], dayStart - 3600000);
await set(7, "state = 'completed', assigned_to = ?, assigned_at = ?, last_worked_on = '2026-12-20', follow_up_on = '2027-01-04', balance = 10", users[1], dayStart - 7200000);
for (const i of [8, 9, 10, 11, 12]) await set(i, "state = 'open', balance = 20");
for (const i of [13, 14]) await set(i, "state = 'completed', assigned_to = ?, assigned_at = ?, last_worked_on = '2026-11-20', follow_up_on = '2026-12-05', balance = 30, inventory_kind = 'worked'", users[1], dayStart - 40 * 86400000);
await sql("UPDATE claims SET balance = 5 WHERE state = 'closed'");

S("1. claims.summary counts each card");
const d = await A("claims.summary", {});
const tot = await A("claims.list", { page_size: 10 });
ok("total = the list's own total, count and $", d.total.n === tot.total && Math.abs(d.total.amt - tot.amount) < 0.01, { d: d.total, n: tot.total, amt: tot.amount });
ok("fresh + worked", d.worked.n === 3 && d.fresh.n === tot.total - 3, { f: d.fresh, w: d.worked });
ok("assigned today: 4 claims, $400, 2 billers", d.assigned_today.n === 4 && d.assigned_today.amt === 400 && d.billers === 2, d);
ok("worked today: 1, and 1 of today's assigned", d.worked_today.n === 1 && d.assigned_worked === 1, d);
ok("unassigned: 5 open, $100", d.unassigned.n === 5 && d.unassigned.amt === 100, d.unassigned);
ok("follow-up due: 2, $60", d.follow_up.n === 2 && d.follow_up.amt === 60, d.follow_up);
ok("overdue = assigned before today, not completed: 3, $150 (the worked one and today's are not)", d.not_done.n === 3 && d.not_done.amt === 150, d.not_done);

S("2. A card picked: the list shows exactly those claims");
for (const k of ["assigned_today", "worked_today", "unassigned", "follow_up", "not_done"]) {
  const l = await A("claims.list", { card: k, page_size: 100 });
  ok(k + ": list total = card", l.total === d[k].n && Math.abs(l.amount - d[k].amt) < 0.01, { l: l.total, card: d[k] });
}
const od = await A("claims.list", { card: "not_done", page_size: 100 });
ok("overdue list is the 3 claims given yesterday", od.rows.map((r) => r.id).sort().join() === [ids[4], ids[5], ids[6]].sort().join());
const bad = await tryOp(() => A("claims.list", { card: "constructor" }));
ok("an unknown card is refused", !bad.ok);

S("3. The cards follow the filters");
const one = await A("claims.summary", { assigned_to: users[0] });
ok("one biller: assigned today 2, overdue 3", one.assigned_today.n === 2 && one.not_done.n === 3 && one.billers === 1, one);
const s2 = await A("claims.summary", { min_balance: 40 });
ok("min $40: unassigned 0, overdue 3, follow-up 0", s2.unassigned.n === 0 && s2.not_done.n === 3 && s2.follow_up.n === 0, s2);
const s3 = await A("claims.summary", { card: "unassigned" });
ok("a card sent to the summary is ignored (cards stay put)", s3.total.n === d.total.n);

S("4. A claim with a desk is not overdue");
await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, due_at) SELECT 'h1', id, client_id, 'posting', 'pending', ?, ? FROM claims WHERE id = ?", T0, T0 + 86400000, ids[4]).catch((e) => console.log("  (handoff insert: " + e.message + ")"));
const d4 = await A("claims.summary", {});
const ho = await rows("SELECT COUNT(*) AS n FROM handoffs WHERE id = 'h1'");
ok("overdue 2 once one is at a desk", ho[0].n === 1 && d4.not_done.n === 2, d4.not_done);

S("5. Who can read it");
const B = as((await login("aisha@purview-healthcare.com", "brahmastra-demo")).token);
const bb = await tryOp(() => B("claims.summary", {}));
ok("a biller with no clients of their own cannot", !bb.ok);
ok("desk people read it like claims.list", /DESK_READ_OPS = \/\^claims\\\.\(list\|stats\|summary\)\$\//.test(W));

S("6. The page");
const fn = (name) => { const i = src.indexOf("function " + name + "("); const j = src.indexOf("\nfunction ", i + 10); return i < 0 ? "" : src.slice(i, j); };
ok("six cards, in the owner's order", /CLAIM_CARDS = \[\s*\{ k: "", d: "total", l: "Total inventory"[\s\S]*"Assigned today"[\s\S]*"Worked today"[\s\S]*"Unassigned"[\s\S]*"Follow-up due"[\s\S]*l: "Overdue"/.test(src));
ok("overdue line says assigned, not completed", /assigned, not completed yet/.test(src));
ok("the Claims page shows them above the filters and reads claims.summary without the card", /<ClaimCards d=\{sumQ\.data\}/.test(fn("ClaimsView")) && /delete o\.card/.test(fn("ClaimsView")) && /useRpc\("claims\.summary"/.test(fn("ClaimsView")));
ok("page version 2.212.0 or later", /const APP_VERSION = "2\.(21[2-9]|2[2-9]\d|[3-9]\d\d)\.\d+"/.test(src));
const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
ok("the rules say it", /Claims page cards/.test(rules));

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
process.exit(0);
