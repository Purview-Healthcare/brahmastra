/* Suite 92 (2.133.3 / page 2.148.2): an AR backup who is a biller has the team lead's view (owner, 10 Dec 2026). A biller set on
   a client as the AR accountable person or an AR backup gets the team lead's menus and powers while signed in, and keeps My day
   and My work; the users table (and so allocation) still says biller. Taken off, they are a biller again.
   Made-up people and clients only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 600))); };
const rig = await makeRig({});
const { as, tryOp, sha, app } = rig;
const DB = rig.backend.env.DB, sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
const users = (await A("users.list")).users;
const billers = users.filter((u) => u.active && u.role === "user");
const [b1, b2] = billers;
const signIn = async (u) => { try { return as((await login(u.email, "brahmastra-demo")).token); } catch (e) { await sql("UPDATE users SET must_change = 0 WHERE id = ?", u.id); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); return as((await login(u.email, "pw-" + u.email)).token); } };
const [cl, cl2] = (await A("clients.list")).clients.filter((c) => c.active);

S("A biller set as AR backup has the team lead's view");
{
  let B1 = await signIn(b1);
  let me = (await B1("auth.me")).user;
  ok("before: a biller (no team lead menus)", me.role === "user" && !me.acting_lead, [me.role, me.acting_lead]);
  let r = await tryOp(() => B1("attention.count", {}));
  ok("before: Needs attention is refused", !r.ok, r);
  await sql("UPDATE clients SET ar_mode = 'person', ar_backup = ? WHERE id = ?", b1.id, cl.id);
  me = (await B1("auth.me")).user;
  ok("as AR backup: the team lead's view, marked as acting, with the client", me.role === "supervisor" && me.acting_lead === true && me.lead_clients.includes(cl.id), [me.role, me.lead_clients]);
  r = await tryOp(() => B1("attention.count", { client_id: cl.id }));
  ok("Needs attention opens for them", r.ok, r);
  r = await tryOp(() => B1("claims.list", { client_id: cl.id, page_size: 5 }));
  ok("the AR inventory (Claims) opens for them", r.ok && Array.isArray(r.r.rows), r);
  const db = (await rows("SELECT role FROM users WHERE id = ?", b1.id))[0];
  ok("the users table still says biller (allocation still gives them claims)", db.role === "user", db);
  r = await tryOp(() => B1("queue.list", {}));
  ok("their own My day list still works", r.ok, r);
  await sql("UPDATE clients SET ar_backup = NULL, ar_backup2 = ? WHERE id = ?", b1.id, cl.id);
  ok("AR backup 2 counts too", (await B1("auth.me")).user.acting_lead === true);
  await sql("UPDATE clients SET ar_backup2 = NULL, ar_lead = ? WHERE id = ?", b1.id, cl.id);
  ok("the AR accountable person counts too", (await B1("auth.me")).user.acting_lead === true);
  await sql("UPDATE clients SET ar_mode = 'pool' WHERE id = ?", cl.id);
  ok("only when AR is set to a person on the client", (await B1("auth.me")).user.role === "user");
  await sql("UPDATE clients SET ar_mode = 'person', ar_lead = NULL WHERE id = ?", cl.id);
  me = (await B1("auth.me")).user;
  ok("taken off: a biller again", me.role === "user" && !me.acting_lead, me.role);
  const B2 = await signIn(b2);
  ok("another biller stays a biller", (await B2("auth.me")).user.role === "user");
}

S("Only the clients they are AR backup on (owner, 10 Dec 2026)");
{
  // Bea is AR backup on the first client and only a biller (shared to edit) on the second
  await sql("UPDATE clients SET ar_mode = 'person', ar_backup = ? WHERE id = ?", b1.id, cl.id);
  await sql("UPDATE clients SET ar_lead = NULL, ar_backup = NULL, ar_backup2 = NULL WHERE id = ?", cl2.id);
  await sql("INSERT INTO client_access (id, client_id, user_id, level, granted_by, granted_by_name, at) VALUES (?,?,?,?,?,?,?)", "acc-test-1", cl2.id, b1.id, "edit", null, "Test", Date.now());
  const B1 = await signIn(b1);
  const me = (await B1("auth.me")).user;
  ok("the team lead view names only the backup client", me.acting_lead && JSON.stringify(me.lead_clients) === JSON.stringify([cl.id]), me.lead_clients);
  const all = await B1("claims.list", { page_size: 500 });
  ok("Claims (the team lead's inventory) lists only the backup client's claims", all.rows.length > 0 && all.rows.every((r) => r.client_id === cl.id), [...new Set(all.rows.map((r) => r.client_id))]);
  let r = await tryOp(() => B1("claims.list", { client_id: cl2.id, page_size: 5 }));
  ok("the other client's inventory is refused", !r.ok, r);
  r = await tryOp(() => B1("attention.count", { client_id: cl2.id }));
  ok("the other client's Needs attention is refused", !r.ok, r);
  r = await tryOp(() => B1("attention.count", { client_id: cl.id }));
  ok("the backup client's Needs attention opens", r.ok, r);
  const cls = (await B1("clients.list")).clients.map((c) => c.id);
  ok("their biller work still sees both clients (My clients)", cls.includes(cl.id) && cls.includes(cl2.id), cls.length);
  r = await tryOp(() => B1("queue.list", {}));
  ok("My day still works", r.ok, r);
  const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
  ok("the server narrows the team lead's calls to the backup clients, anything else runs as a biller", /if \(SUPERVISOR_OPS\.test\(op\) \|\| op === "auth\.me" \|\| \(cid && lead\.has\(cid\)\)\) user\.scope = \(user\.scope \|\| user\.lead_clients\)\.filter/.test(W) && /else \{ user\.role = "user"; user\.acting_lead = false; \}/.test(W));
}

S("The page");
{
  const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8"), readme = readmeAll();
  ok("the menu: My day and My work first under Work, then the team lead's pages", /const work = \[\.\.\.\(me\.acting_lead \? USER_NAV : \[\]\), \["attention", "Needs attention"\]/.test(src));
  ok("their label says AR backup (team lead view)", /me\.acting_lead \? "Biller · AR backup \(team lead view\)"/.test(src));
  ok("the server: AR lead / backup / backup 2 on an active client with AR set to a person", /ar_mode = 'person' AND \(ar_lead = \? OR ar_backup = \? OR ar_backup2 = \?\)/.test(W) && /return actingLead\(env, publicUser\(/.test(W));
  ok("docs", /AR backup[^\n]*team lead's view/.test(readme));
  ok("versions", (/const VERSION = "2\.[2-9]\d\d\.\d+"/.test(W) || /const VERSION = "2\.1(?:3[3-9]|[4-9]\d)\.\d+"/.test(W)));
}

const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
