/* Suite 152 (2.157.0): a backup has the lead's access (owner, 15 Dec 2026: "irrespective of their designation, a backup of any
   department has the same access as the lead"). Old header of suite 84 kept below for the rig.
   (from suite 84, 2.126.0 / page 2.140.0): who is accountable for a client, and two backups. A team lead who adds a client is its AR
   follow-up person to start with; each part of the scope takes up to two backups (an SME too); a hand-off goes to the person,
   else backup 1, else backup 2; the RACI starts from the profile (Accountable: the AR person and backups; Consulted: the managers,
   else the AR person's own manager); claims that come back to AR ring the AR person's and the backups' bell.
   Made-up people and claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care";
const feed = [
  P({ emp_id: "M1", name: "Mona Manager", position: "Manager", project: SUN, email: "mona@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, reports_to: "Mona Manager", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "S1", name: "Sam Expert", position: "SME", project: SUN, reports_to: "Tina Lead", email: "sam@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: SUN, reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "A2", name: "Bela Agent", project: SUN, reports_to: "Tina Lead", email: "bela@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Pia Poster", department: "Posting", project: SUN, reports_to: "Mona Manager", email: "pia@purview-healthcare.com" }),
  P({ emp_id: "D2", name: "Pete Poster", department: "Posting", project: SUN, reports_to: "Mona Manager", email: "pete@purview-healthcare.com" }),
  P({ emp_id: "X1", name: "Asha Acting", position: "Acting SME", department: "Submission", project: "Other Clinic", reports_to: "Mona Manager", email: "asha@purview-healthcare.com" }),
  P({ emp_id: "X2", name: "Omar Acting", position: "Acting SME", project: "Other Clinic", reports_to: "Mona Manager", email: "omar@purview-healthcare.com" }),
  P({ emp_id: "D3", name: "Polly Poster", department: "Posting", project: SUN, reports_to: "Mona Manager", email: "polly@purview-healthcare.com" }),
];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const fetchMock = async (url) => { if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed }); return J({ ok: false, error: "not here" }, 404); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, tryOp, sha, app } = rig; const T = (fn) => tryOp(fn);
const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
const row1 = async (q, ...a) => (await rows(q, ...a))[0];
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users; const U = (n) => { const u = users.find((x) => x.name === n); if (!u) throw new Error("no user " + n); return u; };
const firstIn = async (name) => { const u = U(name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); return as((await login(u.email, "pw-" + u.email)).token); };
const sun = (await A("clients.list")).clients.find((c) => c.name === SUN);
const TI = await firstIn("Tina Lead"), PI = await firstIn("Pia Poster"), AR = await firstIn("Arun Agent"), BE = await firstIn("Bela Agent"), PO = await firstIn("Polly Poster");
const bells = async (name) => (await rows("SELECT text FROM user_notices WHERE user_id = ? ORDER BY at", U(name).id)).map((x) => x.text);
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8"), readme = readmeAll();


const PDF = Buffer.from("%PDF-1.4 made-up eob\n%%EOF").toString("base64");
const SAAG_POST = { status: "Claim Paid", sub_status: "EOB Available", action: "Need to Post/Posting Correction", bucket: "Closed", effective: "AR Closed-Pending Posting" };
const pool = (await A("claims.list", { client_id: sun.id, state: "open", page_size: 50 })).rows.filter((c) => !c.assigned_to).slice(0, 3);
await A("alloc.apply", { client_id: sun.id, assignments: pool.map((c) => ({ id: c.id, user_id: U("Arun Agent").id })) });

S("A biller who is AR backup works the client's claims as the team lead does (opened by the claim, not the client)");
{
  await sql("UPDATE clients SET ar_mode = 'person', ar_lead = ?, ar_backup = ?, ar_backup2 = NULL WHERE id = ?", U("Tina Lead").id, U("Bela Agent").id, sun.id);
  const me = (await BE("auth.me")).user;
  ok("Bela (a biller) is AR backup: team lead view on Sunrise", me.acting_lead === true && me.lead_clients.includes(sun.id), me);
  let r = await T(() => BE("claims.get", { id: pool[0].id }));
  ok("she opens Arun's claim", r.ok, r);
  r = await T(() => BE("queue.open", { id: pool[0].id }));
  ok("she can work Arun's claim, as Tina can", r.ok, r);
  r = await T(() => TI("queue.open", { id: pool[1].id }));
  ok("(Tina, the lead, can too)", r.ok, r);
  const card = (await BE("clients.list")).clients.find((c) => c.id === sun.id);
  ok("her client card is not shown as view only (she changes it as Saif does)", card && card.can_edit === true, card && card.can_edit);
  r = await T(() => BE("claims.timeline", { id: pool[0].id }));
  ok("the claim's history opens for her", r.ok, r);
  await sql("UPDATE clients SET ar_backup = NULL WHERE id = ?", sun.id);
  const BE2 = as((await login(U("Bela Agent").email, "pw-" + U("Bela Agent").email)).token);
  r = await T(() => BE2("queue.open", { id: pool[2].id }));
  ok("taken off as backup: Arun's claim is not hers to work", !r.ok, r);
  await sql("UPDATE clients SET ar_backup = ? WHERE id = ?", U("Bela Agent").id, sun.id);
  ok("the server finds the client of a claim call for an acting lead", /cid = payload && payload\.client_id \? String\(payload\.client_id\) : await actingClientOf\(env, op, payload\)/.test(W));
}

S("Payment posting backup 2 has the person's access to the desk");
{
  await A("clients.saveResponsibility", { client_id: sun.id, dept: "posting", mode: "person", lead: U("Pia Poster").id, backup: U("Pete Poster").id, backup2: U("Polly Poster").id });
  const send = async (id) => { await AR("attachments.add", { claim_id: id, name: "eob.pdf", type: "application/pdf", data: PDF }); await AR("queue.open", { id });
    return AR("queue.complete", { id, saag: SAAG_POST, note: { source: "Portal", findings: "Checked the payer portal, made-up note" }, desk: true }); };
  await sql("UPDATE claims SET state = 'assigned' WHERE id = ?", pool[2].id);
  await send(pool[2].id);
  const h = await row1("SELECT id, lead_id, backup_id FROM handoffs WHERE claim_id = ? AND dept = 'posting'", pool[2].id);
  ok("the hand-off names Pia and Pete (not Polly)", h && h.lead_id === U("Pia Poster").id && h.backup_id === U("Pete Poster").id, h);
  const list = await PO("handoffs.list", { dept: "posting" });
  const row = (list.rows || []).find((x) => x.id === h.id);
  ok("Polly (backup 2) sees it in her desk queue", !!row, (list.rows || []).length);
  ok("and may assign and close it, as Pia does", row && row.can_assign && row.can_close, row);
  const cnt = await PO("handoffs.count", {});
  ok("her Posting & submission count has it", cnt.n >= 1 && cnt.depts.includes("posting"), cnt);
  let r = await T(() => PO("handoffs.assign", { id: h.id, user_id: U("Pete Poster").id }));
  ok("she gives it to Pete", r.ok, r);
  r = await T(() => PO("claims.get", { id: pool[2].id }));
  ok("she opens its claim", r.ok, r);
}

S("Whatever the Shastra designation (owner, 17 Dec 2026)");
{
  // a Payment posting person set as AR backup gets the team lead's view, as a biller backup does
  await sql("UPDATE clients SET ar_backup2 = ? WHERE id = ?", U("Pete Poster").id, sun.id);
  const PE = await firstIn("Pete Poster");
  const me = (await PE("auth.me")).user;
  ok("a Posting person as AR backup 2: team lead view on the client", me.acting_lead === true && me.role === "supervisor" && me.lead_clients.includes(sun.id), me);
  let r = await T(() => PE("attention.count", { client_id: sun.id }));
  ok("Needs attention opens for them", r.ok, r);
  r = await T(() => PE("claims.list", { client_id: sun.id, page_size: 5 }));
  ok("the client's claims open for them", r.ok, r);
  const free = (await A("claims.list", { client_id: sun.id, state: "open", page_size: 80 })).rows.filter((c) => !c.assigned_to)[0];
  r = await T(() => PE("alloc.apply", { client_id: sun.id, assignments: [{ id: free.id, user_id: U("Bela Agent").id }] }));
  ok("they allocate the client's claims", r.ok, r);
  r = await T(() => PE("handoffs.list", { dept: "posting" }));
  ok("their own desk queue still opens", r.ok, r);
  await sql("UPDATE clients SET ar_backup2 = NULL WHERE id = ?", sun.id);
  ok("taken off: back to their desk only", (await PE("auth.me")).user.role === "user");
  // an AR biller set as Submission backup works the Submission desk like its person
  await A("clients.saveResponsibility", { client_id: sun.id, dept: "submission", mode: "person", lead: U("Tina Lead").id, backup: U("Bela Agent").id });
  const SAAG_SUB = { status: "Claim Not On File", sub_status: "Never Filed", action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" };
  const one = (await A("claims.list", { client_id: sun.id, state: "open", page_size: 80 })).rows.filter((c) => !c.assigned_to)[0];
  await A("alloc.apply", { client_id: sun.id, assignments: [{ id: one.id, user_id: U("Arun Agent").id }] });
  await AR("queue.open", { id: one.id });
  await AR("queue.complete", { id: one.id, saag: SAAG_SUB, note: { source: "Portal", findings: "Resubmit with the right member ID, made-up" }, desk: true });
  const h = await row1("SELECT id FROM handoffs WHERE claim_id = ? AND dept = 'submission'", one.id);
  const row = ((await BE("handoffs.list", { dept: "submission" })).rows || []).find((x) => h && x.id === h.id);
  ok("an AR biller as Submission backup sees the hand-off and may assign and close it", !!row && row.can_assign && row.can_close, row);
}

S("Acting SME as backup (owner, 17 Dec 2026)");
{
  const AS = await firstIn("Asha Acting"), OM = await firstIn("Omar Acting");
  ok("Acting SME counts as SME in Shastra (a team lead role)", U("Asha Acting").role === "supervisor" && U("Omar Acting").role === "supervisor", [U("Asha Acting").role, U("Omar Acting").role]);
  // AR-side Acting SME of another project, set as AR backup 2 on Sunrise
  await sql("UPDATE clients SET ar_backup2 = ? WHERE id = ?", U("Omar Acting").id, sun.id);
  let r = await T(() => OM("attention.count", { client_id: sun.id }));
  ok("AR Acting SME (other project) as AR backup: Needs attention for the client", r.ok, r);
  const free = (await A("claims.list", { client_id: sun.id, state: "open", page_size: 80 })).rows.filter((c) => !c.assigned_to);
  r = await T(() => OM("alloc.apply", { client_id: sun.id, assignments: [{ id: free[0].id, user_id: U("Bela Agent").id }] }));
  ok("and allocates its claims", r.ok, r);
  r = await T(() => OM("queue.open", { id: free[0].id }));
  ok("and works a biller's claim", r.ok, r);
  // a Submission-department Acting SME set as AR backup 2
  await sql("UPDATE clients SET ar_backup2 = ? WHERE id = ?", U("Asha Acting").id, sun.id);
  r = await T(() => AS("attention.count", { client_id: sun.id }));
  ok("Submission Acting SME as AR backup: Needs attention for the client", r.ok, r);
  r = await T(() => AS("alloc.apply", { client_id: sun.id, assignments: [{ id: free[1].id, user_id: U("Bela Agent").id }] }));
  ok("and allocates its claims", r.ok, r);
  r = await T(() => AS("queue.open", { id: free[1].id }));
  ok("and works a biller's claim", r.ok, r);
  r = await T(() => AS("handoffs.list", { dept: "submission" }));
  ok("their Submission desk still opens", r.ok, r);
  // and as Posting backup 2: the desk queue
  await sql("UPDATE clients SET ar_backup2 = NULL WHERE id = ?", sun.id);
  r = await T(() => AS("attention.count", { client_id: sun.id }));
  ok("taken off AR: the AR pages are refused again", !r.ok, r);
  await A("clients.saveResponsibility", { client_id: sun.id, dept: "submission", mode: "person", lead: U("Tina Lead").id, backup: U("Bela Agent").id, backup2: U("Asha Acting").id });
  const h = await row1("SELECT id FROM handoffs WHERE client_id = ? AND dept = 'submission' AND status IN ('pending','assigned') LIMIT 1", sun.id);
  const row = ((await AS("handoffs.list", { dept: "submission" })).rows || []).find((x) => h && x.id === h.id);
  ok("Acting SME as Submission backup 2 sees the hand-off and may assign and close it", !!row && row.can_assign && row.can_close, row);
}

S("Docs and versions");
{
  ok("docs", /backup[^\n]*same access as the lead/i.test(readme));
  // 2.157.0 or any later version (later merges move it on)
  { const m = W.match(/const VERSION = "2\.(?:(\d+)|[2-9]\d\d)\.\d+"/); ok("versions", m && Number(m[1]) >= 157, m && m[0]); }
}

const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
