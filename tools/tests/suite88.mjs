/* Suite 88 (2.130.0): Dental Eligibility Verification. The roster lets EV people in, an EV person sees the EV screens
   only, production and QA rows load for one client and month, and a verifier's target is only changed with a reason.
   Made-up people and made-up patients only. */
import { makeRig } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  >> " + JSON.stringify(info).slice(0, 300))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", email: "", date_of_joining: "2024-01-01" }, o);

const ALPHA = "Alpha Dental", BRAM = "Brambleton";
const feed = [
  P({ emp_id: "EM1", name: "Mira Manager", position: "Manager", department: "Eligibility Verification", project: ALPHA, also_on_projects: BRAM, email: "mira@purview-healthcare.com" }),
  P({ emp_id: "EL1", name: "Eva Lead", position: "Team Lead", department: "Eligibility Verification", project: ALPHA, reports_to: "Mira Manager", email: "eva@purview-healthcare.com" }),
  P({ emp_id: "EL2", name: "Bela Lead", position: "Team Lead", department: "Eligibility Verification", project: BRAM, reports_to: "Mira Manager", email: "bela@purview-healthcare.com" }),
  P({ emp_id: "EV1", name: "Asha Verifier", department: "Eligibility Verification", project: ALPHA, reports_to: "Eva Lead", email: "asha@purview-healthcare.com" }),
  P({ emp_id: "EV2", name: "Ravi Verifier", department: "Eligibility Verification", project: ALPHA, reports_to: "Eva Lead", email: "ravi@purview-healthcare.com" }),
  P({ emp_id: "PC1", name: "Pam PCC", department: "PCC", project: ALPHA, reports_to: "Mira Manager", email: "pam@purview-healthcare.com" }),
];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const fetchMock = async (url) => { if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed }); return J({ ok: false, error: "not here" }, 404); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, tryOp, sha, app } = rig; const T = (fn) => tryOp(fn);
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const adminTok = (await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token, A = as(adminTok);
await A("roster.syncShastra");
const users = (await A("users.list")).users;
const U = (n) => users.find((x) => x.name === n);
const firstIn = async (name) => { const u = U(name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); return as((await login(u.email, "pw-" + u.email)).token); };

S("1. The roster lets Eligibility Verification in");
ok("the EV manager has an account", !!U("Mira Manager") && !!U("Mira Manager").active, U("Mira Manager"));
ok("the EV team lead has an account", !!U("Eva Lead") && !!U("Eva Lead").active);
ok("the EV verifier has an account", !!U("Asha Verifier") && !!U("Asha Verifier").active);
ok("a PCC person is still switched off", !U("Pam PCC") || !U("Pam PCC").active, U("Pam PCC"));
ok("the EV team lead is a lead, the verifier is not", U("Eva Lead").role === "supervisor" && U("Asha Verifier").role === "user", [U("Eva Lead").role, U("Asha Verifier").role]);

// clients for the two EV projects
const newClient = async (name) => {
  const made = await A("clients.save", { name, profile: { scope: ["ev"], targets: { ev: 25 }, resp: { ev: { lead: U("Mira Manager").id, backup: U(name === ALPHA ? "Eva Lead" : "Bela Lead").id } } }, locations: [{ name: "Main" }] });
  return made.client || made;
};
const clients = (await A("clients.list")).clients;
const alphaRow = clients.find((c) => c.name === ALPHA) || await newClient(ALPHA);
const bramRow = clients.find((c) => c.name === BRAM) || await newClient(BRAM);
const alphaId = alphaRow.id || alphaRow.client_id, bramId = bramRow.id || bramRow.client_id;
await A("projects.map", { name: ALPHA, client_id: alphaId });
await A("projects.map", { name: BRAM, client_id: bramId });

const EVA = await firstIn("Eva Lead"), BELA = await firstIn("Bela Lead"), ASHA = await firstIn("Asha Verifier"), MIRA = await firstIn("Mira Manager");

S("2. An EV person sees the EV screens only");
const arTry = await T(() => EVA("inventory.batches", { client_id: alphaId }));
ok("an EV lead cannot open AR inventory", !arTry.ok && arTry.status === 403, arTry);
const poolTry = await T(() => ASHA("claims.list", { client_id: alphaId }));
ok("an EV verifier cannot open the claims list", !poolTry.ok && poolTry.status === 403, poolTry);
const metaTry = await T(() => EVA("dentalev.meta", {}));
ok("an EV lead can open the EV screens", metaTry.ok, metaTry);

S("3. The clients each EV person sees come from the roster");
const evaMeta = await EVA("dentalev.meta", {});
const belaMeta = await BELA("dentalev.meta", {});
const miraMeta = await MIRA("dentalev.meta", {});
ok("the Alpha lead sees Alpha only", evaMeta.clients.length === 1 && evaMeta.clients[0].name === ALPHA, evaMeta.clients);
ok("the Brambleton lead sees Brambleton only", belaMeta.clients.length === 1 && belaMeta.clients[0].name === BRAM, belaMeta.clients);
ok("the manager above both sees both", miraMeta.clients.length === 2, miraMeta.clients);
const cross = await T(() => BELA("dentalev.summary", { client_id: alphaId, month: "2026-11" }));
ok("a lead cannot read another project's client", !cross.ok && cross.status === 403, cross);

S("4. Production and QA rows");
const month = "2026-11";
const prod = [];
for (const [day, who, n] of [["2026-11-02", "Asha Verifier", 3], ["2026-11-03", "Asha Verifier", 2], ["2026-11-02", "Ravi Verifier", 4]])
  for (let i = 0; i < n; i++) prod.push({ day, verifier: who, patient: who.split(" ")[0] + " patient " + i, payer: i % 2 ? "Acme Dental" : "Beta Dental", form_type: "Full Form", status: "Eligible", pat_type: "Recall", mins: 20 });
const up = await EVA("dentalev.upload", { client_id: alphaId, file: "Nov production.xlsx", sheet: "Alpha", rows: prod });
ok("the rows load", up.ok && up.kept === 9 && up.flagged === 0, up);
const upAgain = await EVA("dentalev.upload", { client_id: alphaId, file: "Nov production.xlsx", sheet: "Alpha", rows: prod });
const afterTwice = await EVA("dentalev.summary", { client_id: alphaId, month });
ok("loading the same file again does not double the month", upAgain.ok && afterTwice.total === 9, [upAgain, afterTwice.total]);
const bad = await EVA("dentalev.upload", { client_id: alphaId, month, file: "Nov production.xlsx", sheet: "Alpha",
  rows: prod.concat([{ day: "", verifier: "Nobody" }, { day: "2026-11-04", verifier: "", status: "Eligible" }, { day: "2026-11-04", emp_id: "ZZ9", verifier: "Ghost Verifier" }, { day: "2026-11-04", verifier: "", status: "" }]) });
ok("a row with no date, no ID or an ID Shastra does not know is kept and highlighted (owner, 2.135.5)", bad.kept === 9 && bad.flagged === 3 && bad.no_date === 1 && bad.no_emp === 1 && bad.not_in_shastra === 1, bad);
ok("a truly blank row (nothing in it) is skipped, not an issue", bad.skipped === 1, bad);
const keptRows = await EVA("dentalev.rows", { client_id: alphaId, month, only: "issues" });
ok("the rows that could not be read are still there, with what is wrong", keptRows.rows.length === 3 && keptRows.rows.every((r) => r.issue), keptRows.rows);
const sumIssues = await EVA("dentalev.summary", { client_id: alphaId, month });
ok("they are left out of the counts", sumIssues.total === 9 && sumIssues.issues.total === 3, [sumIssues.total, sumIssues.issues]);
const bn = sumIssues.issues.by_name || [];
ok("the red note's list (owner, 2.135.4): rows not counted, by name and reason", bn.some((x) => x.verifier === "Ghost Verifier" && x.issue === "not in Shastra" && x.rows === 1) && bn.some((x) => x.verifier === "" && x.issue === "no employee ID" && x.rows === 1) && bn.some((x) => x.verifier === "Nobody" && x.issue === "no date") && bn.reduce((t, x) => t + x.rows, 0) === 3, bn);
ok("the sheets to fix, with rows each (2.135.6)", Array.isArray(sumIssues.issues.files) && sumIssues.issues.files.some((x) => x.file === "Nov production.xlsx" && x.rows === 3), sumIssues.issues.files);
ok("each line has its own sheets, with the rows in each (2.231.0)", bn.every((x) => x.files.length === 1 && x.files[0].file === "Nov production.xlsx" && x.files[0].rows === x.rows && x.files[0].link === ""), bn);
{ const f0 = sumIssues.issues.files.find((x) => x.file === "Nov production.xlsx");
  ok("each sheet's errors by kind (owner): 1 no date, 1 no ID, 1 not in Shastra", f0 && f0.kinds["no date"] === 1 && f0.kinds["no employee ID"] === 1 && f0.kinds["not in Shastra"] === 1, f0 && f0.kinds); }
ok("the rows answer carries the sheet links (empty here: no EV folder in this test)", typeof (await EVA("dentalev.rows", { client_id: alphaId, month, only: "issues" })).links === "object");
{ const src = (await import("fs")).readFileSync(new URL("../../app/app.jsx", import.meta.url), "utf8");
  ok("the Data issues tab shows them in red at the top, not Production (owner, 24 Dec 2026)", /: <div className="stack">\s*<EvMiss list=\{s\.issues\.by_name \|\| \[\]\} qa=[^\n]*\n\s*\{s\.pending && s\.pending\.total > 0 && <EvPending/.test(src) && !/<EvMiss|<EvPending/.test(src.slice(src.indexOf("function EvProd("), src.indexOf("function EvQa("))) && /className="alert ev-miss"/.test(src) && /var\(--red-soft\)/.test(src));
  ok("each red row opens its sheet, and each line of the red note its own sheets", /Open sheet ↗/.test(src) && /EV_MISS_WHY\[x\.issue\]/.test(src) && /rel="noopener noreferrer"/.test(src));
  ok("the Data issues tab has an Errors by sheet table, a column per kind", /function EvSheetErrors/.test(src) && /Errors by sheet/.test(src) && /<EvSheetErrors files=\{s\.issues\.files\} \/>/.test(src)); }
const two = await EVA("dentalev.upload", { client_id: alphaId, month, file: "Two names.xlsx", sheet: "Alpha", rows: [{ day: "2026-11-05", verifier: "Nobody Here/Ravi Verifier", patient: "Two-name patient", form_type: "Full Form", status: "Eligible" }] });
const twoRow = (await EVA("dentalev.rows", { client_id: alphaId, month })).rows.find((r) => r.patient === "Two-name patient");
ok("two names in one cell (owner, 2.135.3): the last one on the team gets the row", two.kept === 1 && twoRow && twoRow.verifier === "Ravi Verifier", [two, twoRow && twoRow.verifier]);
await EVA("dentalev.removeFile", { client_id: alphaId, file: "Two names.xlsx", sheet: "Alpha" });
const qa = [
  { day: "2026-11-02", verifier: "Asha Verifier", auditor: "Sam Auditor", patient: "Asha patient 0", score: 98, result: "Pass", error: "" },
  { day: "2026-11-03", verifier: "Asha Verifier", auditor: "Sam Auditor", patient: "Asha patient 1", score: 86, result: "Fail", error: "Wrong payer" },
  { day: "2026-11-02", verifier: "Ravi Verifier", auditor: "Sam Auditor", patient: "Ravi patient 0", score: 100, result: "Pass", error: "" },
];
const qup = await EVA("dentalev.qaUpload", { client_id: alphaId, file: "Nov QA.xlsx", sheet: "QA", rows: qa });
ok("the audits load", qup.ok && qup.kept === 3, qup);

S("5. What the dashboard reads");
const sum = await EVA("dentalev.summary", { client_id: alphaId, month });
const asha = sum.verifiers.find((v) => v.verifier === "Asha Verifier"), ravi = sum.verifiers.find((v) => v.verifier === "Ravi Verifier");
ok("production and days a person", asha.prod === 5 && asha.days === 2 && asha.avg === 2.5, asha);
ok("the default target applies to everyone first", asha.target === sum.default_target && ravi.target === sum.default_target, [asha.target, ravi.target, sum.default_target]);
ok("achieved is the average against the target", asha.achieved === Math.round((2.5 / sum.default_target) * 100) / 100, asha.achieved);
ok("the QA score is the average of the audits", asha.qa === 92, asha.qa);
ok("the sample is the audited work over the work done", asha.sample === 0.4 && ravi.sample === 0.25, [asha.sample, ravi.sample]);
ok("the day list adds up to the month", sum.days.reduce((a, d) => a + d.count, 0) === 9, sum.days);
ok("the error list names the failure", sum.errors.length === 1 && sum.errors[0].name === "Wrong payer", sum.errors);

S("6. A target changes only with a reason");
const noWhy = await T(() => EVA("dentalev.setTarget", { client_id: alphaId, month, verifier: "Asha Verifier", target: 12, why: "  " }));
ok("no reason, no change", !noWhy.ok && /why/i.test(noWhy.e), noWhy);
const stillDefault = (await EVA("dentalev.summary", { client_id: alphaId, month })).verifiers.find((v) => v.verifier === "Asha Verifier");
ok("the target is untouched", stillDefault.target === sum.default_target, stillDefault.target);
const set = await EVA("dentalev.setTarget", { client_id: alphaId, month, verifier: "Asha Verifier", target: 12, why: "On OJT until 20 Nov" });
const after = (await EVA("dentalev.summary", { client_id: alphaId, month })).verifiers.find((v) => v.verifier === "Asha Verifier");
ok("with a reason the target saves", set.ok && after.target === 12 && after.why === "On OJT until 20 Nov", [set, after.target, after.why]);
ok("achieved follows the new target", after.achieved === Math.round((2.5 / 12) * 100) / 100, after.achieved);
const log = await EVA("dentalev.targetLog", { client_id: alphaId });
ok("the change is kept with who and why", log.rows.length === 1 && log.rows[0].to_target === 12 && log.rows[0].from_target === sum.default_target && log.rows[0].by_user === "Eva Lead", log.rows[0]);
const backNoWhy = await T(() => EVA("dentalev.setTarget", { client_id: alphaId, month, verifier: "Asha Verifier", target: null, why: "" }));
ok("going back to the default needs a reason too", !backNoWhy.ok, backNoWhy);
const back = await EVA("dentalev.setTarget", { client_id: alphaId, month, verifier: "Asha Verifier", target: null, why: "OJT finished" });
const afterBack = (await EVA("dentalev.summary", { client_id: alphaId, month })).verifiers.find((v) => v.verifier === "Asha Verifier");
ok("back on the default", back.ok && afterBack.target === sum.default_target && !afterBack.why, [back, afterBack.target]);
const verifierSet = await T(() => ASHA("dentalev.setTarget", { client_id: alphaId, month, verifier: "Asha Verifier", target: 5, why: "mine" }));
ok("a verifier cannot change their own target", !verifierSet.ok && verifierSet.status === 403, verifierSet);

S("7. A verifier reads their team's month");
const mine = await T(() => ASHA("dentalev.summary", { client_id: alphaId, month }));
ok("a verifier can read the summary of their own client", mine.ok && mine.r.total === 9, mine.ok && mine.r.total);
const rowsOut = await ASHA("dentalev.rows", { client_id: alphaId, month, verifier: "Asha Verifier" });
ok("the rows screen gives that verifier's work", rowsOut.rows.length === 5 && rowsOut.rows.every((r) => r.verifier === "Asha Verifier"), rowsOut.rows.length);

S("5b. The second table: where the work was, the form types, and the month with and without Recently verified");
const mix = [];
for (const [day, who, form, loc, urg] of [["2026-11-05", "Asha Verifier", "Full Form", "Brambleton", false], ["2026-11-05", "Asha Verifier", "Short Form", "Brambleton", true],
  ["2026-11-05", "Asha Verifier", "Recently Verified", "Great Falls", false], ["2026-11-06", "Asha Verifier", "Recently Verified", "Great Falls", false]])
  mix.push({ day, verifier: who, patient: "Mix patient " + mix.length, form_type: form, location: loc, urgent: urg, status: "Eligible", mins: 10 });
await EVA("dentalev.upload", { client_id: alphaId, file: "Nov mix.xlsx", sheet: "Mix", rows: mix });
const s2 = await EVA("dentalev.summary", { client_id: alphaId, month });
const a2 = s2.verifiers.find((v) => v.verifier === "Asha Verifier");
ok("each form type is counted a person", a2.forms["Full Form"] === 6 && a2.forms["Short Form"] === 1 && a2.forms["Recently Verified"] === 2, a2.forms);
ok("where the work was is counted a person", a2.locs.find((l) => l.name === "Brambleton").count === 2 && a2.locs.find((l) => l.name === "Great Falls").count === 2, a2.locs);
ok("the month with Recently verified and without it", a2.total_rv === 9 && a2.rv === 2 && a2.total_no_rv === 7, [a2.total_rv, a2.rv, a2.total_no_rv]);
ok("the averages use the days present", a2.present === a2.days && a2.avg_rv === Math.round((9 / a2.days) * 100) / 100 && a2.avg_no_rv === Math.round((7 / a2.days) * 100) / 100, [a2.present, a2.days, a2.avg_rv, a2.avg_no_rv]);
ok("urgent is counted on its own, for information", a2.urgent === 1, a2.urgent);
ok("the days present come from the sheet when Shastra has no floor time", a2.present_from === "sheet", a2.present_from);
ok("every form type of the month is listed for the columns", s2.form_names.includes("Full Form") && s2.form_names.includes("Recently Verified"), s2.form_names);
const onlyShort = await EVA("dentalev.summary", { client_id: alphaId, month, form: "Short Form" });
ok("picking a form type filters the whole month", onlyShort.total === 1 && onlyShort.verifiers.length === 1 && onlyShort.verifiers[0].verifier === "Asha Verifier", [onlyShort.total, onlyShort.verifiers.length]);
const onlyLoc = await EVA("dentalev.summary", { client_id: alphaId, month, location: "Great Falls" });
ok("picking a location filters the whole month", onlyLoc.total === 2, onlyLoc.total);
ok("the auditor list carries the score", sum.auditors.length === 1 && sum.auditors[0].audits === 3, sum.auditors);

const pass = results.filter((r) => r.pass).length;
console.log(`\n==== ${pass} passed, ${results.length - pass} failed of ${results.length}`);
process.exit(pass === results.length ? 0 : 1);
