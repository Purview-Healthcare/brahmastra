/* Suite 82 (2.124.1 / page 2.138.1): claims.setFileSaag. Admin only: sets the inventory SAAG (Status, Sub status, Action, Bucket)
   on claims without touching the balance or anything else; closed claims are skipped; dry_run changes nothing; each claim gets a
   history line and the change is audited. Made-up claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const feed = [P({ emp_id: "M1", name: "Mona Manager", position: "Manager", project: "Sunrise Eye Care", email: "mona@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: "Sunrise Eye Care", reports_to: "Mona Manager", email: "tina@purview-healthcare.com" })];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const fetchMock = async (url) => (url.includes("brahmastra_roster") ? J({ ok: true, rows: feed }) : J({ ok: false }, 404));
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, tryOp, sha, app } = rig; const T = (fn) => tryOp(fn);
const DB = rig.backend.env.DB;
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
const claim = async (id) => (await rows("SELECT * FROM claims WHERE id = ?", id))[0];
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
const cl = (await A("clients.list")).clients[0];
const open = (await A("claims.list", { client_id: cl.id, state: "open", page_size: 10 })).rows.slice(0, 3).map((c) => c.id);
const shut = (await A("claims.list", { client_id: cl.id, state: "closed", page_size: 5 })).rows.slice(0, 1).map((c) => c.id);
const SAAG = { status: "Client assistance needed", sub_status: "Authorization invalid / needed", action: "Need Assistance", bucket: "Pending-Client Assistance" };
const NOTE = "From the client's allocation email, made-up";

S("Who may use it");
{
  await A("roster.syncShastra");
  const users = (await A("users.list")).users;
  for (const name of ["Mona Manager", "Tina Lead"]) {
    const u = users.find((x) => x.name === name);
    await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) });
    const tok = (await login(u.email, "pw-" + u.email)).token;
    const r = await T(() => as(tok)("claims.setFileSaag", { ids: open, ...SAAG, note: NOTE }));
    ok(name + " (not the admin) is refused", !r.ok && r.status === 403, r);
  }
  let r = await T(() => A("claims.setFileSaag", { ids: open, ...SAAG, note: "" }));
  ok("a note is needed", !r.ok && r.status === 400 && /note/i.test(r.e), r);
  r = await T(() => A("claims.setFileSaag", { ids: open, ...SAAG, status: "", note: NOTE }));
  ok("a Status is needed", !r.ok && r.status === 400 && /Status/.test(r.e), r);
  r = await T(() => A("claims.setFileSaag", { ids: [], ...SAAG, note: NOTE }));
  ok("claims are needed", !r.ok && r.status === 400, r);
}

S("Dry run, then the change");
{
  const before = await Promise.all(open.map(claim));
  let r = await A("claims.setFileSaag", { ids: [...open, ...shut, "no-such-claim"], ...SAAG, note: NOTE, dry_run: true });
  ok("dry run counts: changed, closed skipped, not found", r.dry_run && r.changed === open.length && r.skipped_closed === shut.length && r.not_found === 1, r);
  const mid = await Promise.all(open.map(claim));
  ok("dry run changes nothing", mid.every((c, i) => c.file_status === before[i].file_status && c.file_sub_status === before[i].file_sub_status));
  r = await A("claims.setFileSaag", { ids: [...open, ...shut], ...SAAG, note: NOTE });
  ok("the change: open claims changed, closed skipped", !r.dry_run && r.changed === open.length && r.skipped_closed === shut.length, r);
  const after = await Promise.all(open.map(claim));
  ok("Status, Sub status, Action, Bucket set", after.every((c) => c.file_status === SAAG.status && c.file_sub_status === SAAG.sub_status && c.file_action === SAAG.action && c.file_bucket === SAAG.bucket));
  ok("balance, state, assignment and priority untouched", after.every((c, i) => c.balance === before[i].balance && c.state === before[i].state && c.assigned_to === before[i].assigned_to && c.priority === before[i].priority));
  if (shut.length) { const s = await claim(shut[0]); ok("the closed claim is left as it was", s.file_status !== SAAG.status || s.file_sub_status !== SAAG.sub_status); }
  const ev = await rows("SELECT * FROM claim_events WHERE claim_id = ? AND kind = 'file_saag'", open[0]);
  ok("a history line with from and to and the note", ev.length === 1 && ev[0].text === NOTE && JSON.parse(ev[0].data_json).to[0] === SAAG.status, ev);
  const au = await rows("SELECT * FROM audit_log WHERE action = 'claims.setFileSaag'");
  ok("audited once", au.length === 1, au.length);
  r = await A("claims.setFileSaag", { ids: open, ...SAAG, note: NOTE });
  ok("again: nothing to change, no new history", r.changed === 0 && r.same === open.length && (await rows("SELECT 1 FROM claim_events WHERE claim_id = ? AND kind = 'file_saag'", open[0])).length === 1, r);
  const h = await A("claims.timeline", { id: open[0] });
  ok("the claim history shows it", JSON.stringify(h).includes('"file_saag"'), Object.keys(h));
}

S("Carrier and plan from a newer file");
{
  const ids = open.slice(0, 2);
  await DB.prepare("UPDATE claims SET carrier = 'Old Carrier', plan = 'Old Plan' WHERE id IN (?, ?)").bind(...ids).run();
  const bal = (await claim(ids[0])).balance;
  let r = await T(() => A("claims.setInsurance", { rows: [{ id: ids[0], plan: "New Plan" }], note: "" }));
  ok("insurance: a note is needed", !r.ok && r.status === 400, r);
  const users = (await A("users.list")).users, u = users.find((x) => x.name === "Tina Lead");
  const tok = (await login(u.email, "pw-" + u.email)).token;
  r = await T(() => as(tok)("claims.setInsurance", { rows: [{ id: ids[0], plan: "New Plan" }], note: NOTE }));
  ok("insurance: a team lead (not the admin) is refused", !r.ok && r.status === 403, r);
  const rowsIn = [{ id: ids[0], plan: "New Plan", carrier: "" }, { id: ids[1], carrier: "New Carrier", plan: "Old Plan" }, { id: "no-such-claim", plan: "X" }];
  r = await A("claims.setInsurance", { rows: rowsIn, note: NOTE, dry_run: true });
  ok("insurance dry run: counts, nothing changed", r.dry_run && r.claims === 2 && r.plan === 1 && r.carrier === 1 && r.not_found === 1 && (await claim(ids[0])).plan === "Old Plan", r);
  r = await A("claims.setInsurance", { rows: rowsIn, note: NOTE });
  const c0 = await claim(ids[0]), c1 = await claim(ids[1]);
  ok("insurance: plan replaced, empty carrier left as it was", c0.plan === "New Plan" && c0.carrier === "Old Carrier", [c0.carrier, c0.plan]);
  ok("insurance: carrier replaced, same plan untouched", c1.carrier === "New Carrier" && c1.plan === "Old Plan", [c1.carrier, c1.plan]);
  ok("insurance: balance untouched", c0.balance === bal);
  const ev = await rows("SELECT * FROM claim_events WHERE claim_id = ? AND kind = 'insurance'", ids[0]);
  ok("insurance: history line from and to", ev.length === 1 && JSON.parse(ev[0].data_json).changes.plan[1] === "New Plan", ev);
  ok("insurance: audited", (await rows("SELECT 1 FROM audit_log WHERE action = 'claims.setInsurance'")).length === 1);
  r = await A("claims.setInsurance", { rows: rowsIn, note: NOTE });
  ok("insurance again: nothing to change", r.claims === 0 && r.same === 2, r);
}

S("The page and the README");
{
  const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), readme = readmeAll(), w = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
  ok("admin only in the worker", /const ADMIN_OPS = \/\^\(roster\\\.\|claims\\\.setFileSaag\$\|claims\\\.setInsurance\$[|)]/.test(w));
  ok("page: history line and audit label", /case "file_saag":/.test(src) && /"claims\.setFileSaag": "Changed the inventory SAAG on claims"/.test(src) && /case "insurance":/.test(src) && /carrier: "Carrier", plan: "Plan"/.test(src));
  ok("README: the rule", /\*\*Inventory SAAG by the admin \(2\.124\.1\)\.\*\*/.test(readme));
  ok("versions", /const VERSION = "2\.(?:(?:2\d\d|1(?:2[4-9]|3\d|[4-9]\d))|[2-9]\d\d)\.\d+"/.test(w) && /const APP_VERSION = "2\.(?:[3-9]\d\d|2\d\d|1(?:3[89]|[4-9]\d))\.\d+"/.test(src));
}

const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
