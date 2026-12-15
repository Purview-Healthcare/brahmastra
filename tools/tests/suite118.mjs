/* Suite 118 (owner, 15 Dec 2026, page 2.166.0): Live is a tab of its own (Floor now, Inventory); Reports is one tab with four
   sub tabs (People - Stack Rank, SLA, Sasha's Third Eye, Compare), each report in one place only; Compare holds every compare. */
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
ok("Work, Claims, Audit, Live, Reports, Manage", /\[\{ g: "Work", items: work \}, \["claims", "Claims"\], \["qaaudit", "Audit"\], \["live", "Live"\], \["dashboard", "Reports"\], \{ g: "Manage"/.test(src));
ok("no Reports drop-down menu any more", !/\{ g: "Reports"/.test(src));

S("Reports: four sub tabs");
ok("People - Stack Rank, SLA, Sasha's Third Eye, Compare", pages.map((x) => x[1]).join("|") === "People - Stack Rank|SLA|Sasha's Third Eye|Compare");
ok("Sasha's Third Eye only once among the sub tabs and their inner tabs", [...pages.map((x) => x[1]), ...subs].filter((l) => l === "Sasha's Third Eye").length === 2 && !/dashboard: \[\["scorecard"/.test(src));
ok("no label shows twice", (() => { const l = pages.map((x) => x[1]); return new Set(l).size === l.length; })());
ok("SLA holds SLA and the Client 360 report", /sla: \[\["sla", "SLA"\], \["c360", "Client 360 report"\]\]/.test(src));
ok("People - Stack Rank shows the Stack report without its compare", /<StackReportTab \{\.\.\.props\} noCompare \/>/.test(src) && /\{!noCompare && <PeopleCompare me=\{me\} \/>\}/.test(src));
ok("the pages inside Reports keep the Reports tab lit", /const REPORT_VIEWS = \["sla", "thirdeye", "compare", "insights"\];/.test(src) && /REPORT_VIEWS\.includes\(view\) \? "dashboard"/.test(src));

S("Compare: every compare in one place");
ok("people, inventory and Insights", /function CompareAllView[\s\S]{0,400}<PeopleCompare me=\{me\} startOn \/>[\s\S]{0,80}<InventoryCompare clientId="" startOn \/>[\s\S]{0,200}<InsightsView \{\.\.\.props\} \/>/.test(src));
ok("the inventory compare starts on (week) there", /return startOn && m === "off" \? "week" : m;/.test(src));
ok("an old Insights link opens Compare", /\(view === "compare" \|\| view === "insights"\) && me\.role === "supervisor" \? <ReportsPage \{\.\.\.props\} page="compare" \/>/.test(src));

S("Live: its own tab");
ok("Floor now and Inventory", /const LIVE_PAGES = \[\["live", "Floor now"[^\]]*\], \["portfolio", "Inventory"/.test(src));
ok("Live › Inventory without its compare", /<InventoryStatusTab \{\.\.\.props\} noCompare \/>/.test(src) && /\{!props\.noCompare && <InventoryCompare clientId=\{clientId\} \/>\}/.test(src));
ok("an old Portfolio link lights Live", /portfolio: "live"/.test(src) && /view === "portfolio" && me\.role === "supervisor" \? <LivePage \{\.\.\.props\} page="portfolio" \/>/.test(src));

S("Ctrl+K and the rules");
ok("Ctrl+K lists the sub tabs by name", /"Reports › " \+ l/.test(src) && /\["portfolio", "Live › Inventory"\]/.test(src) && /pages=\{cmdkPages\(/.test(src));
ok("the rules say it", /## The Live tab and the Reports tab/.test(rules) && /each report is in one place only|Each report is in one place only/.test(rules) && /\*\*Compare\*\*/.test(rules));

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
