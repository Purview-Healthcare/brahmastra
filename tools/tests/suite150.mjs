/* Suite 150 (owner, 15 Dec 2026, server 2.154.0): TFL / AFL before the follow-up date. Once a day, a worked claim whose TFL (DOS +
   payer TFL days) or AFL (denial date + payer AFL days) ends within 15 days, and whose follow-up date is later, gets today as its
   follow-up date and comes back into the pool. Past deadlines, far deadlines, claims with an open hand-off and claims of a payer
   with no saved limit are left alone. Made-up clients and claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 500))); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|5 PM|Day summary|Back to AR|TFL soon)/.test(String(a[0]))) return; _log(...a); };
// Tue 15 Dec 2026, 10:00 India time
const rig = await makeRig({ clockAt: Date.UTC(2026, 11, 15, 4, 30) });
const env = rig.backend.env, DB = env.DB;
const q = async (sql, ...a) => (await DB.prepare(sql).bind(...a).all()).results;
const x = (sql, ...a) => DB.prepare(sql).bind(...a).run();
const runJob = async () => { const ps = []; await rig.worker.default.scheduled({ cron: "17 * * * *" }, env, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); };
await runJob(); // tables ready
const TODAY = "2026-12-15", LATER = "2027-01-10";
const ago = (n) => new Date(Date.UTC(2026, 11, 15) - n * 86400000).toISOString().slice(0, 10);
const now = Date.now();
await x("INSERT INTO clients (id, name, created_at) VALUES ('c115', 'Made-up Eye Care S115', ?)", now);
await x("INSERT INTO payer_limits (client_id, payer_key, payer, tfl_days, afl_days, updated_at) VALUES ('c115','aetna','Aetna',120,NULL,?), ('c115','cigna','Cigna',90,60,?)", now, now);
const claim = (id, payer, cls, dos, denial, fu = LATER, state = "completed") =>
  x(`INSERT INTO claims (id, client_id, match_key, claim_no, payer, dos, status_class, denial_date, follow_up_on, state, balance, created_at, updated_at)
     VALUES (?, 'c115', ?, ?, ?, ?, ?, ?, ?, ?, 100, ?, ?)`, id, "k" + id, id, payer, dos, cls, denial, fu, state, now, now);
await claim("tfl_near", "AETNA ", "awaiting", ago(110), "");          // TFL in 10 days
await claim("tfl_far", "Aetna", "awaiting", ago(60), "");             // TFL in 60 days
await claim("tfl_past", "Aetna", "awaiting", ago(130), "");           // TFL past
await claim("tfl_today", "Aetna", "rejected", ago(120), "");          // TFL ends today
await claim("afl_near", "Cigna", "denied", ago(200), ago(50));        // AFL in 10 days (TFL long past: AFL counts for denied)
await claim("afl_nodate", "Cigna", "denied", ago(200), "");           // denied, no denial date
await claim("no_limit", "Humana", "awaiting", ago(110), "");          // payer with no saved limit
await claim("ho_open", "Aetna", "awaiting", ago(110), "");            // open hand-off
await claim("fu_due", "Aetna", "awaiting", ago(110), "", "2026-12-10"); // follow-up already due
await claim("assigned", "Aetna", "awaiting", ago(110), "", LATER, "assigned");
await x("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, due_at) VALUES ('h1','ho_open','c115','submission','pending',?,?)", now, now + 86400000);

S("the daily run");
await x("DELETE FROM settings WHERE key = 'deadline_pull_day'");
await runJob();
const fu = Object.fromEntries((await q("SELECT id, follow_up_on FROM claims WHERE client_id = 'c115'")).map((r) => [r.id, r.follow_up_on]));
ok("TFL ending in 10 days: follow-up moved to today", fu.tfl_near === TODAY, fu);
ok("TFL ending today: follow-up moved to today", fu.tfl_today === TODAY, fu);
ok("AFL ending in 10 days: follow-up moved to today", fu.afl_near === TODAY, fu);
ok("TFL in 60 days: left alone", fu.tfl_far === LATER, fu);
ok("TFL already past: left alone", fu.tfl_past === LATER, fu);
ok("denied with no denial date: left alone", fu.afl_nodate === LATER, fu);
ok("payer with no saved limit: left alone", fu.no_limit === LATER, fu);
ok("open hand-off: not moved to today", fu.ho_open !== TODAY, fu);
ok("follow-up already due: left alone", fu.fu_due === "2026-12-10", fu);
ok("claim not completed (assigned): left alone", fu.assigned === LATER, fu);
const ev = await q("SELECT claim_id, text FROM claim_events WHERE kind = 'follow_up_moved' ORDER BY claim_id");
ok("each move is on the claim's timeline with the deadline", ev.length === 3 && ev.some((e) => e.claim_id === "tfl_near" && /TFL ends 12\/25\/2026/.test(e.text)) && ev.some((e) => e.claim_id === "afl_near" && /AFL ends/.test(e.text)), ev);
const pool = await q("SELECT id FROM claims WHERE client_id = 'c115' AND state = 'completed' AND follow_up_on <> '' AND follow_up_on <= ?", TODAY);
ok("moved claims are in today's pool", ["tfl_near", "tfl_today", "afl_near"].every((id) => pool.some((p) => p.id === id)), pool);

S("once a day");
await x("UPDATE claims SET follow_up_on = ? WHERE id = 'tfl_near'", LATER);
await runJob();
const again = (await q("SELECT follow_up_on FROM claims WHERE id = 'tfl_near'"))[0].follow_up_on;
ok("a second run the same day moves nothing", again === LATER, again);

S("code and rules");
{
  const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
  const rules = fs.readFileSync(path.join(REPO, "docs/rules/08-inventory-allocation-help.md"), "utf8");
  ok("DEADLINE_PULL_DAYS is 15", /const DEADLINE_PULL_DAYS = 15;/.test(W));
  ok("server 2.154.0 or later", (/const VERSION = "2\.[2-9]\d\d\.\d+"/.test(W) || /const VERSION = "2\.(15[4-9]|1[6-9]\d)\.\d+"/.test(W)));
  ok("the rules say it", /TFL \/ AFL before the follow-up date/.test(rules));
}
const fails = results.filter((r) => !r.pass);
_log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { _log("FAILED:"); fails.forEach((f) => _log(" - [" + f.section + "] " + f.name)); process.exit(1); }
