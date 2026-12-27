/* Suite 204 (2.219.0 / page 2.248.0; owner, 23 Dec 2026: "whatever is available for AR team lead, it should be available for all the team
   leads", "SLA and Live should have their own dashboard, and all other reports can come under report"): one bar for every team lead; the
   scope switch (people.scopes); Live, Out today, Share out and the coaching card in every scope; one AR + EV stack; and what stays closed:
   an EV team lead sees only claims sent to EV and only EV people. Made-up people only. */
import vm from "vm"; import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care";
const p = (emp_id, name, department, reports_to, position = "Agent", project = SUN) => P({ emp_id, name, department, reports_to, position, project, email: name.split(" ")[0].toLowerCase() + "@purview-healthcare.com" });
const feed = [
  p("M1", "Mona Manager", "AR", "", "Manager"),
  p("T1", "Tina Lead", "AR", "Mona Manager", "Team Lead"), p("A1", "Arun Agent", "AR", "Tina Lead"), p("A2", "Bela Agent", "AR", "Tina Lead"),
  p("T2", "Paula Postlead", "Posting", "Mona Manager", "Team Lead"), p("D1", "Pia Poster", "Posting", "Paula Postlead"), p("D2", "Pete Poster", "Posting", "Paula Postlead"),
  p("T3", "Suman Sublead", "Submission", "Mona Manager", "Team Lead"), p("S1", "Sue Submitter", "Submission", "Suman Sublead"), p("S2", "Sam Submitter", "Submission", "Suman Sublead"),
  p("T4", "Eva Evlead", "Eligibility Verification", "Mona Manager", "Team Lead"), p("V1", "Vic Verifier", "Eligibility Verification", "Eva Evlead"), p("V2", "Vera Verifier", "Eligibility Verification", "Eva Evlead"),
];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const fetchMock = async (url) => { if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed }); return J({ ok: false, error: "not here" }, 404); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, tryOp, sha, app } = rig; const T = (fn) => tryOp(fn);
const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
const row1 = async (q, ...a) => (await rows(q, ...a))[0];
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users; const U = (n) => { const u = users.find((x) => x.name === n); if (!u) throw new Error("no user " + n); return u; };
const firstIn = async (name) => { const u = U(name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); return as((await login(u.email, "pw-" + u.email)).token); };
const sun = (await A("clients.list")).clients.find((c) => c.name === SUN);
const TI = await firstIn("Tina Lead"), PO = await firstIn("Paula Postlead"), SU = await firstIn("Suman Sublead"), EV = await firstIn("Eva Evlead"), MO = await firstIn("Mona Manager"), AR = await firstIn("Arun Agent"), VI = await firstIn("Vic Verifier");
const LEADS = [["AR", TI], ["Payment posting", PO], ["Submission", SU], ["EV", EV], ["manager", MO], ["admin", A]], id = (n) => U(n).id;
const names = (rows) => rows.map((r) => r.name).sort().join(","), no = async (fn) => !(await T(fn)).ok;
const month = new Date(Date.now() + 330 * 60000 - 86400000).toISOString().slice(0, 7);   // yesterday's month: a stack counts through yesterday, so on the 1st this month has nobody yet

S("1. One bar for every team lead and up");
const navFor = vm.runInContext("navFor", app), items = vm.runInContext("navItems", app), kindOf = vm.runInContext("leadKind", app);
// Payment posting and Submission team leads: their own desk first, Claims inside Work (owner, 23 Dec 2026, page 2.250.0)
const wantOf = (n) => (["Payment posting", "Submission"].includes(n) ? n + ",Work,Audit,Live,SLA,Reports,Manage" : "Work,Claims,Audit,Live,SLA,Reports,Manage");
for (const [n, X] of LEADS) { const me = (await X("auth.me")).user, nav = navFor(me, await X("handoffs.count"), null, null, null), bar = nav.map((x) => (Array.isArray(x) ? x[1] : x.g)).join(","), all = items(nav).map(([k]) => k), want = wantOf(n), wk = nav.filter((x) => x.g === "Work");
  ok(n + ": " + want, bar === want, bar);
  ok(n + ": Needs attention and Escalation tracker under Work, Files under Manage, no RACI or Workflow tab", ["attention", "escalations"].every((k) => items(wk).some(([x]) => x === k)) && items([nav[nav.length - 1]]).some(([x]) => x === "files") && !items(wk).some(([x]) => x === "files") && !all.includes("raci") && !all.includes("workflow"), all);
  ok(n + ": no page twice", new Set(all).size === all.length, all); }
{ const seen = []; for (const [, X] of LEADS) seen.push(kindOf((await X("auth.me")).user)); ok("each login's own scope", seen.join() === "ar,posting,submission,ev,ar,ar", seen); }
{ const me = (await VI("auth.me")).user, nav = items(navFor(me, await VI("handoffs.count"), null, null, null)).map(([k]) => k); ok("a verifier's bar did not change", nav[0] === "dentalev" && !nav.includes("dashboard"), nav); }
{ const rp = vm.runInContext("REPORT_PAGES", app).map(([, l]) => l).join(","); ok("Reports holds the other reports, RACI last; SLA and Live are not in it", rp === "People - Stack Rank,Feedback,Sasha's Third Eye,Client 360 report,RACI", rp); }

S("2. The scope switch");
{ const s = await MO("people.scopes"); ok("a manager has people in all four", s.all && ["ar", "ev", "posting", "submission"].every((k) => s.n[k] === 2), s); }
for (const [n, X, k] of [["AR", TI, "ar"], ["Payment posting", PO, "posting"], ["Submission", SU, "submission"], ["EV", EV, "ev"]]) { const s = await X("people.scopes");
  ok(n + " team lead: only their own scope", s.own === k && !s.all && Object.entries(s.n).every(([x, c]) => (x === k ? c === 2 : c === 0)), s); }
ok("a biller is refused", await no(() => AR("people.scopes")) && await no(() => VI("people.scopes")));

S("3. Stack: AR and EV one, posting one, submission none yet");
{ const m = await MO("stack.month", { month, scope: "arev" }), all = names(m.rows); ok("a manager's AR & EV stack: AR and EV people, nobody else", ["Arun Agent", "Bela Agent", "Vera Verifier", "Vic Verifier"].every((n) => all.includes(n)) && !/Poster|Submitter/.test(all), all); }
{ const m = await MO("pstack.month", { month }); ok("a manager opens the posting stack for their posters", names(m.rows) === "Pete Poster,Pia Poster", names(m.rows)); }
{ const m = await EV("stack.month", { month, scope: "arev" }); ok("an EV team lead's stack: their people", names(m.rows) === "Vera Verifier,Vic Verifier", names(m.rows)); }
{ const m = await SU("stack.month", { month, scope: "submission" }); ok("a Submission team lead's people are listed", names(m.rows) === "Sam Submitter,Sue Submitter", names(m.rows)); }
ok("an AR team lead does not open the posting stack", await no(() => TI("pstack.month", { month })) || !(await TI("pstack.month", { month })).rows.length);

{ const r = await T(() => SU("stack.save", { month, user_id: id("Sue Submitter"), field: "pkt", value: "92.5" })), row = (await SU("stack.month", { month, scope: "submission" })).rows.find((x) => x.name === "Sue Submitter");
  ok("PKT of a Submission person is typed by their team lead", r.ok && row.pkt === 0.925 && row.can_edit, [r, row.pkt]); }
{ await MO("stack.save", { month, user_id: id("Vic Verifier"), field: "pkt", value: "80" }); await MO("pstack.save", { month, user_id: id("Pia Poster"), field: "pkt", value: "70" }); await MO("stack.save", { month, user_id: id("Arun Agent"), field: "pkt", value: "60" });
  const a = (await MO("stack.month", { month, scope: "arev" })).rows, p = (await MO("pstack.month", { month })).rows, v = (l, n) => l.find((x) => x.name === n).pkt;
  ok("a manager types PKT for everyone below them: AR, EV and posting", v(a, "Vic Verifier") === 0.8 && v(a, "Arun Agent") === 0.6 && v(p, "Pia Poster") === 0.7); }
ok("another team's lead cannot", await no(() => TI("stack.save", { month, user_id: id("Vic Verifier"), field: "pkt", value: "50" })));
{ const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), of = (f) => { const i = src.indexOf("function " + f + "("); return src.slice(i, src.indexOf("\n}\n", i)); };
  ok("every stack table, its compare and Live open and close by team lead", ["StackAll", "StackReportTab", "StackCompareView", "LivePeople", "PostFloorNow"].every((f) => /<FoldAll /.test(of(f)) && /<FoldRow /.test(of(f)) && /folds\.open\(g\)/.test(of(f)))); }

S("4. Live, Out today and Share out");
{ const l = await MO("live.people", { scope: "all" }), by = {}; for (const r of l.rows) by[r.desk] = (by[r.desk] || 0) + 1; ok("a manager's Live has everyone below them, every scope", ["ar", "ev", "posting", "submission"].every((k) => by[k] === 2), by); }
ok("an EV team lead's Live: their verifiers", names((await EV("live.people", { scope: "ev" })).rows) === "Vera Verifier,Vic Verifier");
ok("a Submission team lead's Live: their submitters", names((await SU("live.people", { scope: "submission" })).rows) === "Sam Submitter,Sue Submitter");
ok("an EV team lead asking for Submission gets nobody", !(await EV("live.people", { scope: "submission" })).rows.length);
ok("a biller is refused", await no(() => AR("live.people", { scope: "all" })));
const pool = await rows("SELECT id FROM claims WHERE client_id = ? AND state <> 'excluded' LIMIT 6", sun.id), now = Date.now();
const hand = async (hid, claim, dept, who, due) => sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, assigned_to, created_at, created_by_name, due_at) VALUES (?, ?, ?, ?, 'assigned', ?, ?, 'Arun Agent', ?)", hid, claim, sun.id, dept, who, now, due);
for (let i = 0; i < 4; i++) await hand("h204-" + i, pool[i].id, "submission", id("Sue Submitter"), now + (i + 1) * 3600000);
await SU("live.setOut", { user_id: id("Sue Submitter"), reason: "Sick" });
{ const r = (await SU("live.people", { scope: "submission" })).rows.find((x) => x.name === "Sue Submitter"); ok("Out today shows with the reason and the open claims", r.status === "out" && r.out.reason === "Sick" && r.open_now === 4, r); }
{ const r = await T(() => SU("live.share", { user_id: id("Sue Submitter"), reason: "Sick today" })), n = async (w) => (await row1("SELECT COUNT(*) AS n FROM handoffs WHERE id LIKE 'h204-%' AND assigned_to = ?", w)).n;
  ok("Share out gives them to those who are in, none lost", r.ok && (await n(id("Sue Submitter"))) + (await n(id("Sam Submitter"))) === 4 && (await n(id("Sam Submitter"))) > 0, { r, sam: await n(id("Sam Submitter")) }); }
await SU("live.setOut", { user_id: id("Sue Submitter"), out: false });
ok("In after all takes it back", !(await row1("SELECT 1 AS x FROM attendance WHERE user_id = ?", id("Sue Submitter"))));
ok("another scope's person cannot be marked out", await no(() => EV("live.setOut", { user_id: id("Sue Submitter"), reason: "x" })) && await no(() => TI("live.setOut", { user_id: id("Vic Verifier"), reason: "x" })));
ok("EV work is not shared out: it is on the sheets", await no(() => EV("live.share", { user_id: id("Vic Verifier"), reason: "Sick today" })));

S("5. The coaching card");
{ const c = await EV("people.coach", { user_id: id("Vic Verifier") }); ok("an EV person's card", c.desk === "ev" && c.person.name === "Vic Verifier" && Array.isArray(c.days), c); }
await SU("people.coachNote", { user_id: id("Sam Submitter"), kind: "praise", text: "Good week, all claims in time" });
{ const c = await SU("people.coach", { user_id: id("Sam Submitter") }); ok("a 1:1 note is kept", c.notes.length === 1 && c.notes[0].mine, c.notes);
  ok("only who wrote it can remove it", await no(() => MO("people.coachNote", { remove: c.notes[0].id })) && (await SU("people.coachNote", { remove: c.notes[0].id })).ok); }
ok("another team's person is refused", await no(() => SU("people.coach", { user_id: id("Vic Verifier") })) && await no(() => EV("people.coach", { user_id: id("Sam Submitter") })));
ok("a biller is refused", await no(() => VI("people.coach", { user_id: id("Vera Verifier") })));

S("6. The reports open for every team lead");
for (const [n, X] of LEADS) { const r1 = await T(() => X("raci.list")), r2 = await T(() => X("creport.get", { client_id: sun.id, from: month + "-01", to: month + "-28" })), r3 = await T(() => X("tasks.people")), r4 = await T(() => X("sla.scorecard", { client_id: sun.id }));
  ok(n + ": RACI, Client 360 report, team tasks and SLA are not refused", [r1, r2, r3].every((r) => r.ok) && (r4.ok || !/team leads and above|not one of yours|AR's work/i.test(JSON.stringify(r4))), [r1, r2, r3, r4].map((r) => (r.ok ? "ok" : r))); }

S("7. What stays closed for an EV team lead");
await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, due_at) VALUES ('h204-ev', ?, ?, 'ev', 'pending', ?, 'Arun Agent', ?)", pool[4].id, sun.id, now, now + 86400000);
{ const l = await EV("claims.list", {}), r = l.rows || l.claims; ok("Claims: only the claim sent to EV", r.length === 1 && r[0].id === pool[4].id, r.map((x) => x.id)); }
ok("the AR lead still sees them all", ((l) => (l.rows || l.claims).length > 1)(await TI("claims.list", {})));
ok("they open that claim, not another", (await T(() => EV("claims.get", { id: pool[4].id }))).ok && await no(() => EV("claims.get", { id: pool[5].id })));
{ const u = (await EV("users.list")).users; ok("the people list: EV people only", names(u) === "Eva Evlead,Vera Verifier,Vic Verifier", names(u)); }
{ const p = (await EV("tasks.people")).people; ok("team tasks go to EV people only", names(p) === "Vera Verifier,Vic Verifier", names(p)); }
ok("no AR, posting or submission month files or ledgers", !JSON.stringify(await EV("files.tree")).includes(sun.id) && await no(() => EV("files.rows", { client_id: sun.id, scope: "posting", month })) && !JSON.stringify(await EV("ledger.list")).includes(sun.id));
ok("allocation, inventory and Needs attention of AR are refused", await no(() => EV("alloc.plan", { client_id: sun.id })) && await no(() => EV("reports.arInventory", { client_id: sun.id })) && await no(() => EV("attention.list")));
for (const op of ["stack.month", "live.people", "raci.list", "claims.list", "users.list", "creport.get", "files.tree", "tasks.people", "handoffs.dashboard"]) ok("a verifier is still refused " + op, await no(() => VI(op, { client_id: sun.id, month })));
ok("a posting team lead still has no AR inventory", await no(() => PO("reports.arInventory", { client_id: sun.id })));
ok("the rules say so", /## Same in every scope/.test(readmeAll()));

const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
