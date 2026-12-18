/* Suite 176 (owner, 18 Dec 2026, 2.195.0 / page 2.211.0): "for posting audit i am marking error but not showing score deducted.
   like in ar". Each posting error category has a type and a weight; a line's score = 100% less its Yes weights, 0% with a fatal
   one; FYI cuts nothing; the check score and quality are the average line score; the admin changes types and weights, audits
   already done keep theirs. Made-up people, patients and checks only. */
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

S("Each category has a type and a weight, like AR");
const det = await A("pqa.check", { ledger_id: "lg-p", key: "CHK55120" });
const cat = (k) => det.cats.find((c) => c.key === k);
ok("20 categories, each with a type and a weight", det.cats.length === 20 && det.cats.every((c) => ["F", "M", "NF"].includes(c.crit) && c.weight > 0 && c.weight <= 0.1), det.cats.slice(0, 3));
ok("Payment Application is fatal, Adjustment major 5%, Timeliness non-fatal 2%", cat("payment_application").crit === "F" && cat("adjustment").crit === "M" && cat("adjustment").weight === 0.05 && cat("timeliness").crit === "NF" && cat("timeliness").weight === 0.02);

S("The score is cut when an error is marked");
const sv = await A("pqa.save", { ledger_id: "lg-p", key: "CHK55120", check_amount: 1620, submit: true, lines: [
  { rid: "r1", cats: [{ key: "adjustment", mark: "Yes", note: "contract adjustment posted short" }, { key: "timeliness", mark: "Yes", note: "posted two days late" }] },
  { rid: "r2", cats: [{ key: "payment_application", mark: "Yes", note: "paid to the wrong DOS" }] },
  { rid: "r3", cats: [{ key: "documentation_notes", mark: "FYI", note: "note could say the trace" }] }] });
ok("the check score is the average of its lines: (93% + 0% + 100%) / 3", sv.errors === 2 && Math.abs(sv.score - 0.6433) < 0.0001, sv);
const det2 = await A("pqa.check", { ledger_id: "lg-p", key: "CHK55120" }), ln = (rid) => det2.lines.find((l) => l.rid === rid).audit;
ok("a major + a non-fatal error: 100% less 5% less 2% = 93%", ln("r1").score === 0.93, ln("r1"));
ok("a fatal error makes the line 0%", ln("r2").score === 0, ln("r2"));
ok("FYI takes nothing off", ln("r3").score === 1, ln("r3"));
ok("each error keeps the type and weight it had", JSON.stringify(ln("r1").cats.find((c) => c.key === "adjustment")).includes('"weight":0.05'), ln("r1").cats);
const m1 = await P1("pqa.mine"), m2 = await P2("pqa.mine");
ok("poster 1's quality is the average line score (93% and 100%)", m1.month.audited === 2 && m1.month.score === 0.965 && m1.rows.find((r) => r.rid === "r1").score === 0.93, m1.month);
ok("poster 2: one fatal line, 0%", m2.month.score === 0 && m2.month.fatal === 1, m2.month);
const deck = await A("pqa.deck", { kind: "posting" });
ok("the deck's team quality is the average of all lines", Math.abs(deck.total.score - 0.6433) < 0.0001, deck.total);
const tl = (await A("claims.timeline", { id: inv.id })).items.find((x) => x.kind === "pqa_audit");
ok("the claim timeline line says the score", tl && /score 0%/.test(tl.text), tl);

S("The admin changes a type or weight; audits already done keep their score");
ok("a team lead or poster cannot change the list", !(await tryOp(() => P1("pqa.saveErrors", { errors: [] }))).ok);
ok("a bad weight is refused", !(await tryOp(() => A("pqa.saveErrors", { errors: [{ key: "adjustment", crit: "M", weight: 3 }] }))).ok);
const sl = await A("pqa.saveErrors", { errors: det.cats.map((c) => (c.key === "adjustment" ? { key: c.key, crit: "M", weight: 0.1 } : c)) });
ok("saved: Adjustment 10%, still 20 categories", sl.errors.length === 20 && sl.errors.find((c) => c.key === "adjustment").weight === 0.1);
ok("the line audited before keeps 93%", (await A("pqa.check", { ledger_id: "lg-p", key: "CHK55120" })).lines.find((l) => l.rid === "r1").audit.score === 0.93);
const sv2 = await A("pqa.save", { ledger_id: "lg-p", key: "EFT770141", check_amount: 252, submit: true, lines: [{ rid: "r4", cats: [{ key: "adjustment", mark: "Yes", note: "adjustment code wrong" }] }] });
ok("a new audit uses the new weight: 90%", sv2.score === 0.9, sv2);

S("A rebuttal agreed gives the line 100% again");
const e2 = (await P2("pqa.mine")).rows[0];
await P2("pqa.rebut", { id: e2.id, reason: "the EOB shows that DOS, line is right" });
await A("pqa.verdict", { id: e2.id, verdict: "agree", note: "checked the EOB, right" });
ok("poster 2's quality is back to 100%", (await P2("pqa.mine")).month.score === 1);

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) { for (const f of failed) console.log("FAILED: [" + f.section + "] " + f.name); process.exit(1); }
