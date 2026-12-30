/* Suite 275 (owner, 30 Dec 2026; server 2.293.0 / page 2.343.0): "After audit, 14 claims were assigned to the user for rework. However,
   Brahmastra is displaying only 6". Every rework shows on the user's My day, wherever the claim is (a desk, the pool, closed, someone else);
   one that is not on their list is closed with Fixed it; a take-back to the pool leaves rework on its biller's list, and one that fell into the
   pool goes back to them. Made-up people and claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 700))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "Sunrise Eye Care", also_on_projects: "", reports_to: "", email: "", doj: "2023-02-01" }, o);
const feed = [P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", email: "tina@purview-healthcare.com" }), P({ emp_id: "A1", name: "Arun Agent", reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "A2", name: "Bela Agent", reports_to: "Tina Lead", email: "bela@purview-healthcare.com" })];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const rig = await makeRig({ clockAt: Date.parse("2026-12-29T06:10:00Z"), envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock: async (url) => url.includes("brahmastra_roster") ? J({ ok: true, rows: feed }) : J({ ok: false }, 404) });
const { as, tryOp, sha, app } = rig, env = rig.backend.env, DB = env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results, one = async (q, ...a) => (await rows(q, ...a))[0];
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users, U = (n) => users.find((u) => u.name === n).id;
const firstIn = async (name, email) => { await as(null)("auth.firstPassword", { user_id: U(name), passHash: await sha("pw-" + email) }); return as((await login(email, "pw-" + email)).token); };
const TI = await firstIn("Tina Lead", "tina@purview-healthcare.com"), AR = await firstIn("Arun Agent", "arun@purview-healthcare.com"), BE = await firstIn("Bela Agent", "bela@purview-healthcare.com");
const sun = (await A("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
await sql("UPDATE claims SET assigned_to = NULL, assigned_at = NULL, state = 'open' WHERE client_id = ?", sun.id);
const cls = await rows("SELECT id, claim_no FROM claims WHERE client_id = ? ORDER BY claim_no LIMIT 16", sun.id), arun = U("Arun Agent"), bela = U("Bela Agent"), T = Date.now();
const set = (i, st, who, hs = "", why = "") => sql("UPDATE claims SET state = ?, assigned_to = ?, handoff_status = ?, state_reason = ?, last_worked_by = ?, completed_at = ? WHERE id = ?", st, who, hs, why, arun, T - 86400000, cls[i].id);
for (let i = 0; i < 14; i++) { await sql("INSERT INTO notes (id, claim_id, user_id, user_name, kind, created_at, status, sub_status, action, comment) VALUES (?,?,?,'Arun Agent','work',?,'Claim Denied','Incorrect Mem ID/DOB/Demo','Need to Resubmit','Test note')", "n275-" + i, cls[i].id, arun, T - 86400000 + i);
  // 6 worked, 6 at Submission, 1 back from Posting with the team lead, 1 closed by Posting
  await (i < 6 ? set(i, "completed", arun) : i < 12 ? set(i, "in_process", arun, "with_submission", "With Submission") : i === 12 ? set(i, "in_process", arun, "posting_back", "Payment posted with a balance left") : set(i, "closed", arun, "posted", "Payment posted")); }
const errs = [{ key: "insurance_billing", note: "Resubmitted with the old member ID." }];
for (let i = 0; i < 14; i++) await TI("qaa.save", { note_id: "n275-" + i, errors: errs, qa_note: "Old ID went out again.", submit: true });

S("14 in rework: all 14 on the user's My day");
let mine = (await AR("qaa.myRework")).rows;
ok("the auditor counts 14, the user sees 14", (await TI("qaa.me")).counts.rework === 14 && mine.length === 14, mine.length);
ok("6 are on their list to open, 8 are somewhere else", mine.filter((r) => r.on_list).length === 6 && (await AR("queue.list", {})).rows.filter((r) => r.qa_rework).length === 6);
const where = mine.filter((r) => !r.on_list).map((r) => r.where);
ok("each says where it is", where.filter((w) => w === "With Submission").length === 6 && where.includes("With the team lead (Payment Posting)") && where.includes("Payment posted, closed"), where);
ok("with what to fix and by whom", mine.every((r) => r.errors.length === 1 && r.qa_note && r.auditor_name === "Tina Lead" && r.claim_no && r.patient));
ok("another biller sees none", (await BE("qaa.myRework")).rows.length === 0);

S("Fixed it: a claim that is not on their list");
const sub = mine.find((r) => r.where === "With Submission"), on = mine.find((r) => r.on_list), was = await one("SELECT state, assigned_to, handoff_status FROM claims WHERE id = ?", sub.claim_id);
ok("needs a few words", !(await tryOp(() => AR("qaa.fixed", { id: sub.id, note: "" }))).ok);
ok("not another biller", !(await tryOp(() => BE("qaa.fixed", { id: sub.id, note: "Member ID corrected" }))).ok);
const no = await tryOp(() => AR("qaa.fixed", { id: on.id, note: "Member ID corrected" }));
ok("a claim on their list is worked, not ticked off", !no.ok, no);
await AR("qaa.fixed", { id: sub.id, note: "Member ID corrected in the note" });
ok("done: 13 left for the user and the auditor", (await AR("qaa.myRework")).rows.length === 13 && (await TI("qaa.me")).counts.rework === 13 && (await AR("qaa.mine")).rework_open === 13);
const rw = (await TI("qaa.rework")).rows.find((r) => r.id === sub.id);
ok("the auditor sees when and what", rw.done_at > 0 && rw.fixed_note === "Member ID corrected in the note", rw);
ok("the claim did not move", JSON.stringify(await one("SELECT state, assigned_to, handoff_status FROM claims WHERE id = ?", sub.claim_id)) === JSON.stringify(was));
ok("a timeline line and a bell line, no patient name", !!(await one("SELECT 1 x FROM claim_events WHERE claim_id = ? AND kind = 'qa_fixed'", sub.claim_id)) && (await rows("SELECT text FROM user_notices WHERE user_id = ?", U("Tina Lead"))).some((n) => /fixed the rework on claim/.test(n.text) && !n.text.includes(sub.patient)));
ok("not twice, and no rebuttal after it", !(await tryOp(() => AR("qaa.fixed", { id: sub.id, note: "Member ID corrected" }))).ok && !(await tryOp(() => AR("qaa.rebut", { id: sub.id, keys: ["insurance_billing"], reason: "It was right" }))).ok);
ok("the top of the claim no longer asks for it", (await AR("claims.get", { id: sub.claim_id })).claim.qa_rework === null);

S("When the desk is done, the rework is still there");
const s2 = mine.filter((r) => r.where === "With Submission")[1];
await sql("UPDATE claims SET state = 'completed', handoff_status = 'submitted', state_reason = '' WHERE id = ?", s2.claim_id);
ok("the user can open it now", (await AR("qaa.myRework")).rows.find((r) => r.id === s2.id).on_list && (await AR("queue.open", { id: s2.claim_id })).claim.qa_rework);

S("Return unworked to pool leaves rework");
await sql("UPDATE claims SET assigned_to = ?, state = 'assigned' WHERE id IN (?, ?)", arun, cls[14].id, cls[15].id);
const un = await TI("alloc.unassign", { user_id: arun, client_id: sun.id });
ok("the 2 plain claims go, the 7 rework claims on the list stay", un.changed === 2 && un.kept === 7, un);
ok("no false 'unassigned' line on them", !(await one("SELECT 1 x FROM claim_events WHERE claim_id = ? AND kind = 'unassigned'", on.claim_id)));
const un2 = await TI("alloc.unassign", { ids: [on.claim_id] });
ok("the same for ticked claims", un2.changed === 0 && un2.kept === 1, un2);

S("Rework already in the pool goes back to its biller");
await sql("UPDATE claims SET assigned_to = NULL, state = 'open', first_up = 0 WHERE id IN (?, ?)", on.claim_id, cls[14].id);
ok("until then it still shows", /^In the pool/.test((await AR("qaa.myRework")).rows.find((r) => r.id === on.id).where));
await sql("UPDATE claims SET assigned_to = NULL, state = 'completed', follow_up_on = '2027-01-14' WHERE id = ?", s2.claim_id);
const w = []; const said = console.log; console.log = () => {};
await rig.worker.default.scheduled({ cron: "10 * * * *" }, { ...env, DEMO: undefined }, { waitUntil: (p) => w.push(p) }); await Promise.all(w); console.log = said;
const hm = await one("SELECT assigned_to, state, first_up FROM claims WHERE id = ?", on.claim_id);
ok("the hourly run puts it first on their list", hm.assigned_to === arun && hm.state === "assigned" && hm.first_up === 1, hm);
{ const x = await one("SELECT assigned_to, state FROM claims WHERE id = ?", s2.claim_id); ok("one waiting on nobody's list for its follow-up date too", x.assigned_to === arun && x.state === "assigned", x); }
ok("a plain claim stays in the pool", (await one("SELECT state FROM claims WHERE id = ?", cls[14].id)).state === "open");

S("The page");
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
ok("My day has the box, with Fixed it", /<MyRework ctx=\{ctx\} me=\{me\} onOpen=\{open\}/.test(src) && /rpc\("qaa\.fixed", \{ id: say\.id, note \}\)/.test(src));
const f = results.filter((r) => !r.pass).length;
console.log(`\n==== Suite 275: ${results.length - f} passed, ${f} failed ====`); process.exit(f ? 1 : 0);
