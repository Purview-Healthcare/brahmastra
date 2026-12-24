/* Suite 118 (owner, 15 Dec 2026, page 2.166.0): Live is a tab of its own (Floor now, Inventory); Reports is one tab, each report
   in one place only. Owner, 16 Dec 2026 (page 2.180.0): no Compare tab; the compare is People - Stack Rank's Compare with, the
   inventory compare is on Live › Inventory. */
import fs from "fs"; import path from "path";
import { REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name); };
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
const rules = fs.readFileSync(path.join(REPO, "docs/rules/02-dashboard-and-sla.md"), "utf8");
const pagesM = src.match(/const REPORT_PAGES = \[([\s\S]*?)\];/);
const pages = pagesM ? [...pagesM[1].matchAll(/\["(\w+)", "([^"]+)"/g)].map((m) => [m[1], m[2]]) : [];
const subsM = src.match(/const REPORT_SUBS = \{([\s\S]*?)\};/);
const subs = subsM ? [...subsM[1].matchAll(/\["(\w+)", "([^"]+)"\]/g)].map((m) => m[2]) : [];

S("The bar");
ok("one bar for every team lead (owner, 23 Dec 2026): Work, Claims, Audit, Live, SLA, Reports, Manage", /\{ g: "Work", items: work \}, \.\.\.\(front \? \[\] : \[\["claims", "Claims"\]\]\), \["qaaudit", "Audit"\], \["live", "Live"\], \["sla", "SLA"\], \["dashboard", "Reports"\], \{ g: "Manage"/.test(src));
ok("no Reports drop-down menu any more", !/\{ g: "Reports"/.test(src));

S("Reports: three sub tabs");
ok("People - Stack Rank, Feedback, Sasha's Third Eye, Client 360 report, RACI (no Compare tab, no SLA)", pages.map((x) => x[1]).join("|") === "People - Stack Rank|Feedback|Sasha's Third Eye|Client 360 report|RACI");
ok("Sasha's Third Eye only once among the sub tabs and their inner tabs", [...pages.map((x) => x[1]), ...subs].filter((l) => l === "Sasha's Third Eye").length === 2 && !/dashboard: \[\["scorecard"/.test(src));
ok("no label shows twice", (() => { const l = pages.map((x) => x[1]); return new Set(l).size === l.length; })());
ok("Client 360 report is its own sub tab beside Sasha's Third Eye (owner 17 Dec 2026), not inside SLA", !/sla: \[\["sla", "SLA"\]/.test(src) && /page === "c360report" \? <DashClientReport/.test(src) && /dashTab\(nav\.params\) === "report" \? "c360report"/.test(src));
ok("People - Stack Rank shows the Stack report with its Compare with", /<StackReportTab \{\.\.\.props\} \/>/.test(src) && /const STK_CMP = \[\["off", "Off"\], \["week", "Last week"\], \["last", "Last month"\], \["pick", "Pick month"\], \["dates", "Custom dates"\]\];/.test(src) && !/noCompare \/>/.test(src.replace(/<InventoryStatusTab \{\.\.\.props\} noCompare \/>/g, "")));
ok("the pages inside Reports keep the Reports tab lit", /const REPORT_VIEWS = \["peoplefb", "thirdeye", "c360report", "raci", "compare", "insights"\];/.test(src) && /REPORT_VIEWS\.includes\(view\) \? "dashboard"/.test(src));

S("Compare: one place for each");
ok("no Compare page, no Insights page any more", !/function CompareAllView/.test(src) && !/function InsightsView/.test(src));
ok("the Stack report's compare: stack.compare, What changed, Copy for 1:1s, an Excel", /useRpc\("stack\.compare", \{ a, b \}/.test(src) && /What changed/.test(src) && /Copy for 1:1s/.test(src) && /Excel of the compare/.test(src));
ok("a month under way against the same days of the other month", /if \(!d\.current\) return \{ a: \{ month: d\.month \}, b: \{ month: other \} \};/.test(src));
ok("an old Compare or Insights link opens People - Stack Rank on Last month", /\(view === "compare" \|\| view === "insights"\) && me\.role === "supervisor" \? <ReportsPage \{\.\.\.props\} page="dashboard" params=\{\{ \.\.\.\(props\.params \|\| \{\}\), cmp: "last" \}\} \/>/.test(src));

S("Live: its own tab");
ok("every team lead has Live; Payment posting's is the posters right now, no longer a Dashboard tab (owner, 23 Dec 2026)", /s\.cur === "posting" \? <PostFloorNow \{\.\.\.props\} clientId=\{liveClient\} setClientId=\{setLiveClient\} \/> : <LivePeople ctx=\{props\.ctx\} scope=\{s\.cur\} clientId=\{liveClient\}/.test(src) && !/\["floor", "Floor now"\]/.test(src));
ok("Floor now and Inventory", /const LIVE_PAGES = \[\["live", "Floor now"[^\]]*\], \["portfolio", "Inventory"/.test(src));
ok("Live › Inventory has the inventory compare", /\{page === "portfolio" \? <InventoryStatusTab \{\.\.\.props\} \/> :/.test(src) && /\{!props\.noCompare && <InventoryCompare clientId=\{clientId\} \/>\}/.test(src));
ok("an old Portfolio link lights Live", /portfolio: "live"/.test(src) && /view === "portfolio" && me\.role === "supervisor" \? <LivePage \{\.\.\.props\} page="portfolio" \/>/.test(src));

S("Ctrl+K and the rules");
ok("Ctrl+K lists the sub tabs by name", /"Reports › " \+ l/.test(src) && /\["portfolio", "Live › Inventory"\]/.test(src) && /pages=\{cmdkPages\(/.test(src));
ok("the rules say it", /## The Live tab and the Reports tab/.test(rules) && /each report is in one place only|Each report is in one place only/.test(rules) && /No Compare tab/.test(rules) && /Compare with/.test(rules));

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
