/* Suite 228 (page 2.289.0; owner, 28 Dec 2026): the Ledger board's filters are few and have the Excel's own titles. The titles are
   checked against the ledger's Excel layout in worker.js, so a renamed column cannot drift from the page. */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const src = fs.readFileSync(path.join(ROOT, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(ROOT, "worker.js"), "utf8");
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log("  ok   " + n); } else { fail++; console.log("  FAIL " + n + (x === undefined ? "" : " :: " + JSON.stringify(x).slice(0, 400))); } };
const layout = JSON.parse(W.match(/^const LEDGER_LAYOUT = (\{.*\});?\s*$/m)[1]), cols = (k) => layout[k].map((c) => c.h);
const board = src.slice(src.indexOf("function LedgerBoard("), src.indexOf("function LedgerLineHistory("));
const block = board.slice(board.indexOf('<div className="ledger-filt">')), top = block.slice(0, block.indexOf("{more &&"));
const shown = [...top.matchAll(/sel1\("\w+", "([^"]+)"/g)].map((m) => m[1]);
ok("always shown: Next step, Supervisor decision, Brahmastra result, Payer", JSON.stringify(shown) === JSON.stringify(["Next step", "Supervisor decision", "Brahmastra result", "Payer"]), shown);
for (const k of ["posting", "submission"]) {
  ok(k + ": each always-shown title is a column of the Excel", shown.every((h) => cols(k).includes(h)), shown.filter((h) => !cols(k).includes(h)));
  const more = ["Date worked", "DOS", "Location", "Reason", "AR / TL answer", ...(k === "posting" ? ["Payment type", "Payment status", "Denial code (CARC / RARC)"] : ["Status", "Submission type", "Mode", "Responsibility", "Claim kind", "Rejection code"])];
  ok(k + ": the titles under More filters are the Excel's", more.every((h) => cols(k).includes(h) && board.includes('"' + h + '"') || (h === "Date worked" && board.includes(">Date worked<"))), more.filter((h) => !cols(k).includes(h)));
}
for (const h of ["Claim # / Invoice", "Patient name", "Next step", "Reason", "Supervisor decision", "Brahmastra result"]) ok("table heading, and it sorts: " + h, new RegExp('lsort\\.Th\\("\\w+", "' + h.replace(/[/#]/g, "\\$&") + '"').test(board) && cols("posting").includes(h));
ok("a pick list with nothing to choose between is not shown", /const sel2 = \(k, l, opts\) => \(opts\.length > 1 \|\| f\[k\]\) && sel1\(k, l, opts\)/.test(board));
ok("doubles are gone: Patient, Category, Balance left, Has a problem, Assignment", !/"Has a problem"|"Balance left", |sel\d\("(cat|patient|asgst)"/.test(board));
const line = src.match(/^const ledgerRes = .*$/m)[0], res = new Function("LEDGER_STATUS_UI", line + "; return ledgerRes;")({ closed: "Closed" });
const R = (result, status) => res({ result, status });
ok("results that differ only by a date or an error are one line in the filter", R("Submitted: AR follow up on 01/05/2027") === "Submitted: AR follow up" && R("Submitted: AR follow up in 30 days") === "Submitted: AR follow up"
  && R("Submitted: added to AR, follow up on 01/05/2027") === "Submitted: added to AR, follow up" && R("Not sent: server said no") === "Not sent", [R("Submitted: AR follow up on 01/05/2027"), R("Submitted: added to AR, follow up on 01/05/2027")]);
ok("other results stay as the Excel says them; an empty one says its status", R("Supervisor review: poster asks AR assistance") === "Supervisor review: poster asks AR assistance" && R("Sent to AR team lead (denial)") === "Sent to AR team lead (denial)" && R("", "closed") === "Closed");
console.log(`\n==== suite228: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
