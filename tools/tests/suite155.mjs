/* Suite 155 (2.160.0 / page 2.173.0; 2.162.0: smarter matching; 2.165.0: the demo data): the demo test client (owner, 16 Dec 2026: "create a demo client ... add some claims of each and every
   scope ... basically all the workflow we will test here"). Made once by the minute schedule: the client with AR, Payment posting,
   Submission and EV, its people found by first name (a short hash in worker.js; made-up names here), the synthetic claims given
   to the biller, then ledgers and today's appointment sheet. Nothing is made until the people are found; it never runs twice. */
import fs from "fs"; import path from "path"; import crypto from "crypto";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 600))); };
const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
// ---- a fake OneDrive (the Purviewautomate drive): folders, files by path, uploads, copies, sharing links ----
const OD = { items: new Map(), kids: new Map(), puts: [], writes: [], n: 0 };
const item = (id, name, parent, extra = {}) => { const it = { id, name, webUrl: "https://od.example/" + id, parentReference: { driveId: "d1", id: parent }, ...extra }; OD.items.set(id, it);
  if (parent) OD.kids.set(parent, [...(OD.kids.get(parent) || []).filter((k) => k.id !== id), it]); return it; };
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const kidsNamed = (p, name) => (OD.kids.get(p) || []).find((k) => k.name.toLowerCase() === String(name).toLowerCase());
item("root", "root", null, { folder: {} });
const graph = async (url, init = {}) => {
  const u = new URL(url), m = (init.method || "GET").toUpperCase(), p = decodeURIComponent(u.pathname.replace(/^\/v1\.0/, "")); let r;
  if ((r = p.match(/^\/users\/[^/]+\/drive\/root\/children$/)) && m === "POST") { const b = JSON.parse(init.body); if (kidsNamed("root", b.name)) return J({ error: "nameAlreadyExists" }, 409); return J(item("f" + (++OD.n), b.name, "root", { folder: {} }), 201); }
  if ((r = p.match(/^\/users\/[^/]+\/drive\/root:\/(.+)$/))) { const k = kidsNamed("root", r[1]); return k ? J(k) : J({ error: "nf" }, 404); }
  if ((r = p.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+?):\/content$/)) && m === "PUT") {
    if (kidsNamed(r[1], r[2])) return J({ error: "nameAlreadyExists" }, 409);
    OD.puts.push({ name: r[2], bytes: init.body ? init.body.length : 0 }); return J(item("u" + (++OD.n), r[2], r[1], { file: {} }), 201);
  }
  if ((r = p.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+?):?$/))) { const k = kidsNamed(r[1], r[2]); return k ? J(k) : J({ error: { code: "itemNotFound" } }, 404); }
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/children$/)) && m === "POST") { const b = JSON.parse(init.body); if (kidsNamed(r[1], b.name)) return J({ error: "nameAlreadyExists" }, 409); return J(item("f" + (++OD.n), b.name, r[1], { folder: {} }), 201); }
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/children$/))) return J({ value: OD.kids.get(r[1]) || [] });
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/createLink$/))) return J({ link: { webUrl: "https://od.example/share/" + r[1] } });
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/copy$/)) && m === "POST") {
    const b = JSON.parse(init.body); if (kidsNamed(b.parentReference.id, b.name)) return J({ error: "nameAlreadyExists" }, 409);
    item("c" + (++OD.n), b.name, b.parentReference.id, { file: {} }); return new Response(null, { status: 202, headers: { Location: "https://monitor.example/x" } });
  }
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)$/))) return OD.items.has(r[1]) ? J(OD.items.get(r[1])) : J({ error: "nf" }, 404);
  if (/\/workbook\/worksheets\/[^/]+\/usedRange/.test(p)) return J({ address: "Ledger!A1:A2", values: [[""], [""]] });
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/(worksheets\/[^/]+\/range|.*)/)) && (m === "PATCH" || m === "POST")) { OD.writes.push({ item: r[1], path: p, body: init.body ? JSON.parse(init.body) : null }); return J({}); }
  return J({ error: "not faked: " + m + " " + p }, 404);
};
const fetchMock = async (url, init) => {
  if (url.includes("login.microsoftonline.com")) return J({ access_token: "t" });
  if (url.includes("graph.microsoft.com")) return graph(url, init);
  return J({ ok: false }, 404);
};
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|OneDrive|5 PM|Ledger|QA|EV |Appointment|Demo client)/.test(String(a[0]))) return; _log(...a); };
const T0 = Date.UTC(2026, 11, 16, 4, 30);   // Wednesday 16 December 2026, 10:00 in India
Date.now = () => T0;
const h = (n) => crypto.createHash("sha256").update(n.toLowerCase()).digest("hex").slice(0, 16);
const PEOPLE = { ar_lead: ["Asha"], ar_backup: ["Bina"], posting: ["Chitra"], submission: ["Deepak"], biller: ["Esha"] };
const rig = await makeRig({ envExtra: { MS_TENANT_ID: "t", MS_CLIENT_ID: "c", MS_CLIENT_SECRET: "s", DEMO_PEOPLE_JSON: JSON.stringify(Object.fromEntries(Object.entries(PEOPLE).map(([k, v]) => [k, v.map(h)]))) }, fetchMock });
const { app } = rig;
await app.seedDemo(() => {});
const env = rig.backend.env, DB = env.DB;
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
const one = async (q, ...a) => (await rows(q, ...a))[0];
const tick = async () => { const w = []; await rig.worker.default.scheduled({ cron: "* * * * *" }, { ...env, DEMO: undefined }, { waitUntil: (p) => w.push(p) }); await Promise.all(w); };
const health = async () => (await rig.worker.default.fetch(new Request("https://x/health"), { ...env, DEMO: undefined }, { waitUntil() {} })).json();
const addUser = (first, role) => DB.prepare("INSERT INTO users (id, email, name, first_name, last_name, designation, role, pass_salt, pass_hash, must_change, active, capacity, emp_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,0,1,35,?,?)")
  .bind("u-" + first, first.toLowerCase() + "@purview-healthcare.com", first + " Testperson", first, "Testperson", role === "user" ? "Biller" : "Team Lead", role, "s", "h", "PT" + first.length + first[0], Date.now()).run();
await DB.prepare("UPDATE users SET role = 'admin' WHERE email = ?").bind("supervisor@purview-healthcare.com").run();

S("1. Nothing is made until the people are found");
await tick();
ok("no demo client yet", !(await one("SELECT id FROM clients WHERE name = 'Demo Test Dental'")));
const st0 = JSON.parse((await one("SELECT value_json FROM settings WHERE key = 'demo_client'")).value_json);
ok("the setting says waiting and names the roles not found", st0.state === "waiting" && /ar_lead/.test(st0.steps[0]) && /biller/.test(st0.steps[0]) && !/ar_backup/.test(st0.steps[0]), st0);
ok("/health shows the state and the roles still missing (no names)", (await health()).demo_client === "waiting: ar_lead, posting, submission, biller", await health());

S("2. Once the people are there, the client is made with every scope");
for (const [f, r] of [["Asha", "supervisor"], ["Bina", "user"], ["Chitra", "supervisor"], ["Deepak", "supervisor"], ["Esha", "user"]]) await addUser(f, r);
// 2.161.0: a second Asha (a biller, and not Bina's manager), a second Chitra who is no team lead, and the submission lead's
// first name is not Deepak (Deepak is the second word): the fit picks the right person each time
await DB.prepare("UPDATE users SET reports_to = 'u-Asha' WHERE id IN ('u-Bina', 'u-Esha')").run();
await DB.prepare("UPDATE users SET first_name = 'Mohd', name = 'Mohd Deepak Testperson' WHERE id = 'u-Deepak'").run();
for (const [id, first, role] of [["u-Asha2", "Asha", "supervisor"], ["u-Chitra2", "Chitra", "user"]]) await DB.prepare("INSERT INTO users (id, email, name, first_name, last_name, designation, role, pass_salt, pass_hash, must_change, active, capacity, emp_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,0,1,35,?,?)")
  .bind(id, id + "@purview-healthcare.com", first + " Otherperson", first, "Otherperson", "x", role, "s", "h", "PX" + id, Date.now()).run();
await DB.prepare("UPDATE users SET desk = 'posting' WHERE first_name = 'Chitra'").run().catch(() => {});
await DB.prepare("UPDATE users SET desk = 'submission' WHERE first_name = 'Deepak'").run().catch(() => {});
Date.now = () => T0 + 2 * 3600000;   // past the hourly wait
await tick();
const c = await one("SELECT * FROM clients WHERE name = 'Demo Test Dental'");
const st = JSON.parse((await one("SELECT value_json FROM settings WHERE key = 'demo_client'")).value_json);
ok("the client is made", !!c, st);
ok("the job is done and every step is listed", st.state === "done" && st.steps.some((x) => /^client/.test(x)) && st.steps.some((x) => /^claims Main Office/.test(x)) && st.steps.some((x) => /^posting ledger/.test(x)) && st.steps.some((x) => /^EV sheet/.test(x)), st.steps);
const scope = JSON.parse(c.profile_json || "{}").scope || [];
ok("scope: AR, Payment posting, Submission, EV (or the steps say why not)", ["ar", "posting", "submission"].every((k) => (c.scope_json || c.profile_json || "").includes(k)) && st.steps.includes("client: made with AR, Posting, Submission, EV"), [c.profile_json, st.steps]);
ok("AR team lead and backup, posting and submission leads", c.ar_lead === "u-Asha" && c.ar_backup === "u-Bina" && c.posting_lead === "u-Chitra" && c.submission_lead === "u-Deepak", [c.ar_lead, c.ar_backup, c.posting_lead, c.submission_lead]);
const locs = await rows("SELECT name FROM locations WHERE client_id = ? ORDER BY name", c.id);
ok("two locations", JSON.stringify(locs.map((l) => l.name)) === JSON.stringify(["Main Office", "North Clinic"]), locs);
const cl = await rows("SELECT claim_no, patient, assigned_to, state FROM claims WHERE client_id = ?", c.id);
ok("200 synthetic claims (Test Patient NN only)", cl.length === 200 && cl.every((x) => /^Test Patient \d{2,3}$/.test(x.patient) && /^DEMO-\d+$/.test(x.claim_no)), cl.length);
const named = await rows("SELECT COUNT(*) n FROM claim_named WHERE claim_id IN (SELECT id FROM claims WHERE client_id = ?) AND user_id = 'u-Esha'", c.id).catch(() => [{ n: -1 }]);
ok("the claims are given to the biller (on their list or waiting for them)", st.steps.includes("claims Main Office: 100 new, given to the biller") && (cl.some((x) => x.assigned_to === "u-Esha") || (named[0] && named[0].n > 0)), [cl.filter((x) => x.assigned_to).length, named]);
ok("the biller is on the client's AR team", JSON.parse(c.team_json || "[]").includes("u-Esha") && st.steps.includes("AR biller: ok"), st.steps);
ok("an appointment plan for the client (EV)", (await rows("SELECT id FROM apt_plans WHERE client_id = ?", c.id)).length === 1, st.steps);
ok("the admin gets a bell line", (await rows("SELECT text FROM user_notices WHERE text LIKE 'Demo Test Dental is ready%'")).length >= 1);
ok("an audit line for each job (client, then its data)", (await rows("SELECT 1 FROM audit_log WHERE action = 'demo.client'")).length === 2);
ok("both ledgers imported and Live", st.steps.includes("posting ledger: 8 rows, Live") && st.steps.includes("submission ledger: 7 rows, Live") && (await rows("SELECT mode FROM ledgers WHERE client_id = ? AND mode = 'live' AND title = 'Demo test rows'", c.id)).length === 2, st.steps);
{ const ev = OD.writes.find((w) => /Sheet1\/range\(address='A2:Q16'\)/.test(w.path));
  ok("today's appointment sheet gets the 15 test rows, dated today, with the team lead's EMP ID", ev && ev.body.values.length === 15 && ev.body.values.every((r) => r[0] === "12/16/2026" && r[10] === "PT4A") && st.steps.some((x) => /^EV sheet: 15 rows in .*Appointment 12-16-2026\.xlsx$/.test(x)), [st.steps.find((x) => /^EV/.test(x)), ev && ev.body.values[0]]); }
ok("/health says done", (await health()).demo_client === "done");

S("3. It never runs twice");
Date.now = () => T0 + 5 * 3600000; await tick();
ok("still one client and 200 claims", (await rows("SELECT id FROM clients WHERE name = 'Demo Test Dental'")).length === 1 && (await rows("SELECT id FROM claims WHERE client_id = ?", c.id)).length === 200);
{ const st2 = JSON.parse((await one("SELECT value_json FROM settings WHERE key = 'demo_data'")).value_json);
  _log("    data steps: " + st2.steps.join(" | "));
  S("3b. The demo data (owner: \"no Excel for that demo client ... at least give 200 claims\")");
  ok("the data job is done", st2.state === "done", st2);
  ok("the 200-claim inventory Excel is in the client's Inventory folder", OD.puts.some((p) => /^Demo Test Dental inventory 12-16-2026 \(200 claims\)\.xlsx$/.test(p.name) && p.bytes > 5000) && st2.steps.some((x) => /^inventory Excel: /.test(x)), OD.puts.map((p) => p.name));
  ok("the claims are loaded again from it: nothing new, 100 refreshed a location", st2.steps.includes("claims Main Office: 0 new, 100 refreshed") && st2.steps.includes("claims North Clinic: 0 new, 100 refreshed"), st2.steps);
  ok("this month's ledgers get 28 posting and 28 submission rows and turn Live", st2.steps.includes("posting ledger (this month): 28 rows, Live") && st2.steps.includes("submission ledger (this month): 28 rows, Live")
    && (await rows("SELECT id FROM ledgers WHERE client_id = ? AND month = '2026-12' AND mode = 'live'", c.id)).length === 2, st2.steps);
  const sheets = OD.writes.filter((w) => /Sheet1\/range\(address='A2:Q16'\)/.test(w.path)).slice(1);   // the first is the client job's sheet for today
  ok("every December appointment sheet gets 15 rows dated by the sheet; DOW only up to today", new Set(sheets.map((w) => w.item)).size === 12 && sheets.every((w) => w.body.values.length === 15 && w.body.values.every((r) => /^12\/\d\d\/2026$/.test(r[0]) && (r[11] === "" || (r[11] === r[0] && r[0] <= "12/16/2026")))) && st2.steps.includes("EV sheets: 12 sheets, 15 rows each"), [sheets.length, st2.steps]);
  ok("nothing in QA", (await rows("SELECT COUNT(*) n FROM qa_audits").catch(() => [{ n: 0 }]))[0].n === 0);
  ok("/health shows demo_data done", (await health()).demo_data === "done", await health()); }
ok("it never runs twice: still one audit line for each job", (await rows("SELECT 1 FROM audit_log WHERE action = 'demo.client'")).length === 2);

S("4. The source");
ok("the people are kept as hashes, no names in worker.js's DEMO_PEOPLE", /const DEMO_PEOPLE = \{ ar_lead: \["[0-9a-f]{16}"/.test(W));
{ const kit = JSON.parse(W.match(/^const DEMO_KIT = (.*);$/m)[1]);
  ok("the kit data is synthetic only (claims, ledger rows, EV rows)", kit.claims.every((x) => /^Test Patient \d{2,3}$/.test(x.patient)) && [...kit.posting, ...kit.submission, ...kit.posting_month, ...kit.submission_month].every((r) => /^Test Patient \d{2,3}$/.test(r["Patient name"])) && kit.ev.every((r) => /^Test EV Patient \d\d$/.test(r[3])), kit.claims.length); }
ok("the minute schedule runs it, never in the demo page", /if \(!env\.DEMO\) \{ try \{ const r = await demoClientRun\(env\)/.test(W));

console.log = _log;
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
