/* Suite 196 (owner, 22 Dec 2026, 2.208.0 / page 2.225.0: "for Mounika in the Done section showing only 7 claims. But she completed
   more"): a desk's finished work stays counted when its client is started fresh (the hand-offs go with the old claims). Done card,
   Completed and Assistance lists, Download CSV, Team compare, dashboard and Team status. Made-up claims only. */
import { makeRig } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 700))); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({});
const { as, sha } = rig;
const DB = rig.backend.env.DB;
const x = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await rig.app.seedDemo(() => {});
const A = as((await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
const clients = (await A("clients.list")).clients, sun = clients.find((c) => /Sunrise/.test(c.name)), other = clients.find((c) => c.id !== sun.id);
const tpl = (await rows("SELECT * FROM users WHERE role = 'user' LIMIT 1"))[0];
const mk = async (id, name, emp) => {
  const u = { ...tpl, id, name, emp_id: emp, email: id + "@example.com", department: "Posting", designation: "Biller", must_change: 0, active: 1 };
  const k = Object.keys(u); await x(`INSERT INTO users (${k.join(",")}) VALUES (${k.map(() => "?").join(",")})`, ...k.map((c) => u[c]));
};
await mk("u-mo", "Test Mouni", "TST306"); await mk("u-sa", "Test Sandy", "TST307");
await x("DELETE FROM handoffs"); await x("DELETE FROM prod_rows");
const HDR = (await A("handoffs.export", { dept: "posting", view: "done", scope: "posting" })).header;
const now = Date.now(), H = 3600000;
const claims = async (cid, n) => rows("SELECT * FROM claims WHERE client_id = ? AND claim_no <> '' ORDER BY claim_no LIMIT " + n, cid);
const hand = async (id, c, who, step, at, due) => {
  await x("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, saag_action, due_at, assigned_to, done_at, done_by, done_by_name) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
    id, c.id, c.client_id, "posting", step, at - 5 * H, "Test Biller", "Need to Post", due, who.id, at, who.id, who.name);
  await prod(id, c, who, step, at);
};
const prod = async (id, c, who, step, at) => {
  const row = HDR.slice(0, 31).map((h) => ({ Patient: c.patient, Invoice: c.claim_no, Insurance: c.payer, Balance: c.balance, EMPID: who.emp, "Posted by": who.name })[h] ?? "");
  await x("INSERT INTO prod_rows (id, client_id, scope, month, at, source, claim_no, by_name, row_json) VALUES (?,?,?,?,?,?,?,?,?)",
    "desk:" + id + ":" + step + ":" + at, c.client_id, "posting", new Date(at + 5.5 * H).toISOString().slice(0, 7), at, "brahmastra", c.claim_no, who.name, JSON.stringify(row));
};
const mo = { id: "u-mo", name: "Test Mouni", emp: "TST306" }, sa = { id: "u-sa", name: "Test Sandy", emp: "TST307" };
const sc = await claims(sun.id, 6), oc = await claims(other.id, 2);
await hand("ho-1", sc[0], mo, "complete", now - 30 * H, now);
await hand("ho-2", sc[1], mo, "complete", now - 28 * H, now);
await hand("ho-3", sc[2], mo, "back", now - 26 * H, now);
await prod("ho-3", sc[2], mo, "client", now - 40 * H);          // an earlier step of the same hand-off: counted once
await hand("ho-4", sc[3], sa, "complete", now - 25 * H, now);
await hand("ho-5", sc[4], sa, "complete", now - 45 * 24 * H, now);   // over 30 days ago
await prod("ho-6", sc[5], sa, "client", now - 20 * H);           // never finished: not done
await hand("ho-7", oc[0], mo, "complete", now - 24 * H, now);                // within TAT
await hand("ho-8", oc[1], mo, "complete", now - 23 * H, now - 24 * H);       // after TAT
await x("UPDATE clients SET posting_mode = 'person', posting_lead = NULL, posting_backup = NULL, posting_backup2 = NULL");
await A("users.setPassword", { id: "u-mo", passHash: await sha("brahmastra-demo") }).catch(() => {});
const M = as((await as(null)("auth.login", { email: "u-mo@example.com", passHash: await sha("brahmastra-demo") })).token);
const L = (who, view, extra = {}) => who("handoffs.list", { dept: "posting", view, ...extra });

S("Before");
const b = await L(M, "done"), ba = await L(A, "done");
ok("her Done: 5, all hers (Sandy's not among them)", b.stats.done_n === 5 && b.stats.tat_n === 5 && b.stats.kept_n === 0, b.stats);
ok("the admin: 6 in 30 days", ba.stats.done_n === 6, ba.stats);
const from = now - 6 * 24 * H, dash0 = await A("handoffs.dashboard", { dept: "posting", from_ms: from, to_ms: now });
const day = (ms) => new Date(ms + 5.5 * H).toISOString().slice(0, 10);

S("After Start fresh");
await A("clients.startFresh", { id: sun.id, confirm: sun.name });
ok("the hand-offs are gone with the claims", (await rows("SELECT COUNT(*) AS n FROM handoffs"))[0].n === 2);
const a = await L(M, "done");
ok("her Done still says 5", a.stats.done_n === 5 && a.stats.kept_n === 3, a.stats);
ok("Within TAT is of the 2 whose TAT is known", a.stats.tat_n === 2 && a.stats.met === 1, a.stats);
ok("Completed lists all 4, the kept ones after, with patient, payer and claim #", a.total === 4 && a.rows.length === 4 && a.rows.slice(2).every((r) => r.kept && r.patient && r.claim_no && r.client_name === sun.name && !r.can_close && !r.can_assign), a.rows.map((r) => [r.kept, r.patient, r.claim_no]));
ok("the kept rows send no production row", a.rows.every((r) => r.row === undefined));
const as1 = await L(M, "assist");
ok("Assistance from AR lists the kept one once", as1.total === 1 && as1.rows[0].id === "ho-3" && as1.stats.assist_n === 1, [as1.total, as1.stats]);
ok("Open has none of them", (await L(M, "open")).total === 0);
ok("the admin still counts 6", (await L(A, "done")).stats.done_n === 6);
ok("Submission's list has none of posting's", (await A("handoffs.list", { dept: "submission", view: "done" })).stats.done_n === 0);

S("Pages and filters");
const seen = [];
const pages = await L(A, "done", { page_size: 10 }); seen.push(...pages.rows.map((r) => r.id));
ok("no row twice", new Set(seen).size === seen.length && seen.length === pages.total, seen);
ok("client filter", (await L(M, "done", { client_id: sun.id })).stats.done_n === 3 && (await L(M, "done", { client_id: other.id })).stats.done_n === 2);
ok("patient filter", (await L(M, "done", { f: { patient: sc[0].patient } })).rows.some((r) => r.id === "ho-1"));
ok("claim # with no match finds none", (await L(M, "done", { f: { claim_no: "zzzz-none" } })).stats.done_n === 0);
ok("a sent date leaves them out (the row does not say when it was sent)", (await L(M, "done", { from_ms: now - 60 * 24 * H, to_ms: now })).stats.done_n === 2);
ok("assigned to", (await L(A, "done", { f: { assigned_to: "u-sa" } })).total === 1);
const ex = await M("handoffs.export", { dept: "posting", view: "done", scope: "posting" });
ok("Download CSV has the same 4, each as wide as the header", ex.total === 4 && ex.rows.length === 4 && ex.rows.every((r) => r.length === ex.header.length), [ex.total, ex.rows.map((r) => r.length), ex.header.length]);

S("Reports");
const d1 = await A("handoffs.dashboard", { dept: "posting", from_ms: from, to_ms: now });
ok("dashboard: completed and handled as before", d1.totals.completed === dash0.totals.completed && d1.totals.done === dash0.totals.done && d1.totals.back === dash0.totals.back, [dash0.totals, d1.totals]);
const pOf = (d, id) => d.by_person.find((p) => p.id === id) || {};
ok("by person as before", ["u-mo", "u-sa"].every((id) => pOf(d1, id).completed === pOf(dash0, id).completed && pOf(d1, id).done === pOf(dash0, id).done), [dash0.by_person, d1.by_person]);
ok("by client: Sunrise still has its 3", (d1.by_client.find((c) => c.client_name === sun.name) || {}).completed === 3, d1.by_client);
ok("by day: the same total out", d1.by_day.reduce((t, z) => t + z.done, 0) === dash0.by_day.reduce((t, z) => t + z.done, 0), d1.by_day);
const st = await A("pteam.status", { from: day(from), to: day(now) }), me = st.rows.find((r) => r.id === "u-mo");
ok("Team status: posted 4, sent to AR 1, TAT 50% (of the 2 known)", me && me.completed === 4 && me.to_ar === 1 && me.within_tat === 50, me && [me.completed, me.to_ar, me.within_tat]);
const res = results.filter((r) => !r.pass).length;
console.log(`\n==== suite196: ${results.length - res} passed, ${res} failed`);
process.exit(res ? 1 : 0);
