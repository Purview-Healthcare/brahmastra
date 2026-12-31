/* Suite 111 (owner, 14 Dec 2026, 2.144.0): the owner's SAAG review, one line at a time. Unable to Get Status takes only Need
   Client Assistance, Need Supervisor Assistance and Need Portal Access; Information Requested From Patient takes only Need to
   contact Patient; renamed: Primary EOB Required, Insurance Missing in PMS, Bill to Vision Plan, Prior Auth Missing, W9 Form
   Required (the W-9 twins merged); everything else the owner kept as it is. Old words in a client's file read as the new ones.
   Made-up claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 600))); };
const rig = await makeRig({ withSaag: true });
const { app } = rig; const SG = app.SAAG;
const subsOf = (st) => [...new Set(SG.rows.filter((r) => SG.statuses[r[0]] === st).map((r) => SG.subStatuses[r[1]]))].sort();
const actsOf = (st, sub) => SG.rows.filter((r) => SG.statuses[r[0]] === st && SG.subStatuses[r[1]] === sub).map((r) => SG.actions[r[2]]).sort();
const effOf = (st, sub, a) => { const r = SG.rows.find((r) => SG.statuses[r[0]] === st && SG.subStatuses[r[1]] === sub && SG.actions[r[2]] === a); return r ? SG.effective[r[3]] : null; };
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

S("Q1: Claim In Process keeps its 4 sub-statuses");
ok("Recently Billed, Recently processed, Under review, Pending for Additional Info", same(subsOf("Claim In Process"), ["Recently Billed", "Recently processed", "Under review", "Pending for Additional Info"]), subsOf("Claim In Process"));

S("Q2: Unable to Get Status");
const UT = "Unable to Get Status", UT3 = ["Need Client Assistance", "Need Supervisor Assistance", "Need Portal Access", "Need to allow some time"];
ok("all 7 sub-statuses stay", same(subsOf(UT), ["CLAIM INQUIRY SENT", "Labour Fund", "NO STATUS AVAILABLE/LEFT VOICEMAIL", "Patient Not found", "Required portal Login", "TPA", "PTAN Issue"]), subsOf(UT));
ok("every sub-status takes only the 4 actions (Need to allow some time added by the owner, 17 Dec 2026)", subsOf(UT).every((u) => same(actsOf(UT, u), UT3)), subsOf(UT).map((u) => [u, actsOf(UT, u)]));
ok("Client and Portal are Pending-Client Assistance; Supervisor is Pending-Purview internal review", effOf(UT, "TPA", UT3[0]) === "Pending-Client Assistance" && effOf(UT, "TPA", UT3[2]) === "Pending-Client Assistance" && effOf(UT, "TPA", UT3[1]) === "Pending-Purview internal review");
ok("Need to allow some time is Pending-Collectible Insurance (bucket Payer, stays with AR) on every sub-status", subsOf(UT).every((u) => effOf(UT, u, UT3[3]) === "Pending-Collectible Insurance"), subsOf(UT).map((u) => [u, effOf(UT, u, UT3[3])]));

S("Q3, Q5, Q7, Q10: sub-statuses that take only their own actions");
for (const st of ["Claim Denied", "Claim Rejected"]) {
  ok(st + " › Information Requested From Patient: only Need to contact Patient", same(actsOf(st, "Information Requested From Patient"), ["Need to contact Patient"]), actsOf(st, "Information Requested From Patient"));
  ok(st + " › Primary EOB Required: only EOB not Available/Requested EOB, Need to Resubmit and Need to submit", same(actsOf(st, "Primary EOB Required"), ["EOB not Available/Requested EOB", "Need to Resubmit", "Need to submit", "Need to submit by client"]), actsOf(st, "Primary EOB Required"));
  ok(st + " › Prior Auth Missing: only Need Authorization/Referral and Requested Retro Auth", same(actsOf(st, "Prior Auth Missing"), ["Need Authorization/Referral", "Requested Retro Auth"]), actsOf(st, "Prior Auth Missing"));
}
for (const st of ["Claim Denied", "Claim Not On File", "Claim Rejected"]) ok(st + " › Bill to Vision Plan: only Need to Resubmit and Need to submit", same(actsOf(st, "Bill to Vision Plan"), ["Need to Resubmit", "Need to submit", "Need to submit by client"]), actsOf(st, "Bill to Vision Plan"));

S("Q5, Q6, Q7, Q10, Q13: renamed; the W-9 twins are one");
for (const old of ["Need Primary EOB", "Need to add Insurance in PMS", "Need to Bill Vision", "Requested PA - Fax/Email", "W-9 Form Requested", "Denied for W9 Form"]) ok("no more: " + old, !SG.subStatuses.includes(old));
ok("Insurance Missing in PMS keeps all its actions (Not On File, Denied, Rejected)", ["Claim Not On File", "Claim Denied", "Claim Rejected"].every((s) => actsOf(s, "Insurance Missing in PMS").length > 30));
ok("W9 Form Required under Denied and Rejected, all actions kept", ["Claim Denied", "Claim Rejected"].every((s) => actsOf(s, "W9 Form Required").length > 30) && SG.subStatuses.filter((x) => /W-?9/.test(x)).length === 1);

S("Kept as they are (Q4, Q8, Q9, Q12, Q14 to Q33)");
ok("Manufacturing Invoice Requested keeps all actions", actsOf("Claim Denied", "Manufacturing Invoice Requested").length > 30);
ok("Pending for Additional Info under Denied, Rejected, Hold and In Process", ["Claim Denied", "Claim Rejected", "Claim Hold", "Claim In Process"].every((s) => subsOf(s).includes("Pending for Additional Info")));
ok("Pending IOF under Claim Paid; Under review under Paid and In Process", subsOf("Claim Paid").includes("Pending IOF") && subsOf("Claim Paid").includes("Under review") && subsOf("Claim In Process").includes("Under review"));
for (const a of ["CIP", "Appeal Sent", "Billed Patient", "Claim Voided", "Recon/Appeal In Process", "Balance > $2500.00", "Added in Auth invalid Carelon Spreadsheet", "Added in HB PB spreadsheet", "Added to CountyCare MCO Review File", "CountyCare Duplicate SpreadSheet", "BCBS Auth Remediation project", "Task in Barti", "ADNREVIEW", "DRPBILLING", "PLSAPPEAL", "PTRESP", "OTHERADJST", "REPROCESS", "CREDENTIAL", "INFORM"]) ok("action kept: " + a, SG.actions.includes(a));

S("A client's file with the old words");
const H = (o) => Object.assign({ "ClaimID": "", "Patient Name": "", "PlanName": "Testplan", "Service Date": "2026-09-01", "TotalBalance": 100, "Status ": "", "Sub Status": "", "Action ": "" }, o);
const fileRows = [
  H({ "ClaimID": "SV-1", "Patient Name": "Testpatient, Ann", "Status ": "Claim Denied", "Sub Status": "Need Primary EOB", "Action ": "Need to Resubmit" }),
  H({ "ClaimID": "SV-2", "Patient Name": "Testpatient, Ben", "Status ": "Claim Rejected", "Sub Status": "W-9 Form Requested", "Action ": "Need Assistance" }),
  H({ "ClaimID": "SV-3", "Patient Name": "Testpatient, Cy", "Status ": "Claim Denied", "Sub Status": "Denied for W9 Form", "Action ": "Need Assistance" }),
  H({ "ClaimID": "SV-4", "Patient Name": "Testpatient, Di", "Status ": "Unable to Get Status", "Sub Status": "TPA", "Action ": "Need Assistance" }),
  H({ "ClaimID": "SV-5", "Patient Name": "Testpatient, Ed", "Status ": "Unable to Get Status", "Sub Status": "TPA", "Action ": "Web Portal Request" }),
  H({ "ClaimID": "SV-6", "Patient Name": "Testpatient, Flo", "Status ": "Claim Denied", "Sub Status": "Requested PA - Fax/Email", "Action ": "Need Authorization/Referral" }),
  H({ "ClaimID": "SV-7", "Patient Name": "Testpatient, Gus", "Status ": "Claim Not On File", "Sub Status": "Need to Bill Vision", "Action ": "Need to Resubmit" }),
  H({ "ClaimID": "SV-8", "Patient Name": "Testpatient, Hal", "Status ": "Claim Denied", "Sub Status": "Need to add Insurance in PMS", "Action ": "Need to contact Patient" }),
];
const t = app.tableFromObjects(fileRows);
const b = app.buildClaims({ rows: t.rows, mapping: app.autoMap(t.headers), kind: "worked", today: "2026-12-14", saagMap: [] });
const line = (no) => { const c = b.claims.find((c) => c.claim_no === no); return c && [c.file_status, c.file_sub_status, c.file_action].join(" › "); };
ok("Need Primary EOB reads as Primary EOB Required", line("SV-1") === "Claim Denied › Primary EOB Required › Need to Resubmit", line("SV-1"));
ok("W-9 Form Requested reads as W9 Form Required", line("SV-2") === "Claim Rejected › W9 Form Required › Need Assistance", line("SV-2"));
ok("Denied for W9 Form reads as W9 Form Required", line("SV-3") === "Claim Denied › W9 Form Required › Need Assistance", line("SV-3"));
ok("Unable to Get Status with Need Assistance reads as Need Client Assistance", line("SV-4") === "Unable to Get Status › TPA › Need Client Assistance", line("SV-4"));
ok("Web Portal Request is portal access: Need Portal Access (team lead list)", line("SV-5") === "Unable to Get Status › Required portal Login › Need Portal Access", line("SV-5"));
ok("Requested PA - Fax/Email reads as Prior Auth Missing", line("SV-6") === "Claim Denied › Prior Auth Missing › Need Authorization/Referral", line("SV-6"));
ok("Need to Bill Vision reads as Bill to Vision Plan", line("SV-7") === "Claim Not On File › Bill to Vision Plan › Need to Resubmit", line("SV-7"));
ok("Need to add Insurance in PMS reads as Insurance Missing in PMS", line("SV-8") === "Claim Denied › Insurance Missing in PMS › Need to contact Patient", line("SV-8"));

S("Server and docs");
const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
ok("the team lead portal list knows Need Portal Access", /file_action IN \('Need Portal Access'/.test(W));
ok("an EOB is asked for on Claim Applied Towards Offset (EOB Available), the 2.143.0 spelling too", (() => { const m = W.match(/const ATTACH_SUBS = (\/.*\/i);/); const re = m && eval(m[1]); return re && re.test("Claim Applied Towards Offset (EOB Available)") && re.test("Claim Applied Towards Offset(EOB Available)"); })());
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
ok("2.159.0: Latest work shows each SAAG part with its label (Status, Sub-status, Action, Bucket, Effective, Follow-up)", /function SaagTable/.test(src) && /\["Status", s\.status/.test(src) && /\["Sub-status"/.test(src) && /\["Bucket", s\.bucket/.test(src) && /\["Follow-up"/.test(src) && /<SaagTable s=\{\{ status: c\.last_status_code/.test(src));
ok("2.159.0: the timeline, the notes and the Audit window use the same labels", (src.match(/<SaagLines s=/g) || []).length >= 3 && /L\("Status", s\.status\), L\("Sub-status", s\.sub_status\)/.test(src));
ok("version 2.144.0 or later", /const VERSION = "2\.(14[4-9]|1[5-9]\d|[2-9]\d\d)\.\d+"/.test(W));
ok("the rules say it", /SAAG review/.test(rules) && /SAAG with clear labels/.test(rules) && /Need Portal Access/.test(rules) && /W9 Form Required/.test(rules));

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
