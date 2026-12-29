/* Suite 117 (owner, 15 Dec 2026, 2.151.0 / page 2.165.0): one smart upload. The page offers no Fresh / Previously worked choice:
   every file is sorted claim by claim (kind "mixed"): no date worked, no follow-up, and an empty or "-" comment (or a status that
   says "Un touch") is fresh; every other claim is worked and waits for its follow-up date. The server still takes fresh and
   worked (older pages). A worked claim named in Assign To keeps its name while it waits: nobody gets it before the follow-up
   date, then the named biller does. Made-up people and claims. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const part = async (name, fn) => { S(name); try { await fn(); } catch (e) { ok(name.split(":")[0] + ": the section ran to its end", false, String((e && e.stack) || e).slice(0, 700)); } finally { setNow(null); } };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care", LAKE = "Lakeview Dental Group";
const feed = [
  P({ emp_id: "M1", name: "Mona Manager", position: "Manager", project: SUN, also_on_projects: LAKE, email: "mona@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, reports_to: "Mona Manager", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "T2", name: "Lara Lead", position: "Team Lead", project: LAKE, reports_to: "Mona Manager", email: "lara@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: SUN, reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "A2", name: "Bela Agent", project: SUN, reports_to: "Tina Lead", email: "bela@purview-healthcare.com" }),
  P({ emp_id: "A4", name: "Dev Agent", project: SUN, reports_to: "Tina Lead", email: "dev@purview-healthcare.com" }),
  P({ emp_id: "A3", name: "Cyra Agent", project: LAKE, reports_to: "Lara Lead", email: "cyra@purview-healthcare.com" }),
  P({ emp_id: "A5", name: "Eli Agent", project: LAKE, reports_to: "Lara Lead", email: "eli@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Pia Poster", department: "Posting", project: SUN, reports_to: "Pat Postlead", email: "pia@purview-healthcare.com" }),
  P({ emp_id: "D2", name: "Otto Poster", department: "Posting", project: SUN, reports_to: "Pat Postlead", email: "otto@purview-healthcare.com" }),
  P({ emp_id: "D3", name: "Pat Postlead", position: "Team Lead", department: "Posting", project: SUN, reports_to: "Mona Manager", email: "pat@purview-healthcare.com" }),
  P({ emp_id: "D4", name: "Quin Submit", department: "Submission", project: SUN, reports_to: "Mona Manager", email: "quin@purview-healthcare.com" }),
  P({ emp_id: "D5", name: "Rex Reject", department: "Submission", project: SUN, reports_to: "Mona Manager", email: "rex@purview-healthcare.com" }),
  P({ emp_id: "D6", name: "Lex Lakepost", department: "Posting", project: LAKE, reports_to: "Mona Manager", email: "lex@purview-healthcare.com" }),
  P({ emp_id: "D7", name: "Sam Submitlake", department: "Submission", project: LAKE, reports_to: "Mona Manager", email: "sam@purview-healthcare.com" }),
];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const HOLS = [];
const fetchMock = async (url, init) => {
  if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed });
  if (url.includes("brahmastra_holidays")) return J({ ok: true, today: "2026-11-08", holidays: HOLS.map((d) => ({ date: d, name: "Holiday " + d })) });
  if (url.includes("brahmastra_wfm") || url.includes("brahmastra_live") || url.includes("brahmastra_floor")) return J({ ok: false, error: "not here" }, 404);
  return new Response("nope", { status: 500 });
};
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ clockAt: Date.parse("2026-12-15T06:00:00Z"), envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, tryOp, sha } = rig; const T = (fn) => tryOp(fn);
const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
const row1 = async (q, ...a) => (await rows(q, ...a))[0];
await rig.app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users; const U = (n) => { const u = users.find((x) => x.name === n); if (!u) throw new Error("no user " + n); return u; };
await sql("UPDATE sessions SET expires_at = expires_at + ?", 400 * 86400000);
const firstIn = async (name) => { const u = U(name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); const tok = (await login(u.email, "pw-" + u.email)).token;
  await sql("UPDATE sessions SET expires_at = expires_at + ? WHERE token = ?", 400 * 86400000, await sha("session:" + tok)); return as(tok); };
const clients = (await A("clients.list")).clients; const sun = clients.find((c) => /Sunrise/.test(c.name)), lake = clients.find((c) => /Lakeview/.test(c.name));
// the clock: IST wall time; every read ticks 1 ms so two steps never share a millisecond (as on a real server)
const IST = (y, mo, d, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h, mi) - 330 * 60000;
const real = Date.now; let tick = 0;
const setNow = (ms) => { if (ms == null) { Date.now = real; return; } tick = ms; Date.now = () => tick++; };
const nowIso = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const call = (Pf, op, p = {}) => Pf(op, { today: nowIso(), ...p });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const [dept, lead, backup] of [["posting", "Pia Poster", "Otto Poster"], ["submission", "Quin Submit", null], ["rejection", "Rex Reject", null]]) {
  const r = await T(() => A("clients.saveResponsibility", { client_id: sun.id, dept, mode: "person", lead: U(lead).id, backup: backup ? U(backup).id : null })); if (!r.ok) console.log("responsibility", dept, r.e);
}
const AR = await firstIn("Arun Agent"), BE = await firstIn("Bela Agent"), CY = await firstIn("Cyra Agent"), TI = await firstIn("Tina Lead");
const app = rig.app;
const DEV = await firstIn("Dev Agent");
// a working day: Tuesday 15 Dec 2026, 10:00 IST (the next working day is Wednesday 16 Dec)
setNow(IST(2026, 12, 15, 10, 0));
const TODAY = "2026-12-15", NEXT = "2026-12-16";
await TI("clients.saveTeam", { client_id: sun.id, team: [U("Arun Agent").id, U("Bela Agent").id, U("Dev Agent").id] });
// TFL: TestPayer TFL 95 days. A date of service 90 days ago leaves 5 days; 30 days ago leaves 65.
await sql("INSERT OR REPLACE INTO payer_limits (client_id, payer_key, payer, tfl_days, source, updated_at) VALUES (?, 'testpayer', 'TestPayer', 95, 'test', ?)", sun.id, Date.now());

const dAgo = (n) => { const d = new Date(Date.UTC(2026, 11, 15) - n * 86400000); return `${String(d.getUTCMonth() + 1).padStart(2, "0")}/${String(d.getUTCDate()).padStart(2, "0")}/${d.getUTCFullYear()}`; };
// NAEC-like file: worked rows carry Work date and a comment; untouched rows carry "-" and "Un touch"
const R = (no, o) => ({ "Claim ID": no, "Patient Name": "Mixpatient, " + no, "Payer": "TestPayer", "DOS": dAgo(60), "Balance": 120, "Comments": "-", "Date Worked": "-", "Status": "Un touch", "Assign To Emp ID": "", ...o });
const fileRows = [
  R("MX-1"),                                                                    // untouched: fresh
  R("MX-2", { "Assign To Emp ID": "A1" }),                                      // untouched, named: fresh, to Arun now
  R("MX-3", { "Comments": "Called payer, in process", "Date Worked": dAgo(3), "Status": "Claim In Process" }),   // worked 3 days ago: waits
  R("MX-4", { "Comments": "Denied, resubmitted", "Date Worked": dAgo(40), "Status": "Claim Denied" }),            // worked 40 days ago: due
  R("MX-5", { "Comments": "Called payer", "Date Worked": dAgo(5), "Status": "Claim In Process", "Assign To Emp ID": "A1" }), // worked, named: waits for Arun
  R("MX-6", { "Comments": "", "Date Worked": "", "Status": "" }),               // blank everything: fresh
  R("MX-7", { "Comments": "Need to call payer", "Status": "Claim Denied" }),    // a comment, no date: worked
];
const by = async (no) => row1("SELECT * FROM claims WHERE client_id = ? AND claim_no = ?", sun.id, no);

await part("The page sorts each claim", async () => {
  const t = app.tableFromObjects(fileRows), m = app.autoMap(t.headers);
  const k = (kind) => Object.fromEntries(app.buildClaims({ rows: t.rows, mapping: m, kind, today: TODAY }).claims.map((c) => [c.claim_no, c.worked_before]));
  const mx = k("mixed");
  ok("mixed: untouched and blank rows are fresh", mx["MX-1"] === 0 && mx["MX-2"] === 0 && mx["MX-6"] === 0, mx);
  ok("mixed: rows with a date worked or a comment are worked", mx["MX-3"] === 1 && mx["MX-4"] === 1 && mx["MX-5"] === 1 && mx["MX-7"] === 1, mx);
  ok("kind worked (older pages) is unchanged: every claim worked", Object.values(k("worked")).every((v) => v === 1));
  ok("kind fresh (older pages) is unchanged: every claim fresh", Object.values(k("fresh")).every((v) => v === 0));
  const b = app.buildClaims({ rows: t.rows, mapping: m, kind: "mixed", today: TODAY });
  ok("the summary counts worked before", b.summary.workedBefore === 4, b.summary.workedBefore);
});

await part("Upload: fresh in the pool, worked waits for its follow-up date", async () => {
  const t = app.tableFromObjects(fileRows), m = app.autoMap(t.headers), b = app.buildClaims({ rows: t.rows, mapping: m, kind: "mixed", today: TODAY });
  await TI("clients.list", {});
  const up = await app.uploadClaims({ client_id: sun.id, location_id: null, kind: "mixed", file_name: "mixed.xlsx", claims: b.claims, summary: { ...b.summary, mapping: m }, rows_read: t.rows.length });
  ok("the upload went in", up && (up.inserted || 0) >= 7, up);
  const c1 = await by("MX-1"), c3 = await by("MX-3"), c4 = await by("MX-4"), c6 = await by("MX-6"), c7 = await by("MX-7");
  ok("MX-1 fresh: open, not worked before", c1.state === "open" && c1.worked_before === 0 && c1.inventory_kind === "fresh", [c1.state, c1.worked_before, c1.inventory_kind]);
  ok("MX-6 fresh too", c6.state === "open" && c6.worked_before === 0);
  ok("MX-3 worked 3 days ago: waits until its follow-up date", c3.state === "completed" && c3.worked_before === 1 && c3.follow_up_on > TODAY, [c3.state, c3.follow_up_on]);
  ok("MX-4 worked 40 days ago: follow-up passed, open now", c4.state === "open" && c4.worked_before === 1, [c4.state, c4.follow_up_on]);
  ok("MX-7 a comment and no date: worked, open (no date to wait for)", c7.worked_before === 1 && c7.state === "open", [c7.state, c7.worked_before]);
  const el = (await TI("claims.eligible", { client_id: sun.id, today: TODAY })).claims.map((c) => c.claim_no);
  ok("the pool has the fresh and the due claims, not the waiting ones", el.includes("MX-1") && el.includes("MX-4") && !el.includes("MX-3") && !el.includes("MX-5"), el.filter((x) => /^MX-/.test(x)));
  ok("the batch is kept as mixed", (await row1("SELECT kind FROM batches WHERE file_name = 'mixed.xlsx'")).kind === "mixed");
});

await part("Assign To: fresh goes now, worked waits for its date", async () => {
  const c2 = await by("MX-2"), c5 = await by("MX-5");
  ok("MX-2 (fresh, A1) is on Arun's list now", c2.assigned_to === U("Arun Agent").id && c2.state === "assigned", [c2.state, c2.assigned_to]);
  ok("MX-5 (worked, A1) is not given before its follow-up date", !c5.assigned_to && c5.state === "completed", [c5.state, c5.assigned_to]);
  ok("MX-5 keeps its name and says why", c5.named_raw === "A1" && c5.named_to === U("Arun Agent").id && c5.named_why === "waits for its follow-up date", [c5.named_raw, c5.named_why]);
  ok("not near TFL list while it waits", !(await TI("attention.tflNamed", {})).rows.some((r) => r.claim_no === "MX-5"));
  // the follow-up date arrives: the pool still leaves it out (named), and the 5 PM run gives it to Arun
  const fu = c5.follow_up_on;
  await sql("UPDATE claims SET follow_up_on = ? WHERE id = ?", TODAY, c5.id);
  const el = (await TI("claims.eligible", { client_id: sun.id, today: TODAY })).claims.map((c) => c.claim_no);
  ok("on its date it is still out of the pool for anyone else", !el.includes("MX-5"), fu);
  const ps = []; setNow(IST(2026, 12, 15, 17, 5));
  for (let k = 0; k < 6 && !(await row1("SELECT 1 AS x FROM auto_alloc_runs WHERE client_id = ? AND state = 'done'", sun.id)); k++) {
    await rig.worker.default.scheduled({ cron: "30,40,50 11 * * MON-FRI" }, rig.backend.env, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); }
  const after = await by("MX-5");
  ok("at 5 PM it is on Arun's list", after.assigned_to === U("Arun Agent").id && after.state === "assigned" && after.named_raw === "", [after.state, after.assigned_to, after.named_raw]);
  setNow(IST(2026, 12, 15, 10, 40));
});

await part("The old kinds still load as before", async () => {
  const t = app.tableFromObjects([R("OK-1", { "Comments": "-", "Date Worked": "-" })]), m = app.autoMap(t.headers);
  const b = app.buildClaims({ rows: t.rows, mapping: m, kind: "worked", today: TODAY });
  await app.uploadClaims({ client_id: sun.id, location_id: null, kind: "worked", file_name: "worked.xlsx", claims: b.claims, summary: { ...b.summary, mapping: m }, rows_read: 1 });
  const c = await by("OK-1");
  ok("a Previously worked upload marks even an untouched row worked (as before)", c.worked_before === 1 && c.inventory_kind === "worked", [c.worked_before, c.inventory_kind]);
  const bad = await T(() => TI("inventory.upload", { client_id: sun.id, kind: "other", file_name: "x", claims: [] }));
  ok("an unknown kind is refused", !bad.ok, bad);
});

S("The page and the rules");
{
  const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
  const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
  ok("the upload has one kind, sorted per claim: no Fresh / Previously worked picker", /const kind = "mixed";/.test(src) && !/<option value="worked">Previously worked inventory/.test(src) && /Smart sort/.test(src));
  ok("the FYI on every upload says how it sorts (DOW, comments, follow-up hold, Assign To)", /function SmartSortNote/.test(src) && (src.match(/<SmartSortNote \/>/g) || []).length >= 1 && /not given to anyone until that date/.test(src) && /Date worked \(DOW\)/.test(src));
  ok("the mapping step shows this file's worked and fresh counts, and warns when DOW and comments are not mapped", /Smart sort for this file:/.test(src) && /so every claim will load as <b>fresh<\/b>/.test(src));
  ok("the mapping step says how rows become claims and claims to work (rows, skipped, joined, saved, not to work, to work)", /function UploadCountsNote/.test(src) && /<UploadCountsNote s=\{built\.summary\} \/>/.test(src) && /joined into a claim already in the file/.test(src) && /This is the number on the Load button/.test(src) && /" to work" : "claims"/.test(src));
  ok("server 2.151.0 or later", /const VERSION = "2\.(15[1-9]|1[6-9]\d|[2-9]\d\d)\.\d+"/.test(W));
  ok("the rules say it", /One smart upload/.test(rules));
}

setNow(null);
const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
