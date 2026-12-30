/* Suite 254 (server 2.274.0 / page 2.320.0; owner, 30 Dec 2026): the Submission tab is the same for everyone. Who works a client's Submission
   (Responsible) sees its open claims that are given to nobody yet; the cards are Total, Past TAT, Open, Closed; supervisors and submitters
   have the same two tabs. Made-up people only. */
import vm from "vm"; import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care";
const p = (emp_id, name, department, reports_to, position = "Agent", project = SUN) => P({ emp_id, name, department, reports_to, position, project, email: name.split(" ")[0].toLowerCase() + "@purview-healthcare.com" });
const LAKE = "Lakeview Dental Group";
const both = (o) => ({ ...o, also_on_projects: LAKE });   // the leads work both clients
const feed = [
  p("M1", "Mona Manager", "AR", "", "Manager"),
  both(p("S0", "Sela Lead", "Submission", "Mona Manager", "Team Lead")), p("S1", "Sam Sender", "Submission", "Sela Lead"), p("S2", "Suri Sender", "Submission", "Sela Lead"),
  both(p("P0", "Pia Lead", "Posting", "Mona Manager", "Team Lead")), p("P1", "Pat Poster", "Posting", "Pia Lead"), p("P2", "Pim Poster", "Posting", "Pia Lead", "Agent", LAKE),
  both(p("E0", "Evan Lead", "Eligibility Verification", "Mona Manager", "Team Lead")), p("V1", "Vic Verifier", "Eligibility Verification", "Evan Lead"), p("V2", "Vera Verifier", "Eligibility Verification", "Evan Lead", "Agent", LAKE),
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
const lake = (await A("clients.list")).clients.find((c) => c.name === LAKE);
const day = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const SE = await firstIn("Sela Lead"), SAM = await firstIn("Sam Sender"), SURI = await firstIn("Suri Sender"), PAT = await firstIn("Pat Poster");
await A("clients.saveResponsibility", { client_id: sun.id, dept: "submission", mode: "person", lead: U("Sela Lead").id });
await sql("UPDATE clients SET resp_team_json = ? WHERE id = ?", JSON.stringify({ submission: [U("Sam Sender").id] }), sun.id);
await sql("DELETE FROM handoffs");
const cs = await rows("SELECT id FROM claims WHERE client_id = ? AND claim_no <> '' LIMIT 12", sun.id), H = 3600000, now = Date.now();
let k = 0; const hand = (st, who, o = {}) => sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, assigned_to, lead_id, created_at, created_by_name, saag_action, due_at, done_at, done_by) VALUES (?,?,?,?,?,?,?,?,'Bea Biller','Need to Resubmit',?,?,?)",
  "h" + ++k, cs[k - 1].id, sun.id, o.dept || "submission", st, who ? U(who).id : null, U("Sela Lead").id, now - 100 * H, now + (o.late ? -1 : 200) * H, o.done ? now - H : null, o.done && who ? U(who).id : null);
await hand("assigned", "Sam Sender", { late: true }); await hand("assigned", "Sam Sender");          // h1 h2
await hand("pending", null, { late: true }); await hand("pending", null); await hand("pending", null, { dept: "rejection" });   // h3 h4 h5
await hand("assigned", "Suri Sender");                                                                    // h6: another person's
await hand("client", null);                                                                               // h7: waiting on the client
await hand("complete", "Sam Sender", { done: true }); await hand("back", "Sam Sender", { done: true }); await hand("complete", "Suri Sender", { done: true });   // h8 h9 h10
await hand("pending", null, { dept: "posting" });                                                         // h11
const L = (w, view = "openall", o = {}) => w("handoffs.list", { view, ...o }), ids = (r) => r.rows.map((x) => x.id).sort().join();

S("1. Who works the client's Submission sees the claims given to nobody yet");
{ const sup = await L(SE), sam = await L(SAM), suri = await L(SURI);
  ok("the supervisor: all 7 open", sup.stats.openall_n === 7 && sup.total === 7 && sup.stats.free_n === 4, [sup.stats, sup.total]);
  ok("Responsible: their own 2 and the 4 given to nobody, not the other person's", ids(sam) === "h1,h2,h3,h4,h5,h7" && sam.stats.openall_n === 6 && sam.stats.free_n === 4, ids(sam));
  ok("they can work them, not give them out", sam.rows.every((r) => r.can_close && !r.can_assign));
  ok("a submitter who is not Responsible there: only what is given to them", ids(suri) === "h6", ids(suri));
  ok("Payment posting is as before", ids(await L(PAT)) === "", ids(await L(PAT)));
  const c = await SAM("handoffs.count"); ok("the number on the tab counts them", c.n === 6 && c.overdue === 2, c);
  const g = await T(() => SAM("claims.get", { id: cs[3].id })), g2 = await T(() => SURI("claims.get", { id: cs[3].id })); ok("the claim opens for them, not for the other", g.ok && !g2.ok, [g.status, g2.status]); }

S("2. The cards: Total = Open + Closed, Past TAT is part of Open; each lists what it counts");
for (const [n, w] of [["supervisor", SE], ["Responsible", SAM], ["other submitter", SURI]]) { const o = await L(w), c = await L(w, "closed"), a = await L(w, "all"), l = await L(w, "late"), s = o.stats;
  ok(n + ": " + s.openall_n + " open + " + s.done_n + " closed", o.total === s.openall_n && c.total === s.done_n && a.total === s.openall_n + s.done_n && l.total === s.overdue && l.rows.every((r) => o.rows.some((x) => x.id === r.id)), [s, o.total, c.total, a.total, l.total]);
  const st = a.rows.map((r) => (r.done_at ? 1 : 0)); ok(n + ": open ones come first in Total", st.join() === [...st].sort().join(), st); }
{ const o = await L(SE, "openall", { hide_client: true }); ok("Hide claims waiting on the client: list and card alike", o.total === 6 && o.stats.openall_n === 6, [o.total, o.stats.openall_n]);
  const e = await SE("handoffs.export", { view: "all", scope: "submission", dept: "submission" }); ok("the CSV takes the card's list", e.total > 0, e.total); }

S("3. Working one makes it theirs");
{ const two = await Promise.all([0, 1].map(() => T(() => SAM("handoffs.close", { id: "h4", outcome: "complete", proof: { date: day }, seen: "pending" }))));
  const h = await row1("SELECT * FROM handoffs WHERE id = 'h4'"); ok("completed once, in their name", two.filter((x) => x.ok).length === 1 && h.status === "complete" && h.assigned_to === U("Sam Sender").id && h.done_by === U("Sam Sender").id, [two.map((x) => x.ok || x.error || x), h]);
  const no = await T(() => SURI("handoffs.close", { id: "h3", outcome: "complete", proof: { date: day } })); ok("not Responsible: refused, and it stays with nobody", !no.ok && !(await row1("SELECT assigned_to FROM handoffs WHERE id = 'h3'")).assigned_to, no);
  const s = await L(SAM); ok("off the open list, closed one more (its recheck, if any, is a claim of its own)", !ids(s).split(",").includes("h4") && s.rows.filter((r) => r.dept !== "subcheck").length === 5 && s.stats.done_n === 3, [ids(s), s.stats]);
  await SE("handoffs.assign", { id: "h3", user_id: U("Suri Sender").id }); ok("given to another person: off their list", !ids(await L(SAM)).split(",").includes("h3") && ids(await L(SURI)) === "h3,h6", ids(await L(SAM))); }

S("4. The page");
{ const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
  ok("the same two tabs for supervisors and submitters", /const split = desk === "submission", lead = me\.role === "supervisor"/.test(src) && /noAr=\{regular\} supReg=\{split && lead\}/.test(src));
  ok("the cards in the owner's order", /card\("Total"[\s\S]{0,300}card\("Past TAT"[\s\S]{0,300}card\("Open"[\s\S]{0,300}card\("Closed"/.test(src)); }
const bad = results.filter((r) => !r.pass).length;
console.log(`\n==== ${results.length - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
