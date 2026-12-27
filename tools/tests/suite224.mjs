/* Suite 224 (server 2.240.0 / page 2.278.0; owner, 27 Dec 2026: "delete any task from todo list"): Delete and Undo on a person's own tasks. Made-up people only. */
import { makeRig } from "./rig.mjs";
let n = 0, bad = 0; const ok = (name, c, x) => { n++; if (!c) bad++; console.log((c ? "  PASS " : "  FAIL ") + name + (c || x === undefined ? "" : "  -> " + JSON.stringify(x).slice(0, 600))); };
const rig = await makeRig({}), { as, sha, app } = rig, DB = rig.backend.env.DB, row = (i) => DB.prepare("SELECT * FROM user_todos WHERE id = ?").bind(i).first();
await app.seedDemo(() => {});
const login = async (e) => as((await as(null)("auth.login", { email: e, passHash: await sha("brahmastra-demo") })).token), S = await login("supervisor@purview-healthcare.com"), B = await login("aisha@purview-healthcare.com");
const mine = async (X) => (await X("notify.list")).items.filter((x) => x.id), err = async (f) => { try { await f(); return ""; } catch (e) { return e.message; } }, done = async (X) => (await X("bell.done")).rows.map((r) => r.id);
const a = (await B("bell.add", { text: "Ask about leave" })).id, r = (await B("bell.add", { text: "Weekly count", remind: "tomorrow", repeat: "week" })).id, k = (await B("bell.add", { key: "notice:zz", text: "Kept line" })).id;
await B("bell.set", { id: a, del: true }); ok("deleted: off the list", !(await mine(B)).some((x) => x.id === a) && (await mine(B)).length === 2); ok("and not in Done", !(await done(B)).includes(a));
ok("Put back and Done do not work on a deleted task", !!(await err(() => B("bell.set", { id: a, back: true }))) && !!(await err(() => B("bell.set", { id: a, done: true }))));
ok("deleting it twice says so", /no longer on your list/.test(await err(() => B("bell.set", { id: a, del: true }))));
ok("another person can't bring it back or delete", !!(await err(() => S("bell.set", { id: a, undel: true }))) && !!(await err(() => S("bell.set", { id: r, del: true }))) && (await mine(B)).some((x) => x.id === r));
await B("bell.set", { id: a, undel: true }); ok("Undo: back on the list", (await mine(B)).some((x) => x.id === a && x.cat === "todo"));
const was = (await mine(B)).find((x) => x.id === r); await B("bell.set", { id: r, del: true }); ok("a repeating task: no next one", !(await mine(B)).some((x) => x.text === "Weekly count"));
await B("bell.set", { id: r, undel: true }); const now = (await mine(B)).find((x) => x.id === r); ok("Undo keeps its time and its repeat", now && now.remind_at === was.remind_at && now.repeat === "week", [was, now]);
await B("bell.set", { id: k, del: true }); await B("bell.add", { key: "notice:zz", text: "Kept line" }); ok("kept again after a delete: Undo does not make two", /already/.test(await err(() => B("bell.set", { id: k, undel: true }))) && (await mine(B)).filter((x) => x.text === "Kept line").length === 1);
await B("bell.set", { id: a, done: true }); ok("a finished task can't be undeleted, Put back still works", !!(await err(() => B("bell.set", { id: a, undel: true }))) && (await done(B)).includes(a)); await B("bell.set", { id: a, back: true }); ok("put back", (await mine(B)).some((x) => x.id === a));
await DB.prepare("UPDATE user_todos SET del_at = del_at - 90000000 WHERE id = ?").bind(k).run(); await B("bell.set", { id: r, del: true }); ok("a day later the row is gone for good, the new one stays for Undo", !(await row(k)) && !!(await row(r)));
console.log(`\n==== suite224: ${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
