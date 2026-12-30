/* Suite 223 (server 2.237.0 / page 2.274.0; owner, 26 Dec 2026): Ask a doubt. Who may ask whom (an agent never a manager), the answer,
   sending it up, asking again, claim links only for claims a person may open, and the To do lines. Made-up people only. */
import fs from "fs"; import vm from "vm";
import { makeRig, REPO } from "./rig.mjs";
const results = []; const S = (n) => console.log("\n## " + n);
const ok = (name, cond, info) => { results.push(!!cond); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 600))); };
const F = (emp_id, name, department, reports_to, position = "Agent") => ({ emp_id, name, position, function: "Operations", department, also_in_departments: "", status: "Working", project: "Sunrise Eye Care", also_on_projects: "", reports_to, shift: "", location: "Pune", doj: "2024-01-05", email: name.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com" });
const FEED = [F("V1", "Vera Vice", "AR", "", "Vice President"), F("M1", "Mona Manager", "AR", "Vera Vice", "Manager"), F("T1", "Tina Lead", "AR", "Mona Manager", "Team Lead"), F("T2", "Bela Backup", "AR", "Mona Manager", "Team Lead"),
  F("A1", "Arun Agent", "AR", "Tina Lead"), F("A2", "Dora Direct", "AR", "Mona Manager"), F("P2", "Paula Postlead", "Posting", "Mona Manager", "Team Lead"), F("P1", "Percy Poster", "Posting", "Paula Postlead"), F("E1", "Eli Verifier", "Eligibility Verification", "Mona Manager")];
const J = (o) => new Response(JSON.stringify(o), { status: 200, headers: { "Content-Type": "application/json" } });
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock: async (url) => (String(url).includes("brahmastra_roster") ? J({ ok: true, rows: FEED }) : J({ ok: true, rows: [], holidays: [] })) });
const { as, tryOp, sha, app } = rig;
const DB = rig.backend.env.DB, rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results, run = (q, ...a) => DB.prepare(q).bind(...a).run();
await app.seedDemo(() => {});
const A = as((await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users, P = {}, id = (n) => users.find((x) => x.name === n).id;
for (const f of FEED) { const u = users.find((x) => x.name === f.name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw") }); P[f.name.split(" ")[0]] = as((await as(null)("auth.login", { email: u.email, passHash: await sha("pw") })).token); }
const names = async (p) => (await p("doubts.to")).people.map((x) => x.name);
const c1 = (await rows("SELECT id, client_id, claim_no, patient FROM claims WHERE claim_no <> '' AND state NOT IN ('excluded','closed') LIMIT 1"))[0];
await run("UPDATE clients SET ar_mode = 'person', ar_lead = ?, ar_backup = ?, posting_mode = 'person', posting_lead = ?, posting_backup = ?, active = 1 WHERE id = ?", id("Mona Manager"), id("Bela Backup"), id("Paula Postlead"), id("Mona Manager"), c1.client_id);
await run("UPDATE clients SET roster_names_json = ? WHERE id = ?", JSON.stringify(["Sunrise Eye Care"]), c1.client_id);
await run("UPDATE claims SET assigned_to = ?, state = 'assigned' WHERE id = ?", id("Arun Agent"), c1.id);
S("Who may ask whom");
{
  const a = await names(P.Arun); ok("an agent: their team lead first, then the backup; never the manager, even one set on the client", a[0] === "Tina Lead" && a.includes("Bela Backup") && !a.includes("Mona Manager") && !a.includes("Vera Vice"), a);
  const d = await names(P.Dora); ok("an agent right under a manager: the client's team leads, not the manager", d.includes("Bela Backup") && !d.includes("Mona Manager"), d);
  const p = await names(P.Percy); ok("a poster: Payment posting's lead only", p.join() === "Paula Postlead", p);
  const e = await names(P.Eli); ok("a verifier with no EV lead set: nobody, never the manager", e.length === 0, e);
  ok("a team lead: their manager", (await names(P.Tina)).join() === "Mona Manager", await names(P.Tina));
  const m = (await P.Mona("doubts.to")).people, k = m.findIndex((x) => x.any === "all"), act = (await rows("SELECT COUNT(*) AS n FROM users WHERE active = 1"))[0].n;
  ok("a manager: the Vice President first, then every user, their own team before the rest", m[0].name === "Vera Vice" && !m[0].any && m.length === act - 1 && m.slice(1, k).every((x) => x.any === "team") && m.slice(k).every((x) => x.any === "all") && ["Arun Agent", "Percy Poster", "Eli Verifier"].every((n) => m.slice(1, k).some((x) => x.name === n)), m);
  ok("the Vice President: every user", (await P.Vera("doubts.to")).people.length === act - 1);
  for (const n of ["Mona Manager", "Vera Vice", "Percy Poster"]) ok("the server refuses an agent asking " + n, !(await tryOp(() => P.Arun("doubts.ask", { kind: "general", text: "Do we work on 1 January?", to: id(n) }))).ok);
  await run("INSERT INTO attendance (user_id, day, status, at) VALUES (?, ?, 'out', 1)", id("Bela Backup"), new Date(Date.now() + 19800000).toISOString().slice(0, 10));
  ok("someone out today is marked", (await P.Arun("doubts.to")).people.find((x) => x.name === "Bela Backup").out === true);
}
S("Claim links");
{
  const f = await P.Arun("doubts.claim", { q: c1.claim_no }); ok("found by its number", f.claims.some((c) => c.id === c1.id), f);
  ok("found by its link", (await P.Arun("doubts.claim", { id: c1.id })).claims.length === 1);
  ok("no patient name goes back", !JSON.stringify(f).includes(c1.patient));
  ok("not for someone who may not open it", (await P.Percy("doubts.claim", { id: c1.id })).claims.length === 0 && (await P.Percy("doubts.claim", { q: c1.claim_no })).claims.length === 0);
  ok("nor may they put it on a doubt", !(await tryOp(() => P.Percy("doubts.ask", { kind: "claim", claims: [c1.id], text: "What about this claim?", to: id("Paula Postlead") }))).ok);
  ok("a claim doubt needs its claim", !(await tryOp(() => P.Arun("doubts.ask", { kind: "claim", text: "What about this claim?", to: id("Tina Lead") }))).ok);
  ok("a doubt needs words", !(await tryOp(() => P.Arun("doubts.ask", { kind: "general", text: "hm", to: id("Tina Lead") }))).ok);
}
S("Asked, sent up, answered");
const png = "iVBORw0KGgo=";
const q = await P.Arun("doubts.ask", { kind: "claim", claims: [c1.id], links: [c1.id], text: "Corrected claim or appeal for " + c1.claim_no + "?", to: id("Tina Lead"), files: [{ name: "a.png", type: "image/png", b64: png }] });
const todo = async (p) => (await p("notify.list")).items.filter((x) => x.view === "doubts");
{
  const l = await P.Tina("doubts.list"); ok("on the team lead's list, with the claim and the file", l.wait.length === 1 && l.wait[0].claims[0].id === c1.id && l.wait[0].msgs[0].files.length === 1, l);
  const n = await P.Tina("notify.list"); ok("a line on their To do, and the tab's number", n.items.some((x) => x.view === "doubts" && x.cat === "todo") && n.doubts.wait === 1, n.doubts);
  ok("the To do line has none of the doubt's words", !JSON.stringify(await todo(P.Tina)).includes("Corrected claim"));
  ok("nobody else sees it", !(await P.Bela("doubts.list")).wait.length && !(await P.Mona("doubts.list")).wait.length && !(await A("doubts.list")).past.length);
  const file = l.wait[0].msgs[0].files[0].id; ok("the file opens for the two of them only", (await P.Tina("doubts.file", { id: file })).b64 === png && !(await tryOp(() => P.Bela("doubts.file", { id: file }))).ok);
  ok("someone else cannot answer, nor the one who asked", !(await tryOp(() => P.Bela("doubts.answer", { id: q.id, text: "Appeal" }))).ok && !(await tryOp(() => P.Arun("doubts.answer", { id: q.id, text: "Appeal" }))).ok);
  await run("UPDATE doubts SET to_at = to_at - ? WHERE id = ?", 7 * 86400000, q.id); const late = await P.Tina("notify.list"); ok("red after 4 working hours", late.doubts.late === 1 && late.items.find((x) => x.view === "doubts").tone === "red");
  const u = await P.Tina("doubts.up", { id: q.id, text: "Please check" }); ok("sent up to the manager", u.to === "Mona Manager" && (await P.Mona("doubts.list")).wait.length === 1 && !(await P.Tina("doubts.list")).wait.length);
  ok("the team lead can no longer answer it", !(await tryOp(() => P.Tina("doubts.answer", { id: q.id, text: "Appeal" }))).ok);
  ok("the one who asked sees who has it, and is told", (await P.Arun("doubts.list")).mine[0].to_name === "Mona Manager" && (await todo(P.Arun)).some((x) => /sent your doubt up/.test(x.text)));
  await P.Mona("doubts.answer", { id: q.id, text: "Yes" });
  ok("a one word answer is fine; both are told", (await todo(P.Arun)).some((x) => /answered your doubt/.test(x.text)) && (await todo(P.Tina)).some((x) => /you sent up/.test(x.text)));
  const m = (await P.Arun("doubts.list")).mine[0]; ok("answered, with every message in order", m.status === "answered" && m.msgs.map((x) => x.kind).join() === "ask,up,answer" && (await P.Arun("notify.list")).doubts.answers === 1, m);
  ok("the team lead reads the answer too", (await P.Tina("doubts.list")).past[0].msgs.length === 3);
}
S("A manager asks a user");
{
  const g = await P.Mona("doubts.ask", { kind: "claim", claims: [c1.id], text: "Which box has the auth number?", to: id("Percy Poster") }), l = (await P.Percy("doubts.list")).wait;
  ok("it reaches them; a claim they may not open is its number only", g.to === "Percy Poster" && l.length === 1 && l[0].claims[0].no === c1.claim_no && !l[0].claims[0].id, l);
  await P.Percy("doubts.answer", { id: g.id, text: "Box 23" }); ok("the answer comes back", (await P.Mona("doubts.list")).mine[0].status === "answered");
  ok("asked again: the same user", (await P.Mona("doubts.again", { id: g.id, text: "And on the paper form?" })).to === "Percy Poster"); await P.Percy("doubts.up", { id: g.id });
  ok("they may send it to their team lead", (await P.Paula("doubts.list")).wait.length === 1); await P.Paula("doubts.answer", { id: g.id, text: "The same box" }); await P.Mona("doubts.close", { id: g.id });
  const u = await P.Tina("doubts.ask", { kind: "general", text: "Do we work on 1 January?", to: id("Mona Manager") }); ok("a manager sends up only to the person above, never to a user", !(await tryOp(() => P.Mona("doubts.up", { id: u.id, to: id("Arun Agent") }))).ok && (await P.Mona("doubts.up", { id: u.id })).to === "Vera Vice");
  ok("the Vice President has nobody to send it up to", !(await tryOp(() => P.Vera("doubts.up", { id: u.id }))).ok); await P.Vera("doubts.answer", { id: u.id, text: "No" });
}
S("Asked again, closed");
{
  const r = await P.Arun("doubts.again", { id: q.id, text: "Still not clear to me" }); ok("again goes to the team lead, not to the manager who answered", r.to === "Tina Lead" && (await P.Tina("doubts.list")).wait.length === 1 && !(await P.Mona("doubts.list")).wait.length, r);
  ok("not twice while it waits", !(await tryOp(() => P.Arun("doubts.again", { id: q.id, text: "Still not clear to me" }))).ok);
  ok("it can go up a second time", (await P.Tina("doubts.up", { id: q.id })).to === "Mona Manager"); await P.Mona("doubts.answer", { id: q.id, text: "Send a corrected claim" });
  ok("only the one who asked closes it", !(await tryOp(() => P.Tina("doubts.close", { id: q.id }))).ok && (await P.Arun("doubts.close", { id: q.id })).ok && (await P.Arun("notify.list")).doubts.answers === 0);
  const g = await P.Arun("doubts.ask", { kind: "workflow", text: "Who sends the EOB request?", to: id("Bela Backup") }); await run("UPDATE users SET active = 0 WHERE id = ?", id("Bela Backup"));
  ok("with someone who left: it says so, and asking again moves it", (await P.Arun("doubts.list")).mine.find((d) => d.id === g.id).gone && (await P.Arun("doubts.again", { id: g.id, text: "Who sends the EOB request?" })).to === "Tina Lead");
  ok("a verifier may open the page", (await tryOp(() => P.Eli("doubts.list"))).ok);
  ok("signed out: refused", !(await tryOp(() => as(null)("doubts.list"))).ok);
  ok("too long: refused with words", /too long/.test(JSON.stringify(await tryOp(() => P.Arun("doubts.ask", { kind: "general", text: "word ".repeat(500), to: id("Tina Lead") })))));
}
S("The page");
{
  const X = (n) => vm.runInContext(n, app), parts = X("doubtParts"), idIn = X("claimIdIn"), c = { id: "x", no: "CLM-1" };
  const t = parts("See CLM-1, not CLM-12 or ACLM-1", [c, { id: "y", no: "CLM-12" }]); ok("a claim's number is a link, the longer number first, not inside a word", t.parts.filter((p) => typeof p !== "string").map((p) => p.no).join() === "CLM-1,CLM-12" && t.parts.map((p) => p.no || p).join("") === "See CLM-1, not CLM-12 or ACLM-1", t);
  ok("one not in the words is listed under them", parts("Hello", [c]).rest.length === 1);
  ok("a claim's link is read, anything else is not", idIn("https://x.test/app/#/claim?claim_id=abc-1") === "abc-1" && idIn("#/claims?client_id=9") === "" && idIn("CLM-1") === "");
  const src = fs.readFileSync(REPO + "/app/app.jsx", "utf8"); ok("the tab is on the bar right after To do", /"bell", \["doubts", "Ask a doubt"\]/.test(src));
}
const bad = results.filter((x) => !x).length; console.log(`\n==== ${results.length - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
