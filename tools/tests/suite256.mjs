/* Suite 256 (owner, 30 Dec 2026; server 2.277.0 / page 2.323.0): "better to have carrier name & plan name both separately". Every download has Carrier and
   Plan as two columns, the client's report columns are followed, the OneDrive production files get Plan after the last column, and NAEC's
   plan names (HealthPlus) show as their Carrier with no upload. Made-up people and patients only. */
import XLSX from "xlsx"; import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 900))); };
const IST = 330 * 60000, atIST = (iso, hm) => Date.parse(iso + "T" + hm + ":00Z") - IST;
let NOW = atIST("2027-01-04", "13:00"); Date.now = () => ++NOW;
/* ---- a fake OneDrive that opens the real templates: cells, hidden columns, protection, copies */
const OD = { items: new Map(), seq: 0, books: new Map(), calls: [], busy: "", noHide: false };
const mk = (name, parent, kind) => { const id = "it" + (++OD.seq), it = { id, name, parent, kind, webUrl: "https://od.example/" + id }; OD.items.set(id, it); return it; };
const child = (parent, name) => [...OD.items.values()].find((x) => x.parent === parent && x.name.trim().toLowerCase() === name.trim().toLowerCase());
const out = (it) => ({ id: it.id, name: it.name, webUrl: it.webUrl, parentReference: { driveId: "d1" }, ...(it.kind === "folder" ? { folder: {} } : { file: {} }) });
const J = (o, st = 200) => new Response(st === 204 ? null : JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const colNum = (s) => [...s].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0), colL = (n) => { let s = ""; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const openBook = (body) => { const wb = XLSX.read(Buffer.from(body), { type: "buffer" }), sheets = {};
  for (const n of wb.SheetNames) { const ws = wb.Sheets[n], r = XLSX.utils.decode_range(ws["!ref"] || "A1"), rows = []; for (let i = 0; i <= Math.min(r.e.r, 5); i++) { const row = []; for (let c = 0; c <= r.e.c; c++) { const x = ws[XLSX.utils.encode_cell({ r: i, c })]; row.push(x && !x.f ? x.v : ""); } rows.push(row); }
    sheets[n] = { rows, hidden: new Set(), unlocked: new Set(), prot: n !== "Lists" && /Ledger|Submission/.test(n) }; }
  return { sheets }; };
const graph = async (url, init) => {
  const m = (init && init.method) || "GET", u = new URL(url), pth = decodeURIComponent(u.pathname.replace(/^\/v1\.0/, "")); OD.calls.push(m + " " + pth);
  let r;
  if (m === "POST" && /^\/users\/[^/]+\/drive\/root\/children$/.test(pth)) { const b = JSON.parse(init.body); if (child("root", b.name)) return J({}, 409); return J(out(mk(b.name, "root", "folder")), 201); }
  if (m === "GET" && (r = pth.match(/^\/users\/[^/]+\/drive\/root:\/(.+)$/))) { const it = child("root", r[1]); return it ? J(out(it)) : J({}, 404); }
  if ((r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/children$/))) { if (m === "GET") return J({ value: [...OD.items.values()].filter((x) => x.parent === r[1]).map(out) });
    const b = JSON.parse(init.body); if (child(r[1], b.name)) return J({}, 409); return J(out(mk(b.name, r[1], "folder")), 201); }
  if (m === "POST" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/createLink$/))) return J({ link: { webUrl: "https://purview.sharepoint.example/share/" + r[1] } });
  if (m === "POST" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/copy$/))) { const b = JSON.parse(init.body); if (child(b.parentReference.id, b.name)) return J({}, 409); const it = mk(b.name, b.parentReference.id, "file"), src = OD.books.get(r[1]);
    OD.books.set(it.id, { sheets: Object.fromEntries(Object.entries(src.sheets).map(([k, s]) => [k, { ...s, rows: s.rows.map((x) => [...x]), hidden: new Set(s.hidden), unlocked: new Set(s.unlocked) }])) }); return J({}, 202); }
  if (m === "PUT" && (r = pth.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+):\/content$/))) { if (child(r[1], r[2])) return J({}, 409); const it = mk(r[2], r[1], "file"); OD.books.set(it.id, openBook(init.body)); return J(out(it), 201); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+?):?$/))) { const it = child(r[1], r[2].replace(/:$/, "")); return it ? J(out(it)) : J({}, 404); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)$/))) { const it = OD.items.get(r[1]); return it ? J(out(it)) : J({}, 404); }
  if ((r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets$/))) { const b = OD.books.get(r[1]); return b ? J({ value: Object.keys(b.sheets).map((n) => ({ id: b.sheets[n].id || (b.sheets[n].id = "sh" + (++OD.seq)), name: n, visibility: n === "Lists" ? "Hidden" : "Visible" })) }) : J({}, 404); }
  if (!(r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)(\/.*)?$/))) return J({ error: "fake graph: no route " + m + " " + pth }, 404);
  const b = OD.books.get(r[1]), s = b && (b.sheets[r[2]] || Object.values(b.sheets).find((x) => x.id === r[2])), rest = r[3] || "";
  if (!s) return J({ error: { code: "ItemNotFound" } }, 404);
  if (OD.busy === r[1] && m !== "GET") return J({ error: { message: "The file is locked for editing" } }, 423);
  if (/protection\/(protect|unprotect)$/.test(rest)) { s.prot = /\/protect$/.test(rest); return J({}, 204); }
  if (!rest && m === "PATCH") { const n = JSON.parse(init.body).name; b.sheets = Object.fromEntries(Object.entries(b.sheets).map(([k, v]) => [v === s ? n : k, v])); return J({}); }
  if (/^\/usedRange/.test(rest)) { let n = s.rows.length; while (n > 0 && !(s.rows[n - 1] || []).some((v) => v !== "" && v != null)) n--;
    const w = Math.max(1, ...s.rows.slice(0, n).map((x) => { let k = x.length; while (k > 0 && (x[k - 1] === "" || x[k - 1] == null)) k--; return k; }));
    return J({ rowCount: Math.max(1, n), address: r[2] + "!A1:" + colL(w) + Math.max(1, n), values: n ? s.rows.slice(0, n).map((x) => Array.from({ length: w }, (_, i) => (x[i] == null ? "" : x[i]))) : [[""]] }); }
  const a = rest.match(/^\/range\(address='([A-Z]+)(\d*):([A-Z]+)(\d*)'\)(\/.*)?$/); if (!a) return J({ error: "fake graph: no route " + m + " " + pth }, 404);
  const c0 = colNum(a[1]) - 1, c1 = colNum(a[3]) - 1, r0 = a[2] ? Number(a[2]) - 1 : null, body = init && init.body ? JSON.parse(init.body) : {};
  if (m === "GET") return J({ values: Array.from({ length: Number(a[4]) - r0 }, (_, i) => Array.from({ length: c1 - c0 + 1 }, (_x, k) => { const v = (s.rows[r0 + i] || [])[c0 + k]; return v == null ? "" : v; })) });
  if (a[5] === "/format/protection") { if (s.prot) return J({ error: { message: "The sheet is protected" } }, 400); for (let c = c0; c <= c1; c++) body.locked ? s.unlocked.delete(c) : s.unlocked.add(c); return J({}); }
  if (a[5]) return J({});
  if (body.columnHidden !== undefined) { if (OD.noHide) return J({ error: { message: "not now" } }, 503); if (r0 == null) { OD.whole = (OD.whole || 0) + 1; return J({ error: { message: "a whole column: the answer is too big" } }, 500); } if (s.prot) return J({ error: { message: "protected" } }, 400); for (let c = c0; c <= c1; c++) body.columnHidden ? s.hidden.add(c) : s.hidden.delete(c); return J({}); }
  if (!body.values || body.values.some((x) => x.length !== c1 - c0 + 1) || (body.numberFormat && body.numberFormat.some((x) => x.length !== c1 - c0 + 1))) return J({ error: { message: "The range and the values do not match" } }, 400);
  body.values.forEach((row, i) => { const cur = s.rows[r0 + i] || []; row.forEach((v, k) => { if (typeof v === "object" && v !== null) throw new Error("an object in a cell"); cur[c0 + k] = v; }); s.rows[r0 + i] = Array.from(cur, (v) => (v == null ? "" : v)); });
  return J({});
};
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care", mail = (n) => n.toLowerCase().replace(" ", ".") + "@purview-healthcare.com";
const feed = [["T1", "Tina Lead", "Team Lead", "AR"], ["B1", "Bea Biller", "Agent", "AR"], ["P1", "Pat Postlead", "Team Lead", "Posting"], ["P2", "Pia Poster", "Agent", "Posting"], ["Q1", "Quin Submitlead", "Team Lead", "Submission"], ["U1", "Uma Submitter", "Agent", "Submission"], ["E1", "Eva Evlead", "Team Lead", "Eligibility Verification"], ["V1", "Vic Verifier", "Agent", "Eligibility Verification"]]
  .map(([emp_id, name, position, department]) => P({ emp_id, name, position, department, project: SUN, email: mail(name) }));
const fetchMock = async (url, init) => (url.includes("login.microsoftonline.com") ? J({ access_token: "t" }) : url.includes("graph.microsoft.com") ? graph(url, init) : url.includes("brahmastra_roster") ? J({ ok: true, rows: feed }) : J({ ok: false }, 404));
const _log = console.log, said = []; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|OneDrive|5 PM|Ledger|Report|Month|QA|EV|Appoint|Production|New client|Day)/.test(String(a[0]))) { said.push(a.join(" ")); return; } _log(...a); };
const rig = await makeRig({ envExtra: { MS_TENANT_ID: "t", MS_CLIENT_ID: "c", MS_CLIENT_SECRET: "s", SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, tryOp: T, sha, app } = rig, DB = rig.backend.env.DB;
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
let A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users, U = {};
for (const e of feed) { const u = users.find((x) => x.name === e.name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); U[e.emp_id] = { ...u, as: as((await login(u.email, "pw-" + u.email)).token) }; }
rig.liveEnv.DEMO = false;
const cl = (await A("clients.list")).clients.find((c) => c.name === SUN);
await DB.prepare(`UPDATE clients SET scope_json = '["ar","posting","submission","rejection","ev"]', ar_mode='person', ar_lead=?, posting_mode='person', posting_lead=?, submission_mode='person', submission_lead=?, rejection_mode='person', rejection_lead=?, ev_mode='person', ev_lead=? WHERE id = ?`).bind(U.T1.id, U.P1.id, U.Q1.id, U.Q1.id, U.E1.id, cl.id).run();
const minute = async () => { await settle(); NOW += 61000; const ps = []; await rig.worker.default.scheduled({ cron: "* * * * *" }, { ...rig.backend.env, ...rig.liveEnv, DEMO: false, DB }, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); };
const get = async (file, who = A, c = cl.id) => (await who("columns.get", { client_id: c })).files.find((f) => f.file === file);
// the Excel files change after the answer (waitUntil): wait until nothing is written any more
const settle = async () => { for (let n = -1, same = 0; same < 4;) { await new Promise((r) => setTimeout(r, 25)); same = OD.calls.length === n ? same + 1 : 0; n = OD.calls.length; } };
const save = async (file, hide, add, who = A, c = cl.id) => { const x = await get(file, who, c), r = await who("columns.save", { client_id: c, file, hide, add, seen: x.seen }); await settle(); return r; };
const booksOf = (re) => [...OD.items.values()].filter((x) => x.kind === "file" && re.test(x.name)).map((x) => ({ ...x, book: OD.books.get(x.id) }));
const SH = (re, sheet) => { const f = booksOf(re)[0]; if (!f) throw new Error("no file " + re + " in " + booksOf(/./).map((x) => x.name).join(" | ")); return sheet ? f.book.sheets[sheet] : Object.values(f.book.sheets)[0]; };
const clean = (v) => String(v == null ? "" : v).replace(/\s*\*$/, "").trim();
const headRow = (s) => { let b = -1, n = 0; s.rows.slice(0, 6).forEach((r, i) => { const k = r.filter((v) => v !== "" && v != null).length; if (k > n) { n = k; b = i; } }); return b; };
const seen = (s) => (s.rows[headRow(s)] || []).map((h, i) => [clean(h), i]).filter(([h, i]) => h && !s.hidden.has(i)).map(([h]) => h);
const colAt = (s, h, nth = 0) => (s.rows[headRow(s)] || []).map((v, i) => [clean(v), i]).filter(([v]) => v === h)[nth]?.[1];
const cellOf = (s, r, h) => { const v = r[colAt(s, h)]; return v == null ? "" : v; };


const RESUB = { status: "Claim In Process", sub_status: "Need to allow some time", action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" };
const pool = (await A("claims.list", { client_id: cl.id, state: "open", page_size: 300 })).rows.filter((c) => !c.assigned_to && c.claim_no && c.payer).slice(0, 6), [c1, c2, c3, c4] = pool;
await DB.prepare("UPDATE claims SET plan = '' WHERE client_id = ?").bind(cl.id).run();
for (const c of [c1, c2, c4]) await DB.prepare("UPDATE claims SET payer = 'EYEMED', plan = 'Eyemed Manual Plan' WHERE id = ?").bind(c.id).run();
await A("alloc.apply", { client_id: cl.id, assignments: pool.map((c) => ({ id: c.id, user_id: U.B1.id })) });
const work = async (c, saag = RESUB) => { await U.B1.as("queue.open", { id: c.id }); const r = await U.B1.as("queue.complete", { id: c.id, saag, note: { source: "Portal", findings: "Claim is in process with the payer" } }); await settle(); return r; };
const openH = async (c) => (await rows("SELECT * FROM handoffs WHERE claim_id = ? AND status IN ('pending','assigned') ORDER BY created_at DESC", c.id))[0];
const today = new Date(NOW + IST).toISOString().slice(0, 10);
const close = async (c) => { const r = await U.Q1.as("handoffs.close", { id: (await openH(c)).id, outcome: "complete", today, note: "Sent again", proof: { date: today, ref: "B-1", mode: "Portal", inv_status: "Resubmitted", bucket: "Payer", claim_type: "Resubmission" } }); await settle(); return r; };
const rowOf = (s, no) => s.rows.find((r) => r.includes(no));

S("1. The OneDrive production files get Plan after the last column");
{
  await work(c3); const ar = SH(/^AR Production/); ok("a claim with no plan: the file stays as it was", colAt(ar, "Plan") === undefined, seen(ar).slice(-3));
  await work(c1); const r = rowOf(ar, c1.claim_no); ok("AR: Payer is the Carrier, Plan comes last", cellOf(ar, r, "Payer") === "EYEMED" && cellOf(ar, r, "Plan") === "Eyemed Manual Plan" && seen(ar).at(-1) === "Plan", [seen(ar).slice(-3), r]);
  ok("no other column moved", colAt(ar, "Payer") === 8 && colAt(ar, "Week") === 30 && colAt(ar, "Plan") === 31);
  await work(c2); ok("the next claim: the same column", cellOf(ar, rowOf(ar, c2.claim_no), "Plan") === "Eyemed Manual Plan" && seen(ar).filter((h) => h === "Plan").length === 1);
  await close(c1); const sb = SH(/^Submission/, "Submission"), s = rowOf(sb, c1.claim_no); ok("Submission: the same", cellOf(sb, s, "Insurance") === "EYEMED" && cellOf(sb, s, "Plan") === "Eyemed Manual Plan", [seen(sb), s]);
}
S("2. The downloads: Carrier and Plan side by side");
{
  const at = (r, h) => r.header.indexOf(h), none = (r) => !r.header.includes("Payer") && !r.header.includes("Insurance");
  const e = await U.Q1.as("handoffs.export", { scope: "submission", dept: "submission", view: "done", client_id: cl.id }), x = e.rows.find((y) => y.includes(c1.claim_no));
  ok("the Submission desk's CSV", none(e) && at(e, "Plan") === at(e, "Carrier") + 1 && x[at(e, "Carrier")] === "EYEMED" && x[at(e, "Plan")] === "Eyemed Manual Plan", [e.header, x]);
  ok("every row is as wide as the header", e.rows.every((y) => y.length === e.header.length));
  const p = await A("reports.production", { scope: "ar", carrier_plan: true, client_id: cl.id, from_ms: 0, to_ms: NOW }), y = p.rows.find((z) => z.includes(c1.claim_no));
  ok("Entries", none(p) && y[at(p, "Carrier")] === "EYEMED" && y[at(p, "Plan")] === "Eyemed Manual Plan", y);
  const t = await A("reports.production", { scope: "ar", client_id: cl.id, from_ms: 0, to_ms: NOW }); ok("the same list for Third Eye keeps its Payer column", t.header.includes("Payer") && !t.header.includes("Plan"));
  const q = await A("reports.claimsProduction", { carrier_plan: true, client_id: cl.id }), z = q.rows.find((w) => w.includes(c1.claim_no)); ok("Claims", none(q) && z[at(q, "Plan")] === "Eyemed Manual Plan", z);
  for (const [scope, no] of [["ar", c2], ["submission", c1]]) { const f = await A("files.rows", { client_id: cl.id, scope, month: today.slice(0, 7) }), w = f.rows.find((v) => v.includes(no.claim_no));
    ok("the Files page: " + scope, none(f) && w[at(f, "Carrier")] === "EYEMED" && w[at(f, "Plan")] === "Eyemed Manual Plan" && w.length === f.header.length && f.fmt.length === f.header.length, [f.header, w]); }
}
S("3. The client's report columns");
{
  for (const file of ["ar", "posting_prod", "submission_prod", "rejection"]) { const f = await get(file); ok(file + ": Plan is one of the columns, last, and can be taken off", f.columns.at(-1).k === "Plan" && !f.columns.at(-1).lock, f.columns.at(-1)); }
  ok("Plan cannot be added a second time", !(await T(() => save("ar", [], [{ h: "Plan", k: "text" }]))).ok);
  await save("submission_prod", ["VEC Patient Balance", "Plan"], [{ h: "Clinic code", k: "text" }], U.Q1.as);
  const sb = SH(/^Submission/, "Submission"); ok("taken off: hidden in the Excel, the new column is in", sb.hidden.has(colAt(sb, "Plan")) && seen(sb).at(-1) === "Clinic code", seen(sb).slice(-4));
  await DB.prepare("UPDATE claims SET raw_json = json_set(COALESCE(NULLIF(raw_json,''),'{}'), '$.\"Clinic code\"', 'C-9') WHERE id = ?").bind(c1.id).run();
  const e = await U.Q1.as("handoffs.export", { scope: "submission", dept: "submission", view: "done", client_id: cl.id }), i = (h) => e.header.indexOf(h), x = e.rows.find((y) => y.includes(c1.claim_no));
  ok("the CSV follows: the column taken off is out, the added one is in", i("VEC Patient Balance") < 0 && x[i("Clinic code")] === "C-9" && x.length === e.header.length, [e.header, x]);
  ok("Carrier is there, Plan is empty when the lead took it off", x[i("Carrier")] === "EYEMED" && !x[i("Plan")], x);
  await save("submission_prod", [], [], U.Q1.as); ok("ticked on again: back with its data", !sb.hidden.has(colAt(sb, "Plan")) && cellOf(sb, rowOf(sb, c1.claim_no), "Plan") === "Eyemed Manual Plan");
  // a file done before 2.277.0 (its version kept without Plan)
  await save("ar", ["CPT"], [], U.T1.as); const ar = SH(/^AR Production/), n = colAt(ar, "Plan"); ar.rows.forEach((r) => { r.length = Math.min(r.length, n); }); await DB.prepare("UPDATE client_column_files SET v = v - 1000000 WHERE client_id = ? AND file = 'ar'").bind(cl.id).run();
  await work(c4); ok("a file from before gets Plan with its next row", cellOf(ar, rowOf(ar, c4.claim_no), "Plan") === "Eyemed Manual Plan", seen(ar).slice(-3));
  // a Plan column the lead had added before stays theirs
  await DB.prepare("UPDATE client_columns SET add_json = ? WHERE client_id = ? AND file = 'ar'").bind(JSON.stringify([{ h: "Plan", k: "text" }]), cl.id).run();
  const f = await get("ar"); ok("a Plan of the client's own: one column only, and it can still be saved", f.columns.every((c) => c.k !== "Plan") && f.add.length === 1 && (await T(() => save("ar", ["CPT", "Week"], [{ h: "Plan", k: "text" }]))).ok);
}
S("4. NAEC: a plan's name shows as its Carrier with no upload");
{
  await DB.prepare("UPDATE clients SET name = 'NAEC Test', code = 'NAEC' WHERE id = ?").bind(cl.id).run(); await DB.prepare("DELETE FROM settings WHERE key LIKE 'pms_payer:%'").run();
  const set = (c, payer, plan) => DB.prepare("UPDATE claims SET payer = ?, carrier = '', plan = ?, state = 'open', raw_json = '{}' WHERE id = ?").bind(payer, plan, c.id).run();
  await set(c1, "HealthPlus", "HealthPlus"); await set(c2, "Versant Health", "Versant Health"); await set(c3, "Fidelis", "Fidelis"); await set(c4, "Consolidated Edison Local 1-2 Utility Workers", "Consolidated Edison Local 1-2 Utility Workers");
  await minute(); const g = async (c) => (await rows("SELECT payer, plan, carrier FROM claims WHERE id = ?", c.id))[0];
  const a = await g(c1), b = await g(c2), d = await g(c3), e = await g(c4);
  ok("HealthPlus: Blue Cross Empire, the plan kept", a.payer === "BLUE CROSS BLUE SHIELD OF NEW YORK EMPIRE" && a.plan === "HealthPlus" && a.carrier === "HealthPlus", a);
  ok("Versant Health: Superior Vision, as in the submission file", b.payer === "SUPERIOR VISION SERVICES" && b.plan === "Versant Health", b); ok("Con Edison: CPS", /^COMPREHENSIVE PROFESSIONAL/.test(e.payer), e);
  ok("Fidelis stays until a file says its Carrier", d.payer === "Fidelis", d);
}
const bad = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - bad.length} passed, ${bad.length} failed of ${results.length}`);
process.exit(bad.length ? 1 : 0);
