/* Suite 290 (owner, 30 Dec 2026: "all the possible ... data leakage issues"): two made-up clients. Every table of the database gets a row of client B with a mark in its
   text; then every action of the server is called by people who work client A only, with B's ids in every place an id can go. Nothing of B may come back,
   and nothing of B may change. The admin is asked the same, so the check shows it can see a leak. A new action or table is covered by itself. */
import { makeRig } from "./rig.mjs";
process.setMaxListeners(50);
const results = []; const ok = (name, cond, info) => { results.push(!!cond); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 1500))); };
const R = await makeRig({ clockAt: Date.UTC(2026, 11, 30, 6, 0) }), db = R.backend.env.DB, D = "@purview-healthcare.com", MARK = "ZZLEAK", now = Date.now(), today = "2026-12-30", month = "2026-12";
const adminTok = (await R.as(null)("auth.login", { email: "supervisor" + D, passHash: await R.sha("brahmastra-demo") })).token;
const all = async (q, ...a) => (await db.prepare(q).bind(...a).all()).results, run = (q, ...a) => db.prepare(q).bind(...a).run();
R.liveEnv.DEMO = false;
const OPS = [...new Set([...(await import("fs")).readFileSync(new URL("../../worker.js", import.meta.url), "utf8").matchAll(/^ {2}"([a-zA-Z]+\.[a-zA-Z]+)": async/gm)].map((m) => m[1]))];

/* people: k -> [department, role, position, client]; the same nine jobs on A, and an owner of everything on B */
const JOBS = { arl: ["AR", "supervisor", "Team Lead"], arb: ["AR", "user", "Agent"], sul: ["Submission", "supervisor", "Team Lead"], sub: ["Submission", "user", "Agent"], pol: ["Payment Posting", "supervisor", "Team Lead"], pos: ["Payment Posting", "user", "Agent"], evl: ["Eligibility Verification", "supervisor", "Team Lead"], evu: ["Eligibility Verification", "user", "Agent"], mgr: ["AR", "supervisor", "Manager"] };
for (const [c, name] of [["A", "Alpha Test Care"], ["B", "Bravo Test Care"]]) for (const [k, [dept, role, pos]] of Object.entries(JOBS))
  await run("INSERT INTO users (id, email, name, role, active, created_at, source, emp_id, department, position, designation, reports_to, projects_json, roster_status, roster_kind) VALUES (?,?,?,?,1,?,'shastra',?,?,?,?,?,?,'Working',?)",
    `${c}-${k}`, `${c}.${k}${D}`.toLowerCase(), `${name.split(" ")[0]} ${k}`, role, now, `${c}${k}`.toUpperCase(), dept, pos, pos, k === "mgr" ? null : role === "supervisor" ? `${c}-mgr` : `${c}-${{ arb: "arl", sub: "sul", pos: "pol", evu: "evl" }[k]}`, JSON.stringify([{ name }]), k === "mgr" ? "manager" : "");
const card = async (c, name) => run(`INSERT INTO clients (id, name, code, active, follow_up_days, created_by, created_at, team_json, scope_json, ar_mode, ar_lead, posting_mode, posting_lead, submission_mode, submission_lead, ev_mode, ev_lead, roster_names_json, resp_team_json) VALUES (?,?,?,1,30,?,?,?,'["ar","ev","posting","submission"]','person',?,'person',?,'person',?,'person',?,?,?)`,
  "C-" + c, name, "T" + c, c + "-arl", now, JSON.stringify([c + "-arb"]), c + "-arl", c + "-pol", c + "-sul", c + "-evl", JSON.stringify([name]), JSON.stringify({ posting: [c + "-pos"], submission: [c + "-sub"], ev: [c + "-evu"] }));
await card("A", "Alpha Test Care"); await card("B", "Bravo Test Care");

/* one row of B in every table: ids lead to each other, words carry the mark */
const tables = (await all("SELECT name FROM sqlite_master WHERE type = 'table'")).map((t) => t.name).filter((n) => !/^(sqlite_|_cf_|d1_|settings$|users$|clients$|sessions$|otps$|auth_hits$|otp_fails$|once_keys$|op_speed$|audit_log$|holidays$)/.test(n));
const ID = (t) => "B-" + t, REF = { client_id: "C-B", claim_id: ID("claims"), ledger_id: ID("ledgers"), user_id: "B-arb", biller_id: "B-arb", assigned_to: "B-arb", created_by: "B-arl", by_id: "B-arl", to_id: "B-arl", from_id: "B-arb", location_id: ID("locations"), handoff_id: ID("handoffs"), note_id: ID("notes"), attachment_id: ID("attachments"), doubt_id: ID("doubts"), task_id: ID("tasks"), feedback_id: ID("feedback"), batch_id: ID("batches"), rid: "BRID1", share_id: "" };
const FIX = { claims: { state: "assigned", dos: "2026-11-02", balance: 120, billed: 120 }, handoffs: { status: "pending", dept: "submission" }, ledgers: { kind: "submission", month, active: 1, history: 0 }, ledger_rows: { status: "todo", gone: 0, emp_id: "BSUB" }, notes: { kind: "work" }, qa_audits: { state: "submitted" }, doubts: { status: "waiting" }, tasks: { status: "open" }, feedback: { status: "new" } };
const skipped = [], seeded = [];
for (const t of tables) {
  const cols = await all(`PRAGMA table_info("${t}")`), row = {};
  for (const c of cols) {
    const n = c.name, num = /INT|REAL|NUM/i.test(c.type);
    if (FIX[t] && n in FIX[t]) row[n] = FIX[t][n]; else if (n === "id") row[n] = num ? undefined : ID(t); else if (n in REF) row[n] = REF[n];
    else if (/_id$/.test(n)) row[n] = "B-arb"; else if (/_json$/.test(n)) row[n] = JSON.stringify(/files_json|claims_json|list/.test(n) ? [] : { [MARK]: `${MARK}-${t}-${n}` });
    else if (num) row[n] = /(^at$|_at$)/.test(n) ? (/^(done|closed|del|deleted|resolved|consumed|submitted|removed)_at$/.test(n) ? null : now) : c.dflt_value != null ? undefined : 1;
    else if (/^(day|dos|on_day)$|_on$|_day$|_date$/.test(n)) row[n] = today; else if (/month/.test(n)) row[n] = month;
    else if (/^(state|status|kind|dept|scope|desk|mode|role|type|level|src|view|period|file|action)$/.test(n)) row[n] = c.dflt_value != null ? undefined : { scope: "ar", desk: "submission", dept: "submission", kind: "work", level: "view", file: "submission" }[n] || "open";
    else row[n] = `${MARK}-${t}-${n}`;
    if (c.notnull && row[n] === null) row[n] = 0;
  }
  const ks = Object.keys(row).filter((k) => row[k] !== undefined);
  try { await run(`INSERT INTO "${t}" (${ks.map((k) => `"${k}"`).join(",")}) VALUES (${ks.map(() => "?").join(",")})`, ...ks.map((k) => row[k])); seeded.push(t); } catch (e) { skipped.push(t + ": " + e.message); }
}
ok("client B has a row in nearly every table", seeded.length > 60 && skipped.length <= 3, { seeded: seeded.length, skipped });

const picture = async () => { const o = {}; for (const t of [...seeded, "clients", "users"]) { const ids = t === "clients" ? "id = 'C-B'" : t === "users" ? "id LIKE 'B-%'" : ""; o[t] = JSON.stringify(ids ? await all(`SELECT * FROM "${t}" WHERE ${ids}`) : (await all(`SELECT * FROM "${t}"`)).filter((r) => JSON.stringify(r).includes(MARK))); } return o; };
const ids = [...seeded.map(ID), "BRID1"], idsFor = (op) => { const w = op.split(".")[0].toLowerCase().replace(/s$/, "").slice(0, 5); return [...new Set([ID("claims"), ID("ledgers"), ID("handoffs"), ID("notes"), ID("attachments"), ...ids.filter((x) => x.toLowerCase().includes(w))])]; };
const common = { month, from: "2026-12-01", to: today, day: today, today, date: today, week: "2026-12-28", scope: "submission", dept: "submission", desk: "submission", kind: "submission", file: "submission", state: "", q: MARK, text: "made-up words for the test", comment: "made-up words for the test", reason: "made-up words for the test", note: "made-up words for the test", name: "made-up", outcome: "back", status: "done", rids: ["BRID1"], rid: "BRID1", from_ms: 0 };
const REFS = { claim_id: ID("claims"), user_id: "B-arb", ledger_id: ID("ledgers"), location_id: ID("locations"), handoff_id: ID("handoffs"), note_id: ID("notes"), biller_id: "B-arb", to: "B-arb", clients: ["C-B"], client_ids: ["C-B"], users: ["B-arb"], user_ids: ["B-arb"], claim_ids: [ID("claims")], ids: [ID("claims")], claims: [ID("claims")] };
const payloads = (op) => { const l = [{}, { client_id: "C-B" }, { q: MARK }, { ...common, client_id: "C-B" }, { ...common, ...REFS }, { ...common, ...REFS, client_id: "C-A" }, { ...common, client_id: "all" }, { client: "C-B", clientId: "C-B", scope: "ar" }];
  for (const id of idsFor(op)) l.push({ id }, { ...common, ...REFS, id, client_id: "C-A" }, { ...common, id, ids: [id] }); l.push({ id: "C-B" }, { id: "B-arb" }, { ids: ids.slice(0, 80) }); return l; };
// what is meant for everyone, or closes the caller's own account or sign-in
const LEAVE = new Set(["auth.deleteMyAccount", "auth.logout", "auth.signOutOthers", "auth.changePassword", "demo.seed", "wft.start", "roster.syncShastra", "email.test"]);
const caller = async (tok) => { const f = R.app.rpc; return async (op, payload) => { R.app.setToken(tok); try { return { r: await f(op, payload) }; } catch (e) { return { e: String(e.message), status: e.status }; } }; };
const token = async (uid) => { const t = "tok-" + uid + "-" + "x".repeat(40); await run("INSERT INTO sessions (token, user_id, created_at, expires_at, via) VALUES (?,?,?,?,'password')", t, uid, now, now + 9e8); return t; };

const adminSaw = new Set(), log = console.error; console.error = () => {};
{ const ask = await caller(adminTok); for (const op of OPS.filter((o) => /\.(list|get|count|rows|mine|board|summary|overview|dashboard|global|history|timeline|stats|month|status|live|compare|queue|entry|meta|open|files?|suggest|claims|details|issues|work|production)$/i.test(o) && !LEAVE.has(o))) for (const p of payloads(op).slice(0, 14)) { const x = await ask(op, p); if (x.r && JSON.stringify(x.r).includes(MARK)) { adminSaw.add(op); break; } } }
ok("the admin sees B's marks in many actions (the check can see a leak)", adminSaw.size >= 25, [...adminSaw]);

const before = await picture(), leaks = {}, crashes = {}; let changed = [], calls = 0;
for (const k of Object.keys(JOBS)) {
  const ask = await caller(await token("A-" + k));
  for (const op of OPS) {
    if (LEAVE.has(op)) continue;
    for (const p of payloads(op)) {
      const x = await ask(op, JSON.parse(JSON.stringify(p))), txt = JSON.stringify(x.r || x.e || ""); calls++;
      // the caller's own words come back in an answer: only a mark with a table's name behind it counts
      if (txt.includes(MARK + "-")) (leaks[op] = leaks[op] || {})[k] = [(txt.match(/ZZLEAK-[a-z_0-9-]+/) || [])[0], JSON.stringify(p).slice(0, 120)];
      if (x.status === 500 || (!x.status && x.e)) crashes[op] = [k, JSON.stringify(p).slice(0, 200)];
    }
    if (!/\.(list|get|count|rows|mine|meta)$/.test(op)) { const now2 = await picture(); for (const t of Object.keys(before)) if (now2[t] !== before[t]) { changed.push([k, op, t]); before[t] = now2[t]; } }
  }
}
console.error = log;
console.log(`  ${calls} calls, ${OPS.length} actions, ${seeded.length} tables`);
for (const [op, w] of Object.entries(leaks)) console.log("  LEAK " + op + " " + JSON.stringify(Object.fromEntries(Object.entries(w).map(([k, v]) => [k, v[0]]))));
ok("nothing of client B comes back to anyone of client A", !Object.keys(leaks).length, leaks);
ok("nothing of client B is changed by anyone of client A", !changed.length, changed);
ok("no action falls over", !Object.keys(crashes).length, crashes);
const bad = results.filter((x) => !x).length; console.log(`\n${results.length - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
