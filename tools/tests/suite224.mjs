/* Suite 224 (server 2.240.0 / page 2.278.0; the 27 Dec 2026 bug test, after the 26 Dec changes): Ask a doubt calls only a manager "Your manager",
   an answer's line opens where the answer is, an account number typed whole comes first, what is typed is kept, and a link opened while
   signed out is kept until after the sign-in. Made-up people only. */
import fs from "fs";
import { makeRig, REPO } from "./rig.mjs";
const results = []; const S = (n) => console.log("\n## " + n);
const ok = (name, cond, info) => { results.push(!!cond); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 600))); };
const F = (emp_id, name, reports_to, position = "Agent") => ({ emp_id, name, position, function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "Sunrise Eye Care", also_on_projects: "", reports_to, shift: "", location: "Pune", doj: "2024-01-05", email: name.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com" });
const FEED = [F("M1", "Mona Manager", "", "Manager"), F("T1", "Tina Lead", "Mona Manager", "Team Lead"), F("S1", "Esha Expert", "Tina Lead", "SME"), F("A1", "Arun Agent", "Tina Lead")];
const J = (o) => new Response(JSON.stringify(o), { status: 200, headers: { "Content-Type": "application/json" } });
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock: async (url) => (String(url).includes("brahmastra_roster") ? J({ ok: true, rows: FEED }) : J({ ok: true, rows: [], holidays: [] })) });
const { as, sha, app } = rig, DB = rig.backend.env.DB, run = (q, ...a) => DB.prepare(q).bind(...a).run();
await app.seedDemo(() => {});
const A = as((await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users, P = {}, id = (n) => users.find((x) => x.name === n).id;
for (const f of FEED) { await as(null)("auth.firstPassword", { user_id: id(f.name), passHash: await sha("pw") }); P[f.name.split(" ")[0]] = as((await as(null)("auth.login", { email: f.email, passHash: await sha("pw") })).token); }
S("Who is called a manager");
{
  const s = (await P.Esha("doubts.to")).people[0], t = (await P.Tina("doubts.to")).people[0];
  ok("an SME under a team lead: the team lead is not called their manager", s.name === "Tina Lead" && s.why === "You report to them", s);
  ok("a team lead's manager is", t.name === "Mona Manager" && t.why === "Your manager", t);
}
S("A line in To do opens where the answer is");
{
  const own = await P.Tina("doubts.ask", { kind: "general", text: "Can we appeal two times?", to: id("Mona Manager") }); await P.Mona("doubts.answer", { id: own.id, text: "Yes" });
  const up = await P.Arun("doubts.ask", { kind: "general", text: "Who sends the EOB request?", to: id("Tina Lead") }); await P.Tina("doubts.up", { id: up.id }); await P.Mona("doubts.answer", { id: up.id, text: "Posting" });
  const n = (await P.Tina("notify.list")).items.filter((x) => x.view === "doubts"), a = n.find((x) => /answered your doubt/.test(x.text)), b = n.find((x) => /you sent up/.test(x.text));
  ok("the answer to their own doubt: I asked", a && a.params && a.params.tab === "ask", a); ok("the answer to one they sent up: Answered", b && b.params && b.params.tab === "past", b);
  ok("the agent: their own page", (await P.Arun("notify.list")).items.filter((x) => x.view === "doubts").every((x) => x.params.tab === "ask"));
}
S("An account number typed whole comes first");
{
  const cs = (await DB.prepare("SELECT id FROM claims WHERE state NOT IN ('excluded', 'closed') LIMIT 70").all()).results;
  for (let i = 0; i < cs.length; i++) await run("UPDATE claims SET assigned_to = ?, state = 'assigned', claim_no = ?, account_no = ? WHERE id = ?", id("Arun Agent"), i ? "4455" + String(100 + i) : "ZZ-1", i ? "B" + i : "4455", cs[i].id);
  const r = await A("doubts.claim", { q: "4455" }); ok("before the claim numbers that only contain it (" + cs.length + " claims)", cs.length > 62 && r.claims[0] && r.claims[0].no === "ZZ-1", r);
}
S("The page");
{
  const src = fs.readFileSync(REPO + "/app/app.jsx", "utf8");
  ok("a link opened while signed out is kept until after the sign-in", src.includes("if (!(linkRef.current && navRef.current.view)) go("));
  ok("after signing out the next person starts on their own page", /setPalCoach\(null\);\s*try \{ history\.replaceState\(null, "", "#\/"\)/.test(src));
  ok("what is typed in Ask a doubt is kept, by person", ['me.id + ":new"', 'me.id + ":" + d.id', 'me.id + ":about"'].every((x) => src.includes("useDoubtDraft(" + x)));
  ok("the admin and the Vice President get no form that cannot be sent", src.includes("Nobody is above you to ask."));
  ok("My note's tab is left out of a feedback screenshot, like the other side tabs", src.includes('el.classList.contains("note-tab")'));
}
const bad = results.filter((x) => !x).length; console.log(`\n==== ${results.length - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
