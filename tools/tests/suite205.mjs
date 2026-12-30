/* Suite 205 (page 2.250.0; owner, 23 Dec 2026: "for submission this claim tab should be under Work & submission tab should be in front, same
   for posting"; "why do we have this desk list & dashboard two separate?"): the bar of each kind of team lead, and the desk's one page. */
import vm from "vm"; import fs from "fs"; import path from "path";
import { REPO } from "./rig.mjs";
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"); let bad = 0, n = 0;
const ok = (name, c, info) => { n++; if (!c) bad++; console.log((c ? "  PASS " : "  FAIL ") + name + (c || info === undefined ? "" : "  -> " + JSON.stringify(info))); };
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found: " + a); return src.slice(i, j); };
const kind = { ar: null, ev: null, posting: "posting", submission: "submission", both: "both" };
const box = { USER_NAV: [["queue", "My day"]], evOnlyUi: (m) => m.k === "ev", deskOf: (m) => kind[m.k], handoffTab: () => true, evTab: (m) => (m.k === "ev" ? [["dentalev", "Eligibility Verification"]] : []) };
vm.createContext(box);
vm.runInContext(cut("const DESK = {", "\n") + "\n" + cut("const leadKind = ", "\n") + "\n" + cut("const navFor = ", "\n/* The Reports tab") + "\nthis.navFor = navFor;", box);
const bar = (k, o) => box.navFor({ k, role: "supervisor", ...o }, null, null, null, null), names = (b) => b.map((x) => (Array.isArray(x) ? x[1] : x.g)).join("|"), work = (b) => b.find((x) => x.g === "Work").items.map((x) => x[1]).join("|");
for (const [k, tab] of [["submission", "Submission"], ["posting", "Payment posting"], ["both", "Posting & submission"]]) {
  ok(tab + ": its own desk is the first tab, Claims is off the bar", names(bar(k)) === tab + "|Work|Audit|Live|SLA|Reports|Manage", names(bar(k)));
  ok(tab + ": Claims is inside Work, the desk is not there twice", work(bar(k)) === "Needs attention|Claims|Escalation tracker", work(bar(k)));
}
ok("AR and the admin: as before", names(bar("ar")) === "Work|Claims|Audit|Live|SLA|Reports|Manage" && /Posting & submission/.test(work(bar("ar"))) && !/Claims/.test(work(bar("ar"))), [names(bar("ar")), work(bar("ar"))]);
ok("EV: as before", names(bar("ev")) === "Work|Claims|Audit|Live|SLA|Reports|Manage" && /Eligibility Verification/.test(work(bar("ev"))), [names(bar("ev")), work(bar("ev"))]);
ok("the desk page: AR claims and the regular ones, no Dashboard board", /aria-label="Desk board">\{\[\["desk", "AR claims", openN\], \["ledger", DESK_REGULAR\[desk\] \|\| "Regular claims", regN\]\]\.map/.test(src) && !/board === "dash" \?/.test(src));
ok("the team's numbers are a box over the list, on the list's client, for team leads", /desk && me\.role === "supervisor" && <DeskDashboard ctx=\{ctx\} desk=\{desk\} box client=\{clientId\} startOpen=\{!!params && params\.board === "dash"\} \/>/.test(src) && /<h3>Team numbers<\/h3>/.test(src));
console.log(`\n${n - bad} of ${n} passed`); process.exit(bad ? 1 : 0);
