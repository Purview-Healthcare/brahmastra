/* Suite 77: review feedback from the inventory file (2.122.0 / page 2.136.0). The file's comments carry "Review found / To do /
   Send to / Production issues" parts: the claim shows them in a red box at the top (page: reviewOf) and the claim's timeline
   has a "review" entry with the same parts. A claim without them gets neither. Made-up claims only (sample data). */
import vm from "vm";
import { makeRig } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 600))); };
const rig = await makeRig({});
const { as, sha, app } = rig;
await app.seedDemo(() => {});
const DB = rig.backend.env.DB;
const A = as((await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
const NOTE = "SAAG: Claim Not On File / Exam / Need to Resubmit | AR note (2026-11-09, Made Up): Called the payer. | Review found: Never received by the payer. | To do: Refile with the corrected member ID. | Send to: AR (Urgent priority) | Production issues: Date Worked missing";

S("The page reads the review parts from the comments");
const reviewOf = vm.runInContext("reviewOf", app);
const r = reviewOf(NOTE);
ok("all four parts are found", r && r.found === "Never received by the payer." && r.todo === "Refile with the corrected member ID." && r.send === "AR (Urgent priority)" && r.issues === "Date Worked missing", r);
ok("the SAAG and AR note parts are not taken as review", r && !Object.values(r).some((v) => /Called the payer|Claim Not On File/.test(v)), r);
ok("comments with no review give nothing (no red box)", reviewOf("SAAG: Claim Paid | AR note: posted") === null && reviewOf("") === null && reviewOf(null) === null);
ok("only Send to / Production issues (no finding, no to-do) give nothing", reviewOf("Send to: AR | Production issues: x") === null);
ok("the labels match in any case and spacing", (reviewOf("review found : late | TO DO:   refile") || {}).todo === "refile");

S("The claim's timeline has the review entry");
const rows = (await DB.prepare("SELECT id FROM claims WHERE state = 'open' LIMIT 2").all()).results;
await DB.prepare("UPDATE claims SET file_comments = ? WHERE id = ?").bind(NOTE, rows[0].id).run();
await DB.prepare("UPDATE claims SET file_comments = ? WHERE id = ?").bind("SAAG: Claim Paid | AR note: posted", rows[1].id).run();
const t1 = await A("claims.timeline", { id: rows[0].id });
const rv = t1.items.filter((i) => i.kind === "review");
ok("one review entry, with the four parts", rv.length === 1 && rv[0].data.todo === "Refile with the corrected member ID." && rv[0].data.found && rv[0].data.send && rv[0].data.issues, rv);
const ld = t1.items.find((i) => i.kind === "loaded");
ok("it sits with the upload it came in (just after it)", rv[0] && ld && rv[0].at === ld.at + 1, [rv[0] && rv[0].at, ld && ld.at]);
const t2 = await A("claims.timeline", { id: rows[1].id });
ok("a claim without review comments has no review entry", !t2.items.some((i) => i.kind === "review"));
const fails = results.filter((x) => !x.pass);
console.log(`\n${results.length - fails.length} of ${results.length} passed.`);
if (fails.length) { console.log("FAILED: " + fails.map((f) => f.name).join("; ")); process.exit(1); }
process.exit(0);
