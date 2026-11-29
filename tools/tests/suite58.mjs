/* Suite 58: an inventory file whose sheet has summary lines above its column names, or whose first sheet is a summary (the
   owner's OneDrive inventory): the page finds the row of column names and the inventory sheet by itself, the team lead can pick
   the row by hand, and the guesses for the location, the payer and the bucket are right. Header names only; no data. */
import { makeRig } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 600))); };
const rig = await makeRig({});
const app = rig.app;
const H = ["Service Date", "ClaimID", "Trim", "Order ID", "Patient Name", "PlanName", "CarrierName", "Aging", "Aging Bucket", "CurrentState", "TotalBalance", "Comment", "Status", "Action", "Worked by", "Work date", "Move To", "Allocation type", "Denial Summary", "MM"];
const row = (n) => ["2026-10-01", "C10" + n, "", "", "Testpatient, A" + n, "Plan A", "Carrier B", 40, "31-60", "Open", 120.5, "", "", "", "", "", "", "Fresh", "", ""];
const summary = [["Billed", 301, "18 claims assigned to Tina Lead", ""], ["Open", 120, "Closed", 4]];

S("The row of column names");
const above = [...summary, [], H, row(1), row(2)];
ok("summary lines above the table never pass for its column names: row 4 is found", app.detectHeaderRow(above) === 3, app.detectHeaderRow(above));
const t = app.tableFromSheet(above);
ok("the table has the file's columns and its two claim rows", t.headers[1] === "ClaimID" && t.headers.length === H.length && t.rows.length === 2 && t.headerRow === 3, [t.headers.slice(0, 3), t.rows.length]);
ok("a plain file (names in row 1) is read as before", app.detectHeaderRow([H, row(1)]) === 0);
ok("a file of another kind (no inventory names) keeps the first row that looks like names", app.detectHeaderRow([["Title", "of", "report"], ["Name", "Score", "Rank"], ["A", 1, 2]]) === 0);
ok("the team lead's pick of the row wins", app.tableFromSheet(above, 3).headers[0] === "Service Date" && app.tableFromSheet(above, 0).headers[0] === "Billed");

S("The sheet");
const sheets = [{ name: "Summary", rows: summary }, { name: "Inventory", rows: above }];
ok("a summary sheet first in the workbook is passed over: the inventory sheet is picked", sheets[app.bestInventorySheet(sheets)].name === "Inventory", sheets[app.bestInventorySheet(sheets)].name);
ok("a workbook of one sheet takes it", app.bestInventorySheet([{ name: "Only", rows: [H, row(1)] }]) === 0);

S("The guesses for this file's columns");
const m = app.autoMap(H);
ok("the four key columns: Claim # = ClaimID, Patient = Patient Name, Date of service = Service Date, Balance = TotalBalance", m.claim_no === "ClaimID" && m.patient === "Patient Name" && m.dos === "Service Date" && m.balance === "TotalBalance", m);
ok("\"Allocation type\" is not taken for the location (it only holds the letters of the word)", !m.location, m.location);
ok("the payer is the carrier (CarrierName), not the plan (PlanName)", m.payer === "CarrierName", m.payer);
ok("the bucket is Aging Bucket, not Aging", m.file_bucket === "Aging Bucket", m.file_bucket);
ok("a real location column is still found (Service Location, Practice Location Name)", app.autoMap(["Claim #", "Service Location"]).location === "Service Location" && app.autoMap(["Claim #", "Practice Location Name"]).location === "Practice Location Name");
ok("a file with only Plan Name still takes it for the payer", app.autoMap(["Claim #", "Plan Name"]).payer === "Plan Name");

S("Allocation: every biller gets the same number of claims");
{
  // the plan is the server's (alloc.plan): made-up billers and claims written straight into the database
  const DB = rig.backend.env.DB, sql = (q, ...a) => DB.prepare(q).bind(...a).run(), now = Date.now();
  const A = rig.as((await rig.as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await rig.sha("brahmastra-demo") })).token);
  await sql("INSERT INTO clients (id, name, code, active, follow_up_days, created_at) VALUES ('s58c', 'Split Test Clinic', 'STC', 1, 30, ?)", now);
  const team = ["Arun Agent", "Bela Agent", "Cara Agent", "Dev Agent", "Esha Agent"].map((name, i) => ({ id: "s58u" + i, name, cap: 40 }));
  for (const u of team) await sql("INSERT INTO users (id, email, name, role, pass_salt, pass_hash, active, capacity, created_at) VALUES (?, ?, ?, 'user', '', '', 1, 35, ?)", u.id, u.id + "@purview-healthcare.com", u.name, now);
  // 300 claims, one claim per patient, from three payers (balances 100 to 399): grouping by payer used to fill one biller up to the target before the next
  for (let i = 0; i < 300; i++) await sql(`INSERT INTO claims (id, client_id, match_key, claim_no, patient, payer, dos, balance, priority, tier, status_class, state, created_at, updated_at)
    VALUES (?, 's58c', ?, ?, ?, ?, '2026-10-01', ?, 50, 'Medium', 'denied', 'open', ?, ?)`, "s58-" + i, "k" + i, "S58-" + i, "Testpatient, P" + i, ["Aetna", "Cigna", "Humana"][i % 3], 100 + i, now, now);
  const F = (min) => ({ kinds: { fresh: true, worked: true }, followUps: true, afterSub: true, tiers: { High: true, Medium: true, Low: true }, classes: {}, payers: {}, minBalance: min });
  const plan = async (o) => (await A("alloc.plan", { client_id: "s58c", strategy: "smart", ...o })).plan;
  const counts = (p) => p.perUser.map((u) => u.count);
  const people = (caps) => team.map((u, i) => ({ id: u.id, capacity: caps ? caps[i] : u.cap }));
  const old = await plan({ filters: F(250), people: people(), numbers: Object.fromEntries(team.map((u) => [u.id, u.cap])) });
  const even = await plan({ filters: F(250), people: people() });
  ok("set-up: with each target as the limit, the split was uneven (the last biller got none)", Math.min(...counts(old)) < Math.max(...counts(old)), counts(old));
  ok("split evenly: 150 claims for 5 billers is 30 each", counts(even).every((n) => n === 30), counts(even));
  for (const strategy of ["patient", "payer", "round_robin", "even_dollars"]) {
    const p = await plan({ filters: F(250), people: people(), strategy });
    ok("the same 30 each with the " + strategy + " way of keeping claims together", counts(p).every((n) => n === 30), counts(p));
  }
  const s2 = await plan({ filters: F(340), people: people([10, 40, 40, 0, 0]) });
  ok("a lower target is kept (10), and the rest is shared evenly (25 and 25)", counts(s2).join(",") === "10,25,25", counts(s2));
  const s3 = await plan({ filters: F(0), people: people() });
  ok("more claims than the team's targets: each gets their full target (40), the rest stays in the pool", counts(s3).every((n) => n === 40) && s3.leftover === 100, [counts(s3), s3.leftover]);
  const s4 = await plan({ filters: F(248), people: people() });
  ok("when it does not divide, some get one more (31, 31, 30, 30, 30)", [...counts(s4)].sort().join(",") === "30,30,30,31,31", counts(s4));
  const src = (await import("fs")).readFileSync(new URL("../../app/app.jsx", import.meta.url), "utf8");
  const wsrc = (await import("fs")).readFileSync(new URL("../../worker.js", import.meta.url), "utf8");
  ok("the Allocate screen and the upload's own allocation both use the server's even split", /rpc\("alloc\.plan"/.test(src) && /rpc\("alloc\.auto"/.test(src) && (wsrc.match(/alEvenShares\(/g) || []).length >= 2 && !/function evenShares\(/.test(src));
}

const failed = results.filter((x) => !x.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
