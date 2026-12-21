/* Suite 169 (owner, 17 Dec 2026, 2.184.0 / page 2.200.0): Audit › Claims filters. Payer, patient, claim # / account, SAAG (status,
   sub-status, action), why suggested; More: provider, location, balance. They work in every plan (All claims, Suggested sample,
   Stage target only). The server sends the fields; the page filters. Made-up people and claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 600))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", email: "", doj: "" }, o);
const feed = [
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: "Sunrise Eye Care", email: "tina@purview-healthcare.com", doj: "2022-01-10" }),
  P({ emp_id: "Q1", name: "Quinn Quality", position: "Agent", department: "AR", project: "Other Practice", email: "quinn@purview-healthcare.com", doj: "2021-05-01" }),
  P({ emp_id: "A1", name: "Arun Agent", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "arun@purview-healthcare.com", doj: "2023-02-01" })];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock: async (url) => url.includes("brahmastra_roster") ? J({ ok: true, rows: feed }) : J({ ok: false }, 404) });
const { as, sha, app } = rig; const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users, U = (n) => users.find((u) => u.name === n);
const firstIn = async (name, email) => { await as(null)("auth.firstPassword", { user_id: U(name).id, passHash: await sha("pw-" + email) }); return as((await login(email, "pw-" + email)).token); };
const TI = await firstIn("Tina Lead", "tina@purview-healthcare.com"), QU = await firstIn("Quinn Quality", "quinn@purview-healthcare.com");
const sun = (await A("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
await sql("UPDATE clients SET scope_json = ? WHERE id = ?", JSON.stringify(["ar"]), sun.id);
await TI("clients.saveQa", { client_id: sun.id, people: [U("Quinn Quality").id] });
const istDay = (ms) => new Date(ms + 330 * 60000).toISOString().slice(0, 10);
const yday = istDay(Date.now() - 86400000), dayStart = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) - 330 * 60000;
const cls = await rows("SELECT id FROM claims WHERE client_id = ? ORDER BY claim_no LIMIT 6", sun.id);
const saag = [["Claim Denied", "Incorrect Mem ID/DOB/Demo", "Need to Resubmit"], ["Claim Denied", "Timely Filing", "Appeal"], ["Claim In Process", "Under review", "Need to follow up"]];
await sql("INSERT OR IGNORE INTO locations (id, client_id, name, active, created_at) VALUES ('loc168', ?, 'Midtown Test', 1, 0)", sun.id);
for (let i = 0; i < 6; i++) {
  await sql("UPDATE claims SET patient = ?, provider = ?, payer = ?, location_id = ? WHERE id = ?", i < 2 ? "Test Patient Alpha" : "Test Patient Beta", i % 2 ? "Dr Test One" : "Dr Test Two", i < 3 ? "Test Payer Gold" : "Test Payer Silver", i === 0 ? "loc168" : null, cls[i].id);
  const s = saag[i % 3];
  await sql("INSERT INTO notes (id, claim_id, user_id, user_name, kind, created_at, status, sub_status, action, comment) VALUES (?,?,?, 'Arun Agent', 'work', ?, ?, ?, ?, 'Test note: worked it.')",
    "n168-" + i, cls[i].id, U("Arun Agent").id, dayStart(yday) + 5 * 3600000 + i * 60000, ...s);
}
// claim 0 was followed up 4 times before (20 days ago): 5 follow-ups in all
for (let i = 0; i < 4; i++) await sql("INSERT INTO notes (id, claim_id, user_id, user_name, kind, created_at, status, sub_status, action, comment) VALUES (?,?,?, 'Arun Agent', 'work', ?, 'Claim In Process', 'Under review', 'Need to follow up', 'Test note: called.')",
  "n168-old" + i, cls[0].id, U("Arun Agent").id, Date.now() - 20 * 86400000 + i * 60000);

S("The server sends what the filters need");
const cl = await QU("qaa.claims", { client_id: sun.id });
const r0 = cl.rows.find((r) => r.note_id === "n168-0");
ok("6 claims listed", cl.rows.length === 6, cl.rows.length);
ok("patient, provider, payer, location, account", r0 && r0.patient === "Test Patient Alpha" && r0.provider === "Dr Test Two" && r0.payer === "Test Payer Gold" && r0.location === "Midtown Test" && "account_no" in r0, r0);
ok("SAAG in parts, the joined SAAG as before", r0.status_s === "Claim Denied" && r0.sub_status === "Incorrect Mem ID/DOB/Demo" && r0.action === "Need to Resubmit" && r0.saag === "Claim Denied › Incorrect Mem ID/DOB/Demo › Need to Resubmit");
ok("QA status key unchanged", r0.status === "not");

S("The page filters (same code as the page)");
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
const grab = (re) => (src.match(re) || [""])[0];
const code = [grab(/const AU_FLT0 = [^\n]+/), grab(/const auHas = [^\n]+/), grab(/const auEq = [^\n]+/), grab(/function auFilterRow\(r, x\) \{[\s\S]*?\n\}/)].join("\n");
const F = new Function(code + "\nreturn { AU_FLT0, auFilterRow };")();
const run = (x) => cl.rows.filter((r) => F.auFilterRow(r, { ...F.AU_FLT0, ...x })).length;
ok("no filter: all 6", run({}) === 6);
ok("payer", run({ payer: "Test Payer Gold" }) === 3);
ok("patient (part of the name, any case)", run({ patient: "alpha" }) === 2);
ok("SAAG status / sub-status / action", run({ st: "Claim Denied" }) === 4 && run({ st: "Claim Denied", sub: "Timely Filing" }) === 2 && run({ act: "Need to follow up" }) === 2);
ok("provider and location", run({ provider: "Dr Test One" }) === 3 && run({ loc: "Midtown Test" }) === 1 && run({ loc: "__none" }) === 5);
ok("filters add up", run({ payer: "Test Payer Gold", patient: "beta" }) === 1);
ok("claim # / account", run({ claim: r0.claim_no }) >= 1);
ok("balance from / to", run({ bal_min: "999999999" }) === 0);
ok("follow-ups: each claim has its count of biller entries", cl.rows.every((r) => r.follow_ups >= 1), cl.rows.map((r) => r.follow_ups));
ok("claim 0: 5 follow-ups (older entries count too)", r0.follow_ups >= 5, r0.follow_ups);
const fu0 = cl.rows.filter((r) => r.follow_ups >= 3).length, fu5 = cl.rows.filter((r) => r.follow_ups >= 5).length;
ok("follow-ups 3+ / 5+ / custom 2+", run({ fu: "3" }) === fu0 && run({ fu: "5" }) === fu5 && run({ fu: "custom", fu_n: "2" }) === cl.rows.filter((r) => r.follow_ups >= 2).length && run({ fu: "custom", fu_n: "" }) === 6);
ok("why suggested: suggested + not suggested = all", run({ why: "sug" }) + run({ why: "none" }) + run({ why: "hint" }) === 6);
ok("filter row on Audit › Claims, More filters, Clear, Patient column", /className="row au-filters mt8"/.test(src) && /Field label="SAAG: status"/.test(src) && /Field label="Why suggested"/.test(src) && /<th>Patient<\/th><th>Payer<\/th>/.test(src) && /Field label="Follow-ups"/.test(src) && /<option value="custom">Custom<\/option>/.test(src));
ok("filters come before the plan check, so every plan uses them", /const rows = base\.filter\(\(r\) => auFilterRow\(r, x\)\s*&& \(f\.plan === "all"/.test(src));
ok("version 2.184.0 or later", (/const VERSION = "2\.[2-9]\d\d\.\d+"/.test(W) || /const VERSION = "2\.(18[4-9]|19\d)\.\d+"/.test(W)));
const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
ok("the rules say it", /Audit › Claims filters/.test(rules));

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
