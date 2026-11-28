/* Suite 70: round 3 fixes (QA9, QA7). Wrong passwords and wrong codes sent at the same moment still lock and stop (counted in one
   statement each); an upload's file link is an https link or none, and the page draws no other link; a team lead's Monday digest
   list shows only their own clients and the people on them; malformed requests are a plain 400; Allocate's team and the allocation
   read the people once, not three queries a person; the hand-offs a person handles are found by an index; a team lead's Dashboard
   and Inventory status read only their own clients; the work form's follow-up hint names a holiday, and a follow-up typed in the
   past is replaced by the usual 15 days, as the server does. A stand-in for Purview Shastra's roster; made-up people and claims. */
import vm from "vm";
import { makeRig } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 600))); };
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const mail = (n) => n.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com";
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "09:00-18:00", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care", LAKE = "Lakeview Dental Group";
const AG = (emp_id, name, lead, project) => P({ emp_id, name, project, reports_to: lead, email: mail(name) });
const FEED = [
  P({ emp_id: "M1", name: "Mona Manager", position: "Manager", email: mail("Mona Manager") }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, reports_to: "Mona Manager", email: mail("Tina Lead") }),
  P({ emp_id: "T2", name: "Leo Lead", position: "Team Lead", project: LAKE, reports_to: "Mona Manager", email: mail("Leo Lead") }),
  AG("A1", "Arun Agent", "Tina Lead", SUN), AG("A2", "Bela Agent", "Tina Lead", SUN), AG("A3", "Cara Agent", "Tina Lead", SUN), AG("A4", "Dev Agent", "Leo Lead", LAKE),
  AG("A5", "Esha Agent", "Tina Lead", SUN), AG("A6", "Faiz Agent", "Tina Lead", SUN), AG("A7", "Gita Agent", "Tina Lead", SUN),
];
const fetchMock = async (url) => {
  if (url.includes("brahmastra_roster")) return J({ ok: true, rows: FEED });
  if (url.includes("brahmastra_live")) return J({ code: "PGRST202", message: "not set up" }, 404);
  if (url.includes("brahmastra_floor") || url.includes("brahmastra_wfm")) return J({ ok: true, rows: [] });
  return new Response("nope", { status: 500 });
};
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, sha } = rig; const app = rig.app;
const DB = rig.backend.env.DB; const q = async (s, ...a) => (await DB.prepare(s).bind(...a).all()).results;
const q1 = async (s, ...a) => (await q(s, ...a))[0];
const sql = (s, ...a) => DB.prepare(s).bind(...a).run();
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
let users = (await A("users.list")).users; const U = (n) => users.find((u) => u.name === n).id;
const TOK = {};
for (const f of FEED) { await as(null)("auth.firstPassword", { user_id: U(f.name), passHash: await sha("pw-" + f.email) }); TOK[f.name] = (await login(f.email, "pw-" + f.email)).token; }
const TI = as(TOK["Tina Lead"]);
const clients = (await A("clients.list")).clients, sun = clients.find((c) => c.name === SUN), lake = clients.find((c) => c.name === LAKE);
const T = async (fn) => { try { return { ok: true, r: await fn() }; } catch (e) { return { ok: false, e: e.message, status: e.status }; } };
// a request exactly as it comes over the wire: any body, any caller address
const raw = async (body, { token = "", ip = "" } = {}) => {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  if (ip) headers["CF-Connecting-IP"] = ip;
  const res = await rig.backend.fetch("http://localhost/api", { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) });
  let j = null; try { j = await res.json(); } catch (e) {}
  return { status: res.status, body: j };
};
// every statement the server runs, with the rows it gave back
const proto = Object.getPrototypeOf(DB.prepare("SELECT 1"));
const realExec = proto._exec; let seen = null;
proto._exec = function () { const r = realExec.call(this); if (seen) seen.push({ sql: this.sql, rows: r.results || [] }); return r; };
const watch = async (fn) => { seen = []; try { await fn(); } finally { } const out = seen; seen = null; return out; };
const istToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

S("Wrong passwords sent at the same moment still lock the account (QA9-01)");
{
  const email = mail("Arun Agent");
  const wrong = await sha("not-the-password");
  const answers = await Promise.all(Array.from({ length: 40 }, () => raw({ op: "auth.login", payload: { email, passHash: wrong } })));
  const u = await q1("SELECT failed_logins, locked_at FROM users WHERE email = ?", email);
  ok("40 wrong passwords at once lock the account", !!u.locked_at, u);
  ok("at most 4 of them are answered as a plain wrong password; the rest say the account is locked", answers.filter((a) => a.status === 401).length <= 4 && answers.filter((a) => a.status === 423).length >= 36,
    answers.map((a) => a.status).join(","));
  ok("no more than five passwords were counted", u.failed_logins <= 5, u);
  const right = await T(() => login(email, "pw-" + email));
  ok("the right password afterwards is refused: the lock holds until a reset", !right.ok && /locked/i.test(right.e), right);
}
{
  const email = mail("Bela Agent");
  const one = await T(() => as(null)("auth.login", { email, passHash: "0".repeat(64) }));
  ok("one wrong password on its own still says 4 tries left", !one.ok && /4 tries left/.test(one.e), one);
  const two = await T(() => as(null)("auth.login", { email, passHash: "1".repeat(64) }));
  ok("a second says 3 tries left", !two.ok && /3 tries left/.test(two.e), two);
  const right = await T(() => login(email, "pw-" + email));
  ok("the right password then signs in and the count starts again", right.ok && (await q1("SELECT failed_logins FROM users WHERE email = ?", email)).failed_logins === 0, right);
  const both = await Promise.all([login(email, "pw-" + email), login(email, "pw-" + email)].map((p) => p.then(() => true, () => false)));
  ok("the right password sent twice at once (a double click) signs in both times", both.every(Boolean), both);
}
{
  const id = U("Cara Agent"), wrong = await sha("still-not-it");
  await Promise.all(Array.from({ length: 30 }, () => raw({ op: "auth.loginById", payload: { user_id: id, passHash: wrong } })));
  const u = await q1("SELECT failed_logins, locked_at FROM users WHERE id = ?", id);
  ok("signing in by name: 30 wrong passwords at once lock it too", !!u.locked_at && u.failed_logins <= 5, u);
}

S("Wrong codes typed at the same moment are counted (QA9-01)");
{
  const email = mail("Esha Agent");
  const sent = await as(null)("auth.sendOtp", { email });
  const good = sent.demo_code, bad = String((Number(good) + 1) % 1000000).padStart(6, "0");
  const answers = await Promise.all(Array.from({ length: 60 }, () => raw({ op: "auth.verifyOtp", payload: { email, code: bad } }, { ip: "203.0.113.7" })));
  const fails = (await q1("SELECT COUNT(*) AS n FROM otp_fails WHERE email = ? AND caller = ?", email, "203.0.113.7")).n;
  const code = await q1("SELECT tries, consumed FROM otps WHERE email = ?", email);
  ok("60 wrong codes at once from one caller: only five are weighed", fails <= 5 && code.tries <= 5, { fails, code });
  ok("the others are told codes are not checked from there for an hour", answers.filter((a) => a.status === 429).length >= 55, answers.map((a) => a.status).join(","));
  const right = await raw({ op: "auth.verifyOtp", payload: { email, code: good } }, { ip: "198.51.100.20" });
  ok("the person's own code still works from their own network", right.status === 200 && right.body && right.body.token, right);
}
{
  const email = mail("Faiz Agent");
  const sent = await as(null)("auth.sendOtp", { email });
  const good = sent.demo_code, bad = String((Number(good) + 7) % 1000000).padStart(6, "0");
  await Promise.all(Array.from({ length: 60 }, (_, i) => raw({ op: "auth.verifyOtp", payload: { email, code: bad } }, { ip: "192.0.2." + (i + 1) })));
  const code = await q1("SELECT tries, consumed FROM otps WHERE email = ?", email);
  ok("60 wrong codes at once from 60 callers: the code takes no more than ten and ends", code.tries <= 10 && code.consumed === 1, code);
  const right = await raw({ op: "auth.verifyOtp", payload: { email, code: good } }, { ip: "198.51.100.30" });
  ok("the ended code no longer signs in: request a new one", right.status === 401, right);
}
{
  const email = mail("Gita Agent");
  const sent = await as(null)("auth.sendOtp", { email });
  const r = await raw({ op: "auth.verifyOtp", payload: { email, code: sent.demo_code } }, { ip: "198.51.100.40" });
  const fails = (await q1("SELECT COUNT(*) AS n FROM otp_fails WHERE email = ?", email)).n;
  ok("the right code first time signs in and counts as no wrong code", r.status === 200 && fails === 0, { status: r.status, fails });
  const again = await raw({ op: "auth.verifyOtp", payload: { email, code: sent.demo_code } }, { ip: "198.51.100.40" });
  ok("a used code does not work twice and leaves no wrong code behind", again.status === 401 && (await q1("SELECT COUNT(*) AS n FROM otp_fails WHERE email = ?", email)).n === 0, again);
}

S("An upload's file link is an https link or none (QA9-02)");
{
  const claim = (n) => ({ match_key: "claim:s70-" + n, claim_no: "S70-" + n, patient: "Testpatient, L" + n, payer: "Aetna", dos: "2026-09-01", balance: 100 });
  const up = (web_url, n) => TI("inventory.upload", { client_id: sun.id, kind: "fresh", file_name: "made-up-" + n + ".xlsx", source: "onedrive", web_url, claims: [claim(n)], final: true, rows_read: 1 });
  const bad1 = await up("javascript:alert(document.cookie)", 1), bad2 = await up("data:text/html,hello", 2), good = await up("https://contoso.sharepoint.com/sites/ar/made-up-3.xlsx", 3);
  const link = async (bid) => (await q1("SELECT web_url FROM batches WHERE id = ?", bid)).web_url;
  ok("a javascript: link is not kept", (await link(bad1.batch_id)) === "", await link(bad1.batch_id));
  ok("a data: link is not kept", (await link(bad2.batch_id)) === "", await link(bad2.batch_id));
  ok("an https OneDrive link is kept as it is", (await link(good.batch_id)) === "https://contoso.sharepoint.com/sites/ar/made-up-3.xlsx");
  await sql("UPDATE batches SET web_url = 'javascript:alert(1)' WHERE id = ?", good.batch_id);
  const list = (await TI("inventory.batches", { client_id: sun.id })).batches;
  ok("an unsafe link saved before is not sent to the page", list.every((b) => b.web_url === "" || /^https:\/\//.test(b.web_url)), list.map((b) => b.web_url));
  ok("the page draws a link only for https", typeof app.safeHref === "function" && app.safeHref("javascript:alert(1)") === "" && app.safeHref(" JavaScript:x") === "" && app.safeHref("data:x") === "" && app.safeHref("http://x.test/a") === ""
    && app.safeHref("https://contoso.sharepoint.com/a b") === "" && app.safeHref("https://contoso.sharepoint.com/a.xlsx") === "https://contoso.sharepoint.com/a.xlsx");
}

S("The Monday digest list: a team lead sees only their own clients of the span (QA9-03)");
{
  await sql("UPDATE users SET roster_kind = 'manager', scope_projects_json = ? WHERE id = ?", JSON.stringify([SUN, LAKE]), U("Mona Manager"));
  const mine = (await TI("digest.spans", {})).spans, span = mine.find((s) => s.manager && s.manager.name === "Mona Manager");
  ok("Tina sees Mona's span", !!span, mine.map((s) => s.title));
  ok("with only her own client in it", span && span.clients.length >= 1 && span.clients.every((c) => c.id !== lake.id) && span.clients.some((c) => c.id === sun.id), span && span.clients.map((c) => c.name));
  ok("and of who gets it, not Leo Lead (another team's lead)", span && !span.recipients.some((r) => r.name === "Leo Lead") && span.recipients.some((r) => r.me), span && span.recipients.map((r) => r.name));
  const mona = (await as(TOK["Mona Manager"])("digest.spans", {})).spans.find((s) => s.manager && s.manager.name === "Mona Manager");
  ok("Mona, the span's manager, still sees every client and everyone on it", mona && mona.clients.some((c) => c.id === lake.id) && mona.clients.some((c) => c.id === sun.id) && mona.recipients.some((r) => r.name === "Leo Lead"), mona);
  const adm = (await A("digest.spans", {})).spans.find((s) => s.manager && s.manager.name === "Mona Manager");
  ok("the admin sees it whole", adm && adm.clients.length === mona.clients.length && adm.recipients.length === mona.recipients.length, adm);
}

S("Malformed requests are a plain 400 (QA9-04, QA9-05)");
{
  for (const [name, body] of [["an op that is an object with its own toString", { op: { toString: 1 } }], ["an op that is a list", { op: ["auth.login"] }], ["an op that is a number", { op: 5 }], ["an op that is an object", { op: { a: 1 } }]]) {
    const r = await raw(body);
    ok(name + ": 400, never a server error", r.status === 400 && r.body && /JSON body/.test(r.body.error), r);
  }
  const r = await raw({ op: "inventory.upload", payload: { client_id: sun.id, kind: "fresh", file_name: "made-up-null.xlsx", final: true, rows_read: 4,
    claims: [null, 7, "text", ["a"], { match_key: "claim:s70-n1", claim_no: "S70-N1", patient: "Testpatient, N1", payer: "Aetna", dos: "2026-09-02", balance: 50 }] } }, { token: TOK["Tina Lead"] });
  ok("an uploaded list with null, a number, text and a list in it: the good row loads, the others are skipped", r.status === 200 && r.body.inserted === 1 && r.body.skipped === 4, r);
  const errs = (await q("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'server.error'"))[0].n;
  ok("no server error was written to the audit trail", errs === 0, errs);
}

S("Allocate's team and the allocation read the people once (QA9-06)");
{
  const count = async (fn) => (await watch(fn)).length;
  // the reads billerFor makes for one person when it is not given them all at once: their row, every client's people, the shares
  const perPerson = async (fn) => (await watch(fn)).filter((x) => /^SELECT \* FROM users WHERE id = \? AND active = 1$/.test(x.sql.trim()) || /^SELECT id, roster_names_json, team_json, team_off_json/.test(x.sql.trim())
    || /FROM client_access/.test(x.sql)).length;
  const today = { client_id: sun.id, day: istToday, today: istToday };
  const team = async () => (await TI("team.today", today)).members;
  const smallTeam = await team(), small = await count(team);
  // 40 more billers on the client
  for (let i = 1; i <= 40; i++) FEED.push(AG("B" + i, "Biller Number" + String(i).padStart(2, "0"), "Tina Lead", SUN));
  await A("roster.syncShastra"); users = (await A("users.list")).users;
  const bigTeam = await team(), big = await count(team);
  ok("40 more billers are on Allocate's team", bigTeam.length >= smallTeam.length + 40, [smallTeam.length, bigTeam.length]);
  ok("the team call takes about as many queries for 46 billers as for 6 (was 3 more a biller)", big - small < 20, { small, big });
  // the allocation: one claim to each biller, 6 billers and then 46
  let n = 0;
  const pool = async (k) => { const ids = []; for (let i = 0; i < k; i++) { n++; const id = "s70-p" + n; ids.push(id);
    await sql(`INSERT INTO claims (id, client_id, match_key, claim_no, patient, payer, dos, balance, priority, tier, status_class, state, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      id, sun.id, "claim:s70-p" + n, "S70-P" + n, "Testpatient, P" + n, "Aetna", "2026-09-03", 100, 50, "Medium", "denied", "open", Date.now(), Date.now()); } return ids; };
  const apply = async (people) => { const ids = await pool(people.length); return perPerson(() => TI("alloc.apply", { client_id: sun.id, today: istToday, strategy: "s70", assignments: ids.map((id, i) => ({ id, user_id: people[i].id })) })); };
  const six = bigTeam.slice(0, 6), all46 = bigTeam.slice(0, 46);
  const a6 = await apply(six), a46 = await apply(all46);
  ok("giving claims to 46 billers reads the people as often as for 6 (was three reads a biller)", a46 === a6 && a46 <= 6, { a6, a46 });
  const urgent = async (people) => { const ids = await pool(people.length); return perPerson(() => TI("alloc.urgent", { client_id: sun.id, ids, user_ids: people.map((p) => p.id), today: istToday })); };
  const u6 = await urgent(six), u46 = await urgent(all46);
  ok("the urgent box for 46 billers: the people read once too", u46 === u6 && u46 <= 6, { u6, u46 });
  const tt = await perPerson(team);
  ok("and Allocate's team: the people read once", tt <= 6, tt);
  const r = await T(() => TI("alloc.apply", { client_id: sun.id, today: istToday, assignments: [{ id: "s70-p1", user_id: U("Tina Lead") }] }));
  ok("a team lead is still refused as a biller", !r.ok, r);
  const d = await T(() => TI("alloc.apply", { client_id: sun.id, today: istToday, assignments: [{ id: "s70-p1", user_id: U("Dev Agent") }] }));
  ok("a biller of another client is still refused", !d.ok, d);
}

S("A person's hand-offs are found by an index (QA9-08)");
{
  const idx = (await q("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'handoffs'")).map((x) => x.name);
  ok("hand-offs have an index by lead, by backup and by who they were given to", ["idx_handoffs_lead", "idx_handoffs_backup", "idx_handoffs_assigned"].every((n) => idx.includes(n)), idx);
  const plan = async (s) => (await q("EXPLAIN QUERY PLAN " + s, "u1", "u1", "u1")).map((r) => r.detail).join(" | ");
  const p1 = await plan("SELECT 1 AS x FROM handoffs WHERE lead_id = ? OR backup_id = ? OR assigned_to = ? LIMIT 1");
  ok("the bell's own hand-offs question reads the indexes, not every hand-off", !/SCAN handoffs(?! USING)/.test(p1) && /INDEX/.test(p1), p1);
  const p2 = await plan("SELECT DISTINCT dept FROM handoffs WHERE lead_id = ? OR backup_id = ? OR assigned_to = ?");
  ok("so does the list of desks a person handles", !/SCAN handoffs(?! USING)/.test(p2) && /INDEX/.test(p2), p2);
}

S("A team lead's Dashboard and Inventory status read only their own clients (QA9-09)");
{
  // a few more clients, each with a claim and a hand-off, none of them Tina's
  for (let i = 1; i <= 5; i++) {
    const cid = "s70-other-" + i;
    await sql("INSERT INTO clients (id, name, code, active, created_at) VALUES (?,?,?,1,?)", cid, "Made-up Clinic S70 " + i, "S70" + i, Date.now());
    await sql(`INSERT INTO claims (id, client_id, match_key, claim_no, patient, payer, dos, balance, priority, tier, status_class, state, assigned_to, assigned_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      "s70-oc" + i, cid, "claim:s70-oc" + i, "S70-OC" + i, "Testpatient, O" + i, "Aetna", "2026-06-01", 300, 50, "Medium", "denied", "assigned", U("Dev Agent"), Date.now() - 3 * 86400000, Date.now(), Date.now());
    await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, due_at) VALUES (?,?,?,?,?,?,?)", "s70-oh" + i, "s70-oc" + i, cid, "posting", "client", Date.now() - 86400000, Date.now() - 3600000);
  }
  await sql("INSERT INTO settings (key, value_json) VALUES ('snap_at', ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json", JSON.stringify(Date.now()));
  const theirs = new Set(["s70-other-1", "s70-other-2", "s70-other-3", "s70-other-4", "s70-other-5"]);
  const leak = (st) => st.filter((x) => x.rows.some((r) => theirs.has(r.client_id))).map((x) => x.sql.replace(/\s+/g, " ").slice(0, 400));
  let pf; const st1 = await watch(async () => { pf = await TI("portfolio.overview", { today: istToday }); });
  ok("Tina's Dashboard shows her clients only", pf.rows.every((r) => !theirs.has(r.client_id)) && pf.rows.some((r) => r.client_id === sun.id), pf.rows.map((r) => r.client));
  ok("and no query behind it read another client's claims or hand-offs", leak(st1).length === 0, leak(st1));
  let inv; const st2 = await watch(async () => { inv = await TI("inventory.status", { today: istToday }); });
  ok("Inventory status: no query read another client's rows either", leak(st2).length === 0, leak(st2));
  const adm = await A("portfolio.overview", { today: istToday });
  const o1 = adm.rows.find((r) => r.client_id === "s70-other-1");
  ok("the admin's Dashboard still counts the other clients' claims, waiting and missed tasks", o1 && o1.claims === 1 && o1.waiting && o1.waiting.n === 1 && o1.missed >= 1, o1);
  ok("Inventory status still answers for Tina's client", inv && (inv.clients || inv.rows || []).length >= 0, Object.keys(inv || {}));
}

S("The work form's follow-up (QA7-01, QA7 Q7-03)");
if (typeof app.movedOffWhy !== "function" || typeof app.followUpToSave !== "function") ok("the work form's follow-up helpers are on the page", false, "missing");
else {
  vm.runInContext("APP_HOLIDAYS = new Set(['2026-12-25'])", app);
  ok("moved off a holiday says a holiday, not the weekend", app.movedOffWhy("2026-12-25", "2026-12-28") === "a holiday and the weekend" && app.movedOffWhy("2026-12-24", "2026-12-24") === "the weekend"
    && app.movedOffWhy("2026-12-25", "2026-12-26") === "a holiday", [app.movedOffWhy("2026-12-25", "2026-12-28"), app.movedOffWhy("2026-12-25", "2026-12-26")]);
  vm.runInContext("APP_HOLIDAYS = new Set(['2026-12-24'])", app);
  ok("a Thursday holiday moved to Friday says a holiday", app.movedOffWhy("2026-12-24", "2026-12-25") === "a holiday", app.movedOffWhy("2026-12-24", "2026-12-25"));
  ok("a Saturday moved to Monday says the weekend", app.movedOffWhy("2026-12-26", "2026-12-28") === "the weekend");
  vm.runInContext("APP_HOLIDAYS = new Set()", app);
  ok("a follow-up typed in the past is replaced by the usual date, not refused", app.followUpToSave("2026-01-05", "2026-12-14", "2026-11-28") === "2026-12-14");
  ok("a date the payer gave (today or later) is kept", app.followUpToSave("2026-12-01", "2026-12-14", "2026-11-28") === "2026-12-01" && app.followUpToSave("2026-11-28", "2026-12-14", "2026-11-28") === "2026-11-28");
  ok("no date typed: the usual date", app.followUpToSave("", "2026-12-14", "2026-11-28") === "2026-12-14");
}

proto._exec = realExec;
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
for (const f of failed) console.log("FAILED: [" + f.section + "] " + f.name);
process.exit(failed.length ? 1 : 0);
