/* Suite 161 (owner, 16 Dec 2026, 2.172.0 / page 2.185.0): the posting audit, check-wise. The posting ledger's patient rows are
   grouped into checks; the auditor types the true check amount; each line is marked on the tracker's 20 categories; an error is
   the poster's of that line (rework, accept, or a rebuttal the auditor answers); quality = clean lines ÷ audited lines; the
   daily targets of Payment posting and Submission sit on the client. Made-up people, patients and checks only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 700))); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|Ledger|Posting audit)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({});
const { as, sha, tryOp } = rig;
const DB = rig.backend.env.DB;
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await rig.app.seedDemo(() => {});
const login = async (email) => as((await as(null)("auth.login", { email, passHash: await sha("brahmastra-demo") })).token);
const A = await login("supervisor@purview-healthcare.com");
const sun = (await A("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
const billers = await rows("SELECT id, email, name FROM users WHERE role = 'user' AND active = 1 ORDER BY email LIMIT 2");
await DB.prepare("UPDATE users SET emp_id = 'PT901' WHERE id = ?").bind(billers[0].id).run();
await DB.prepare("UPDATE users SET emp_id = 'PT902' WHERE id = ?").bind(billers[1].id).run();
const P1 = await login(billers[0].email), P2 = await login(billers[1].email);
const now = Date.now(), today = new Date(now + 330 * 60000).toISOString().slice(0, 10), month = today.slice(0, 7);
const inv = (await rows("SELECT id, claim_no FROM claims WHERE client_id = ? AND claim_no <> '' LIMIT 1", sun.id))[0];
await DB.prepare("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at) VALUES ('lg-p', ?, 'posting', ?, 'This month', 'live', ?)").bind(sun.id, month, now).run();
await DB.prepare("INSERT INTO ledgers (id, client_id, kind, month, title, mode, created_at) VALUES ('lg-s', ?, 'submission', ?, 'This month', 'live', ?)").bind(sun.id, month, now).run();
const put = (lg, rid, no, emp, d, claim) => DB.prepare("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_id, claim_no, emp_id, emp_name, next_step, status, first_at, updated_at, work_day) VALUES (?,?,?,?,?,?,?,?,?,'closed',?,?,?)")
  .bind(lg, rid, no, JSON.stringify(d), claim || null, d["Claim # / Invoice"] || "", emp, "", d["Next step"] || "", now, now, today).run();
const line = (check, pat, paid, extra = {}) => ({ "Check / EFT #": check, "Check / EFT date": today, Payer: "Aetna Dental", "Payment type": "Check", "Patient name": pat, DOS: "2026-11-02", Billed: 500, Paid: paid, Adjustment: 50,
  "Patient resp": 0, "Next step": "Posted - closed", "Claim # / Invoice": "T-" + pat.slice(-2), ...extra });
await put("lg-p", "r1", 3, "PT901", line("CHK 55120", "Test Patient 31", 784));
await put("lg-p", "r2", 4, "PT902", line("chk55120", "Test Patient 44", 0, { "Claim # / Invoice": inv.claim_no }), inv.id);
await put("lg-p", "r3", 5, "PT901", line("CHK55120", "Test Patient 52", 836));
await put("lg-p", "r4", 6, "PT901", line("EFT770141", "Test Patient 28", 252));
await put("lg-p", "r5", 7, "PT901", line("", "Test Patient 77", 10));
await put("lg-s", "s1", 3, "PT902", { "Patient name": "Test Patient 60", "Claim # / Invoice": "T-60" });
await put("lg-s", "s2", 4, "PT902", { "Patient name": "Test Patient 61", "Claim # / Invoice": "T-61" });

S("Check-wise: the patient rows grouped into checks");
const cw = await A("pqa.checks", { month });
const c1 = cw.rows.find((r) => r.key === "chk55120"), c2 = cw.rows.find((r) => r.key === "eft770141");
ok("two checks from five rows (spaces and capitals do not split a check)", cw.rows.length === 2 && cw.no_check === 1, cw.rows.map((r) => r.key));
ok("posted is the sum of Paid on the lines", c1 && c1.posted === 1620 && c1.lines === 3 && c2.posted === 252, c1);
ok("in and not in inventory are counted", c1.in_inv === 1 && c1.not_inv === 2, c1);
ok("no check amount and no match before the audit", c1.match === "" && c1.audit === null && c1.diff === null, c1);
ok("the posters of a check are named once each", c1.posters.length === 2, c1.posters);
ok("a poster sees only the checks their lines are on", (await P2("pqa.checks", { month })).rows.length === 1 && (await P1("pqa.checks", { month })).rows.length === 2);

S("Audit a whole check");
const det = await A("pqa.check", { ledger_id: "lg-p", key: "CHK55120" });
ok("the check opens with its lines and the 20 categories", det.lines.length === 3 && det.cats.length === 20 && det.can_audit === true, det.cats.length);
ok("a poster cannot audit", !(await tryOp(() => P1("pqa.save", { ledger_id: "lg-p", key: "CHK55120", check_amount: 1960, lines: [], submit: true }))).ok);
ok("submit needs the true check amount", !(await tryOp(() => A("pqa.save", { ledger_id: "lg-p", key: "CHK55120", check_amount: "", lines: [], submit: true }))).ok);
ok("an error needs what is wrong", !(await tryOp(() => A("pqa.save", { ledger_id: "lg-p", key: "CHK55120", check_amount: 1960, submit: true, lines: [{ rid: "r2", cats: [{ key: "payment_application", mark: "Yes", note: "" }] }] }))).ok);
const dr = await A("pqa.save", { ledger_id: "lg-p", key: "CHK55120", check_amount: "1,960.00", lines: [], submit: false });
ok("a draft is kept, and the poster does not see it", dr.state === "draft" && !(await tryOp(() => P2("pqa.check", { ledger_id: "lg-p", key: "CHK55120" }))).ok, dr);
const sv = await A("pqa.save", { ledger_id: "lg-p", key: "CHK55120", check_amount: "1,960.00", remarks: "Post the 340.", submit: true,
  lines: [{ rid: "r2", cats: [{ key: "payment_application", mark: "Yes", note: "EOB pays 340, posted 0 and closed" }] }, { rid: "r3", cats: [{ key: "documentation_notes", mark: "FYI", note: "note could say the EFT trace" }] }] });
ok("submitted: 1 error of 3 lines, short by 340", sv.state === "submitted" && sv.errors === 1 && sv.lines === 3 && sv.diff === -340, sv);
ok("a submitted audit is not changed again", !(await tryOp(() => A("pqa.save", { ledger_id: "lg-p", key: "CHK55120", check_amount: 1, lines: [], submit: true }))).ok);
const cw2 = (await A("pqa.checks", { month })).rows.find((r) => r.key === "chk55120");
ok("the list now shows Short, the check amount and 1 error", cw2.match === "short" && cw2.diff === -340 && cw2.audit.check_amount === 1960 && cw2.audit.errors === 1, cw2);
ok("for the CSV (2.258.0): the check's score is the average of its lines, with the auditor's comments", cw2.audit.score === sv.score && ["Fatal", "Major", "Non-fatal"].includes(cw2.audit.types) && /Payment Application: EOB pays 340, posted 0 and closed/.test(cw2.audit.comments) && /note could say the EFT trace/.test(cw2.audit.comments) && /Post the 340\.$/.test(cw2.audit.comments), [cw2.audit, sv.score]);
const cwP = (await P1("pqa.checks", { month })).rows.concat((await P2("pqa.checks", { month })).rows).filter((r) => r.key === "chk55120");
ok("a poster's list has no comments on other posters' lines", cwP.length > 0 && cwP.every((r) => r.audit && r.audit.comments === undefined && r.audit.score === undefined), cwP.map((r) => r.audit));
const tl = (await A("claims.timeline", { id: inv.id })).items.find((x) => x.kind === "pqa_audit");
ok("the line in inventory gets the audit on its claim's timeline", tl && tl.data.check_no === "chk55120" && tl.data.errors[0].name === "Payment Application", tl);
const bell = await rows("SELECT text, view FROM user_notices WHERE user_id = ? AND kind = 'pqa'", billers[1].id);
ok("the poster of the error line is told, by check number only", bell.length === 1 && /55120/.test(bell[0].text) && !/Test Patient/.test(bell[0].text) && bell[0].view === "deskqa", bell);
ok("the other poster is not told", !(await rows("SELECT 1 FROM user_notices WHERE user_id = ? AND kind = 'pqa'", billers[0].id)).length);

S("The poster's own screen: production, target, quality");
ok("only its supervisor sets a desk target", !(await tryOp(() => P1("clients.setDeskTarget", { client_id: sun.id, kind: "posting", target: 4000 }))).ok);
await A("clients.setDeskTarget", { client_id: sun.id, kind: "posting", target: 4000 });
await A("clients.setDeskTarget", { client_id: sun.id, kind: "submission", target: 40 });
ok("the targets are on the client", (() => 1)() && JSON.stringify((await A("clients.list")).clients.find((c) => c.id === sun.id).targets).includes('"posting":4000'));
const m1 = await P1("pqa.mine"), m2 = await P2("pqa.mine");
ok("poster 1: posted today is their Paid, against the target", m1.production.posting.today_amount === 784 + 836 + 252 + 10 && m1.production.posting.target === 4000 && m1.production.posting.today_lines === 4, m1.production.posting);
ok("poster 1: 2 lines audited, no error, quality 100% (FYI does not cut)", m1.month.audited === 2 && m1.month.errors === 0 && m1.month.score === 1 && m1.month.fyi === 1, m1.month);
ok("poster 2: 1 line audited, 1 error, quality 0%", m2.month.audited === 1 && m2.month.errors === 1 && m2.month.score === 0 && m2.rows.length === 1 && m2.rows[0].can_rebut === true, m2.month);
// owner, 23 Dec 2026 (her Nov stack file): a row not filed yet counts half, so these two make 1
ok("poster 2 also sees the submission production against its target", m2.production.submission.today_lines === 1 && m2.production.submission.target === 40, m2.production.submission);
ok("the patient is read from the ledger row for the poster's list", m2.rows[0].patient === "Test Patient 44", m2.rows[0]);

S("Rebuttal and rework");
const e2 = m2.rows[0];
ok("a poster cannot touch another poster's line", !(await tryOp(() => P1("pqa.fixed", { id: e2.id, note: "fixed it now" }))).ok);
await P2("pqa.rebut", { id: e2.id, reason: "The 340 is on another check" });
ok("the rebuttal waits for the auditor", (await P2("pqa.mine")).rows[0].rb_state === "raised" && (await A("pqa.deck", { kind: "posting" })).rebuttals.some((a) => a.id === e2.id && a.rb_state === "raised"));
ok("the poster cannot answer their own rebuttal", !(await tryOp(() => P2("pqa.verdict", { id: e2.id, verdict: "agree", note: "I am right" }))).ok);
await A("pqa.verdict", { id: e2.id, verdict: "disagree", note: "The EOB of this check lists it" });
const m2b = await P2("pqa.mine");
ok("not agreed: the error and the rework stay", m2b.rows[0].rb_state === "disagreed" && m2b.rows[0].status === "Error" && m2b.month.score === 0, m2b.rows[0]);
await DB.prepare("UPDATE ledger_rows SET data_json = json_set(data_json, '$.Paid', 340) WHERE ledger_id = 'lg-p' AND rid = 'r2'").run();
await P2("pqa.fixed", { id: e2.id, note: "Posted the 340 on the ledger" });
const cw3 = (await A("pqa.checks", { month })).rows.find((r) => r.key === "chk55120");
ok("after the fix the check adds up again by itself: Matches", cw3.posted === 1960 && cw3.match === "match" && cw3.diff === 0, cw3);
ok("the rework shows as fixed", (await P2("pqa.mine")).rows[0].fixed_at > 0);
// an agreed rebuttal takes the error off: a second check
await A("pqa.save", { ledger_id: "lg-p", key: "EFT770141", check_amount: 252, submit: true, lines: [{ rid: "r4", cats: [{ key: "adjustment", mark: "Yes", note: "adjustment looks doubled" }] }] });
const e1 = (await P1("pqa.mine")).rows.find((a) => a.status === "Error");
await P1("pqa.rebut", { id: e1.id, reason: "The adjustment is as the EOB" });
await A("pqa.verdict", { id: e1.id, verdict: "agree", note: "Checked the EOB, it is right" });
const m1b = await P1("pqa.mine");
ok("agreed: the error is taken off and the quality is 100% again", m1b.month.errors === 0 && m1b.month.score === 1 && m1b.month.audited === 3, m1b.month);

S("Where it stands: the deck");
const dk = await A("pqa.deck", { kind: "posting", period: "month" });
ok("the deck counts checks audited and the team quality", dk.checks.total === 2 && dk.checks.audited === 2 && dk.total.audited === 4 && dk.total.errors === 1 && dk.total.score === 0.75, [dk.checks, dk.total]);
const dp1 = dk.posters.find((p) => p.emp === "PT901"), dp2 = dk.posters.find((p) => p.emp === "PT902");
ok("each poster: posted, target, production, quality", dp1 && dp1.target === 4000 && dp1.today === 1882 && dp1.today_pct === 47.1 && dp1.score === 1 && dp2.score === 0 && dp2.rework_open === 0, [dp1, dp2]);
const sd = await A("pqa.deck", { kind: "submission" });
ok("the submission deck: claims a day against its target", sd.posters.length === 1 && sd.posters[0].today === 1 && sd.posters[0].target === 40 && sd.posters[0].today_pct === 2.5, sd.posters);
ok("a poster cannot open the deck", !(await tryOp(() => P1("pqa.deck", { kind: "posting" }))).ok);
const me1 = await P1("pqa.me"), meA = await A("pqa.me");
ok("pqa.me: a poster is a poster, the admin audits", me1.poster === true && me1.auditor === false && meA.auditor === true && meA.cats.length === 20, [me1.poster, meA.auditor]);

S("The page and the rules");
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
ok("one Posting audit page: on a poster's menu, and on every lead's Audit tab under Payment posting (owner, 23 Dec 2026)", /view === "deskqa" \? <DeskQaView/.test(src) && (src.match(/\["deskqa", /g) || []).length === 1 && /s\.cur === "posting" \? <DeskQaView \{\.\.\.props\} embedded \/>/.test(src));
ok("the check-wise list downloads as Excel", /Download Excel \(check-wise\)/.test(src) && /book_append_sheet\(wb, XLSX\.utils\.aoa_to_sheet\(\[head, \.\.\.body\]\), "Check-wise"\)/.test(src));
ok("the client card shows the two desk targets, highlighted when not set", /<ClientDeskTargets c=\{c\}/.test(src) && /Target not set/.test(src));
ok("the timeline knows the posting audit lines", /case "pqa_audit": case "pqa_fixed"/.test(src) && /"pqa_audit", "pqa_fixed", "pqa_rebut", "pqa_verdict", "sqa_audit"/.test(src));
ok("the ledger workbook gets the Check-wise and Posting audit sheets", /PQA_SHEETS = \{ checks: "Check-wise", audit: "Posting audit" \}/.test(W) && /await pqaWriteBook\(env, tok/.test(W));
ok("the rules say it", /check-wise/i.test(fs.readFileSync(path.join(REPO, "docs/rules/07-settings-onedrive-qa-embeds.md"), "utf8")));

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) { for (const f of failed) console.log("FAILED: [" + f.section + "] " + f.name); process.exit(1); }
