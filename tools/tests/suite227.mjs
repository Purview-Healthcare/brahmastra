/* Suite 227 (server 2.243.0 / page 2.287.0; owner, 28 Dec 2026): the New Year wish. Saved on 1 January, shown back only to its own person from
   31 December of that year till 7 January, once. Made-up people only. */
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
const admin = { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") };
let A = as((await as(null)("auth.login", admin)).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users, id = (n) => users.find((x) => x.name === n).id;
for (const f of FEED) await as(null)("auth.firstPassword", { user_id: id(f.name), passHash: await sha("pw") });
const real = Date.now, at = (iso) => { Date.now = () => Date.parse(iso) + (real() % 1000); };
const people = async () => { const P = { admin: as((await as(null)("auth.login", admin)).token) }; for (const f of FEED) P[f.name] = as((await as(null)("auth.login", { email: f.email, passHash: await sha("pw") })).token); return P; };
try {
  S("1 January: everyone can make a wish");
  at("2027-01-01T04:00:00Z"); let P = await people();
  for (const n of Object.keys(P)) { const r = await tryOp(() => P[n]("wish.save", { text: "  wish of   " + n + " " })); ok(n + ": saved", r.ok, r); }
  ok("kept clean, for 2027", (await rows("SELECT text, year FROM ny_wishes WHERE user_id = ?", id("Arun Agent")))[0].text === "wish of Arun Agent" && (await rows("SELECT DISTINCT year FROM ny_wishes"))[0].year === 2027);
  await P["Arun Agent"]("wish.save", { text: "a second wish" });
  ok("the last wish counts, one row a person", (await rows("SELECT text FROM ny_wishes WHERE user_id = ?", id("Arun Agent"))).map((x) => x.text).join() === "a second wish");
  ok("empty, too long or not text: refused", !(await tryOp(() => P.admin("wish.save", { text: "  " }))).ok && !(await tryOp(() => P.admin("wish.save", { text: "x".repeat(61) }))).ok && !(await tryOp(() => P.admin("wish.save", { text: 5 }))).ok);
  ok("signed out: refused", !(await tryOp(() => as(null)("wish.save", { text: "x" }))).ok && !(await tryOp(() => as(null)("wish.due", {}))).ok);
  ok("it does not come back yet", (await P["Arun Agent"]("wish.due")).wish === null);
  at("2027-06-10T04:00:00Z"); P = await people(); ok("nor in June, and no new wish then", (await P["Arun Agent"]("wish.due")).wish === null && !(await tryOp(() => P["Arun Agent"]("wish.save", { text: "late" }))).ok);
  S("31 December: it comes back");
  at("2027-12-30T18:29:00Z"); P = await people(); ok("not a minute before 31 December in India", (await P["Arun Agent"]("wish.due")).wish === null);
  at("2027-12-30T18:31:00Z"); P = await people();
  const w = (await P["Arun Agent"]("wish.due", { user_id: id("Tina Lead") })).wish; ok("only the person's own wish", w && w.text === "a second wish" && w.year === 2027, w);
  ok("the admin gets their own, not another's", (await P.admin("wish.due", { user_id: id("Arun Agent") })).wish.text === "wish of admin");
  ok("a wrong answer is refused", !(await tryOp(() => P["Arun Agent"]("wish.answer", { year: 2027, answer: "maybe" }))).ok);
  await P["Arun Agent"]("wish.answer", { year: 2027, answer: "yes" }); ok("answered: it does not come again; the others still have theirs", (await P["Arun Agent"]("wish.due")).wish === null && (await P["Tina Lead"]("wish.due")).wish.text === "wish of Tina Lead");
  at("2028-01-05T04:00:00Z"); P = await people(); ok("someone on leave still gets it till 7 January", (await P["Percy Poster"]("wish.due")).wish.text === "wish of Percy Poster");
  at("2028-01-08T04:00:00Z"); P = await people(); ok("not after that", (await P["Percy Poster"]("wish.due")).wish === null);
  const d = await tryOp(() => P.admin("users.delete", { id: id("Arun Agent") })); ok("a deleted account's wish goes too", d.ok && !(await rows("SELECT 1 FROM ny_wishes WHERE user_id = ?", id("Arun Agent"))).length, d);
} finally { Date.now = real; }
S("The page");
{
  const src = fs.readFileSync(REPO + "/app/app.jsx", "utf8"), nyl = fs.readFileSync(REPO + "/lib/newyear.js", "utf8"), days = vm.runInContext("wishDays", app);
  ok("asks the server only 31 Dec to 7 Jan, India time", !days(new Date("2027-12-30T18:29:00Z")) && days(new Date("2027-12-30T18:31:00Z")) && days(new Date("2028-01-07T18:29:00Z")) && !days(new Date("2028-01-07T18:31:00Z")));
  ok("the wish waits in this tab only and is taken once", nyl.includes("sessionStorage.setItem(WISH_KEY") && !/localStorage\.setItem\(WISH_KEY/.test(nyl) && src.includes("sessionStorage.removeItem(WISH_KEY)"));
}
const bad = results.filter((x) => !x).length; console.log(`\n==== ${results.length - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
