/* Suite 270 (owner, 30 Dec 2026; server 2.286.0 / page 2.335.0): report columns without locks, a ledger that is made only after its columns are gone
   through, with the changes in it, and the drop down choices of each column. Made-up people and patients only. The fake OneDrive is suite 249's. */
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
  for (const n of wb.SheetNames) { const ws = wb.Sheets[n], r = XLSX.utils.decode_range(ws["!ref"] || "A1"), rows = []; for (let i = 0; i <= Math.min(r.e.r, n === "Lists" ? 80 : 5); i++) { const row = []; for (let c = 0; c <= r.e.c; c++) { const x = ws[XLSX.utils.encode_cell({ r: i, c })]; row.push(x && !x.f ? x.v : ""); } rows.push(row); }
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
  if (m === "PUT" && (r = pth.match(/^\/drives\/d1\/items\/([^/:]+)\/content$/))) { OD.books.set(r[1], openBook(init.body)); return J(out(OD.items.get(r[1]))); }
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


const colVals = (s, l) => s.rows.slice(1).map((r) => r[colNum(l) - 1]).filter((v) => v !== "" && v != null);
const mkClient = async (name, scope, more = {}) => { const r = await A("clients.save", { name, locations: ["Main"], profile: { scope, targets: { ...(scope.includes("ev") ? { ev: 25 } : {}) }, tat: { posting: 24, submission: 24 }, resp: { posting: { lead: U.P1.id }, submission: { lead: U.Q1.id }, ev: { lead: U.E1.id }, subcheck: { mode: "biller" } } }, ...more }); await settle(); return r; };
const lgs = (id) => rows("SELECT * FROM ledgers WHERE client_id = ? ORDER BY kind", id);
const tryBad = async (name, p, re) => { const r = await T(() => A("columns.save", { seen: 0, hide: [], add: [], ...p })); ok(name, !r.ok && re.test(r.e), r); };

S("1. Add client: the first sheet already has the changes");
let C1;
{
  const r = await mkClient("Maple Eye Care", ["posting", "submission"], { columns: { submission: { hide: ["Mode", "Payer ID"], add: [{ h: "Batch owner", k: "text" }], lists: { reason: { off: ["Taxonomy missing"], add: ["Waiting for the doctor"] } } }, posting: { hide: [], add: [], lists: {} }, posting_prod: { hide: [], add: [] } } });
  C1 = r.client.id; const l = await lgs(C1); ok("both ledgers are made", l.map((x) => x.kind).join() === "posting,submission" && l.every((x) => x.item_id) && !r.cols_bad.length, r);
  const s = SH(/^Submission Ledger - Maple/, "Ledger"), h = seen(s), li = SH(/^Submission Ledger - Maple/, "Lists");
  ok("made with the columns in it, no minute to wait", !h.includes("Mode") && !h.includes("Payer ID") && h.includes("Batch owner"), h);
  ok("and the choices", colVals(li, "B").includes("Waiting for the doctor") && !colVals(li, "B").includes("Taxonomy missing") && colVals(li, "A").includes("Submitted - AR follow up"), colVals(li, "B"));
  ok("Posting is as standard", seen(SH(/^Posting Ledger - Maple/, "Ledger")).includes("Paid"));
  ok("nothing is left to do", !(await rows("SELECT * FROM client_columns WHERE client_id = ? AND file = 'submission' AND todo = 1", C1)).length);
}

S("2. Not gone through: no sheet, until a lead keeps or changes it");
let C2;
{
  C2 = (await mkClient("Birch Eye Care", ["posting", "submission"])).client.id; const hour = async () => { const ps = []; await rig.worker.default.scheduled({ cron: "17 * * * *" }, { ...rig.backend.env, ...rig.liveEnv, DEMO: false, DB }, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); };
  await hour(); await hour(); ok("no ledger, also after the hourly job", !(await lgs(C2)).length);
  const x = await T(() => A("ledger.create", { client_id: C2 })); ok("the button says why", !x.ok && /go through them first/.test(x.e), x);
  const card = (await A("clients.list")).clients.find((c) => c.id === C2); ok("the client card says which wait", card.cols_wait.join() === "Posting ledger,Submission ledger", card.cols_wait);
  ok("the page is told too", (await get("submission", A, C2)).wait_ledger === true && (await get("submission_prod", A, C2)).wait_ledger === false);
  const s1 = await U.P1.as("columns.save", { client_id: C2, file: "posting", hide: [], add: [], seen: 0, keep: true }); await settle(); ok("kept as it is: Posting is made", s1.ledger === true && (await lgs(C2)).map((l) => l.kind).join() === "posting" && seen(SH(/^Posting Ledger - Birch/, "Ledger")).includes("Allowed"));
  const y = await A("ledger.create", { client_id: C2 }); ok("the button makes the ready one and names the other", y.ledgers.length === 1 && y.wait.join() === "Submission ledger", y);
  await U.Q1.as("columns.save", { client_id: C2, file: "submission", hide: ["CPT"], add: [{ h: "Due by", k: "date" }], seen: 0, keep: true }); await settle(); const h = seen(SH(/^Submission Ledger - Birch/, "Ledger"));
  ok("changed: Submission is made with the change", !h.includes("CPT") && h.includes("Due by"), h); ok("nothing waits now", !(await A("clients.list")).clients.find((c) => c.id === C2).cols_wait.length);
  ok("next month comes by itself", await (async () => { const t = NOW; NOW = atIST("2027-02-01", "08:00"); await hour(); await hour(); const n = (await lgs(C2)).filter((l) => l.month === "2027-02").length, b = seen(SH(/^Submission Ledger - Birch.*Feb/, "Ledger")); NOW = t; return n === 2 && b.includes("Due by") && !b.includes("CPT"); })());
}

S("3. No locks: a hidden column is not asked for");
{
  await U.Q1.as("columns.save", { client_id: C1, file: "submission", hide: ["Mode", "Submission type", "Status", "Submitted by (Emp ID)", "Submission date"], add: [], lists: {}, seen: (await get("submission", A, C1)).seen }); await settle();
  const s = SH(/^Submission Ledger - Maple/, "Ledger"), h = seen(s); ok("all five are out of sight", !["Mode", "Submission type", "Status", "Submission date"].some((k) => h.includes(k)), h);
  const lg = (await lgs(C1)).find((l) => l.kind === "submission"), put = (o) => { const r = []; for (const [k, v] of Object.entries(o)) r[colAt(s, k)] = v; s.rows.push(Array.from(r, (v) => (v == null ? "" : v))); };
  put({ "Claim # / Invoice": "SAMPLE-11", "Patient name": "Testpatient Eleven", DOS: 46380, Location: "Main", Payer: "VSP", Billed: 120, "Next step": "Submitted - AR follow up", Comment: "sent" });
  put({ "Claim # / Invoice": "SAMPLE-12", "Patient name": "Testpatient Twelve", DOS: 46380, Location: "Main", Payer: "VSP", Billed: 120, "Next step": "On hold", Reason: "Waiting for the doctor" });
  put({ "Claim # / Invoice": "SAMPLE-13", "Patient name": "Testpatient Thirteen", DOS: 46380, Location: "Main", Payer: "VSP", Billed: 120, "Next step": "On hold", Reason: "Nobody added this" });
  put({ "Claim # / Invoice": "SAMPLE-14", "Patient name": "Testpatient Fourteen", DOS: 46380, Location: "Main", Payer: "VSP", Billed: 120, "Next step": "Call the client" });
  const x = await get("submission", A, C1);
  await A("columns.save", { client_id: C1, file: "submission", hide: x.hide, add: [], lists: { reason: { off: [], add: ["Waiting for the doctor"] }, next: { off: [], add: ["Call the client"] }, codes: { off: [], add: ["CO-999"] } }, seen: x.seen }); await settle();
  NOW += 130000; const y = (await A("ledger.sync", { id: lg.id })).results[0]; ok("the ledger syncs", y.ok !== false, y);
  const L = (await A("ledger.rows", { id: lg.id })), R = (n) => L.rows.find((r) => r.claim_no === "SAMPLE-" + n) || {}, why = (n) => JSON.stringify([R(n).status, R(n).result, R(n).problem]);
  ok("submitted with nothing asked for the hidden ones", !/Pick the|missing/.test(why(11)) && R(11).status !== "problem", why(11));
  ok("the client's own reason is fine", R(12).status === "hold", why(12)); ok("one nobody added is not", R(13).status === "problem" && /is not in the list/.test(why(13)), why(13));
  ok("an added Next step stays open, to check", R(14).status === "check" && /Call the client/.test(why(14)), why(14));
  ok("the submitter's box offers the same choices", L.choices.reason.includes("Waiting for the doctor") && L.choices.mode.includes("Portal"), L.choices);
  const li = SH(/^Submission Ledger - Maple/, "Lists"); ok("the Excel's codes and next steps too", colVals(li, "K").includes("CO-999") && colVals(li, "A").slice(-1)[0] === "Call the client");
}
{
  // Paid off: never closed on an amount nobody could type
  const x = await get("posting", A, C1); await A("columns.save", { client_id: C1, file: "posting", hide: ["Paid", "Check / EFT #", "Check / EFT date", "Posted date", "Posted by (Emp ID)"], add: [], seen: x.seen }); await settle();
  const s = SH(/^Posting Ledger - Maple/, "Ledger"), lg = (await lgs(C1)).find((l) => l.kind === "posting"), r = []; for (const [k, v] of Object.entries({ "Claim # / Invoice": "SAMPLE-21", "Patient name": "Testpatient Two", DOS: 46380, Location: "Main", Payer: "VSP", Billed: 80, "Next step": "Posted - closed" })) r[colAt(s, k)] = v; s.rows.push(Array.from(r, (v) => (v == null ? "" : v)));
  NOW += 130000; await A("ledger.sync", { id: lg.id }); const q = (await A("ledger.rows", { id: lg.id })).rows.find((z) => z.claim_no === "SAMPLE-21"); ok("no Paid column: nothing asked, nothing closed", q && !/missing|Balance left/.test(JSON.stringify(q.problem)) && q.status !== "closed" && q.status !== "problem", q && [q.status, q.result, q.problem]);
}

S("4. The choices");
{
  const g = await A("columns.get", { client_id: C1 }), f = g.files.find((z) => z.file === "submission"), pf = g.files.find((z) => z.file === "posting");
  ok("every drop down of the ledgers is there", ["type", "mode", "status", "resp", "ckind", "next", "reason", "codes"].every((k) => f.lists.some((l) => l.id === k && l.std.length > 1)) && ["mode", "pstatus", "next", "reason", "codes"].every((k) => pf.lists.some((l) => l.id === k)));
  ok("Location, Payer and Emp ID say where they come from", f.auto_lists.length === 3);
  const std = (await A("columns.get", {})).files; ok("EV's too, at Add client", std.find((z) => z.file === "ev").lists.map((l) => l.id).join() === "form,status,ptype,urgent");
  // the template's own choices and the page's are the same words
  const li = SH(/^Posting Ledger - Birch/, "Lists"); ok("the page shows what the Excel has", pf.lists.every((l) => JSON.stringify(colVals(li, l.at)) === JSON.stringify(l.std)), pf.lists.filter((l) => JSON.stringify(colVals(li, l.at)) !== JSON.stringify(l.std)).map((l) => [l.id, colVals(li, l.at)]));
  const lb = SH(/^Submission Ledger - Birch/, "Lists"); ok("Submission too", f.lists.every((l) => JSON.stringify(colVals(lb, l.at)) === JSON.stringify(l.std)), f.lists.filter((l) => JSON.stringify(colVals(lb, l.at)) !== JSON.stringify(l.std)).map((l) => l.id));
  const seenNow = f.seen, m = f.lists.find((l) => l.id === "mode").std;
  await tryBad("no choice left", { client_id: C1, file: "submission", seen: seenNow, lists: { mode: { off: m, add: [] } } }, /at least one choice/);
  await tryBad("too many", { client_id: C1, file: "submission", seen: seenNow, lists: { mode: { off: [], add: Array.from({ length: 101 }, (_, i) => "Way " + i) } } }, /at most 100/);
  const r = await T(() => U.P1.as("columns.save", { client_id: C1, file: "submission", hide: [], add: [], lists: { mode: { off: [], add: ["X"] } }, seen: seenNow })); ok("another scope's lead changes none", !r.ok);
  await A("columns.save", { client_id: C1, file: "submission", hide: [], add: [], seen: seenNow, lists: { mode: { off: ["Fax"], add: ["=1+1", " Courier ", "courier", "portal"] } } }); await settle();
  const c = (await get("submission", A, C1)).choices.mode; ok("cleaned: no formula, no doubles", JSON.stringify(c) === JSON.stringify({ off: ["Fax"], add: ["1+1", "Courier"] }), c);
  const x = await get("submission", A, C1); await A("columns.save", { client_id: C1, file: "submission", hide: [], add: [], seen: x.seen, lists: { mode: { off: [], add: [] }, reason: { off: [], add: [] }, next: { off: [], add: [] }, codes: { off: [], add: [] } } }); await settle();
  ok("standard again, in the Excel too", JSON.stringify(colVals(SH(/^Submission Ledger - Maple/, "Lists"), "C")) === JSON.stringify(m)); ok("and the card says standard", !(await A("clients.list")).clients.find((k) => k.id === C1).cols_changed.includes("Submission ledger"));
  ok("the change log has the choices", (await rows("SELECT detail FROM audit_log WHERE action = 'columns.save'")).some((z) => /Mode choices: \+ 1\+1, \+ Courier, - Fax/.test(z.detail)));
}

S("5. EV sheets: the blank one and the days to come");
{
  const id = (await mkClient("Cedar Dental", ["ev"], { columns: { ev: { hide: ["Urgent"], add: [], lists: { status: { off: [], add: ["Needs a call"] } } } }, ev_make: { days: "1111100", per_location: false } })).client.id;
  for (let i = 0; i < 12; i++) await minute(); const all = booksOf(/^(Blank appointment sheet - )?Cedar Dental/); ok("a hidden Lists tab in each", all.length > 10 && all.every((x) => x.book.sheets.Lists), all.length);
  ok("the added choice in each", all.every((x) => colVals(x.book.sheets.Lists, "B").join() === "Eligible,Not Eligible,N/A,Needs a call"), all.filter((x) => !colVals(x.book.sheets.Lists, "B").includes("Needs a call")).map((x) => x.name)); ok("the columns too", all.every((x) => !seen(Object.values(x.book.sheets)[0]).includes("Urgent")));
  // a blank sheet from before this version has no Lists tab: a new blank one takes its place, only while it is still ours
  const bl = all.find((x) => /^Blank/.test(x.name)); delete bl.book.sheets.Lists; let g = await get("ev", A, id); await A("columns.save", { client_id: id, file: "ev", hide: ["Urgent"], add: [], lists: { status: { off: [], add: ["Call back"] } }, seen: g.seen }); await settle(); for (let i = 0; i < 12; i++) await minute();
  let b = OD.books.get(bl.id).sheets; ok("an old blank sheet is changed for a new one", b.Lists && colVals(b.Lists, "B").includes("Call back") && !seen(b.Sheet1).includes("Urgent"), Object.keys(b));
  delete OD.books.get(bl.id).sheets.Lists; b.Sheet1.rows[0][20] = "Hand made"; g = await get("ev", A, id); await A("columns.save", { client_id: id, file: "ev", hide: [], add: [], lists: { status: { off: [], add: ["Later"] } }, seen: g.seen }); await settle(); for (let i = 0; i < 12; i++) await minute();
  ok("one changed by hand is left", !OD.books.get(bl.id).sheets.Lists && OD.books.get(bl.id).sheets.Sheet1.rows[0][20] === "Hand made");
}

S("6. REC: two sheets");
{
  const id = (await mkClient("REC Sample", ["submission"], { code: "REC", columns: { submission: { hide: ["Auth#", "Kind of nothing"], add: [], lists: { ftype: { off: [], add: ["Dental"] } } } } })).client.id, b = booksOf(/^Submission Ledger.*REC/)[0];
  ok("made with the change; a column it does not have is passed over", !!b && ["Fresh Claim Submission", "AR Submission"].every((n) => !seen(b.book.sheets[n]).includes("Auth#")));
  const x = await get("submission", A, id); ok("its own lists", x.lists.map((l) => l.id).join() === "ftype,mode,status,reason,codes" && x.lists.every((l) => JSON.stringify(colVals(b.book.sheets.Lists, l.at).filter((v) => v !== "Dental")) === JSON.stringify(l.std)), x.lists.map((l) => l.id));
  ok("Dental is in the Excel", colVals(b.book.sheets.Lists, "A").join() === "Vision,Medical,Dental", colVals(b.book.sheets.Lists, "A"));
}
ok("no write went to a route the fake OneDrive does not know", !said.some((x) => /no route|do not match|whole columns/.test(x)), said.filter((x) => /no route|do not match|whole columns/.test(x)).slice(0, 3));
if (process.env.DUMP) fs.writeFileSync(process.env.DUMP, JSON.stringify(booksOf(/./).map((x) => ({ name: x.name, sheets: Object.fromEntries(Object.entries(x.book.sheets).map(([k, s]) => [k, { rows: s.rows, hidden: [...s.hidden] }])) }))));
const bad = results.filter((r) => !r.pass);
console.log(`\n${results.length - bad.length} of ${results.length} passed`); for (const b of bad) console.log("FAILED: " + b.section + " / " + b.name);
process.exit(bad.length ? 1 : 0);
