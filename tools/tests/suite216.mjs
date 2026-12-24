/* Suite 216 (page 2.265.0; owner, 24 Dec 2026: "we can just add everything to one line & categorize it"): the Claims page's top is
   one line in named groups, the same line on Entries, and Entries has its dates. Read from the page's source. */
import fs from "fs";
import { REPO } from "./rig.mjs";
const results = []; const ok = (name, cond, info) => { results.push(!!cond); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 600))); };
const src = fs.readFileSync(REPO + "/app/app.jsx", "utf8"), css = fs.readFileSync(REPO + "/index.html", "utf8");
const fn = (n) => { const i = src.indexOf("function " + n + "("); return src.slice(i, src.indexOf("\nfunction ", i + 10)); };
const cv = fn("ClaimsView"), rv = fn("ReportsView"), bar = cv.slice(cv.indexOf("const bar = "), cv.indexOf("  return (\n    <div className=\"stack\">"));
const at = (...xs) => { const p = xs.map((x) => bar.indexOf(x)); return p.every((v, i) => v >= 0 && (!i || v > p[i - 1])); };
ok("one line: title, Show, client, Priority, Upload, Download, in that order", at("<h1", 'label="Show"', "{where}", 'label="Priority"', 'label="Upload"', 'label="Download"'));
ok("each button is in its group", at('label="Priority"', "<AllocationLogicButton", "Priority changes", 'label="Upload"', "Apply a review file", 'label="Download"', "{down}"));
ok("AR's groups are AR's only, the review file a team lead's only", /\{lk === "ar" && <BarGroup label="Priority">/.test(bar) && /\{lk === "ar" && me\.role === "supervisor" && <BarGroup label="Upload">/.test(bar));
ok("Claims and Entries use the same line", (cv.match(/\bbar\(</g) || []).length === 1 && /<ReportsView ctx=\{ctx\} bar=\{bar\} \/>/.test(cv) && (rv.match(/\bbar\(</g) || []).length === 1);
ok("the title is on the page once", (cv.match(/<h1/g) || []).length === 1 && !/<h1/.test(rv));
ok("Entries: any dates can be picked, and they reach the list and the download", /<DateRange [^\n]*value=\{f\.range\}/.test(rv) && (rv.match(/from_ms: dayBounds\(f\.from\)\[0\]/g) || []).length === 2);
ok("Priority changes opens on Entries too", cv.indexOf("<PriorityLogModal") > cv.lastIndexOf("</>}"));
ok("the groups wrap on small screens", /\.claims-bar\{display:flex;flex-wrap:wrap/.test(css) && /@media\(max-width:1240px\)\{\.cb-g\{/.test(css));
const failed = results.filter((x) => !x).length;
console.log(`\n==== ${results.length - failed} passed, ${failed} failed ====`);
process.exit(failed ? 1 : 0);
