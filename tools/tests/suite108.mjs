/* Suite 108 (owner, 14 Dec 2026, 2.141.0): a DOW (date of work) filter on every claim list, every scope: Claims (the last date
   the claim was worked, or not worked yet), the Posting & submission desk, Needs attention, Audit (a range of days), the EV rows,
   the Escalation tracker, the ledgers' Date worked; Entries and My work get Yesterday and Last week. Made-up claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 400))); };
const rig = await makeRig(); const { as, app, sha } = rig; const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
await app.seedDemo(() => {});
const A = as((await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
const cl = (await A("clients.list")).clients[0];
const ids = (await (await DB.prepare("SELECT id FROM claims WHERE client_id = ? ORDER BY id LIMIT 6").bind(cl.id).all()).results).map((r) => r.id);
await sql("UPDATE claims SET last_worked_on = '' WHERE client_id = ?", cl.id);
await sql("UPDATE claims SET last_worked_on = '2026-12-01' WHERE id IN (?, ?)", ids[0], ids[1]);
await sql("UPDATE claims SET last_worked_on = '2026-12-10' WHERE id IN (?, ?, ?)", ids[2], ids[3], ids[4]);

S("Claims: the server filters by DOW");
const n = async (p) => (await A("claims.list", { client_id: cl.id, page_size: 1, ...p })).total;
const all = await n({});
ok("DOW 10 Dec: 3 claims", (await n({ dow_from: "2026-12-10", dow_to: "2026-12-10" })) === 3);
ok("DOW 1 to 10 Dec: 5 claims", (await n({ dow_from: "2026-12-01", dow_to: "2026-12-10" })) === 5);
ok("Not worked yet: the rest", (await n({ dow_never: true })) === all - 5, [all, await n({ dow_never: true })]);
ok("the total $ follows it too", (await A("claims.list", { client_id: cl.id, page_size: 1, dow_from: "2026-12-10", dow_to: "2026-12-10" })).amount > 0);

S("The page: one DOW control everywhere");
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
ok("the choices: Any, Today, Yesterday, This week, Last week, This month, Custom dates, Not worked yet", /const DOW_OPTS = \[\["", "Any DOW"\], \["today", "Today"\], \["yday", "Yesterday"\], \["week", "This week"\], \["lastweek", "Last week"\], \["month", "This month"\], \["custom", "Custom dates…"\], \["never", "Not worked yet"\]\];/.test(src));
ok("dowMatch: an ISO day, ms, and never worked", app.dowMatch("2026-12-10", "custom", "2026-12-01", "2026-12-10") && !app.dowMatch("2026-11-30", "custom", "2026-12-01", "2026-12-10") && app.dowMatch("", "never") && !app.dowMatch("2026-12-10", "never") && app.dowMatch("2026-12-10", ""));
ok("Claims: the DOW dropdown after posting / submission, sent to the server", /options=\{HANDOFF_FILTER\} \/>\n\s+<DowFilter k=\{f\.dow\}/.test(src) && /\.\.\.dowArgs\(f\.dow, f\.dow_a, f\.dow_b\)/.test(src));
ok("Posting & submission desk: DOW = the day the desk worked it", /dowMatch\(h\.done_at, dow\.k, dow\.a, dow\.b\)/.test(src));
ok("Needs attention: every category (the last date worked)", /const sub = \{ \.\.\.props, clientId, pick, tat, dow,/.test(src) && /dowMatch\(r\.last_worked_on, dow\.k, dow\.a, dow\.b\)\)\)/.test(src) && (W.match(/c\.last_worked_on, /g) || []).length >= 5);
ok("Audit: a range of days worked", /day_from: sp \? sp\[0\] : undefined, day_to: sp \? sp\[1\] : undefined/.test(src) && /isoDate\(payload\.day_from\)/.test(W));
ok("EV rows: the verification day", /dowMatch\(r\.day, dow\.k, dow\.a, dow\.b\)/.test(src));
ok("Escalation tracker: DOW of the error", /dowMatch\(e\.error_dow, dow\.k, dow\.a, dow\.b\)/.test(src));
ok("Ledgers: Date worked uses the same control", /Date worked \(DOW\)<\/span><DowFilter/.test(src));
ok("Entries and My work: Yesterday and Last week added to the date range", /\["yday", "Yesterday"\], \["week", "This week"\], \["lastweek", "Last week"\]/.test(src));
ok("version 2.141.0 or later", (/const VERSION = "2\.[2-9]\d\d\.\d+"/.test(W) || /const VERSION = "2\.(14[1-9]|1[5-9]\d)\.\d+"/.test(W)));
ok("the rules say it", /## DOW filter/.test(rules));

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
