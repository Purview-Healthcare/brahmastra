/* Suite 105 (owner, 14 Dec 2026, 2.138.0): a client's AR file (North Ave Eye Care's layout) read as SAAG on upload, with
   Brahmastra's own mapping (the client's own lookup sheet is not used); write-off approval, bill-patient approval and portal
   access go to the team lead; staff names typed many ways become one; chargebacks in the posting ledger show the biller's SAAG.
   Made-up claims and people only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 600))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", email: "" }, o);
const feed = [
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: "Sunrise Eye Care", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "arun@purview-healthcare.com" })];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const rig = await makeRig({ withSaag: true, envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock: async (url) => url.includes("brahmastra_roster") ? J({ ok: true, rows: feed }) : J({ ok: false }, 404) });
const { as, tryOp, sha, app } = rig; const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users, U = (n) => users.find((u) => u.name === n);
const firstIn = async (name, email) => { await as(null)("auth.firstPassword", { user_id: U(name).id, passHash: await sha("pw-" + email) }); return as((await login(email, "pw-" + email)).token); };
const TI = await firstIn("Tina Lead", "tina@purview-healthcare.com");
const sun = (await A("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
const today = "2026-12-14";

// a made-up file in the client's layout: Status, Action, Allocation type, Denial Summary, Move To, Worked by
const H = (o) => Object.assign({ "ClaimID": "", "Patient Name": "", "PlanName": "Testplan", "Service Date": "2026-09-01", "TotalBalance": 100, "Status ": "", "Action ": "", "Allocation type ": "", "Denial Summary ": "", "Move To": "Follow up", "Worked by ": "" }, o);
const fileRows = [
  H({ "ClaimID": "NX-9001", "Patient Name": "Testpatient, Ann", "Status ": "Denied For TFL", "Action ": "Need to Refile", "Allocation type ": "Claim Denied", "Worked by ": "Krishna T" }),
  H({ "ClaimID": "NX-9002", "Patient Name": "Testpatient, Ben", "Status ": "Claim In Process", "Action ": "Need To Allow More Time ", "Allocation type ": "Claim In Process", "Worked by ": "KRISHNA" }),
  H({ "ClaimID": "NX-9003", "Patient Name": "Testpatient, Cy", "Status ": "Sent to Adjustment", "Action ": "Need Adjustment/Write Off Approval", "Allocation type ": "Claim Denied", "Denial Summary ": "Denied for TFL", "Worked by ": "kRISHNA" }),
  H({ "ClaimID": "NX-9004", "Patient Name": "Testpatient, Di", "Status ": "Approval to Bill Patient", "Action ": "Approval to Bill Patient", "Allocation type ": "Claim Paid", "TotalBalance": 40 }),
  H({ "ClaimID": "NX-9005", "Patient Name": "Testpatient, Ed", "Status ": "Need portal access ", "Action ": "Need portal access ", "Allocation type ": "Unable to Get Status" }),
  H({ "ClaimID": "NX-9006", "Patient Name": "Testpatient, Flo", "Status ": "Glasses on order", "Action ": "Wait for the lab", "Allocation type ": "" }),
  H({ "ClaimID": "NX-9007", "Patient Name": "Testpatient, Gus", "Status ": "Claim Denied", "Action ": "Client Assistence ", "Allocation type ": "Claim Denied", "Denial Summary ": "Claim denied for COB" }),
];
const build = (saagMap, kind = "worked") => { const t = app.tableFromObjects(fileRows); return app.buildClaims({ rows: t.rows, mapping: app.autoMap(t.headers), kind, today, saagMap }); };
const by = (b, no) => b.claims.find((c) => c.claim_no === no);
const line = (c) => c && [c.file_status, c.file_sub_status, c.file_action].join(" › ");

S("Their words read as SAAG on upload (our own mapping)");
let b = build([]);
ok("TFL: Allocation type is the status, their Status is the sub-status, Need to Refile is Need to Resubmit", line(by(b, "NX-9001")) === "Claim Denied › TFL Exceeded/No POTFL › Need to Resubmit", line(by(b, "NX-9001")));
// owner, 14 Dec 2026 (2.143.0): Need to allow some time is an action now
ok("Need To Allow More Time (with a space after) is the action Need to allow some time", by(b, "NX-9002").file_action === "Need to allow some time" && by(b, "NX-9002").file_status === "Claim In Process", line(by(b, "NX-9002")));
ok("Client Assistence (their spelling) is Need Assistance; Denial Summary gives the sub-status", line(by(b, "NX-9007")) === "Claim Denied › COB Issue › Need Assistance", line(by(b, "NX-9007")));
ok("a word with no SAAG match is kept as typed", by(b, "NX-9006").file_status === "Glasses on order" && by(b, "NX-9006").file_action === "Wait for the lab", line(by(b, "NX-9006")));
ok("the screen says how many were read as SAAG and how many go to the team lead", b.summary.saag_mapped === 6 && b.summary.saag_tl === 3, [b.summary.saag_mapped, b.summary.saag_tl]);
ok("their own words stay in the file row (raw) for the record", by(b, "NX-9001").raw["Status "] === "Denied For TFL");

S("Write-off, bill patient, portal: a proper SAAG line, for the team lead");
const SG = app.SAAG, valid = (c) => SG.rows.some(([si, ui, ai]) => SG.statuses[si] === c.file_status && SG.subStatuses[ui] === c.file_sub_status && SG.actions[ai] === c.file_action);
ok("write-off approval: a SAAG line that is in the matrix", by(b, "NX-9003").file_action === "Need Adjustment/Write Off Approval" && valid(by(b, "NX-9003")), line(by(b, "NX-9003")));
ok("bill-patient approval: Claim Paid › Patient Balance › Approval to Bill Patient", line(by(b, "NX-9004")) === "Claim Paid › Patient Balance › Approval to Bill Patient", line(by(b, "NX-9004")));
// owner's SAAG review (14 Dec 2026, 2.144.0): Unable to Get Status takes only Need Client / Supervisor Assistance or Need Portal Access
ok("portal access: Unable to Get Status › Required portal Login › Need Portal Access", line(by(b, "NX-9005")) === "Unable to Get Status › Required portal Login › Need Portal Access", line(by(b, "NX-9005")));

S("The admin's own lines");
b = build([{ field: "action", from: "wait for the LAB", to: "Need Assistance" }, { field: "status", from: "glasses on order", to: "Claim In Process" }]);
ok("an admin line maps a word the owner's list does not have (capitals and spaces do not matter)", by(b, "NX-9006").file_action === "Need Assistance" && by(b, "NX-9006").file_status === "Claim In Process", line(by(b, "NX-9006")));
ok("only the admin saves them", !(await tryOp(() => TI("saag.saveFileMap", { saag_map: [], staff_aliases: [] }))).ok);
const sv = await A("saag.saveFileMap", { saag_map: [{ field: "action", from: "Wait for the lab", to: "Need Assistance" }, { field: "nope", from: "x", to: "y" }, { field: "action", from: "", to: "CIP" }],
  staff_aliases: [{ from: "Krishna T", to: "Krishna" }, { from: "Sunil Kailash Goud", to: "Sunil" }] });
ok("saved, bad lines dropped", sv.saag_map === 1 && sv.staff_aliases === 2, sv);
const fm = await TI("saag.fileMap");
ok("a team lead reads them (the upload screen uses them)", fm.saag_map.length === 1 && fm.staff_aliases.length === 2, fm);
ok("the change is in the audit trail", (await rows("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'saag.fileMap'"))[0].n === 1);

S("Upload, then Needs attention › From the file");
b = build(fm.saag_map);
const up = await A("inventory.upload", { client_id: sun.id, kind: "worked", file_name: "naec-test.xlsx", rows_read: fileRows.length, final: true, summary: b.summary, claims: b.claims });
ok("loaded", up.inserted === 7, up);
const cid = (no) => rows("SELECT id FROM claims WHERE claim_no = ?", no).then((r) => r[0] && r[0].id);
const ft = await TI("attention.fileTL", { client_id: sun.id });
const kinds = Object.fromEntries(ft.rows.map((r) => [r.claim_no, r.kind]));
ok("write-off, bill patient and portal are listed for the team lead", kinds["NX-9003"] === "writeoff" && kinds["NX-9004"] === "billpt" && kinds["NX-9005"] === "portal" && ft.rows.length === 3, kinds);
ok("each with its SAAG line", ft.rows.every((r) => r.file_status && r.file_sub_status && r.file_action));
let cnt = await TI("attention.count", { client_id: sun.id });
ok("the count on the left", cnt.file_tl === 3, cnt.file_tl);
ok("a biller (not a team lead) does not see the list", !(await tryOp(async () => { const ar = await firstIn("Arun Agent", "arun@purview-healthcare.com"); return ar("attention.fileTL", {}); })).ok);
await sql("UPDATE claims SET last_action_code = 'Need Adjustment/Write Off Approval' WHERE id = ?", await cid("NX-9003"));
await sql("UPDATE claims SET state = 'closed' WHERE id = ?", await cid("NX-9004"));
cnt = await TI("attention.count", { client_id: sun.id });
ok("it leaves once a biller saves an entry on it, or it closes", cnt.file_tl === 1 && (await TI("attention.fileTL", { client_id: sun.id })).rows[0].claim_no === "NX-9005", cnt.file_tl);

S("Staff names typed many ways are one");
const wb = async (no) => { const e = (await rows("SELECT data_json FROM claim_events WHERE claim_id = ? AND kind = 'file_work'", await cid(no)))[0]; return e && JSON.parse(e.data_json).worked_by; };
ok("Krishna T is Krishna (the admin's line)", (await wb("NX-9001")) === "Krishna", await wb("NX-9001"));
ok("KRISHNA and kRISHNA are Krishna (no line needed)", (await wb("NX-9002")) === "Krishna" && (await wb("NX-9003")) === "Krishna", [await wb("NX-9002"), await wb("NX-9003")]);

S("Chargebacks in the posting ledger show the biller's SAAG");
await sql("INSERT INTO ledgers (id, client_id, kind, month, title, created_at) VALUES ('lg105', ?, 'posting', '2026-12', 'Dec 2026', ?)", sun.id, Date.now());
const lr = (rid, no, claim, d) => sql("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_id, claim_no, status, first_at, updated_at) VALUES ('lg105', ?, ?, ?, ?, ?, 'closed', ?, ?)", rid, rid.length, JSON.stringify(d), claim, no, Date.now(), Date.now());
await sql("UPDATE claims SET last_status_code = 'Claim Paid', last_sub_status = 'Recoupment', last_action_code = 'Need Assistance' WHERE id = ?", await cid("NX-9001"));
await lr("r1", "NX-9001", await cid("NX-9001"), { Paid: -45, "Payment type": "EFT" });
await lr("r22", "NX-9002", await cid("NX-9002"), { Paid: 10, "Payment type": "Other", Comment: "Charge back by payer" });
await lr("r333", "NX-9007", await cid("NX-9007"), { Paid: 80, "Payment type": "Check" });
const lrows = (await A("ledger.rows", { id: "lg105" })).rows, L = (no) => lrows.find((r) => r.claim_no === no);
ok("Paid below 0 is a chargeback, with the SAAG the biller saved", L("NX-9001").chargeback && L("NX-9001").chargeback.from === "biller" && L("NX-9001").chargeback.saag === "Claim Paid › Recoupment › Need Assistance", L("NX-9001").chargeback);
ok("chargeback in the comment: the SAAG in the file before any biller entry", L("NX-9002").chargeback && L("NX-9002").chargeback.from === "file" && /Need to allow some time/.test(L("NX-9002").chargeback.saag), L("NX-9002").chargeback);
ok("a plain payment is no chargeback", L("NX-9007").chargeback === null, L("NX-9007").chargeback);

S("The page, the rules and the version");
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
ok("Needs attention no longer has From the file: TL takes care (owner, 17 Dec 2026)", !/From the file: TL takes care/.test(src) && !/function FileTLView\(/.test(src));
ok("every Needs attention list has Download CSV (owner, 17 Dec 2026)", ["named-biller-cant-take-it.csv", "flagged-by-billers.csv", "sent-back-by-", "client-requests-to-send.csv"].every((n) => src.includes(n)) && (src.match(/<AttnCsv /g) || []).length === 4);
// 2.216.0: 3+ follow-ups left Needs attention for the Claims Follow-ups box, whose list downloads with the Claims Download CSV
ok("3+ follow-ups downloads from Claims (the Follow-ups box with Download CSV)", /function FollowUpsPick/.test(src) && /onClick=\{exportProduction\}/.test(src));
ok("Manage › SAAG reference has File labels", /function FileLabelsCard\(/.test(src) && /<FileLabelsCard me=\{me\} \/>/.test(src));
ok("the ledger shows Chargeback with the SAAG", /Chargeback<\/span>/.test(src) && /Biller's SAAG/.test(src));
ok("the upload screen says how many were read as SAAG", /read as SAAG \(Manage › SAAG reference › File labels\)/.test(src));
ok("version 2.138.0 or later", /const VERSION = "2\.(13[89]|1[4-9]\d|[2-9]\d\d)\.\d+"/.test(W));
ok("the rules say it", /File labels to SAAG/.test(rules) && /write-off approval, bill-patient approval and portal access/i.test(rules) && /Chargeback/.test(rules));

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
