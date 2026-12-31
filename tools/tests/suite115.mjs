/* Suite 115 (owner, 15 Dec 2026, 2.149.0 / page 2.163.0): the build queue. The SAAG note says where a claim goes before the save;
   the desk downloads carry the AR SAAG and AR note; Submission without AR notes, and Payment posting without AR notes or the EOB,
   go back to AR by themselves every hour; the desks get Team · compare (past TAT now); Sasha's Third Eye gets the audits
   (qa.thirdEye) and the period before; one Reports menu with six pages. Made-up people and claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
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
const claim = (id) => row1("SELECT * FROM claims WHERE id = ?", id);
const openH = async (id, dept) => (await rows("SELECT * FROM handoffs WHERE claim_id = ? AND dept = ? AND status IN ('pending','assigned','client') ORDER BY created_at DESC, rowid DESC", id, dept))[0];
const todayIso = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const PDF = Buffer.from("%PDF-1.4 made-up eob\n%%EOF").toString("base64");
const give = async (name, n, client) => { const pool = (await A("claims.list", { client_id: client.id, state: "open", page_size: 300 })).rows.filter((c) => !c.assigned_to).slice(0, n);
  await A("alloc.apply", { client_id: client.id, assignments: pool.map((c) => ({ id: c.id, user_id: U(name).id })) }); return pool.map((c) => c.id); };

const hourly = async () => { const ps = []; await rig.worker.default.scheduled({ cron: "17 * * * *" }, rig.backend.env, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); };
const SAAG_SUB = { status: "Claim Not On File", sub_status: "Never Filed", action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" };
const FIND = "Payer has no claim on file, made-up note";

S("Desk downloads: AR SAAG and AR note at the end");
{
  const [id] = await give("Arun Agent", 1, sun);
  await AR("queue.open", { id }); await AR("queue.complete", { id, saag: SAAG_SUB, note: { source: "Portal", findings: FIND }, desk: true });
  const ex = await QU("handoffs.export", { scope: "submission" });
  const h = ex.header, n = h.length - 2;   // the last two: AR note date (IST), AR note when sent
  ok("AR SAAG, AR note, its date and AR note when sent come last (the team's columns stay first)", h[n - 2] === "AR SAAG" && h[n - 1] === "AR note" && h[n] === "AR note date (IST)" && h[n + 1] === "AR note when sent" && h[0] === "Client", h.slice(-5));
  const c = await claim(id), r = ex.rows.find((x) => x.includes(c.claim_no) || x.some((v) => v === c.account_no)) || ex.rows[ex.rows.length - 1];
  ok("AR SAAG is the AR entry's status > sub-status > action", r[n - 2] === "Claim Not On File > Never Filed > Need to Resubmit", r[n - 2]);
  ok("AR note is the AR entry's note (the findings in it)", String(r[n - 1]).includes(FIND), String(r[n - 1]).slice(0, 200));
  ok("the note's date is there, and AR note when sent is empty while it is the same note", /^\d\d\/\d\d\/\d{4} \d\d:\d\d$/.test(r[n]) && r[n + 1] === "", [r[n], r[n + 1]]);
  // owner, 31 Dec 2026: the desk submits it, AR works it again: the Excel shows the same note as Brahmastra, not the one of the day it was sent
  await sql("UPDATE notes SET created_at = created_at - 864000000 WHERE claim_id = ?", id); await sql("UPDATE handoffs SET created_at = created_at - 864000000 WHERE claim_id = ?", id);
  await QU("handoffs.close", { id: (await openH(id, "submission")).id, outcome: "complete", proof: { date: todayIso, mode: "Electronic", ref: "MADE-UP-1" }, note: "Sent by the clearing house" });
  const NEW = "Payer has the claim in process, made-up newer note";
  await sql("UPDATE claims SET state = 'assigned', assigned_to = ? WHERE id = ?", U("Arun Agent").id, id);
  await AR("queue.open", { id }); await AR("queue.complete", { id, saag: { status: "Claim In Process", sub_status: "Under review", action: "Need to allow some time", bucket: "Payer", effective: "Pending-Collectible Insurance" }, note: { source: "Portal", findings: NEW }, follow_up_on: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10) });
  const ex2 = await QU("handoffs.export", { scope: "submission", view: "all" }), r2 = ex2.rows.find((x) => x.some((v) => String(v).includes(NEW))) || [], shown = await claim(id);
  ok("after AR works it again, AR note is the claim's latest note in Brahmastra, and AR SAAG goes with it", r2[n - 1] === shown.last_note && r2[n - 2] === "Claim In Process > Under review > Need to allow some time", [r2[n - 2], r2[n - 1], shown.last_note]);
  ok("the note it was sent with is beside it, in AR note when sent", String(r2[n + 1]).includes(FIND) && !String(r2[n + 1]).includes(NEW), r2[n + 1]);
}

S("No notes, no desk: back to AR by itself, every hour");
let noNoteSub, goodSub, postNoFile, postNoNote;
{
  const ids = await give("Arun Agent", 4, sun);
  // a good one: Need to Resubmit with findings stays at Submission
  await AR("queue.open", { id: ids[0] }); await AR("queue.complete", { id: ids[0], saag: SAAG_SUB, note: { source: "Portal", findings: FIND }, desk: true });
  goodSub = await openH(ids[0], "submission");
  // made-up older hand-offs that reached the desks another way, with no AR entry (or no file)
  const mk = async (id, dept) => { const hid = "hx-" + id.slice(0, 8) + dept; await sql(`INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by, created_by_name, saag_action, due_at, lead_id)
      VALUES (?,?,?,?, 'pending', ?, ?, 'Arun Agent', ?, ?, ?)`, hid, id, sun.id, dept, Date.now() - 3600000, U("Arun Agent").id, dept === "posting" ? "Need to Post/Posting Correction" : "Need to Resubmit", Date.now() + 86400000, U(dept === "posting" ? "Pia Poster" : "Quin Submit").id);
    await sql("UPDATE claims SET handoff_status = ?, state = 'in_process' WHERE id = ?", "with_" + dept, id); return hid; };
  noNoteSub = await mk(ids[1], "submission");
  postNoNote = await mk(ids[2], "posting");
  // posting with an AR note but no EOB file: the note is there, the file is not
  await sql("INSERT INTO notes (id, claim_id, user_id, user_name, kind, comment, created_at, status, sub_status, action, fields_json) VALUES (?,?,?,?,'work',?,?,?,?,?,?)", "nt-" + ids[3], ids[3], U("Arun Agent").id, "Arun Agent",
    "DOS: - | RCA/FINDINGS: Paid per EOB, posting needed made-up", Date.now() - 7200000, "Claim Paid", "EOB Available", "Need to Post/Posting Correction", JSON.stringify({ findings: "Paid per EOB, posting needed made-up" }));
  postNoFile = await mk(ids[3], "posting");
  await sql("UPDATE claims SET state = 'closed', last_effective = 'AR Closed-Pending Posting' WHERE id = ?", ids[3]);
  await hourly();
  const H = (hid) => row1("SELECT * FROM handoffs WHERE id = ?", hid);
  const g = await H(goodSub.id), a = await H(noNoteSub), b = await H(postNoNote), c = await H(postNoFile);
  ok("Submission with the AR notes stays at the desk", ["pending", "assigned"].includes(g.status), g.status);
  ok("Submission with no AR notes: back to AR, what is missing on it", a.status === "back" && a.reason === "Sent without what the desk needs: AR notes missing" && a.done_by_name === "Brahmastra", [a.status, a.reason]);
  ok("Payment posting with no notes and no EOB: both named", b.status === "back" && /AR notes and EOB missing/.test(b.reason), b.reason);
  ok("Payment posting with notes but no EOB: the EOB named", c.status === "back" && /: EOB missing$/.test(c.reason), c.reason);
  const ca = await claim(ids[1]), cc = await claim(ids[3]);
  ok("the claim is back with AR (Sent back by the desk), held for the team lead", ca.handoff_status === "submission_back" && ca.state === "in_process", [ca.handoff_status, ca.state]);
  ok("a claim AR closed only to send it for posting opens again (it was never posted)", cc.handoff_status === "posting_back" && cc.state === "in_process", [cc.handoff_status, cc.state]);
  const fd = (await TI("attention.fromDesks")).rows;
  ok("the team lead sees them in Needs attention › Sent back", [ids[1], ids[2], ids[3]].every((id) => fd.some((x) => x.claim_id === id)), fd.length);
  const bell = (await rows("SELECT text FROM user_notices WHERE user_id = ?", U("Tina Lead").id)).map((x) => x.text);
  ok("one bell line per desk with the count, no patient", bell.some((t) => /^1 claim of Sunrise Eye Care came back to AR from Submission: sent without the AR notes\./.test(t)) && bell.some((t) => /^2 claims of Sunrise Eye Care came back to AR from Payment Posting: sent without the AR notes or the EOB\./.test(t)), bell.slice(-3));
  ok("the timeline says what was missing", !!(await row1("SELECT 1 AS x FROM claim_events WHERE claim_id = ? AND kind = 'handoff_back' AND data_json LIKE '%AR notes%'", ids[1])));
  await hourly();
  ok("the next hour changes nothing more (the good one still at the desk)", ["pending", "assigned"].includes((await H(goodSub.id)).status));
}

S("Desks: Team · compare, past TAT now");
{
  await sql("UPDATE handoffs SET assigned_to = ?, status = 'assigned', due_at = ? WHERE id = ?", U("Quin Submit").id, Date.now() - 3600000, goodSub.id);
  const a = ["2026-12-14", "2026-12-15"], b = ["2026-12-07", "2026-12-08"];
  const d = await TI("people.compare", { scope: "submission", a_from: a[0], a_to: a[1], b_from: b[0], b_to: b[1] });
  const q = d.rows.find((r) => r.name === "Quin Submit");
  ok("each desk person has Past TAT now (open with them, past the TAT)", q && q.past_now === 1, q);
  const own = await QU("people.compare", { scope: "submission", a_from: a[0], a_to: a[1], b_from: b[0], b_to: b[1] });
  ok("a desk person sees only their own row", own.rows.length === 1 && own.rows[0].name === "Quin Submit", own.rows.map((r) => r.name));
  const ar = await TI("people.compare", { scope: "ar", a_from: a[0], a_to: a[1], b_from: b[0], b_to: b[1] });
  ok("AR rows have no desk column", ar.rows.every((r) => !("past_now" in r)));
}

S("Sasha's Third Eye: the audits as its QA sheet");
{
  const n = await row1("SELECT id, claim_id, user_id, created_at FROM notes WHERE kind = 'work' AND user_id = ? ORDER BY created_at DESC LIMIT 1", U("Arun Agent").id);
  const now = Date.now();
  await sql(`INSERT INTO qa_audits (id, note_id, claim_id, client_id, biller_id, biller_name, worked_at, auditor_name, audit_type, errors_json, fatal, major, nonfatal, deduction, score, qa_status, qa_note, state, created_at, updated_at, submitted_at)
    VALUES ('qa-t1', ?, ?, ?, ?, 'Arun Agent', ?, 'Tina Lead', 'Data Audit', ?, 0, 1, 0, 0.03, 0.97, 'Fail', 'made-up finding', 'submitted', ?, ?, ?)`, n.id, n.claim_id, sun.id, U("Arun Agent").id, now - 3600000,
    JSON.stringify([{ name: "Internal_Tasking", crit: "M", weight: 0.03 }]), now, now, now);
  const r = await TI("qa.thirdEye", { from_ms: now - 86400000, to_ms: now });
  const H = r.header, row = r.rows.find((x) => x[H.indexOf("Associate Name")] === "Arun Agent");
  ok("one row an audit, the QA tracker's Audit Data columns", row && H[0] === "Associate Name" && H.includes("Date Worked") && H.includes("Audit Date") && H.includes("Auditor Name"), H.slice(0, 8));
  ok("Format A: one 'Name (F|M|NF)' column per error, Yes on the error found", row[H.indexOf("Internal_Tasking (M)")] === "Yes" && row[H.indexOf("Insurance_Billing (F)")] === "No");
  ok("the counts, deduction and score (a fraction, as the sheet keeps it)", row[H.indexOf("Major Error Count")] === 1 && row[H.indexOf("Total Deduction")] === 0.03 && row[H.indexOf("Final Audit Score %")] === 0.97);
  ok("the Error Parameters tab: type, category with its suffix, criticality, weight", r.params.header.join("|") === "Error Type|Error Category|Error Description|Error Criticality|Weightage" && r.params.rows.some((x) => x[1] === "Internal_Tasking (M)" && x[3] === "Major Error" && x[4] === 0.03));
  const own = await T(() => AR("qa.thirdEye", { from_ms: now - 86400000, to_ms: now }));
  ok("a biller cannot read it (team leads and up, as the Quality page)", !own.ok, own);
  const la = await LA("qa.thirdEye", { from_ms: now - 86400000, to_ms: now });
  ok("another client's team lead gets none of them", !la.rows.some((x) => x[H.indexOf("Associate Name")] === "Arun Agent"), la.rows.length);
  const old = await TI("qa.thirdEye", { from_ms: now - 30 * 86400000, to_ms: now - 2 * 86400000 });
  ok("the period before has its own audits (none here)", old.rows.length === 0);
}

S("The page and the rules");
{
  const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
  const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
  ok("the SAAG note: where the claim goes, in the one entry form (My day, the claim, editing, Review); Claim Paid Without EOB: Posting works from the typed remittance (2.155.0)", /<DeskNote action=\{saag\.action\} desk=\{subDesk\} noEob=\{[^}]+\} pms=\{pms\} resub=\{subDesk \? claim\.resub_to : ""\} \/>/.test(src) && /This claim goes to \{resub \? resub : `the \$\{desk \|\| "Submission"\} desk`\} when you save\./.test(src) && /This claim goes to the Payment posting desk when you save\.<\/b> \{noEob \? "Without EOB: Posting posts from the remittance you typed above\. Write what to post\." : "Attach the EOB \(a must\)/.test(src) && /No desk: the client refiles or sends this claim\./.test(src));
  ok("Team · compare: not on the desk pages; posting's is in the posting stack's Compare with (owner, 23 Dec 2026)", !/\["compare", "Team · compare"\]/.test(src) && /aria-label="Desk board">\{\[\["desk", "AR claims", openN\], \["ledger", DESK_REGULAR\[desk\] \|\| "Regular claims", regN\]\]\.map/.test(src) && /useRpc\("people\.compare", \{ scope: "posting"/.test(src) && />Past TAT now<\/th>/.test(src));
  ok("Third Eye gets the audits and the period before", /win\.handleQA\(/.test(src) && /win\.handleBaseProd\(/.test(src) && /win\.handleBaseQA\(/.test(src) && /"Error Parameters"/.test(src));
  // page 2.166.0 (owner): Live is its own tab and Reports one tab with four sub tabs (suite118)
  ok("the bar: Work, Claims, Audit, Live, SLA, Reports, Manage (RACI inside Reports, owner 23 Dec 2026)", /\["live", "Live"\], \["sla", "SLA"\], \["dashboard", "Reports"\], \{ g: "Manage", items: manage \}/.test(src) && /\["raci", "RACI", "Who does what for each client\?"\]/.test(src));
  ok("the rules say it", /No notes, no desk/.test(rules) && /AR SAAG/.test(rules) && /Team · compare/.test(rules) && /Reports tab/.test(rules) && /qa\.thirdEye/.test(rules) && /says where the claim goes/.test(rules));
}

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
