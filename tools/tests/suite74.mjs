/* Suite 74: the desk's Download CSV and the Claims filter for the claims a desk sent back needing AR's assistance (2.120.1 / page
   2.134.1). The Payment posting, Submission and Rejections pages download the hand-offs they list (the same tab or card, client
   and sent dates) in the layout each desk's rows are saved in OneDrive, column for column, then the status, who sent it, when and
   the TAT; nobody gets a hand-off they cannot see on the page. The Claims filter "Any posting / submission" lists exactly the claims
   whose tag says "<desk> needs assistance from AR" (one choice per desk, and any desk), and its count is the desk's Assistance from
   AR tab and the tags. A fake Microsoft Graph keeps the rows the desks save, to compare. Made-up people and claims only. */
import fs from "fs"; import path from "path"; import vm from "vm";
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
  P({ emp_id: "D2", name: "Otto Poster", department: "Posting", project: SUN, reports_to: "Mona Manager", email: "otto@purview-healthcare.com" }),
  P({ emp_id: "D4", name: "Quin Submit", department: "Submission", project: SUN, reports_to: "Mona Manager", email: "quin@purview-healthcare.com" }),
  P({ emp_id: "D5", name: "Rex Reject", department: "Submission", project: SUN, reports_to: "Mona Manager", email: "rex@purview-healthcare.com" }),
  P({ emp_id: "D6", name: "Lex Lakepost", department: "Posting", project: LAKE, reports_to: "Mona Manager", email: "lex@purview-healthcare.com" }),
  P({ emp_id: "D7", name: "Sam Submitlake", department: "Submission", project: LAKE, reports_to: "Mona Manager", email: "sam@purview-healthcare.com" }),
];
// each desk's saved layout, as the OneDrive production files have it (suite34 checks the files themselves)
const SUB = ["Client", "UID", "Date", "Patient", "Invoice", "NAEC Order No", "VEC S/W Insurance Name", "Insurance", "Balance", "VEC Patient Balance", "Location", "Type",
  "VEC Claims Sourse", "VEC Submission Type", "Old status", "Old Comment", "old bucket", " Old Onhold/Pending ", "Allocation Date", "Allocation", "DOW", "EMPID", "Worked by",
  "Inventory Status", "Comment", "Bucket", "Claim Type"];
const POST = ["Client", "UID", "Date", "Patient", "Invoice", "Insurance", "Location", "CPT", "Billed", "Balance", "Check / EFT #", "Check / EFT date", "Payment type", "Posted date",
  "Allowed", "Paid", "Adjustment", "Adjustment reason", "Deductible", "Co-insurance", "Co-pay", "Patient responsibility", "Write-off", "Balance after posting",
  "Allocation Date", "Allocation", "DOW", "EMPID", "Posted by", "Status", "Comment"];
const DESK = ["Sr. No", "Date", "Department", "Done by", "Client", "Location", "Claim #", "Account #", "Patient", "Payer", "DOS", "Balance", "Action", "Proof date",
  "Check / reference", "Amount", "Reason / code", "Comment", "Sent by (AR)", "Sent at", "Within TAT"];
const EXTRA = ["Desk status", "Sent by (AR)", "Sent at (IST)", "TAT (working hours)", "TAT due (IST)", "Within TAT", "AR SAAG", "AR note"], REJ_EXTRA = ["Sent at (IST)", "TAT (working hours)", "TAT due (IST)", "AR SAAG", "AR note"];
const AR_TEMPLATE = ["Sr. No", "Location", "Project", "Practice", "Uni", "IG Claim ID#/Charge ID#", "Patient Name", "DOS", "Payer", "Age", "Bucket", "Billed Amount($)", "Balance Amount($)", "CPT",
  "Comments/Notes", "Status", "Sub Status", "Action", "Bucket", "Mode of Work", "Start Time", "End Time", "Total Duration", "Date Worked", "Emp. ID", "Associate Name", "Status", "Errors", "Team Lead", "Date Range", "Week"];
// ---- a fake Microsoft Graph (as suite34): folders, files, and worksheets per workbook ----
const OD = { items: new Map(), seq: 0, books: new Map() };
const mk = (name, parent, kind) => { const id = "it" + (++OD.seq); const it = { id, name, parent, kind, webUrl: "https://od.example/" + id }; OD.items.set(id, it);
  if (kind === "file") OD.books.set(id, { n: 1, sheets: [{ id: "s1", name: "Sheet1", rows: [AR_TEMPLATE.slice()] }] }); return it; };
const child = (parent, name) => [...OD.items.values()].find((x) => x.parent === parent && x.name.toLowerCase() === name.toLowerCase());
const out = (it) => ({ id: it.id, name: it.name, webUrl: it.webUrl, parentReference: { driveId: "d1" }, ...(it.kind === "folder" ? { folder: {} } : { file: {} }) });
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const colNum = (s) => [...s].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
const graph = async (url, init) => {
  const m = (init && init.method) || "GET"; const u = new URL(url); const pth = decodeURIComponent(u.pathname.replace(/^\/v1\.0/, ""));
  let r;
  if (m === "POST" && (r = pth.match(/^\/users\/[^/]+\/drive\/root\/children$/))) { const b = JSON.parse(init.body); if (child("root", b.name)) return J({}, 409); return J(out(mk(b.name, "root", "folder")), 201); }
  if (m === "GET" && (r = pth.match(/^\/users\/[^/]+\/drive\/root:\/(.+)$/))) { const it = child("root", r[1]); return it ? J(out(it)) : J({}, 404); }
  if (m === "POST" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/children$/))) { const b = JSON.parse(init.body); if (child(r[1], b.name)) return J({}, 409); return J(out(mk(b.name, r[1], "folder")), 201); }
  if (m === "POST" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/createLink$/))) return J({ link: { webUrl: "https://purview.sharepoint.example/share/" + r[1] } });
  if (m === "PUT" && (r = pth.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+):\/content$/))) { if (child(r[1], r[2])) return J({}, 409); return J(out(mk(r[2], r[1], "file")), 201); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+?):?$/))) { const it = child(r[1], r[2].replace(/:$/, "")); return it ? J(out(it)) : J({}, 404); }
  const bk = (id) => OD.books.get(id), sh = (b, sid) => b && b.sheets.find((x) => x.id === sid);
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets$/))) return J({ value: bk(r[1]).sheets.map((x) => ({ id: x.id, name: x.name })) });
  if (m === "POST" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/add$/))) { const b = bk(r[1]); const nm = JSON.parse(init.body).name;
    if (b.sheets.some((x) => x.name.toLowerCase() === nm.toLowerCase())) return J({ error: { message: "exists" } }, 409); const s = { id: "s" + (++b.n), name: nm, rows: [] }; b.sheets.push(s); return J({ id: s.id, name: s.name }); }
  if (m === "PATCH" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)$/))) { const s = sh(bk(r[1]), r[2]); s.name = JSON.parse(init.body).name; return J({ id: s.id, name: s.name }); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/usedRange/))) { const s = sh(bk(r[1]), r[2]); const n = Math.max(1, s.rows.length);
    return J({ rowCount: n, address: s.name + "!A1:AE" + n, values: s.rows.length ? s.rows : [[""]] }); }
  if (m === "PATCH" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/range\(address='([A-Z]+)(\d+):[A-Z]+\d+'\)\/format\//))) return J({});
  if (m === "PATCH" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/range\(address='([A-Z]+)(\d+):[A-Z]+\d+'\)$/))) {
    const s = sh(bk(r[1]), r[2]), at = Number(r[4]) - 1, c0 = colNum(r[3]) - 1, body = JSON.parse(init.body);
    body.values.forEach((row, i) => { const cur = s.rows[at + i] || []; row.forEach((v, k) => { cur[c0 + k] = v; }); s.rows[at + i] = cur; }); return J({}); }
  return J({ error: "fake graph: no route " + m + " " + pth }, 404);
};
const fetchMock = async (url, init) => {
  if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed });
  if (url.includes("login.microsoftonline.com")) return J({ access_token: "t" });
  if (url.includes("graph.microsoft.com")) return graph(url, init);
  if (url.includes("brahmastra_wfm") || url.includes("brahmastra_live") || url.includes("brahmastra_floor") || url.includes("brahmastra_holidays")) return J({ ok: false, error: "not here" }, 404);
  return new Response("nope", { status: 500 });
};
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48), MS_TENANT_ID: "t", MS_CLIENT_ID: "c", MS_CLIENT_SECRET: "s" }, fetchMock });
const { as, tryOp, sha, app } = rig; const T = (fn) => tryOp(fn);
const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
const row1 = async (q, ...a) => (await rows(q, ...a))[0];
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const adminTok = (await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token, A = as(adminTok);
await A("roster.syncShastra");
const users = (await A("users.list")).users; const U = (n) => { const u = users.find((x) => x.name === n); if (!u) throw new Error("no user " + n); return u; };
const TOK = {};
const firstIn = async (name) => { const u = U(name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); TOK[name] = (await login(u.email, "pw-" + u.email)).token; return as(TOK[name]); };
const clients = (await A("clients.list")).clients; const sun = clients.find((c) => c.name === SUN), lake = clients.find((c) => c.name === LAKE);
await sql("UPDATE clients SET code = 'SEC' WHERE id = ?", sun.id);
for (const [cl, dept, lead, backup] of [[sun, "posting", "Pia Poster", "Otto Poster"], [sun, "submission", "Quin Submit", null], [sun, "rejection", "Rex Reject", null], [lake, "posting", "Lex Lakepost", null], [lake, "submission", "Sam Submitlake", null]]) {
  const r = await T(() => A("clients.saveResponsibility", { client_id: cl.id, dept, mode: "person", lead: U(lead).id, backup: backup ? U(backup).id : null })); if (!r.ok) console.log("responsibility", cl.name, dept, r.e);
}
const AR = await firstIn("Arun Agent"), CY = await firstIn("Cyra Agent"), TI = await firstIn("Tina Lead"), LA = await firstIn("Lara Lead");
const PI = await firstIn("Pia Poster"), OT = await firstIn("Otto Poster"), QU = await firstIn("Quin Submit"), RX = await firstIn("Rex Reject"), LX = await firstIn("Lex Lakepost");
rig.liveEnv.DEMO = false;   // from here on the desks' rows go to the (fake) OneDrive
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const todayIso = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const SAAG = {
  post: { status: "Claim Paid", sub_status: "EOB Available", action: "Need to Post/Posting Correction", bucket: "Closed", effective: "AR Closed-Pending Posting" },
  resub: { status: "Claim In Process", sub_status: "Need to allow some time", action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" },
  rej: { status: "Claim Rejected", sub_status: "Other rejection Reason", action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" },
};
const PDF = Buffer.from("%PDF-1.4 made-up eob\n%%EOF").toString("base64");
const give = async (name, n, client) => { const pool = (await A("claims.list", { client_id: client.id, state: "open", page_size: 300 })).rows.filter((c) => !c.assigned_to).slice(0, n);
  await A("alloc.apply", { client_id: client.id, assignments: pool.map((c) => ({ id: c.id, user_id: U(name).id })) }); return pool.map((c) => c.id); };
const save = async (who, id, saag) => { await who("attachments.add", { claim_id: id, name: "eob.pdf", type: "application/pdf", data: PDF }); await who("queue.open", { id });
  return who("queue.complete", { id, saag, note: { source: "Portal", findings: "Checked the payer portal, made-up note" }, desk: true }); };
const openH = async (id, dept) => (await rows("SELECT * FROM handoffs WHERE claim_id = ? AND dept = ? AND status IN ('pending','assigned','client') ORDER BY created_at DESC, rowid DESC", id, dept))[0];
const claimNo = async (id) => (await row1("SELECT claim_no FROM claims WHERE id = ?", id)).claim_no;
// a CSV as the page writes it (arrayCSV, the same function), read back into rows
const csvOf = (r) => app.arrayCSV(r.header, r.rows);
const parseCSV = (text) => { const out = []; let row = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) { const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ",") { row.push(cur); cur = ""; } else if (ch === "\r") {} else if (ch === "\n") { row.push(cur); out.push(row); row = []; cur = ""; } else cur += ch; }
  row.push(cur); out.push(row); return out; };
// every page of an export, as the page asks for it (rpcAllPages)
const allExport = async (tok, payload) => { app.setToken(tok); return app.rpcAllPages("handoffs.export", payload, 5000); };
const allList = async (who, payload) => { const out = []; let r; for (let page = 1; page < 50; page++) { r = await who("handoffs.list", { ...payload, page, page_size: 500 }); out.push(...r.rows); if (out.length >= r.total || !r.rows.length) break; } return { rows: out, total: r.total }; };
const col = (r, name) => r.header.indexOf(name);
// 2.277.0: in the download the insurance is two columns, Carrier and Plan; the saved file keeps its own title
const DL = (hs) => hs.flatMap((h) => (h === "Insurance" || h === "Payer" ? ["Carrier", "Plan"] : [h]));
const claimCol = (scope) => (scope === "rejection" ? "Claim #" : "Invoice");
const mdyOfSerial = (v) => { if (typeof v !== "number") return v; const d = new Date(Date.UTC(1899, 11, 30) + v * 86400000); return `${String(d.getUTCMonth() + 1).padStart(2, "0")}/${String(d.getUTCDate()).padStart(2, "0")}/${d.getUTCFullYear()}`; };
const fileIn = (client, folder) => { const root = child("root", "Brahmastra Clients"), f = root && child(root.id, client.name), prod = f && child(f.id, "Production"), sc = prod && child(prod.id, folder);
  return sc && [...OD.items.values()].find((x) => x.parent === sc.id && x.kind === "file"); };
const tab = (file, name) => file && OD.books.get(file.id).sheets.find((x) => x.name === name);

// ---- the desks' work: made-up claims, sent by the AR billers, worked by the desks ----
const sids = await give("Arun Agent", 11, sun), lids = await give("Cyra Agent", 3, lake);
const [p0, p1, p2, p3, p4, p5] = sids, [s0, s1, s2] = sids.slice(6, 9), [r0, r1] = sids.slice(9, 11), [l0, l1, l2] = lids;
for (const id of [p0, p1, p2, p3, p4, p5]) await save(AR, id, SAAG.post);
for (const id of [s0, s1, s2]) await save(AR, id, SAAG.resub);
for (const id of [r0, r1]) await save(AR, id, SAAG.rej);
for (const id of [l0, l1, l2]) await save(CY, id, SAAG.post);
const close = async (who, id, dept, body) => { const h = await openH(id, dept); const r = await T(() => who("handoffs.close", { id: h.id, today: todayIso, ...body })); if (!r.ok) console.log("close", dept, body.outcome, r.e); return r; };
await close(PI, p0, "posting", { outcome: "complete", note: "Posted per ERA", proof: { date: todayIso, ref: "EFT-5501", check_date: "2026-11-05", pay_type: "EFT", allowed: "130", paid: "100", adjustment: "20", adj_reason: "CO-45", deductible: "20", coinsurance: "10", copay: "", writeoff: "" } });
await close(PI, p1, "posting", { outcome: "back", reason: "Missing or wrong information from AR", note: "The EOB attached is for another patient, please attach the right one" });
await close(PI, p2, "posting", { outcome: "client", reason: "Need the EOB from the client", note: "Asked the client for the EOB copy by email" });
await close(PI, p3, "posting", { outcome: "pending", note: "Waiting for the ERA batch to load today" });
{ const h = await openH(p4, "posting"); const r = await T(() => PI("handoffs.assign", { id: h.id, user_id: U("Otto Poster").id, was: h.assigned_to || "" })); if (!r.ok) console.log("assign", r.e); }
await close(QU, s0, "submission", { outcome: "complete", note: "Member ID corrected from the card", proof: { date: todayIso, ref: "B-77", mode: "Portal", inv_status: "Resubmitted", bucket: "Payer", claim_type: "Resubmission" } });
await close(QU, s1, "submission", { outcome: "back", reason: "Corrected claim needs the modifier", note: "Please add modifier 25 and send it again" });
await close(RX, r0, "rejection", { outcome: "complete", note: "Fixed and sent", proof: { date: todayIso, ref: "B-81", mode: "Portal", code: "Taxonomy missing" } });
await close(RX, r1, "rejection", { outcome: "back", reason: "Missing or wrong information from AR", note: "Need the right taxonomy from AR, please check" });
await close(LX, l0, "posting", { outcome: "complete", note: "Posted", proof: { date: todayIso, ref: "CHK-9", allowed: "50", paid: "50" } });
await close(LX, l1, "posting", { outcome: "back", reason: "Missing or wrong information from AR", note: "No EOB on the claim, please attach it" });
await sleep(800);
// one open posting hand-off past its TAT, and one sent to the desk three days before the rest (for the date filter)
{ const h = await openH(p5, "posting"); await sql("UPDATE handoffs SET due_at = ? WHERE id = ?", Date.now() - 3600000, h.id); }
const EARLY = Date.now() - 3 * 86400000;
{ const h = await openH(p3, "posting"); await sql("UPDATE handoffs SET created_at = ? WHERE id = ?", EARLY, h.id); }
// on hold (Can't close yet) until tomorrow; under 4 hours left; time to chase the client; a recheck open now
{ const h = await openH(p3, "posting"), tomorrow = new Date(Date.now() + 330 * 60000 + 86400000).toISOString().slice(0, 10);
  await sql("INSERT INTO tat_holds (id, kind, ref_id, client_id, claim_id, since, reason, note, until, by_id, by_name, at) VALUES ('hold-74', 'handoff', ?, ?, ?, ?, 'Waiting for the payer', '', ?, ?, 'Tina Lead', ?)", h.id, sun.id, p3, Date.now(), tomorrow, U("Tina Lead").id, Date.now()); }
{ const h = await openH(s2, "submission"); await sql("UPDATE handoffs SET due_at = ? WHERE id = ?", Date.now() + 3600000, h.id); }
{ const h = await openH(p2, "posting"); await sql("UPDATE handoffs SET chase_at = ? WHERE id = ?", Date.now() - 60000, h.id); }
{ const h = await openH(s0, "subcheck"); if (h) await sql("UPDATE handoffs SET available_at = ? WHERE id = ?", Date.now() - 60000, h.id); else console.log("no recheck for s0"); }
const dayOf = (ms) => new Date(ms + 330 * 60000).toISOString().slice(0, 10), bounds = (iso) => app.dayBounds(iso);

S("The header is each desk's saved layout, column for column, then the desk's own columns");
{
  const pp = await allExport(TOK["Pia Poster"], { view: "done", scope: "posting" });
  ok("Payment posting: the Payment posting production file's columns in their order, then " + EXTRA.join(", "), JSON.stringify(pp.header) === JSON.stringify([...DL(POST), ...EXTRA]), pp.header);
  const pt = tab(fileIn(sun, "Payment posting"), "Payment posting");
  ok("...the same header the desk's rows are saved under in OneDrive", pt && POST.every((h, i) => pt.rows[0][i] === h) && DL(POST).every((h, i) => h === pp.header[i]), pt && pt.rows[0]);
  const csv = parseCSV(csvOf(pp));
  ok("the CSV file's first line is that header", JSON.stringify(csv[0]) === JSON.stringify(pp.header), csv[0]);
  const sb = await allExport(TOK["Quin Submit"], { dept: "submission", view: "done", scope: "submission" });
  ok("Submission: the team's Production Format Conso columns, spelling and spaces kept, then the desk's columns", JSON.stringify(sb.header) === JSON.stringify([...DL(SUB), ...EXTRA]), sb.header);
  const st = tab(fileIn(sun, "Submission"), "Submission");
  ok("...the same header the Submission rows are saved under", st && SUB.every((h, i) => st.rows[0][i] === h), st && st.rows[0]);
  const rj = await allExport(TOK["Rex Reject"], { dept: "rejection", view: "done", scope: "rejection" });
  ok("Rejections: the Rejections file's columns, then the time it was sent and the TAT (its status, sender and Within TAT are in the layout already)", JSON.stringify(rj.header) === JSON.stringify([...DL(DESK), ...REJ_EXTRA]), rj.header);
  const rt = tab(fileIn(sun, "Rejections"), "Rejections");
  ok("...the same header the Rejections rows are saved under", rt && DESK.every((h, i) => rt.rows[0][i] === h), rt && rt.rows[0]);
  ok("no column name appears twice in any of the three", [pp, sb, rj].every((r) => new Set(r.header).size === r.header.length), [pp, sb, rj].map((r) => r.header.length));
  ok("the server's own layouts are the ones deskProduction writes (POST_HEADER, SUB_HEADER, DESK_HEADER)", /header = scope === "submission" \? SUB_HEADER : scope === "posting" \? POST_HEADER : DESK_HEADER/.test(fs.readFileSync(path.join(REPO, "worker.js"), "utf8")));
}

S("A finished hand-off's row is the row saved in OneDrive (dates written mm/dd/yyyy)");
{
  // the saved file holds dates as Excel date numbers (shown mm/dd/yyyy); the CSV writes them mm/dd/yyyy
  const DATES = { [POST.length]: ["Date", "Check / EFT date", "Posted date", "Allocation Date", "DOW"].map((h) => POST.indexOf(h)), [SUB.length]: ["Date", "Allocation Date", "DOW"].map((h) => SUB.indexOf(h)),
    [DESK.length]: ["Date", "DOS", "Proof date", "Sent at"].map((h) => DESK.indexOf(h)) };
  const cmp = (label, saved, row0, n, skip = []) => { const diff = [], pl = DL(n === POST.length ? POST : n === SUB.length ? SUB : DESK).indexOf("Plan"), row = row0.filter((_, i) => i !== pl);
    for (let i = 0; i < n; i++) { if (skip.includes(i) || !saved) continue; const sv = DATES[n].includes(i) ? mdyOfSerial(saved[i]) : saved[i];
      const a = String(sv == null ? "" : sv), b = String(row[i] == null ? "" : row[i]); if (a !== b) diff.push([i, a, b]); }
    ok(label, saved && !diff.length, diff.slice(0, 6)); };
  const pp = await allExport(TOK["Pia Poster"], { view: "done", scope: "posting" }), pt = tab(fileIn(sun, "Payment posting"), "Payment posting");
  const n0 = await claimNo(p0), row = pp.rows.find((x) => x[col(pp, "Invoice")] === n0), saved = pt.rows.find((x) => x[POST.indexOf("Invoice")] === n0 && x[POST.indexOf("Status")] === "Posted");
  cmp("the posted claim: every one of the 31 columns as saved (check / EFT, amounts, adjustment, dates, who posted)", saved, row || [], POST.length);
  const R = (h) => row && row[col(pp, h)];
  ok("what the poster entered: EFT-5501, 11/05/2026, EFT, allowed 130, paid 100, adjustment 20 CO-45, deductible 20, co-insurance 10, patient responsibility 30",
    R("Check / EFT #") === "EFT-5501" && R("Check / EFT date") === "11/05/2026" && R("Payment type") === "EFT" && R("Allowed") === 130 && R("Paid") === 100 && R("Adjustment") === 20 && R("Adjustment reason") === "CO-45"
    && R("Deductible") === 20 && R("Co-insurance") === 10 && R("Co-pay") === "" && R("Patient responsibility") === 30 && R("Posted by") === "Pia Poster" && R("EMPID") === "D1" && R("Status") === "Posted", row);
  ok("then: Completed, sent by Arun Agent, when, the client's TAT, due, within it", R("Desk status") === "Completed: payment posted" && R("Sent by (AR)") === "Arun Agent" && /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/.test(R("Sent at (IST)"))
    && R("TAT (working hours)") === 24 && /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/.test(R("TAT due (IST)")) && R("Within TAT") === "Yes", row && row.slice(POST.length));
  const as1 = await allExport(TOK["Pia Poster"], { view: "assist", scope: "posting" }), n1 = await claimNo(p1);
  const brow = as1.rows.find((x) => x[col(as1, "Invoice")] === n1), bsaved = pt.rows.find((x) => x[POST.indexOf("Invoice")] === n1);
  cmp("the claim sent back to AR: as saved (Need assistance from AR, the reason and comment, who and when)", bsaved, brow || [], POST.length);
  const sb = await allExport(TOK["Quin Submit"], { dept: "submission", view: "done", scope: "submission" }), st = tab(fileIn(sun, "Submission"), "Submission"), ns0 = await claimNo(s0);
  const srow = sb.rows.find((x) => x[col(sb, "Invoice")] === ns0), ssaved = st.rows.find((x) => x[SUB.indexOf("Invoice")] === ns0 && x[SUB.indexOf("Inventory Status")] === "Resubmitted");
  cmp("Submission: the submitted claim's 27 columns as saved (what the person typed, the inventory file's columns)", ssaved, srow || [], SUB.length);
  const rj = await allExport(TOK["Rex Reject"], { dept: "rejection", view: "done", scope: "rejection" }), rt = tab(fileIn(sun, "Rejections"), "Rejections"), nr0 = await claimNo(r0);
  const rrow = rj.rows.find((x) => x[col(rj, "Claim #")] === nr0), rsaved = rt.rows.find((x) => x[DESK.indexOf("Claim #")] === nr0);
  cmp("Rejections: the fixed claim as saved (Sr. No counts the download's own rows)", rsaved, rrow || [], DESK.length, [0]);
}

S("The rows are the hand-offs the page lists: the same tab or card, client and sent dates");
{
  const day = dayOf(Date.now()), [f0, t0] = bounds(day), [fe, te] = bounds(dayOf(EARLY));
  const cases = [["Pia", PI, "Pia Poster", "posting", {}], ["Otto", OT, "Otto Poster", "posting", {}], ["Quin", QU, "Quin Submit", "submission", { dept: "submission" }], ["Quin, rechecks", QU, "Quin Submit", "submission", { dept: "subcheck" }],
    ["Rex", RX, "Rex Reject", "rejection", { dept: "rejection" }], ["Lex", LX, "Lex Lakepost", "posting", {}], ["admin, Payment posting", A, null, "posting", { dept: "posting" }]];
  const views = [{ view: "open" }, { view: "mine" }, { view: "client" }, { view: "done" }, { view: "assist" }, { view: "late" }, { view: "open", hide_client: true },
    { view: "open", client_id: sun.id }, { view: "done", client_id: lake.id }, { view: "open", from_ms: f0, to_ms: t0 }, { view: "open", from_ms: fe, to_ms: te }, { view: "assist", client_id: sun.id, from_ms: f0, to_ms: t0 }];
  let bad = [], compared = 0;
  for (const [nm, who, tn, scope, extra] of cases) for (const v of views) {
    const pl = { ...extra, ...v }, l = await allList(who, pl), e = await allExport(tn ? TOK[tn] : adminTok, { ...pl, scope });
    const want = l.rows.filter((h) => (scope === "posting" ? h.dept === "posting" : scope === "submission" ? ["submission", "subcheck"].includes(h.dept) : h.dept === "rejection")).map((h) => h.claim_no);
    const got = e.rows.map((x) => x[col(e, claimCol(scope))]);
    compared++;
    if (JSON.stringify(got) !== JSON.stringify(want) || e.total !== want.length) bad.push({ nm, pl: JSON.stringify(v), want, got, total: e.total });
  }
  ok("for each desk person and the admin, every tab, card and filter: the download lists exactly the claims the page lists, in its order (" + compared + " lists)", !bad.length, bad.slice(0, 3));
  const late = await allExport(TOK["Pia Poster"], { view: "late", scope: "posting" }), n5 = await claimNo(p5);
  ok("Past TAT: the claim past its TAT, marked No under Within TAT", late.rows.length === 1 && late.rows[0][col(late, "Invoice")] === n5 && late.rows[0][col(late, "Within TAT")] === "No", late.rows);
  const early = await allExport(TOK["Pia Poster"], { view: "open", from_ms: fe, to_ms: te, scope: "posting" }), n3 = await claimNo(p3);
  ok("Sent to the desk on one day: only the claim sent that day, its Pending comment and status", early.rows.length === 1 && early.rows[0][col(early, "Invoice")] === n3 && early.rows[0][col(early, "Desk status")] === "Pending"
    && early.rows[0][col(early, "Comment")] === "Waiting for the ERA batch to load today", early.rows);
  const mine = await allExport(TOK["Otto Poster"], { view: "mine", scope: "posting" }), n4 = await claimNo(p4);
  ok("Assigned to me (Otto): the claim given to him, Assigned to Otto Poster, nothing posted yet", mine.rows.length === 1 && mine.rows[0][col(mine, "Invoice")] === n4 && mine.rows[0][col(mine, "Desk status")] === "Assigned to Otto Poster"
    && mine.rows[0][col(mine, "Posted by")] === "" && mine.rows[0][col(mine, "Paid")] === "", mine.rows);
  const wc = await allExport(TOK["Pia Poster"], { view: "client", scope: "posting" }), n2 = await claimNo(p2);
  ok("Waiting on client: Need assistance from client, with the reason and comment", wc.rows.length === 1 && wc.rows[0][col(wc, "Invoice")] === n2 && wc.rows[0][col(wc, "Status")] === "Need assistance from client"
    && wc.rows[0][col(wc, "Comment")] === "Need the EOB from the client: Asked the client for the EOB copy by email", wc.rows);
  // more than one page: 3 rows a page still gives every row, once
  app.setToken(adminTok); const paged = await app.rpcAllPages("handoffs.export", { view: "open", dept: "posting", scope: "posting" }, 10);
  const lOpen = await allList(A, { view: "open", dept: "posting" });
  ok("read page by page (10 a page), the download still has every row once, numbered in order", paged.rows.length === lOpen.total && new Set(paged.rows.map((x) => x[4])).size === paged.rows.length, [paged.rows.length, lOpen.total]);
}

S("Nobody downloads a hand-off they cannot see on the page");
{
  const sunNos = new Set((await rows("SELECT c.claim_no FROM handoffs h JOIN claims c ON c.id = h.claim_id WHERE h.client_id = ?", sun.id)).map((x) => x.claim_no));
  const lakeNos = new Set((await rows("SELECT c.claim_no FROM handoffs h JOIN claims c ON c.id = h.claim_id WHERE h.client_id = ?", lake.id)).map((x) => x.claim_no));
  const VIEWS = ["open", "mine", "client", "done", "assist", "late", "held"], SC = ["posting", "submission", "rejection"];
  const every = async (tn, extra = {}) => { const got = []; for (const view of VIEWS) for (const scope of SC) { const r = await T(() => allExport(TOK[tn], { view, scope, ...extra })); if (r.ok) got.push(...r.r.rows.map((x) => x[col(r.r, claimCol(scope))])); else got.push("ERR " + r.e); } return got; };
  const lex = await every("Lex Lakepost"), lexSun = await every("Lex Lakepost", { client_id: sun.id });
  ok("Lex (Lakeview's poster): no Sunrise hand-off in any tab or layout", lex.length > 0 && lex.every((n) => lakeNos.has(n) && !sunNos.has(n)), lex);
  ok("...and asking for Sunrise by its id gives nothing", lexSun.length === 0, lexSun);
  const arun = await every("Arun Agent");
  ok("an AR biller (Arun) gets no desk rows at all", arun.length === 0, arun);
  const lara = await every("Lara Lead"), laraSun = await T(() => allExport(TOK["Lara Lead"], { view: "done", scope: "posting", client_id: sun.id }));
  ok("Lara (Lakeview's team lead): only Lakeview's", lara.length > 0 && lara.every((n) => lakeNos.has(n)), lara);
  ok("...and Sunrise by its id is refused as not her project", !laraSun.ok && laraSun.status === 403, laraSun);
  const pia = await every("Pia Poster");
  ok("Pia (Sunrise posting): only Sunrise's posting hand-offs, never Submission's or Rejections' (whatever layout she asks for)", pia.length > 0 && pia.every((n) => sunNos.has(n)) && (await allExport(TOK["Pia Poster"], { view: "done", scope: "submission" })).rows.length === 0
    && (await allExport(TOK["Pia Poster"], { view: "assist", scope: "rejection" })).rows.length === 0, pia.length);
  const quinPost = await allExport(TOK["Quin Submit"], { view: "done", dept: "posting", scope: "posting" });
  ok("Quin (Submission) asking for Payment posting's gets nothing", quinPost.rows.length === 0, quinPost.rows.length);
  const tina = await every("Tina Lead");
  ok("Tina (Sunrise's AR team lead): Sunrise's only", tina.length > 0 && tina.every((n) => sunNos.has(n)), tina.length);
  const anon = await T(() => as(null)("handoffs.export", { scope: "posting" }));
  ok("signed out: refused", !anon.ok && anon.status === 401, anon);
}

S("Claims filter: the claims a desk sent back needing assistance from AR, as the claim's tag says");
const META = vm.runInContext("HANDOFF_META", app), label = (st) => (META[st] || [])[1] || "";
const tagged = async (client, re) => (await rows("SELECT id, handoff_status FROM claims WHERE client_id = ?", client.id)).filter((c) => re.test(label(c.handoff_status))).map((c) => c.id).sort();
const ids = (r) => r.rows.map((c) => c.id).sort();
{
  const opts = vm.runInContext("HANDOFF_FILTER", app), labels = opts.map((o) => o.label);
  ok("the filter's choices: each tag once (no two choices with the same words)", new Set(labels).size === labels.length, labels);
  ok("one choice a desk: Posting, Submission and Rejections needs assistance from AR (assist:posting, assist:submission, assist:rejection)",
    ["posting", "submission", "rejection"].every((d) => opts.some((o) => o.id === "assist:" + d && o.label === META[d + "_back"][1])), opts);
  ok("and Any desk: needs assistance from AR (assist:any)", opts.some((o) => o.id === "assist:any" && o.label === "Any desk: needs assistance from AR"), opts.slice(-2));
  ok("the tags stay, in the tag's words: In process, Payment posted, Submitted, accepted, rejected", ["with_posting", "posted", "with_submission", "submitted", "submission_accepted", "submission_rejected", "with_rejection"].every((k) => opts.some((o) => o.id === k && o.label === META[k][1])));
  const STATES = ["open", "pending", "assigned", "late", "soon", "held", "client", "chase", "done"];
  ok("each desk has every desk state, in plain words: on the desk, sent not yet given, given to a person, past TAT, under 4 hours, on hold, waiting on client, time to chase, completed",
    ["posting", "submission", "rejection"].every((d) => STATES.every((st) => opts.some((o) => o.id === "desk:" + d + ":" + st))) && opts.some((o) => o.id === "desk:submission:recheck"), opts.map((o) => o.id));
  ok("waiting on client says the tag's words too (needs assistance from client)", ["posting", "submission", "rejection"].every((d) => /waiting on client \(needs assistance from client\)$/.test(opts.find((o) => o.id === "desk:" + d + ":client").label)));
  ok("grouped by desk: every Payment posting choice, then every Submission one, then Rejections, then Any desk", (() => { const g = opts.slice(1).map((o) => /posting|Posting/.test(o.id + o.label) && !/^Any/.test(o.label) ? 0 : /^Any/.test(o.label) ? 3 : /rejection|Rejections/.test(o.id + o.label) ? 2 : 1);
    return g.every((x, i) => i === 0 || x >= g[i - 1]); })(), opts.map((o) => o.label));
  ok("Any desk: on the desk, past TAT, on hold, waiting on client, needs assistance from AR", ["desk:any:open", "desk:any:late", "desk:any:held", "desk:any:client", "assist:any"].every((k) => opts.some((o) => o.id === k)));
  const old = await TI("claims.list", { client_id: sun.id, handoff_status: "posting_assist" });
  ok("(before: the first \"Posting needs assistance from AR\" was the older posting_assist, which no claim has now: it listed none)", old.total === 0 && (await tagged(sun, /^Posting needs assistance from AR$/)).length === 1, old.total);
  for (const [d, re, want] of [["posting", /^Posting needs assistance from AR$/, [p1]], ["submission", /^Submission needs assistance from AR$/, [s1]], ["rejection", /^Rejections needs assistance from AR$/, [r1]], ["any", /needs assistance from AR$/, [p1, s1, r1]]]) {
    const r = await TI("claims.list", { client_id: sun.id, handoff_status: "assist:" + d, page_size: 500 }), t = await tagged(sun, re);
    ok(`assist:${d}: exactly the Sunrise claims whose tag says so (${want.length}), and its count is that number`, JSON.stringify(ids(r)) === JSON.stringify(t) && JSON.stringify(t) === JSON.stringify([...want].sort()) && r.total === t.length, { got: ids(r), tagged: t, total: r.total });
    ok(`assist:${d}: each row's own tag reads "... needs assistance from AR"`, r.rows.every((c) => re.test(label(c.handoff_status))), r.rows.map((c) => c.handoff_status));
  }
  // the desks' Assistance from AR tabs list the same claims (one row a return; none of these was sent again)
  const tabClaims = async (who, pl) => [...new Set((await allList(who, { view: "assist", ...pl })).rows.map((h) => h.claim_id))].sort();
  const tPia = await tabClaims(PI, { client_id: sun.id }), fPost = ids(await TI("claims.list", { client_id: sun.id, handoff_status: "assist:posting", page_size: 500 }));
  ok("Payment posting's Assistance from AR tab and the filter: the same claims, the same count", JSON.stringify(tPia) === JSON.stringify(fPost) && tPia.length === 1, { tab: tPia, filter: fPost });
  const tQuin = await tabClaims(QU, { dept: "submission" }), tRex = await tabClaims(RX, { dept: "rejection" });
  const fSub = ids(await TI("claims.list", { handoff_status: "assist:submission", page_size: 500 })), fRej = ids(await TI("claims.list", { handoff_status: "assist:rejection", page_size: 500 }));
  // 2.186.0 (owner, 18 Dec 2026): the Submission person runs the client's Rejections too, so Quin's tab holds both
  ok("Submission's tab = assist:submission + assist:rejection; Rejections' tab and assist:rejection agree", JSON.stringify(tQuin) === JSON.stringify([...new Set([...fSub, ...fRej])].sort()) && JSON.stringify(tRex) === JSON.stringify(fRej), { tQuin, fSub, tRex, fRej });
  const tAll = await tabClaims(A, {}), fAll = await A("claims.list", { handoff_status: "assist:any", page_size: 500 });
  ok("the admin's tab over every desk and client, Any desk on Claims and the tags: one count (" + tAll.length + ")", JSON.stringify(tAll) === JSON.stringify(ids(fAll)) && fAll.total === tAll.length
    && tAll.length === (await tagged(sun, /needs assistance from AR$/)).length + (await tagged(lake, /needs assistance from AR$/)).length, { tab: tAll.length, filter: fAll.total });
  const dl = await (async () => { app.setToken(TOK["Tina Lead"]); return app.rpcAllPages("claims.list", { handoff_status: "assist:any" }); })();
  const prod = await TI("reports.claimsProduction", { handoff_status: "assist:any" });
  ok("the Claims CSV downloads follow it (Brahmastra columns and the Production layout): the same claims", JSON.stringify(ids(dl)) === JSON.stringify([p1, s1, r1].sort()) && prod.total === 3 && prod.rows.length === 3, { dl: dl.rows.length, prod: prod.total });
  const lara = await LA("claims.list", { handoff_status: "assist:any", page_size: 500 });
  ok("Lara (Lakeview) sees only Lakeview's: the one Lex sent back", JSON.stringify(ids(lara)) === JSON.stringify([l1]), ids(lara));
  const laraSun = await T(() => LA("claims.list", { client_id: sun.id, handoff_status: "assist:posting" }));
  ok("...and Sunrise by its id is refused", !laraSun.ok && laraSun.status === 403, laraSun);
  const pia = await PI("claims.list", { handoff_status: "assist:any", page_size: 500 });
  ok("Pia (posting desk) on Claims: the claims of the client she posts for (Sunrise, as Claims shows her), never Lakeview's", JSON.stringify(ids(pia)) === JSON.stringify([p1, s1, r1].sort()), ids(pia));
  const exact = await TI("claims.list", { client_id: sun.id, handoff_status: "posting_back" });
  ok("one exact status still works as before (posting_back)", exact.total === 1 && exact.rows[0].id === p1, exact.total);
  const junk = await T(() => TI("claims.list", { client_id: sun.id, handoff_status: "assist:nobody" }));
  ok("an unknown choice lists nothing and does not fail", junk.ok && junk.r.total === 0, junk);
}
{
  // every desk choice: its count on Claims is the desk page's tab or card for the same clients (the admin over every client, and
  // Tina, Sunrise's team lead, on hers); the Submission group is Submission with its rechecks, so it is the Submission tab's figure
  // without the Rejections tab's
  const opts = vm.runInContext("HANDOFF_FILTER", app).filter((o) => /^(desk|assist):/.test(o.id));
  const TILE = { open: "open_n", late: "overdue", held: "held_n", client: "client_n", chase: "chase_n", soon: "due_soon_n", recheck: "recheck_now_n" };
  const DEPTS = { posting: ["posting"], submission: ["submission", "subcheck"], rejection: ["rejection"], any: ["posting", "submission", "subcheck", "rejection"] };
  const deptPl = { posting: { dept: "posting" }, submission: { dept: "submission" }, rejection: { dept: "rejection" }, any: {} };
  let bad = [], n = 0, zero = 0;
  for (const [who, Cl, extra] of [["admin", A, {}], ["Tina", TI, { client_id: sun.id }]]) for (const o of opts) {
    const [kind, d0, st0] = o.id.split(":"), d = d0, st = kind === "assist" ? "assist" : st0;
    const claims = await Cl("claims.list", { ...extra, handoff_status: o.id, page_size: 500 });
    // the desk page's list of that tab (by the same rule), the hand-offs of this desk
    const lst = await allList(Cl, { ...deptPl[d], ...extra, view: st });
    const onPage = [...new Set(lst.rows.filter((h) => DEPTS[d].includes(h.dept)).map((h) => h.claim_id))].sort();
    let tile = null;
    if (TILE[st]) { const s1 = (await Cl("handoffs.list", { ...deptPl[d], ...extra, view: "open" })).stats[TILE[st]] || 0;
      const s2 = d === "submission" ? (await Cl("handoffs.list", { dept: "rejection", ...extra, view: "open" })).stats[TILE[st]] || 0 : 0; tile = s1 - s2; }
    else if (st === "done" || st === "assist" || st === "pending" || st === "assigned") tile = onPage.length;
    const want = st === "assist" ? onPage : onPage;   // (the assist tag and the Assistance from AR tab agree while no claim was sent again)
    n++; if (!claims.total) zero++;
    if (claims.total !== tile || JSON.stringify(ids(claims)) !== JSON.stringify(want)) bad.push({ who, id: o.id, claims: claims.total, tile, page: onPage.length });
  }
  ok("every desk choice on Claims (" + n + " counts): the same claims as the desk page's tab, and the count its card or tab shows", !bad.length, bad.slice(0, 5));
  ok("...and the data has claims in most of them (" + (n - zero) + " of " + n + " not empty)", n - zero >= n / 2, zero);
  const cl = await TI("claims.list", { client_id: sun.id, handoff_status: "desk:posting:client" });
  ok("Payment posting: waiting on client lists the claims whose tag says Posting needs assistance from client", cl.total === 1 && cl.rows.every((c) => c.handoff_status === "posting_client"), cl.rows.map((c) => c.handoff_status));
  const rc = await TI("claims.list", { handoff_status: "desk:posting:recheck" }), junk = await TI("claims.list", { handoff_status: "desk:posting:nothing" });
  ok("a choice the page does not offer (a posting recheck, an unknown state) lists nothing", rc.total === 0 && junk.total === 0, [rc.total, junk.total]);
  const lara = await LA("claims.list", { handoff_status: "desk:any:open", page_size: 500 });
  ok("Lara (Lakeview) on Any desk: on the desk sees Lakeview's only", lara.total >= 1 && lara.rows.every((c) => c.client_id === lake.id), lara.rows.map((c) => c.client_id));
}
{
  // an older return (the claim's posting_assist, the hand-off's assistance): the tag, the filter and the tab still agree
  const h = await row1("SELECT id FROM handoffs WHERE claim_id = ? AND status = 'back'", p1);
  await sql("UPDATE handoffs SET status = 'assistance' WHERE id = ?", h.id); await sql("UPDATE claims SET handoff_status = 'posting_assist' WHERE id = ?", p1);
  const f = await TI("claims.list", { client_id: sun.id, handoff_status: "assist:posting" }), tb = (await allList(PI, { view: "assist", client_id: sun.id })).rows.map((x) => x.claim_id);
  ok("an older return (posting_assist): its tag says Posting needs assistance from AR, and the filter and the tab both have it", label("posting_assist") === "Posting needs assistance from AR" && f.total === 1 && f.rows[0].id === p1 && tb.includes(p1), [f.total, tb]);
  await sql("UPDATE handoffs SET status = 'back' WHERE id = ?", h.id); await sql("UPDATE claims SET handoff_status = 'posting_back' WHERE id = ?", p1);
}
{
  // AR fixes it and sends it again: the tag reads In process and the filter drops it; the tab keeps the return as its 30-day record
  await save(AR, p1, SAAG.post);
  const c = await row1("SELECT handoff_status FROM claims WHERE id = ?", p1), f = await TI("claims.list", { client_id: sun.id, handoff_status: "assist:posting" });
  const tb = (await allList(PI, { view: "assist", client_id: sun.id })).rows.map((x) => x.claim_id);
  ok("sent to Posting again: tag In process, off the filter; the desk's Assistance from AR tab still shows the return (its 30-day record)", label(c.handoff_status) === "In process · Payment Posting" && f.total === 0 && tb.includes(p1), [c.handoff_status, f.total, tb.length]);
}

S("The page");
{
  const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), wsrc = fs.readFileSync(path.join(REPO, "worker.js"), "utf8"), readme = readmeAll();
  ok("the desk page's Download CSV asks handoffs.export with the list's own filters (listArgs) and writes it with arrayCSV", /rpcAllPages\("handoffs\.export", \{ \.\.\.listArgs, scope \}/.test(src)
    && (() => { const a = (/useRpc\("handoffs\.list", \{ (.*?), page, page_size: DESK_PAGE \}/.exec(src) || [])[1], b = (/const listArgs = \{ (.*?) \};/.exec(src) || [])[1]; return !!a && a === b; })() && /downloadText\(arrayCSV\(r\.header, r\.rows\)/.test(src));
  ok("one button when the list is one desk's (Download CSV), one a layout when it mixes Submission and Rejections", /csvScopes\.length > 1 \? "Download CSV: " \+ DESK_CSV_NAME\[sc\] : "Download CSV"/.test(src));
  ok("the list and the download share one filter on the server (handoffFilter)", (wsrc.match(/= handoffFilter\(user, payload\)/g) || []).length === 2);
  ok("the Claims filter uses HANDOFF_FILTER", /placeholder="Any posting \/ submission" options=\{HANDOFF_FILTER\}/.test(src));
  // the desk's Download CSV came in server 2.120.1 and page 2.134.1: those or later (2.121.0 / 2.135.0 the owner's rules and security batch)
  const verOf = (re, t) => ((re.exec(t) || [])[1] || "0.0.0").split(".").map(Number), atLeast = (v, w) => v[0] !== w[0] ? v[0] > w[0] : v[1] !== w[1] ? v[1] > w[1] : v[2] >= w[2];
  ok("versions: server 2.120.1 or later, page 2.134.1 or later", atLeast(verOf(/const VERSION = "(\d+\.\d+\.\d+)"/, wsrc), [2, 120, 1]) && atLeast(verOf(/const APP_VERSION = "(\d+\.\d+\.\d+)"/, src), [2, 134, 1]));
  ok("README: the desk's Download CSV and the filter", /\*\*Download CSV \(2\.120\.1\)\.\*\*[\s\S]{0,400}saved layout of that desk's production file/.test(readme) && /Any desk: needs assistance from AR/.test(readme));
  const newBits = [src.slice(src.indexOf("const HANDOFF_FILTER"), src.indexOf("const KindBadge")), src.slice(src.indexOf("// Download CSV: the hand-offs this list shows"), src.indexOf("  return (", src.indexOf("// Download CSV: the hand-offs this list shows"))),
    wsrc.slice(wsrc.indexOf("/* Rejections: the desks' own layout"), wsrc.indexOf("const AR_FMT")), wsrc.slice(wsrc.indexOf('"handoffs.export"'), wsrc.indexOf("/* For the tab badge and the red reminder"))].join("\n");
  ok("no em dash in the new texts", newBits.length > 2000 && !/—/.test(newBits), newBits.length);
}

S("Client profile: Add location in the Locations part (an existing client)");
{
  const before = (await TI("clients.list")).clients.find((c) => c.id === sun.id);
  // what the form sends: the typed name with its spaces tidied ("  Northgate   Clinic " is sent as "Northgate Clinic")
  const typed = "  Northgate   Clinic ", sent = typed.replace(/\s+/g, " ").trim();
  const r = await T(() => TI("locations.save", { client_id: sun.id, name: sent }));
  ok("Tina (Sunrise's team lead) adds Northgate Clinic from the form: saved, active", r.ok && r.r.location.name === "Northgate Clinic" && r.r.location.active === true && r.r.location.client_id === sun.id, r);
  const after = (await TI("clients.list")).clients.find((c) => c.id === sun.id);
  ok("it is on the client at once, active", after.locations.some((l) => l.name === "Northgate Clinic" && l.active), after.locations.map((l) => l.name));
  const dup = await T(() => TI("locations.save", { client_id: sun.id, name: "northgate  CLINIC" }));
  ok("the same name again (other case and spaces) is refused in plain words", !dup.ok && dup.e === "That location already exists for this client.", dup);
  const empty = await T(() => TI("locations.save", { client_id: sun.id, name: "   " }));
  ok("an empty name is refused", !empty.ok && /Give the location a name/.test(empty.e), empty);
  const lara = await T(() => LA("locations.save", { client_id: sun.id, name: "Lara's try" })), arun = await T(() => AR("locations.save", { client_id: sun.id, name: "Arun's try" }));
  ok("Lara (another client's team lead) and Arun (a biller) cannot add one to Sunrise", !lara.ok && lara.status === 403 && !arun.ok && arun.status === 403, [lara, arun]);
  ok("nothing was added by them", !(await rows("SELECT 1 FROM locations WHERE client_id = ? AND name LIKE '%try%'", sun.id)).length);
  ok("the open form is not made out of date by it: the client's stamp (what a profile save checks) is the same", before.stamp && after.stamp === before.stamp, [before.stamp, after.stamp]);
  const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), form = src.slice(src.indexOf("function ClientProfileForm"), src.indexOf("function ClientProfileForm") + 20000);
  ok("the form: Add location only for someone who may edit the client (as the client card), saved with locations.save, the chip shown at once",
    /const canEditLocs = !isNew && client\.can_edit !== false;/.test(form) && /\{canEditLocs && <div className="row mt8 profile-add-loc"/.test(form) && /rpc\("locations\.save", \{ client_id: client\.id, name: n \}\); setLocs\(\(x\) => \[\.\.\.x, r\.location\]\)/.test(form));
  ok("the form refuses an empty or a duplicate name before asking the server (locKey, as the upload), in plain words",
    /Type the location's name first\./.test(form) && /locs\.find\(\(l\) => locKey\(l\.name\) === locKey\(n\)\)/.test(form) && /That location already exists for this client\./.test(form));
  ok("a new client keeps its own list, saved with the client on Save (a duplicate is said, not dropped)", /locations: isNew \? f\.locations : undefined/.test(form) && /is already in the list\./.test(form));
  ok("README: Add a location from the profile", /\*\*Add a location from the profile \(2\.120\.1\)\.\*\*/.test(readmeAll()));
  ok("no em dash in the form's new words", !/\u2014/.test(form.slice(form.indexOf("const [locs, setLocs]"), form.indexOf("const save = async"))));
}

const failed = results.filter((x) => !x.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
for (const f of failed) console.log("FAILED: [" + f.section + "] " + f.name);
process.exit(failed.length ? 1 : 0);
