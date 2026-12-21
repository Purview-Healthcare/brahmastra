/* Suite 84 (2.126.0 / page 2.140.0): who is accountable for a client, and two backups. A team lead who adds a client is its AR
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
const TI = await firstIn("Tina Lead"), SAM = await firstIn("Sam Expert"), PI = await firstIn("Pia Poster"), AR = await firstIn("Arun Agent");
const bells = async (name) => (await rows("SELECT text FROM user_notices WHERE user_id = ? ORDER BY at", U(name).id)).map((x) => x.text);
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8"), readme = readmeAll();

S("A team lead adds a client: they are its AR follow-up person to start with; up to two backups, an SME too");
let hill;
{
  ok("the form fills in the team lead who adds the client as its AR follow-up person (they can change it)", /if \(isNew && me && me\.role === "supervisor"\) \{? ?p\.resp\.ar = \{ \.\.\.p\.resp\.ar, lead: me\.id \}/.test(src) && (src.match(/<ClientProfileForm ctx=\{ctx\} me=\{me\}/g) || []).length === 3);
  ok("the form: Backup 1, and Backup 2 once Backup 1 is picked", /placeholder="Backup 1 \(optional\)…"/.test(src) && /\{f\.resp\[k\]\.backup && <Combo width=\{210\} value=\{f\.resp\[k\]\.backup2 \|\| ""\}/.test(src));
  const prof = (b1, b2) => ({ scope: ["ar"], targets: { ar: 30 }, resp: { ar: { lead: U("Tina Lead").id, backup: b1, backup2: b2 } } });
  const r = await TI("clients.save", { name: "Hilltop Vision", code: "HIL", follow_up_days: 30, active: true, locations: ["Main"], profile: prof(U("Arun Agent").id, U("Sam Expert").id) });
  hill = await row1("SELECT * FROM clients WHERE name = 'Hilltop Vision'");
  ok("saved: the team lead is the AR person, a biller backup 1 and an SME backup 2", r && hill && hill.ar_mode === "person" && hill.ar_lead === U("Tina Lead").id && hill.ar_backup === U("Arun Agent").id && hill.ar_backup2 === U("Sam Expert").id, hill && [hill.ar_lead, hill.ar_backup, hill.ar_backup2]);
  ok("the SME is told and gets the client and its claims", (await bells("Sam Expert")).some((t) => /made you the AR follow-up backup 2 for Hilltop Vision/.test(t)) && (await SAM("clients.list")).clients.some((c) => c.id === hill.id));
  ok("the change history names both backups", (await rows("SELECT detail FROM audit_log WHERE client_id = ?", hill.id)).some((x) => /Tina Lead \(backup Arun Agent, backup 2 Sam Expert\)/.test(x.detail)));
  await TI("clients.save", { id: hill.id, name: "Hilltop Vision", code: "HIL", follow_up_days: 30, active: true, seen: (await A("clients.list")).clients.find((c) => c.id === hill.id).stamp, profile: prof(U("Arun Agent").id, U("Arun Agent").id) });
  let h2 = await row1("SELECT ar_backup, ar_backup2 FROM clients WHERE id = ?", hill.id);
  ok("backup 2 the same as backup 1 is not kept", h2.ar_backup === U("Arun Agent").id && h2.ar_backup2 == null, h2);
  await TI("clients.save", { id: hill.id, name: "Hilltop Vision", code: "HIL", follow_up_days: 30, active: true, seen: (await A("clients.list")).clients.find((c) => c.id === hill.id).stamp, profile: prof("", U("Sam Expert").id) });
  h2 = await row1("SELECT ar_backup, ar_backup2 FROM clients WHERE id = ?", hill.id);
  ok("no backup 2 without a backup 1", h2.ar_backup == null && h2.ar_backup2 == null, h2);
  ok("Sam, taken off, is told", (await bells("Sam Expert")).some((t) => /took you off Hilltop Vision \(AR follow-up backup 2\)/.test(t)));
  await TI("clients.save", { id: hill.id, name: "Hilltop Vision", code: "HIL", follow_up_days: 30, active: true, seen: (await A("clients.list")).clients.find((c) => c.id === hill.id).stamp, profile: prof(U("Arun Agent").id, U("Sam Expert").id) });
}

S("The client card: backup 2 for a part, checked");
{
  let r = await T(() => A("clients.saveResponsibility", { client_id: sun.id, dept: "posting", mode: "person", lead: U("Pia Poster").id, backup: U("Pete Poster").id, backup2: U("Pia Poster").id }));
  ok("backup 2 cannot be the person", !r.ok && r.status === 400, r);
  r = await T(() => A("clients.saveResponsibility", { client_id: sun.id, dept: "posting", mode: "person", lead: U("Pia Poster").id, backup: U("Pia Poster").id }));
  ok("backup 1 cannot be the person", !r.ok && r.status === 400, r);
  r = await A("clients.saveResponsibility", { client_id: sun.id, dept: "posting", mode: "person", lead: U("Pia Poster").id, backup: U("Pete Poster").id, backup2: U("Polly Poster").id });
  const c = await row1("SELECT posting_lead, posting_backup, posting_backup2 FROM clients WHERE id = ?", sun.id);
  ok("saved with backup 2; Polly is told", r.ok && c.posting_backup2 === U("Polly Poster").id && (await bells("Polly Poster")).some((t) => /Payment posting backup 2 for Sunrise Eye Care/.test(t)), c);
  const card = (await A("clients.list")).clients.find((x) => x.id === sun.id);
  ok("the client list sends backup 2 and its name", card.posting_backup2 === U("Polly Poster").id && card.resp_names.posting_backup2 === "Polly Poster");
  ok("the card shows both backups and a Backup 2 picker", /backup \{nameOf\(backup\)\}\{backup2 \? ", " \+ nameOf\(backup2\) : ""\}/.test(src) && /placeholder="Backup 2 \(optional\)…" options=\{opts\.filter\(\(o\) => o\.id !== d\.lead && o\.id !== d\.backup\)\}/.test(src));
}

S("A hand-off goes to the person, else backup 1, else backup 2");
{
  const pool = (await A("claims.list", { client_id: sun.id, state: "open", page_size: 50 })).rows.filter((c) => !c.assigned_to).slice(0, 2);
  await A("alloc.apply", { client_id: sun.id, assignments: pool.map((c) => ({ id: c.id, user_id: U("Arun Agent").id })) });
  const PDF = Buffer.from("%PDF-1.4 made-up eob\n%%EOF").toString("base64");
  const SAAG_POST = { status: "Claim Paid", sub_status: "EOB Available", action: "Need to Post/Posting Correction", bucket: "Closed", effective: "AR Closed-Pending Posting" };
  const send = async (id) => { await AR("attachments.add", { claim_id: id, name: "eob.pdf", type: "application/pdf", data: PDF }); await AR("queue.open", { id });
    return AR("queue.complete", { id, saag: SAAG_POST, note: { source: "Portal", findings: "Checked the payer portal, made-up note" }, desk: true }); };
  await send(pool[0].id);
  let h = await row1("SELECT lead_id, backup_id FROM handoffs WHERE claim_id = ? AND dept = 'posting'", pool[0].id);
  ok("all active: to the person, with backup 1 as the backup", h && h.lead_id === U("Pia Poster").id && h.backup_id === U("Pete Poster").id, h);
  await sql("UPDATE users SET active = 0 WHERE id IN (?, ?)", U("Pia Poster").id, U("Pete Poster").id);
  await send(pool[1].id);
  h = await row1("SELECT lead_id, backup_id FROM handoffs WHERE claim_id = ? AND dept = 'posting'", pool[1].id);
  ok("the person and backup 1 not active: to backup 2", h && h.lead_id === U("Polly Poster").id && h.backup_id == null, h);
  await sql("UPDATE users SET active = 1 WHERE id IN (?, ?)", U("Pia Poster").id, U("Pete Poster").id);
}

S("The RACI starts from the profile");
{
  const r = (await TI("raci.list", {})).rows.find((x) => x.client_id === hill.id);
  ok("Accountable: the AR follow-up person (the team lead who added it) and both backups, first", r && r.a.slice(0, 3).map((x) => x.name).join("|") === "Tina Lead|Arun Agent|Sam Expert", r && r.a);
  ok("Responsible: billers, not the ones already accountable", r && !r.r.some((x) => ["Arun Agent", "Tina Lead", "Sam Expert"].includes(x.name)), r && r.r);
  ok("Consulted: no manager over a new project yet, so the AR person's own manager", r && r.c.map((x) => x.name).join("|") === "Mona Manager", r && r.c);
  ok("Informed: the VP stays fixed (no VP in this roster: nobody added)", r && Array.isArray(r.i));
  const s2 = (await A("raci.list", {})).rows.find((x) => x.client_id === sun.id);
  ok("an older client with roster team leads keeps them after the AR person", s2 && s2.a.some((x) => x.name === "Tina Lead"), s2 && s2.a);
  await TI("raci.save", { client_id: hill.id, r: [U("Bela Agent").id], a: [U("Tina Lead").id], c: [U("Mona Manager").id], i: [] });
  const saved = (await TI("raci.list", {})).rows.find((x) => x.client_id === hill.id);
  ok("a saved row stays as it was saved", saved.saved && saved.a.map((x) => x.name).join("|") === "Tina Lead" && saved.r.map((x) => x.name).join("|") === "Bela Agent", saved);
}

S("Claims that come back to AR ring the AR person's and the backups' bell");
{
  await A("clients.saveResponsibility", { client_id: sun.id, dept: "ar", mode: "person", lead: U("Tina Lead").id, backup: U("Sam Expert").id, backup2: U("Mona Manager").id });
  const before = (await bells("Sam Expert")).length;
  const r = await PI("desk.toAR", { client_id: sun.id, dept: "posting", reason: "Eligibility issue", note: "Need help from AR on this claim, made-up", claims: [{ claim_no: "NEW-84001", patient: "Made Up One", dos: "2026-10-01", payer: "Made Up Payer", balance: 120 }] });
  const sam = (await bells("Sam Expert")).slice(before);
  ok("a desk sends a claim to AR: the SME backup 1 is told, claim number only", r.added === 1 && sam.some((t) => /sent 1 claim of Sunrise Eye Care that need AR's help/.test(t) && /NEW-84001/.test(t) && !/Made Up One/.test(t)), [r, sam]);
  ok("...and backup 2 too", (await bells("Mona Manager")).some((t) => /NEW-84001/.test(t)));
  // 2.145.0: a 4th way in (claims at Submission by mistake go back by themselves), the same helper
  ok("one helper decides who hears of Sent back claims, used by every way in", (W.match(/await sentBackPeople\(env, /g) || []).length >= 4 && /JOIN users u ON u\.id IN \(c\.ar_lead, c\.ar_backup, c\.ar_backup2\)/.test(W));
}

S("README, help and versions");
{
  ok("README: the accountable person and two backups, the RACI from the profile", /\*\*Who is accountable, and two backups \(2\.126\.0\)\.\*\*/.test(readme) && /\*\*The RACI starts from the profile \(2\.126\.0\)\.\*\*/.test(readme));
  ok("help: two backups, an SME too", /up to two backups \(an SME or anyone\)/.test(src));
  ok("versions", /const VERSION = "2\.(?:(?:2\d\d|1(?:2[6-9]|3\d|[4-9]\d))|[2-9]\d\d)\.\d+"/.test(W) && /const APP_VERSION = "2\.(?:2\d\d|1(?:4\d|[5-9]\d))\.\d+"/.test(src));
}

const failed = results.filter((r) => !r.pass);
if (failed.length) { console.log("\nFAILED:"); for (const f of failed) console.log(`  [${f.section}] ${f.name}`); }
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
