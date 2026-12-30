/* Suite 80 (2.123.1 / page 2.137.1): the carrier and the insurance plan kept in full from the inventory file (an upload, and a fill
   from the rows already loaded); the desk list shows AR's SAAG and comment; the admin sends every open Submission claim back to AR;
   the team lead gives Sent back claims out in bulk for review. Made-up people and claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care", LAKE = "Lakeview Dental Group";
const feed = [
  P({ emp_id: "M1", name: "Mona Manager", position: "Manager", project: SUN, also_on_projects: LAKE, email: "mona@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, reports_to: "Mona Manager", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "T2", name: "Lara Lead", position: "Team Lead", project: LAKE, reports_to: "Mona Manager", email: "lara@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: SUN, reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "A3", name: "Cyra Agent", project: LAKE, reports_to: "Lara Lead", email: "cyra@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Pia Poster", department: "Posting", project: SUN, reports_to: "Mona Manager", email: "pia@purview-healthcare.com" }),
  P({ emp_id: "D4", name: "Quin Submit", department: "Submission", project: SUN, reports_to: "Mona Manager", email: "quin@purview-healthcare.com" }),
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
const adminTok = (await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token, A = as(adminTok);
await A("roster.syncShastra");
const users = (await A("users.list")).users; const U = (n) => { const u = users.find((x) => x.name === n); if (!u) throw new Error("no user " + n); return u; };
const firstIn = async (name) => { const u = U(name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); return as((await login(u.email, "pw-" + u.email)).token); };
const clients = (await A("clients.list")).clients; const sun = clients.find((c) => c.name === SUN), lake = clients.find((c) => c.name === LAKE);
for (const [cl, dept, lead] of [[sun, "posting", "Pia Poster"], [sun, "submission", "Quin Submit"]]) await A("clients.saveResponsibility", { client_id: cl.id, dept, mode: "person", lead: U(lead).id, backup: null });
const AR = await firstIn("Arun Agent"), CY = await firstIn("Cyra Agent"), TI = await firstIn("Tina Lead"), LA = await firstIn("Lara Lead");
const PI = await firstIn("Pia Poster"), QU = await firstIn("Quin Submit");
const todayIso = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const PDF = Buffer.from("%PDF-1.4 made-up eob\n%%EOF").toString("base64");
const SAAG_POST = { status: "Claim Paid", sub_status: "EOB Available", action: "Need to Post/Posting Correction", bucket: "Closed", effective: "AR Closed-Pending Posting" };
const give = async (name, n, client) => { const pool = (await A("claims.list", { client_id: client.id, state: "open", page_size: 300 })).rows.filter((c) => !c.assigned_to).slice(0, n);
  await A("alloc.apply", { client_id: client.id, assignments: pool.map((c) => ({ id: c.id, user_id: U(name).id })) }); return pool.map((c) => c.id); };
const save = async (who, id) => { await who("attachments.add", { claim_id: id, name: "eob.pdf", type: "application/pdf", data: PDF }); await who("queue.open", { id });
  return who("queue.complete", { id, saag: SAAG_POST, note: { source: "Portal", findings: "Checked the payer portal, made-up note" }, desk: true }); };
const openH = async (id, dept) => (await rows("SELECT * FROM handoffs WHERE claim_id = ? AND dept = ? AND status IN ('pending','assigned','client') ORDER BY created_at DESC, rowid DESC", id, dept))[0];
const claim = (id) => row1("SELECT * FROM claims WHERE id = ?", id);
const bells = async (name) => (await rows("SELECT text FROM user_notices WHERE user_id = ? ORDER BY at", U(name).id)).map((x) => x.text);
const W = "Need help from AR on this claim, made-up";



const toCsv = (rows) => rows.map((r) => r.map((v) => { const x = v == null ? "" : String(v); return /[",\r\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }).join(",")).join("\r\n");
const bytesOf = (text) => { const b = new TextEncoder().encode(text); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const adminTokS = adminTok;

S("Carrier and insurance plan kept in full from the file");
{
  const HEAD = ["ClaimID", "Patient Name", "Service Date", "PlanName", "CarrierName", "TotalBalance"];
  const csv = [["CR-80001", "Testpatient, One", "10/02/2026", "1199 Local Benefit", "1199 Local Benefit Fund", "120"],
    ["CR-80002", "Testpatient, Two", "10/03/2026", "BCBS", "Blue Cross Blue Shield of New York Empire", "80"]];
  const t = app.tableFromSheet(app.readWorkbook(bytesOf(toCsv([HEAD, ...csv])), "f.csv")[0].rows), mapping = app.autoMap(t.headers);
  ok("the columns map: PlanName is the plan, CarrierName the carrier", mapping.plan === "PlanName" && mapping.carrier === "CarrierName", mapping);
  ok("the payer is still filled (from one of them)", !!mapping.payer, mapping);
  const built = app.buildClaims({ rows: t.rows, mapping, kind: "fresh", today: todayIso });
  app.setToken(adminTokS);
  const r = await T(() => app.uploadClaims({ client_id: sun.id, location_id: null, kind: "fresh", file_name: "plan.csv", claims: built.claims, summary: { ...built.summary, mapping }, rows_read: t.rows.length }));
  const c2 = await row1("SELECT * FROM claims WHERE client_id = ? AND claim_no = 'CR-80002'", sun.id);
  ok("uploaded: the carrier is the full name and the plan as in the file", r.ok && c2 && c2.carrier === "Blue Cross Blue Shield of New York Empire" && c2.plan === "BCBS", [r.e, c2 && c2.carrier, c2 && c2.plan]);
  const got = await A("claims.get", { id: c2.id });
  ok("the claim profile gets them", got.claim.carrier === "Blue Cross Blue Shield of New York Empire" && got.claim.plan === "BCBS");
  // a claim loaded before: carrier and plan empty, the whole row in raw_json
  const old = (await rows("SELECT id FROM claims WHERE client_id = ? AND state = 'open' LIMIT 1", sun.id))[0];
  await sql("UPDATE claims SET carrier = '', plan = '', raw_json = ? WHERE id = ?", JSON.stringify({ CarrierName: "Healthfirst NY", PlanName: "Health First" }), old.id);
  const dry = await A("claims.fillInsurance", { client_id: sun.id, carrier_col: "CarrierName", plan_col: "PlanName", dry_run: true });
  ok("fill, dry run: counts without changing", dry.carrier >= 1 && (await row1("SELECT carrier FROM claims WHERE id = ?", old.id)).carrier === "", dry);
  const fill = await A("claims.fillInsurance", { client_id: sun.id, carrier_col: "CarrierName", plan_col: "PlanName" });
  const o2 = await row1("SELECT carrier, plan FROM claims WHERE id = ?", old.id);
  ok("fill: the claims loaded before get the full carrier and the plan", fill.carrier >= 1 && o2.carrier === "Healthfirst NY" && o2.plan === "Health First", [fill, o2]);
  const bad1 = await T(() => A("claims.fillInsurance", { client_id: sun.id, carrier_col: "x'); DROP TABLE claims; --" }));
  ok("a column name with odd characters is refused", !bad1.ok && bad1.status === 400, bad1);
  const nb = await T(() => TI("claims.fillInsurance", { client_id: sun.id, carrier_col: "CarrierName" }));
  ok("only the admin fills", !nb.ok && nb.status === 403, nb);
}

let subIds = [];
S("The Submission desk shows AR's SAAG and comment; the admin sends the open claims back to AR");
{
  const SAAG_SUB = { status: "Claim Not On File", sub_status: "Exam", action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" };
  subIds = await give("Arun Agent", 3, sun);
  for (const id of subIds) { await AR("queue.open", { id }); await AR("queue.complete", { id, saag: SAAG_SUB, note: { source: "Portal", findings: "Payer has no claim on file, made-up note" }, desk: true }); }
  const list = (await QU("handoffs.list", { dept: "submission", page_size: 500 })).rows.filter((r) => subIds.includes(r.claim_id));
  ok("the desk rows carry AR's SAAG status, sub-status and comment", list.length === 3 && list.every((r) => r.last_status_code === "Claim Not On File" && r.last_sub_status === "Exam" && /made-up note/.test(r.last_note || "")), list.map((r) => [r.last_status_code, r.last_sub_status]));
  const dry = await A("handoffs.returnAll", { dept: "submission", client_id: sun.id, dry_run: true });
  ok("dry run: counts the open Submission claims", dry.total === 3, dry);
  const nn = await T(() => A("handoffs.returnAll", { dept: "submission", client_id: sun.id, note: "x" }));
  ok("a note is a must", !nn.ok && nn.status === 400, nn);
  const na = await T(() => TI("handoffs.returnAll", { dept: "submission", client_id: sun.id, note: "Send all back for review" }));
  ok("only the admin sends a whole desk back", !na.ok && na.status === 403, na);
  const r = await A("handoffs.returnAll", { dept: "submission", client_id: sun.id, note: "Some claims reached Submission without a full entry, AR to review" });
  ok("sent: 3 back to AR", r.ok && r.total === 3, r);
  const left = (await QU("handoffs.list", { dept: "submission", page_size: 500 })).rows.filter((x) => subIds.includes(x.claim_id) && ["pending", "assigned", "client"].includes(x.status));
  ok("nothing of them is left open on the Submission desk", left.length === 0, left.length);
  const cs = await Promise.all(subIds.map(claim));
  ok("each claim is held for the team lead (In process, Submission needs assistance from AR)", cs.every((c) => c.state === "in_process" && c.handoff_status === "submission_back" && /waiting for the team lead/.test(c.state_reason)), cs.map((c) => [c.state, c.handoff_status]));
  const fd = (await TI("attention.fromDesks")).rows.filter((x) => subIds.includes(x.claim_id));
  ok("the team lead sees them in Needs attention › Sent back, reason Returned to AR by the admin", fd.length === 3 && fd.every((x) => x.reason === "Returned to AR by the admin" && !x.reviewed), fd.map((x) => x.reason));
  ok("the team lead got one bell line with the count (no patient)", (await bells("Tina Lead")).some((t) => /3 claims of Sunrise Eye Care came back to AR from Submission/.test(t)));
}

S("Bulk give for review");
{
  // before: the Submission lead still sees the claims sent back (their Assistance from AR tab, Claims, the claim itself)
  const before = (await QU("handoffs.list", { dept: "submission", view: "assist", page_size: 500 })).rows.filter((r) => subIds.includes(r.claim_id));
  ok("before giving: the Submission lead sees them in Assistance from AR", before.length === 3, before.length);
  const cl0 = (await QU("claims.list", { client_id: sun.id, page_size: 500 })).rows.filter((r) => subIds.includes(r.id));
  ok("before giving: and in Claims", cl0.length === 3, cl0.length);
  const r0 = await T(() => TI("attention.bulkGive", { ids: subIds, user_id: U("Arun Agent").id, note: "x" }));
  ok("a note is a must", !r0.ok && r0.status === 400, r0);
  const r1 = await T(() => TI("attention.bulkGive", { ids: subIds, user_id: U("Cyra Agent").id, note: "Review these returned claims" }));
  ok("someone who is not an AR biller on the client is skipped with why", r1.ok && r1.r.given === 0 && r1.r.skipped.length === 3 && /not an active AR person/.test(r1.r.skipped[0].why), r1);
  const r2 = await TI("attention.bulkGive", { ids: subIds, user_id: U("Arun Agent").id, note: "Review these returned claims and fix the entry", today: todayIso });
  const cs = await Promise.all(subIds.map(claim));
  ok("all 3 given: first on Arun's list, assigned, follow-up today", r2.given === 3 && cs.every((c) => c.assigned_to === U("Arun Agent").id && c.state === "assigned" && c.first_up === 1 && c.follow_up_on === todayIso), cs.map((c) => [c.state, c.first_up]));
  const fd = (await TI("attention.fromDesks")).rows.filter((x) => subIds.includes(x.claim_id));
  ok("they now show as reviewed (out of To review)", fd.every((x) => x.reviewed), fd.map((x) => x.reviewed));
  ok("Arun gets one bell line with the claim numbers", (await bells("Arun Agent")).some((t) => /gave you 3 claims to review/.test(t)));
  // the owner's rule: given to an AR person, the claims leave the desk people's sight (Assistance from AR, Claims, search, the claim)
  const after = (await QU("handoffs.list", { dept: "submission", view: "assist", page_size: 500 })).rows.filter((r) => subIds.includes(r.claim_id));
  ok("given to an AR person: gone from the Submission lead's Assistance from AR tab", after.length === 0, after.length);
  const cl1 = (await QU("claims.list", { client_id: sun.id, page_size: 500 })).rows.filter((r) => subIds.includes(r.id));
  ok("…and from their Claims list", cl1.length === 0, cl1.length);
  const g1 = await T(() => QU("claims.get", { id: subIds[0] }));
  ok("…and they cannot open the claim", !g1.ok && g1.status === 403, g1);
  const no1 = (await claim(subIds[0])).claim_no;
  const sr = await QU("search.global", { q: no1 });
  ok("…and search does not find it for them", !JSON.stringify(sr).includes(subIds[0]), sr);
  const tl = await TI("claims.get", { id: subIds[0] });
  ok("the AR team lead still opens it", tl.claim && tl.claim.id === subIds[0]);
  const ar = await AR("claims.get", { id: subIds[0] });
  ok("the AR person it was given to opens it", ar.claim && ar.claim.id === subIds[0]);
  const r3 = await T(() => AR("attention.bulkGive", { ids: subIds, user_id: U("Arun Agent").id, note: "Review these returned claims" }));
  ok("a biller cannot give claims out", !r3.ok && r3.status === 403, r3);
}

S("Back on a desk: the desk sees it again");
{
  // Arun works one and sends it to Submission again: open with the desk, Quin sees it
  const id = subIds[0];
  await AR("queue.open", { id }); await AR("queue.complete", { id, saag: { status: "Claim Not On File", sub_status: "Exam", action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" }, note: { source: "Portal", findings: "Fixed the entry, sending again, made-up" }, desk: true });
  const g = await T(() => QU("claims.get", { id }));
  ok("sent to Submission again: the Submission lead opens it", g.ok && g.r.claim.id === id, g);
  const open = (await QU("handoffs.list", { dept: "submission", page_size: 500 })).rows.filter((r) => r.claim_id === id);
  ok("…and it is on their desk", open.length === 1, open.length);
  const other = await T(() => QU("claims.get", { id: subIds[1] }));
  ok("the other given claims stay hidden from them", !other.ok && other.status === 403, other);
}

S("The page and the README");
{
  const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), readme = readmeAll();
  const fv = src.slice(src.indexOf("function FromDesksView"), src.indexOf("function BulkGiveModal"));
  ok("Sent back has filters (department, reason, sent back by, biller, to review / reviewed)", /from-desks-filters/.test(fv) && /useAttnFilter\(/.test(fv) && ["dept", "reason", "by", "biller"].every((k) => src.slice(src.indexOf("const BACK_PICKS"), src.indexOf("const ASK_PICKS")).includes(`k: "${k}"`)) && /"To review"/.test(fv));
  ok("tick boxes and a Give for review bar that calls attention.bulkGive", /Pick all shown/.test(fv) && /Give for review/.test(fv) && /rpc\("attention\.bulkGive"/.test(fv));
  ok("the desk row shows AR's SAAG and comment, or says it is missing", /No SAAG from AR/.test(src) && /No comment from AR/.test(src) && /desk-arnote/.test(src));
  ok("the claim profile shows the insurance plan and the carrier", /<dt>Plan<\/dt>/.test(src) && /<dt>Carrier<\/dt>/.test(src));
  ok("README: carrier and plan", /\*\*Carrier and insurance plan \(2\.123\.1\)\.\*\*/.test(readme));
  ok("README: send a desk back and bulk give", /\*\*Send a desk back to AR, and give out for review in bulk \(2\.123\.1\)\.\*\*/.test(readme));
  ok("README: claims given to an AR person are hidden from desk people", /\*\*Given to AR, hidden from the desks \(2\.123\.2\)\.\*\*/.test(readme));
}

const failed = results.filter((x) => !x.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
for (const f of failed) console.log("FAILED: [" + f.section + "] " + f.name);
process.exit(failed.length ? 1 : 0);
