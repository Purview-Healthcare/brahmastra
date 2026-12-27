/* Suite 153 (owner, 15 Dec 2026, 2.158.0; every return says error or no error since 2.161.0): Return to biller. A team lead returns any claim to an AR biller, any number of
   times, with the reason and what to do; it goes first on the biller's list with a notice, and the note shows on the claim and
   its timeline. Made-up people and claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care";
const feed = [
  P({ emp_id: "M1", name: "Mona Manager", position: "Manager", project: SUN, email: "mona@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, reports_to: "Mona Manager", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: SUN, reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "A2", name: "Bela Agent", project: SUN, reports_to: "Tina Lead", email: "bela@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Pia Poster", department: "Posting", project: SUN, reports_to: "Mona Manager", email: "pia@purview-healthcare.com" }),
];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const fetchMock = async (url) => { if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed }); return J({ ok: false, error: "not here" }, 404); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, tryOp, sha, app } = rig;
const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
const row1 = async (q, ...a) => (await rows(q, ...a))[0];
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const adminTok = (await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token, A = as(adminTok);
await A("roster.syncShastra");
const users = (await A("users.list")).users; const U = (n) => { const u = users.find((x) => x.name === n); if (!u) throw new Error("no user " + n); return u; };
const firstIn = async (name) => { const u = U(name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); return as((await login(u.email, "pw-" + u.email)).token); };
const sun = (await A("clients.list")).clients.find((c) => c.name === SUN);
await A("clients.saveResponsibility", { client_id: sun.id, dept: "posting", mode: "person", lead: U("Pia Poster").id, backup: null });
const AR = await firstIn("Arun Agent"), BE = await firstIn("Bela Agent"), TI = await firstIn("Tina Lead"), MO = await firstIn("Mona Manager"), PI = await firstIn("Pia Poster");
const claim = (id) => row1("SELECT * FROM claims WHERE id = ?", id);
const todayIso = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const give = async (name, n) => { const pool = (await A("claims.list", { client_id: sun.id, state: "open", page_size: 300 })).rows.filter((c) => !c.assigned_to).slice(0, n);
  await A("alloc.apply", { client_id: sun.id, assignments: pool.map((c) => ({ id: c.id, user_id: U(name).id })) }); return pool.map((c) => c.id); };
const err = async (p) => { try { await p; return ""; } catch (e) { return e.message || String(e); } };
const SAAG_CLOSE = { status: "Claim Paid", sub_status: "Paid to Provider", action: "No action needed", bucket: "Closed", effective: "Payment-Cash In Bank" };
const SAAG_FU = { status: "Claim In Process", sub_status: "In Process", action: "Need to allow some time", bucket: "Payer", effective: "Payer-In Process" };
const note = { source: "Portal", findings: "Made-up note: portal shows the claim" };

const ids = await give("Arun Agent", 3);

S("Both notes are needed; billers and desk people cannot return");
{
  const id = ids[0];
  ok("no reason: refused", /why you are returning/i.test(await err(TI("attention.returnToBiller", { kind: "update", id, todo: "Call the payer again today" }))));
  ok("no what to do: refused", /what the biller must do/i.test(await err(TI("attention.returnToBiller", { kind: "update", id, reason: "Wrong action picked on the claim" }))));
  ok("a biller cannot return a claim", !!(await err(AR("attention.returnToBiller", { kind: "update", id, reason: "Wrong action picked on it", todo: "Call the payer again today" }))));
  ok("a Posting person cannot return a claim", !!(await err(PI("attention.returnToBiller", { kind: "update", id, reason: "Wrong action picked on it", todo: "Call the payer again today" }))));
}

S("A closed claim goes back to the biller who worked it, first on the list, with a notice");
{
  const id = ids[0];
  await AR("queue.open", { id }); await AR("queue.complete", { id, saag: SAAG_CLOSE, note });
  const before = await claim(id);
  ok("the biller closed it", before.state === "closed", before.state);
  const r = await TI("attention.returnToBiller", { kind: "update", id, reason: "Closed as paid but only 1 of 3 CPTs is paid", todo: "Call the payer for the 2 unpaid CPTs and save a new entry", today: todayIso });
  const c = await claim(id);
  ok("returned to the biller who worked it (no one picked)", r.to === "Arun Agent" && c.assigned_to === U("Arun Agent").id, r);
  ok("opened again and first on the list, due today", c.state === "assigned" && c.first_up === 1 && c.follow_up_on === todayIso && r.reopened, [c.state, c.first_up, c.follow_up_on]);
  const nt = await rows("SELECT text FROM user_notices WHERE user_id = ?", U("Arun Agent").id);
  ok("the biller gets a notice with why and what to do", nt.some((x) => /Tina Lead returned claim .* to you\. First on your list\. Why: Closed as paid .* To do: Call the payer/.test(x.text)), nt.map((x) => x.text));
  const g = await AR("claims.get", { id });
  ok("the biller sees the note on top of the claim", g.claim.returned && g.claim.returned.by === "Tina Lead" && /1 of 3 CPTs/.test(g.claim.returned.reason) && /2 unpaid CPTs/.test(g.claim.returned.todo) && g.claim.returned.n === 1, g.claim.returned);
  const tl = await AR("claims.timeline", { id });
  const ev = tl.items.find((x) => x.kind === "returned_to_biller");
  ok("the timeline has it with both notes", ev && ev.text === "Arun Agent" && ev.who === "Tina Lead" && /1 of 3/.test(ev.data.reason) && /2 unpaid/.test(ev.data.todo), ev);
  const ql = (await AR("queue.list", { today: todayIso })).rows.find((x) => x.id === id);
  ok("the biller's day list marks it Returned", ql && ql.returned === 1, ql && ql.returned);
  // the biller works it again: the note leaves the top of the claim, stays on the timeline
  await AR("queue.open", { id }); await AR("queue.complete", { id, saag: SAAG_FU, note });
  const g2 = await AR("claims.get", { id });
  ok("after a new entry the note leaves the top of the claim", !g2.claim.returned, g2.claim.returned);
  ok("and stays on the timeline", (await AR("claims.timeline", { id })).items.some((x) => x.kind === "returned_to_biller"));
}

S("Any number of times, to another biller, by an account manager too");
{
  const id = ids[0];
  const r2 = await TI("attention.returnToBiller", { kind: "update", id, user_id: U("Bela Agent").id, reason: "Follow-up date is wrong for this payer", todo: "Fix the follow-up date and recheck the portal", today: todayIso });
  ok("second return goes to the biller picked", r2.to === "Bela Agent" && r2.n === 2 && (await claim(id)).assigned_to === U("Bela Agent").id, r2);
  const r3 = await MO("attention.returnToBiller", { kind: "update", id, user_id: U("Arun Agent").id, reason: "Still not right after the second return", todo: "Get the call reference and attach the EOB", today: todayIso });
  ok("third return by the manager (account manager)", r3.n === 3 && r3.to === "Arun Agent", r3);
  const g = await AR("claims.get", { id });
  ok("the latest note is on top, counted as the 3rd", g.claim.returned && g.claim.returned.n === 3 && g.claim.returned.by === "Mona Manager", g.claim.returned);
  ok("three lines on the timeline", (await AR("claims.timeline", { id })).items.filter((x) => x.kind === "returned_to_biller").length === 3);
}

S("Who can get it, and claims Posting closed");
{
  ok("a desk person cannot be picked", !!(await err(TI("attention.returnToBiller", { kind: "update", id: ids[1], user_id: U("Pia Poster").id, reason: "Wrong action picked on it", todo: "Call the payer again today" }))));
  await sql("UPDATE claims SET state = 'closed', state_reason = 'Posted - closed by Payment Posting', handoff_status = 'posted' WHERE id = ?", ids[2]);
  // since 2.192.0 (owner, 18 Dec 2026) a claim Posting closed can be returned: it opens again (suite175 has the rest)
  const r = await TI("attention.returnToBiller", { kind: "update", id: ids[2], user_id: U("Arun Agent").id, reason: "Wrong action picked on it", todo: "Call the payer again today" });
  ok("a claim Posting closed can be returned: it opens again on the biller's list", r.reopened && (await claim(ids[2])).state === "assigned", r);
}

S("Rules");
{
  const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
  ok("the rules say it", /## Return to biller/.test(rules) && /any number of times/.test(rules) && /what the biller must do now/.test(rules));
}

S("Fix by (owner, 17 Dec 2026: AR gets Posting's rework time)");
{
  const [id] = await give("Arun Agent", 1), due = Date.now() + 3 * 3600000;
  const r = await TI("attention.returnToBiller", { kind: "update", id, reason: "Payer said the claim was reprocessed", todo: "Check the new EOB and save an entry", today: todayIso, due_at: due });
  ok("the return keeps the fix-by time", r.fix_by === due, r);
  const g = await AR("claims.get", { id });
  ok("the biller sees Fix by on the claim", g.claim.returned && g.claim.returned.fix_by === due, g.claim.returned);
  const ql = (await AR("queue.list", { today: todayIso })).rows.find((x) => x.id === id);
  ok("and on My day", ql && ql.returned === 1 && ql.return_fix_by === due, ql && [ql.returned, ql.return_fix_by]);
  const nt = await rows("SELECT text FROM user_notices WHERE user_id = ? ORDER BY at DESC, rowid DESC", U("Arun Agent").id);   // rowid: two notices can have the same millisecond
  ok("the notice says fix by", /Fix by /.test(nt[0].text), nt[0]);
  const r2 = await TI("attention.returnToBiller", { kind: "update", id, reason: "Payer said the claim was reprocessed", todo: "Check the new EOB and save an entry", today: todayIso, due_at: Date.now() - 1000 });
  ok("a time already past is left out", r2.fix_by === null, r2);
}

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
