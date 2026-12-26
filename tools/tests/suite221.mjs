/* Suite 221 (server 2.235.0 / page 2.271.0; owner, 25 Dec 2026): the sticky note. Every kind of user has one, it is only theirs, nothing
   typed in two places is lost, and the page has no Save button. Made-up people only. */
import fs from "fs"; import vm from "vm";
import { makeRig, REPO } from "./rig.mjs";
const results = []; const S = (n) => console.log("\n## " + n);
const ok = (name, cond, info) => { results.push(!!cond); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 600))); };
const F = (emp_id, name, department, reports_to, position = "Agent") => ({ emp_id, name, position, function: "Operations", department, also_in_departments: "", status: "Working", project: "Sunrise Eye Care", also_on_projects: "", reports_to, shift: "", location: "Pune", doj: "2024-01-05", email: name.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com" });
const FEED = [F("M1", "Mona Manager", "AR", "", "Manager"), F("T1", "Tina Lead", "AR", "Mona Manager", "Team Lead"), F("A1", "Arun Agent", "AR", "Tina Lead"), F("P1", "Percy Poster", "Posting", "Mona Manager"), F("S1", "Sia Submitter", "Submission", "Mona Manager"), F("E1", "Eli Verifier", "Eligibility Verification", "Mona Manager")];
const J = (o) => new Response(JSON.stringify(o), { status: 200, headers: { "Content-Type": "application/json" } });
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock: async (url) => (String(url).includes("brahmastra_roster") ? J({ ok: true, rows: FEED }) : J({ ok: true, rows: [], holidays: [] })) });
const { as, tryOp, sha, app } = rig;
const DB = rig.backend.env.DB, rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const A = as((await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users, P = {};
for (const f of FEED) { const u = users.find((x) => x.name === f.name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw") }); P[f.name] = as((await as(null)("auth.login", { email: u.email, passHash: await sha("pw") })).token); }
S("Every account has its own");
for (const [n, me] of [["the admin", A], ...Object.entries(P)]) {
  const e = await tryOp(() => me("sticky.get", {})), s = await tryOp(() => me("sticky.save", { text: "note of " + n, base: 0, tab: "t1" })), g = await tryOp(() => me("sticky.get", {}));
  ok(n + ": empty at first, saved, read again", e.ok && e.r.text === "" && s.ok && g.ok && g.r.text === "note of " + n && g.r.at === s.r.at, [e, s, g]);
}
const arun = P["Arun Agent"], aid = users.find((u) => u.name === "Arun Agent").id;
ok("nobody reads another's, the admin included", (await A("sticky.get", { user_id: aid, id: aid })).text === "note of the admin");
await A("sticky.save", { user_id: aid, id: aid, text: "admin again", base: (await A("sticky.get")).at, tab: "t1" });
ok("nor writes it", (await arun("sticky.get")).text === "note of Arun Agent");
ok("signed out: refused", !(await tryOp(() => as(null)("sticky.get", {}))).ok && !(await tryOp(() => as(null)("sticky.save", { text: "x" }))).ok);
S("Typed in two places");
{
  const g = await arun("sticky.get"), one = await arun("sticky.save", { text: "from the first page", base: g.at, tab: "t1" });
  const two = await arun("sticky.save", { text: "from the second page", base: g.at, tab: "t2" });
  ok("the second page is told, and nothing is written over", two.conflict && two.text === "from the first page" && two.at === one.at && (await arun("sticky.get")).text === "from the first page", two);
  ok("then it saves on the new copy", !(await arun("sticky.save", { text: "both", base: two.at, tab: "t2" })).conflict);
  const same = await arun("sticky.save", { text: "both, more", base: one.at, tab: "t2" }); ok("a page whose last answer was lost still saves", !same.conflict && (await arun("sticky.get")).text === "both, more", same);
  ok("it can be emptied", !(await arun("sticky.save", { text: "", base: same.at, tab: "t2" })).conflict && (await arun("sticky.get")).text === "");
}
S("Limits and leaving");
{
  const long = await tryOp(() => arun("sticky.save", { text: "x".repeat(10001), base: 0, tab: "t2" })); ok("over 10,000 characters: refused with words, not cut", !long.ok && /Your note is too long/.test(JSON.stringify(long)), long);
  ok("not text: refused", !(await tryOp(() => arun("sticky.save", { text: 5, tab: "t2" }))).ok);
  ok("one row a person", (await rows("SELECT COUNT(*) AS n FROM sticky_notes WHERE user_id = ?", aid))[0].n === 1);
  const d = await tryOp(() => A("users.delete", { id: aid })); ok("a deleted account's note goes too", d.ok && (await rows("SELECT COUNT(*) AS n FROM sticky_notes WHERE user_id = ?", aid))[0].n === 0, d);
}
S("The page");
{
  const join = vm.runInContext("stickyJoin", app);
  ok("two texts are both kept, none twice", join("aa", "bb") === "aa\n\nbb" && join("aa", "aa bb") === "aa bb" && join("aa bb", "bb") === "aa bb" && join("", "bb") === "bb" && join("aa", "") === "aa");
  const src = fs.readFileSync(REPO + "/app/app.jsx", "utf8"), c = src.slice(src.indexOf("const STICKY_MAX"), src.indexOf("function Shell("));
  ok("no Save button", !/<button[^>]*>\s*Save/.test(c));
  ok("the words are never kept on the computer", !/(localStorage|sessionStorage)\.setItem\([^)]*text/.test(c));
  ok("not in a feedback screenshot", /classList\.contains\("sticky"\)/.test(src));
}
{
  const css = fs.readFileSync(REPO + "/index.html", "utf8"), look = (q) => { const m = css.split("\n").find((l) => l.startsWith(q + "{position:fixed")); return m && m.slice(q.length).replace(/top:[^;]+;/, ""); };
  ok("the side tabs are one set: Feedback and My note have the same look, Workflow only its own place (owner, 26 Dec 2026)", look(".fb-tab") && look(".fb-tab") === look(".note-tab") && /^\.fb-tab\.wf-tab\{top:[^;}]+\}$/m.test(css));
}
const bad = results.filter((x) => !x).length; console.log(`\n==== ${results.length - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
