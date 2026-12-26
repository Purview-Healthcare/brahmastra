/* Suite 222 (server 2.236.0 / page 2.272.0; owner, 26 Dec 2026: "here give filters"): the To do tab's filters. The feedback lines carry
   every name and their due time, a team task its due time, and the page's find / type / when rules. Made-up people only. */
import fs from "fs"; import vm from "vm";
import { makeRig, REPO } from "./rig.mjs";
let n = 0, bad = 0; const ok = (name, c, x) => { n++; if (!c) bad++; console.log((c ? "  PASS " : "  FAIL ") + name + (c || x === undefined ? "" : "  -> " + JSON.stringify(x).slice(0, 700))); };
const F = (emp_id, name, department, reports_to, position = "Agent") => ({ emp_id, name, position, function: "Operations", department, also_in_departments: "", status: "Working", project: "Sunrise Eye Care", also_on_projects: "", reports_to, shift: "", location: "Pune", doj: "2024-01-05", email: name.toLowerCase().replace(/ /g, ".") + "@purview-healthcare.com" });
const TEAM = ["Ana One", "Ben Two", "Cara Three", "Dev Four", "Eva Five"];
const FEED = [F("M1", "Mona Manager", "AR", "", "Manager"), F("T1", "Tina Lead", "AR", "Mona Manager", "Team Lead"), ...TEAM.map((x, i) => F("A" + i, x, "AR", "Tina Lead"))];
const J = (o) => new Response(JSON.stringify(o), { status: 200, headers: { "Content-Type": "application/json" } });
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock: async (url) => (String(url).includes("brahmastra_roster") ? J({ ok: true, rows: FEED }) : J({ ok: true, rows: [], holidays: [] })) });
const { as, sha, app } = rig, DB = rig.backend.env.DB, sql = (q, ...a) => DB.prepare(q).bind(...a).run();
await app.seedDemo(() => {});
const A = as((await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users, id = (x) => users.find((u) => u.name === x).id, login = async (x) => { await as(null)("auth.firstPassword", { user_id: id(x), passHash: await sha("pw") }); return as((await as(null)("auth.login", { email: users.find((u) => u.name === x).email, passHash: await sha("pw") })).token); };
const T = await login("Tina Lead"), M = await login("Mona Manager"), now = Date.now(), H = 3600000, D = 24 * H;

console.log("\n## The server");
const fb = (k, who, kind, due) => sql("INSERT INTO people_fb (id, user_id, kind, day, stage, lead_id, due_at, at) VALUES (?,?,?,?,'observation',?,?,?)", k, id(who), kind, "2026-01-0" + (kind === "week" ? 5 : 6), id("Tina Lead"), due, now);
for (const [i, x] of TEAM.entries()) await fb("d" + i, x, "day", now + 2 * D);
await fb("w0", "Ana One", "week", now - D);
await T("bell.add", { text: "Call the fee schedule desk" }); await T("bell.add", { text: "Send the leave plan", remind: "tomorrow" });
const items = (await T("notify.list")).items, day = items.find((x) => /^fb:day/.test(x.key)), week = items.find((x) => /^fb:week_missed/.test(x.key));
ok("a feedback line has all 5 names, though it shows 3", day && day.people.length === 5 && /and 2 more/.test(day.sub), day);
ok("and its due time", day && day.due === now + 2 * D && week && week.due === now - D, [day, week]);
const lead = (await M("notify.list")).items.find((x) => /^fb:lead/.test(x.key)); ok("the manager's line has the team lead's name", lead && lead.people[0] === "Tina Lead", lead);

console.log("\n## The page's rules");
const src = fs.readFileSync(REPO + "/app/app.jsx", "utf8"), line = (a, b) => { const i = src.indexOf(a), e = src.indexOf(b, i); if (i < 0 || e < 0) throw new Error("not found: " + a); return src.slice(i, e); };
const box = {}; vm.createContext(box); vm.runInContext(line("const BELL_CATS", "const bellOwn") + line("const istDay = (ms)", "\n") + "\n" + line("const BELL_WHEN", "function Bell(") + "\nthis.R = { bellType, bellHit };", box);
const { bellType, bellHit } = box.R, all = { q: "", type: "", when: "" }, hits = (f) => items.filter((x) => bellHit(x, { ...all, ...f }, now)).map((x) => x.text);
ok("no filter: every line", hits({}).length === items.length);
ok("a name the line does not show is found", hits({ q: "eva" }).length === 1 && hits({ q: "EVA five" })[0] === day.text, hits({ q: "eva" }));
ok("every word must be there", !hits({ q: "eva zzz" }).length);
ok("types", bellType(day) === "Daily feedback" && bellType(week) === "Weekly review" && bellType(lead) === "Team lead missed" && items.filter((x) => bellType(x) === "My own task").length === 2 && bellType({ id: "1", view: "claim", key: "todo:1" }) === "Claim reminder" && bellType({ key: "x", cat: "desks" }) === "Desks", items.map(bellType));
ok("type picks its own lines", hits({ type: "Daily feedback" }).join() === day.text);
ok("late: the missed one, not the one still to send", hits({ when: "late" }).includes(week.text) && !hits({ when: "late" }).includes(day.text), hits({ when: "late" }));
ok("next 7 days: feedback and the reminder, not the late one", hits({ when: "week" }).includes(day.text) && hits({ when: "week" }).includes("Send the leave plan") && !hits({ when: "week" }).includes(week.text));
ok("no date: the plain task", hits({ when: "none" }).includes("Call the fee schedule desk") && !hits({ when: "none" }).includes(day.text));
const noon = Date.parse("2026-12-26T06:30:00Z"), W = (d, when) => bellHit({ key: "k", text: "t", due: Date.parse(d) }, { ...all, when }, noon);
ok("India days: 11:30 PM is today, 00:30 is not", W("2026-12-26T18:00:00Z", "today") && !W("2026-12-26T19:00:00Z", "today"));
ok("7 days counts today, not the 8th", W("2027-01-01T18:00:00Z", "week") && !W("2027-01-01T19:00:00Z", "week"));
ok("a red line with no date is late, an amber one is not", bellHit({ key: "k", text: "t", tone: "red" }, { ...all, when: "late" }, noon) && !bellHit({ key: "k", text: "t", tone: "amber" }, { ...all, when: "late" }, noon));
console.log(`\n==== suite222: ${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
