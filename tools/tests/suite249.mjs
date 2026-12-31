/* Suite 249 (owner, 29 Dec 2026; server 2.268.0 / page 2.313.0): each client's own report columns. A lead takes a column off a scope's
   Excel report or adds one; this month's file changes at once, every new file follows, past months stay. Every scope: AR, Payment
   posting, Submission (REC's two sheets too), Rejections, Eligibility Verification. Made-up people and patients only. DUMP=file keeps
   the Excel files as they came out (for the pictures). */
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

S("1. What each lead sees, for every scope");
{
  const g = await A("columns.get", { client_id: cl.id });
  ok("a file for every scope of work, in order", JSON.stringify(g.files.map((f) => f.file)) === JSON.stringify(["ar", "posting", "posting_prod", "submission", "submission_prod", "rejection", "ev"]), g.files.map((f) => f.file));
  ok("every file says its columns, all on, nothing added", g.files.every((f) => f.columns.length > 10 && !f.hide.length && !f.add.length));
  ok("no column is locked (2.286.0); it says what Brahmastra uses one for", g.files.every((f) => f.columns.every((c) => !c.lock) && f.columns.some((c) => c.use) && f.columns.some((c) => !c.use)));
  ok("the AR file's two Bucket and two Status columns are two each", ["Bucket", "Bucket#2", "Status", "Status#2"].every((k) => g.files[0].columns.some((c) => c.k === k)));
  const std = await U.T1.as("columns.get", {}); ok("Add client: the standard columns, before there is a client", std.files.length === 7 && std.files.every((f) => f.can_edit) && !std.client);
  const may = async (u) => (await U[u].as("columns.get", { client_id: cl.id })).files.filter((f) => f.can_edit).map((f) => f.file).join();
  ok("the AR team lead changes every file", (await may("T1")).split(",").length === 7, await may("T1"));
  ok("the posting lead: the two posting files", await may("P1") === "posting,posting_prod", await may("P1"));
  ok("the submission lead: Submission and Rejections", await may("Q1") === "submission,submission_prod,rejection", await may("Q1"));
  ok("the EV lead: the appointment sheet", await may("E1") === "ev", await may("E1"));
  for (const u of ["B1", "P2", "U1"]) { const r = await T(() => U[u].as("columns.get", { client_id: cl.id })); ok(U[u].name + " changes none", !r.ok || r.r === undefined || !(r.r.files || []).some((f) => f.can_edit), r); const s = await T(() => U[u].as("columns.save", { client_id: cl.id, file: "ar", hide: ["CPT"], add: [], seen: 0 })); ok(U[u].name + " is refused a save", !s.ok); }
  ok("the posting lead cannot change the AR file", !(await T(() => U.P1.as("columns.save", { client_id: cl.id, file: "ar", hide: ["CPT"], add: [], seen: 0 }))).ok);
}

S("2. What cannot be saved");
{
  const bad = async (name, file, hide, add, re) => { const r = await T(() => A("columns.save", { client_id: cl.id, file, hide, add, seen: 0 })); ok(name, !r.ok && re.test(r.e), r); };
  await bad("every column taken off", "posting", (await get("posting")).columns.map((c) => c.k), [], /at least one/); await bad("a column that is not there", "ar", ["Nope"], [], /not a column/);
  await bad("a name the file has", "ar", [], [{ h: "patient name", k: "text" }], /already a column/); await bad("the same name twice", "ar", [], [{ h: "Tier", k: "text" }, { h: "tier ", k: "text" }], /already a column/);
  await bad("no name", "ar", [], [{ h: " ", k: "text" }], /a name/); await bad("a name that is an object word", "ar", [], [{ h: "toString", k: "text" }], /a name/);
  await bad("a list of one", "ar", [], [{ h: "Tier", k: "list", o: ["A"] }], /two choices/); await bad("a name Brahmastra reads as the verifier", "ev", [], [{ h: "Verified by", k: "text" }], /another name/);
  await bad("too long", "ar", [], [{ h: "x".repeat(41), k: "text" }], /too long/); await bad("too many", "ar", [], Array.from({ length: 16 }, (_, i) => ({ h: "Col " + String.fromCharCode(97 + i), k: "text" })), /at most 15/);
  ok("nothing was kept", !(await rows("SELECT * FROM client_columns")).length);
}

const ADD = [{ h: "Referring doctor", k: "text" }, { h: "Priority level", k: "list", o: ["High", "Low"] }, { h: "Expected amount", k: "money" }, { h: "Promise date", k: "date" }];
S("3. AR: the Production file and the biller's boxes");
let arClaim;
{
  await save("ar", ["CPT", "Bucket#2", "Start Time", "End Time"], ADD, U.T1.as);
  const s = SH(/^AR Production/); const h = seen(s);
  ok("this month's file changed at once: the four are gone from sight", !h.includes("CPT") && !h.includes("Start Time") && !h.includes("End Time") && h.filter((x) => x === "Bucket").length === 1, h);
  ok("the right Bucket is off (the second)", s.hidden.has(colAt(s, "Bucket", 1)) && !s.hidden.has(colAt(s, "Bucket", 0)));
  ok("the new ones come after the last column", JSON.stringify(h.slice(-4)) === JSON.stringify(ADD.map((a) => a.h)), h.slice(-5));
  ok("the lead's own page says it is in", (await get("ar")).waiting === false && (await get("ar")).by === "Tina Lead");
  const pool = (await A("claims.list", { client_id: cl.id, state: "open", page_size: 300 })).rows.filter((c) => !c.assigned_to && c.claim_no && c.payer); arClaim = pool[0];
  await DB.prepare("UPDATE claims SET raw_json = json_set(COALESCE(NULLIF(raw_json,''),'{}'), '$.\"Referring Doctor\"', 'Dr. Sample') WHERE id = ?").bind(arClaim.id).run();
  await A("alloc.apply", { client_id: cl.id, assignments: pool.slice(0, 4).map((c) => ({ id: c.id, user_id: U.B1.id })) });
  ok("the biller's form asks for the four", (await U.B1.as("columns.added", { client_id: cl.id, file: "ar" })).add.length === 4);
  const work = async (c, x, action = "Follow up after 15 days", more = {}) => { await U.B1.as("queue.open", { id: c.id }); return U.B1.as("queue.complete", { id: c.id, saag: { status: "Claim In Process", sub_status: "Need to allow some time", action, bucket: "Payer", effective: "Follow up", ...more }, note: { source: "Portal", findings: "Claim is in process with the payer", x } }); };
  const RESUB = { bucket: "Purview", effective: "Pending-Submission" };
  ok("a wrong choice is refused", !(await T(() => work(arClaim, { "Priority level": "Middle" }, "Need to Resubmit", RESUB))).ok); ok("a wrong amount is refused", !(await T(() => work(arClaim, { "Expected amount": "ten" }, "Need to Resubmit", RESUB))).ok);
  await work(arClaim, { "Priority level": "High", "Expected amount": "1,250.50", "Promise date": "2027-01-20" }, "Need to Resubmit", RESUB); await settle();
  const r = s.rows[1]; ok("the row: what the biller typed", cellOf(s, r, "Priority level") === "High" && cellOf(s, r, "Expected amount") === 1250.5 && cellOf(s, r, "Promise date") === 46407, r.slice(-5));
  ok("left empty: the client's own inventory column of that name", cellOf(s, r, "Referring doctor") === "Dr. Sample");
  ok("the standard cells are where they were", cellOf(s, r, "Patient Name") === arClaim.patient && r[0] === 1);
  const f = await A("files.rows", { client_id: cl.id, scope: "ar" }), i = f.header.indexOf("Priority level"), row = f.rows.find((x) => x.includes("High"));
  ok("the Files page's download has the same columns", !f.header.includes("CPT") && i > 0 && f.header.filter((x) => x === "Bucket").length === 1 && row && row[i] === "High" && row.length === f.header.length && f.fmt.length === f.header.length, f.header);
  const n = await rows("SELECT id, fields_json FROM notes WHERE claim_id = ? AND kind = 'work' ORDER BY created_at DESC LIMIT 1", arClaim.id);
  await U.B1.as("notes.update", { id: n[0].id, saag: { status: "Claim In Process", sub_status: "Need to allow some time", action: "Need to Resubmit", ...RESUB }, note: { source: "Portal", findings: "Claim is in process with the payer, checked" } });
  ok("an edited note keeps them", /1250.50/.test((await rows("SELECT fields_json FROM notes WHERE id = ?", n[0].id))[0].fields_json));
}

S("4. Submission: the ledger, the Production file, and the desk's boxes");
let LG;
{
  const early = await T(() => A("ledger.create", { client_id: cl.id, kind: "submission" })); ok("the first ledger waits for its columns (2.286.0)", !early.ok && /waits for its columns/.test(early.e), early);
  await A("columns.save", { client_id: cl.id, file: "submission", hide: [], add: [], seen: 0, keep: true }); await settle();
  LG = (await A("ledger.create", { client_id: cl.id, kind: "submission" })).ledger || (await rows("SELECT * FROM ledgers WHERE kind = 'submission' AND client_id = ?", cl.id))[0];
  LG = (await rows("SELECT * FROM ledgers WHERE kind = 'submission' AND client_id = ? AND month = '2027-01'", cl.id))[0];
  const s = SH(/^Submission Ledger/, "Ledger"), H = headRow(s);
  const put = (o) => { const r = []; for (const [h, v] of Object.entries(o)) r[colAt(s, h)] = v; s.rows.push(Array.from(r, (v) => (v == null ? "" : v))); return s.rows.length - 1; };
  const loc = (await rows("SELECT name FROM locations WHERE client_id = ? AND active = 1 LIMIT 1", cl.id))[0].name;
  const i1 = put({ "Claim # / Invoice": "SAMPLE-1", "Patient name": "Testpatient One", DOS: 46380, Location: loc, Payer: "VSP", Billed: 120, "Submitted by (Emp ID)": "U1", Comment: "New claim to work" });
  const sync = async () => { NOW += 130000; return (await A("ledger.sync", { id: LG.id })).results[0]; }; const s1 = await sync(); ok("the ledger syncs", s1.ok !== false, s1);
  await save("submission", ["Payer ID", "CPT", "Clearinghouse batch #"], [{ h: "Batch owner", k: "text" }, { h: "Due by", k: "date" }], U.Q1.as);
  const h = seen(s); ok("the submission lead's change is in the ledger at once", !h.includes("Payer ID") && !h.includes("CPT") && !h.includes("Clearinghouse batch #") && h.slice(-2).join() === "Batch owner,Due by", h);
  ok("people can type in the new columns, the sheet is protected again", s.unlocked.has(colAt(s, "Batch owner")) && s.unlocked.has(colAt(s, "Due by")) && s.prot === true);
  s.rows[i1][colAt(s, "Batch owner")] = "Team A"; const before = (await rows("SELECT hash, acted_hash FROM ledger_rows WHERE ledger_id = ? AND claim_no = 'SAMPLE-1'", LG.id))[0];
  const s2 = await sync(); ok("the sync still reads the ledger", s2.ok !== false && s2.rows >= 1, s2);
  let L = await U.Q1.as("ledger.rows", { id: LG.id }), r = L.rows.find((x) => x.claim_no === "SAMPLE-1");
  ok("what is typed there shows in Brahmastra", JSON.stringify(r.own) === JSON.stringify([["Batch owner", "Team A"]]) && L.can_cols === true && L.own_cols.length === 2, r.own);
  ok("it is not a new version of the row", (await rows("SELECT hash FROM ledger_rows WHERE ledger_id = ? AND claim_no = 'SAMPLE-1'", LG.id))[0].hash === before.hash);
  const w = await T(() => U.U1.as("ledger.work", { id: LG.id, rids: [r.rid], step: "submitted", mode: "Portal", sub_date: "2027-01-04", comment: "Sent on the payer portal today", x: { "Batch owner": "Team B", "Due by": "2027-01-15" } })); await settle(); ok("the submitter's boxes save", w.ok, w);
  ok("into the sheet, under their own headers", s.rows[i1][colAt(s, "Batch owner")] === "Team B" && s.rows[i1][colAt(s, "Due by")] === 46402 && s.rows[i1][colAt(s, "Comment")] === "Sent on the payer portal today" && s.rows[i1][colAt(s, "Row ID")], s.rows[i1]);
  L = await U.Q1.as("ledger.rows", { id: LG.id }); r = L.rows.find((x) => x.claim_no === "SAMPLE-1"); ok("shown as a date", r.own.some(([k, v]) => k === "Due by" && v === "01/15/2027"), r.own);
  ok("a submitter has no Columns button", (await U.U1.as("ledger.rows", { id: LG.id })).can_cols === false);
  // the desk's Completed form
  await save("submission_prod", ["VEC Patient Balance", "VEC Claims Sourse"], [{ h: "Portal used", k: "yesno" }], U.Q1.as);
  const ho = (await rows("SELECT * FROM handoffs WHERE claim_id = ? AND dept = 'submission'", arClaim.id))[0]; ok("the AR claim is with Submission", !!ho);
  await A("handoffs.close", { id: ho.id, outcome: "complete", proof: { date: "2027-01-04", ref: "BATCH-9", x: { "Portal used": "Yes" } }, note: "" }); await settle();
  const d = SH(/^Submission Production/, "Submission"), dh = seen(d); ok("the Submission Production file: two off, one added", !dh.includes("VEC Patient Balance") && !dh.includes("VEC Claims Sourse") && dh[dh.length - 1] === "Portal used", dh);
  ok("the desk's row has it", cellOf(d, d.rows[1], "Portal used") === "Yes" && cellOf(d, d.rows[1], "Patient") === arClaim.patient, d.rows[1]);
}

S("5. Payment posting: AR's lead sets it, the posting lead changes it later");
{
  await A("columns.save", { client_id: cl.id, file: "posting", hide: [], add: [], seen: 0, keep: true }); await settle(); await A("ledger.create", { client_id: cl.id, kind: "posting" }); const s = SH(/^Posting Ledger/, "Ledger");
  await save("posting", ["Allowed", "Write-off"], [{ h: "Lockbox no", k: "text" }], U.T1.as); ok("AR's team lead: two off, one added", !seen(s).includes("Allowed") && !seen(s).includes("Write-off") && seen(s).includes("Lockbox no"));
  const was = (await get("posting", U.P1.as)); ok("the posting lead sees who changed it", was.by === "Tina Lead" && was.can_edit);
  ok("and was told", (await rows("SELECT text FROM user_notices WHERE user_id = ?", U.P1.id)).some((n) => /Tina Lead changed the columns of .* Posting ledger/.test(n.text)));
  s.rows.push([]); s.rows[s.rows.length - 1][colAt(s, "Lockbox no")] = "LB-7";
  await save("posting", ["Write-off", "Co-pay"], [{ h: "Deposit slip", k: "text" }], U.P1.as); const h = seen(s);
  ok("the posting lead's change: Allowed back, Co-pay off", h.includes("Allowed") && !h.includes("Co-pay") && !h.includes("Write-off"), h);
  ok("their column is in, the old added one is out of sight with its data kept", h.includes("Deposit slip") && !h.includes("Lockbox no") && s.rows.some((r) => r[colAt(s, "Lockbox no")] === "LB-7"));
  await save("posting", ["Write-off"], [{ h: "Lockbox no", k: "text" }, { h: "Deposit slip", k: "text" }], U.P1.as); ok("added again: the same column is back, not a second one", s.rows[headRow(s)].filter((x) => x === "Lockbox no").length === 1 && seen(s).includes("Lockbox no"));
  const old = await T(() => U.T1.as("columns.save", { client_id: cl.id, file: "posting", hide: [], add: [], seen: was.seen })); ok("a page opened before is refused, by name", !old.ok && /Pat Postlead/.test(old.e), old);
  await save("posting_prod", ["Co-pay"], [{ h: "Lockbox no", k: "text" }], U.P1.as); const d = SH(/^Payment posting Production/); ok("the posting Production file, made with its own header", d.rows[0][0] === "Client" && !seen(d).includes("Co-pay") && seen(d).slice(-1)[0] === "Lockbox no", seen(d));
  // 2.291.0 (owner, 30 Dec 2026): what is missing on a posting row is typed in Brahmastra and goes into the Excel
  await rows("UPDATE users SET emp_id = 'P1' WHERE id = ? AND emp_id = ''", U.P1.id); const lg = (await A("ledger.list")).ledgers.find((l) => l.client_id === cl.id && l.kind === "posting"), emp = (await rows("SELECT emp_id FROM users WHERE id = ?", U.P1.id))[0].emp_id, day = (iso) => Math.round(Date.parse(iso) / 86400000) + 25569,
  pc = (await rows("SELECT * FROM claims WHERE client_id = ? AND state = 'open' AND claim_no <> '' ORDER BY id DESC LIMIT 1", cl.id))[0], amt = Number(pc.billed != null ? pc.billed : pc.balance);
  const pr = []; for (const [k, v] of Object.entries({ "Claim # / Invoice": pc.claim_no, "Patient name": "Testpatient Post", DOS: day("2026-12-01"), Payer: "VSP", Billed: amt, Paid: amt, "Payment type": "Check", "Posted date": day("2026-12-28"), "Next step": "Posted - closed", "Posted by (Emp ID)": emp, "Date worked": day("2026-12-28") })) pr[colAt(s, k)] = v; s.rows.push(pr); await A("ledger.sync", { id: lg.id }); await settle();
  const lr = async () => (await rows("SELECT * FROM ledger_rows WHERE ledger_id = ? AND data_json LIKE '%Testpatient Post%'", lg.id))[0], r0 = await lr();
  if (r0.status === "problem") { const q = await U.P1.as("ledger.details", { id: lg.id, rid: r0.rid }); ok("posting: the missing ones are marked", q.cols.find((c) => c.h === "Check / EFT #").bad.length === 1 && q.cols.find((c) => c.h === "Check / EFT date").bad.length === 1 && !q.cols.some((c) => c.h === "Balance left" || c.h === "Write-off"), q);
    await U.P1.as("ledger.saveDetails", { id: lg.id, rid: r0.rid, fix: { "Check / EFT #": "00451", "Check / EFT date": "2026-12-27" } }); await settle(); await A("ledger.sync", { id: lg.id }); await settle(); const r1 = await lr(), sr = s.rows.find((x) => x[colAt(s, "Patient name")] === "Testpatient Post");
    ok("posting: they are in the Excel and the row is clean", sr[colAt(s, "Check / EFT #")] === "00451" && sr[colAt(s, "Check / EFT date")] === day("2026-12-27") && !/missing/.test(r1.problem) && !r1.work_json, [sr, r1]); } else ok("posting: the row needs fixing first", false, r0);
}

S("6. Rejections");
{ await save("rejection", ["Balance"], [{ h: "Rejection source", k: "text" }], U.Q1.as); const d = SH(/^Rejections Production/); ok("Balance off, one added", !seen(d).includes("Balance") && seen(d).slice(-1)[0] === "Rejection source" && seen(d).includes("Claim #"), seen(d)); }

S("7. A file open in the Excel app");
{
  const f = booksOf(/^Posting Ledger/)[0], s = f.book.sheets.Ledger; OD.busy = f.id;
  await save("posting", ["Write-off", "Deductible"], [{ h: "Lockbox no", k: "text" }], U.P1.as);
  let g = await get("posting"); ok("saved, and said to be waiting", g.waiting && !!g.error && g.hide.includes("Deductible") && seen(s).includes("Deductible"), g.error);
  OD.busy = ""; NOW += 6 * 60000; await minute(); g = await get("posting"); ok("closed: the every-minute run puts it in", !g.waiting && !g.error && !seen(s).includes("Deductible") && !seen(s).includes("Deposit slip"), [g.waiting, g.error, g.done_at, NOW, seen(s)]);
  ok("the sheet is protected again", s.prot === true);
}

S("8. Eligibility Verification: the blank sheet and every day still to come");
{
  const nm = "Blue Lake Dental", r = await A("clients.save", { name: nm, locations: ["Main"], profile: { scope: ["ev"], targets: { ev: 25 }, tat: {}, resp: { ev: { lead: U.E1.id } } }, ev_make: { days: "1111100", per_location: false } }), id = r.client.id;
  await A("columns.save", { client_id: id, file: "ev", hide: ["Urgent", "Secondary Insurance"], add: [{ h: "Call reference", k: "text" }], seen: 0, created: true });
  for (let i = 0; i < 12; i++) await minute();
  const g = await get("ev", A, id); ok("all done", !g.waiting && !g.error, g);
  const all = booksOf(/^(Blank appointment sheet - )?Blue Lake Dental/), days = all.filter((x) => /Appointment \d/.test(x.name)), right = (x) => { const h = seen(Object.values(x.book.sheets)[0]); return !h.includes("Urgent") && !h.includes("Secondary Insurance") && h.includes("Call reference") && h.includes("DOW"); };
  ok("the blank sheet", right(all.find((x) => /^Blank/.test(x.name)))); ok("every sheet from today on (" + days.length + ")", days.length > 30 && days.every(right), days.filter((x) => !right(x)).map((x) => x.name));
  await DB.prepare("DELETE FROM client_column_files WHERE client_id = ?").bind(id).run(); const h0 = JSON.stringify(seen(Object.values(days[0].book.sheets)[0]));
  await DB.prepare("UPDATE client_columns SET todo = 1, next_at = 0 WHERE client_id = ?").bind(id).run(); for (let i = 0; i < 12; i++) await minute(); ok("run twice: the same, no second column", JSON.stringify(seen(Object.values(days[0].book.sheets)[0])) === h0);
  ok("its EV lead may change it", (await get("ev", U.E1.as, id)).can_edit === true);
  await U.E1.as("columns.save", { client_id: id, file: "ev", hide: ["Secondary Insurance"], add: [{ h: "Call reference", k: "text" }], seen: 1 }); await settle(); for (let i = 0; i < 12; i++) await minute(); ok("Urgent put back by the EV lead", days.every((x) => seen(Object.values(x.book.sheets)[0]).includes("Urgent")));
  await DB.prepare("UPDATE apt_plans SET label = 'Own' WHERE client_id = ?").bind(id).run(); const o = await get("ev", A, id); ok("a team with its own sheets is told to change its blank sheet", !!o.own && !o.can_edit && !(await T(() => A("columns.save", { client_id: id, file: "ev", hide: [], add: [], seen: 2 }))).ok);
}

S("9. REC: one Submission ledger with two sheets");
{
  const r = await A("clients.save", { name: "REC Sample", code: "REC", locations: ["Main"], profile: { scope: ["submission"], targets: {}, tat: { submission: 24, subcheck: 48 }, resp: { submission: { lead: U.Q1.id }, subcheck: { mode: "biller" } } } }), id = r.client.id;
  await A("ledger.create", { client_id: id, kind: "submission" }).catch(() => {});
  await A("columns.save", { client_id: id, file: "submission", hide: ["Payer ID", "Auth#"], add: [{ h: "Fax batch", k: "text" }], seen: 0, created: true }); await minute();
  const b = booksOf(/^Submission Ledger.*REC/)[0].book.sheets; for (const n of ["Fresh Claim Submission", "AR Submission"]) { const h = seen(b[n]); ok(n + ": both off, one added", !h.includes("Payer ID") && !h.includes("Auth#") && h.includes("Fax batch") && h.includes("Status"), h); }
  const lg = (await rows("SELECT * FROM ledgers WHERE client_id = ?", id))[0]; NOW += 130000; const s = (await A("ledger.sync", { id: lg.id })).results[0]; ok("the sync still reads both", s.ok !== false, s);
}

S("10. Next month's files follow by themselves; last month stays");
{
  const jan = JSON.stringify(seen(SH(/^AR Production - Sunrise.*Jan /))); NOW = atIST("2027-02-01", "08:00");
  const hour = async () => { const ps = []; await rig.worker.default.scheduled({ cron: "17 * * * *" }, { ...rig.backend.env, ...rig.liveEnv, DEMO: false, DB }, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); };
  await hour(); for (let i = 0; i < 6; i++) await minute(); await hour(); for (let i = 0; i < 6; i++) await minute();
  const f = SH(/^AR Production - Sunrise.*Feb /); ok("February's AR file has the client's columns", seen(f).slice(-4).join() === ADD.map((a) => a.h).join() && !seen(f).includes("CPT"), seen(f));
  const l = booksOf(/^Posting Ledger - Sunrise.*Feb/)[0]; ok("February's Posting ledger too", !!l && !seen(l.book.sheets.Ledger).includes("Write-off") && seen(l.book.sheets.Ledger).includes("Lockbox no"), l && seen(l.book.sheets.Ledger));
  U.T1.as = as((await login(U.T1.email, "pw-" + U.T1.email)).token); A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
  await save("ar", [], [], U.T1.as); ok("standard again: February is, January stays as it was", seen(SH(/^AR Production - Sunrise.*Feb /)).includes("CPT") && !seen(SH(/^AR Production - Sunrise.*Feb /)).includes("Promise date") && JSON.stringify(seen(SH(/^AR Production - Sunrise.*Jan /))) === jan);
}

S("11. Other clients, the log, and a deleted client");
{
  const o = (await A("clients.list")).clients.find((c) => c.id !== cl.id && (c.scope_of_work || []).includes("ar")); if (o) ok("another client is untouched", !(await get("ar", A, o.id)).add.length);
  ok("the change log says what changed", (await rows("SELECT detail FROM audit_log WHERE action = 'columns.save'")).some((x) => /AR Production file: Taken off: CPT, Bucket, Start Time, End Time; Added: Referring doctor \(Text\)/.test(x.detail)));
  const id = (await rows("SELECT id FROM clients WHERE name = 'REC Sample'"))[0].id; await A("clients.delete", { id, confirm: "REC Sample" }); ok("a deleted client leaves nothing", !(await rows("SELECT * FROM client_columns WHERE client_id = ?", id)).length && !(await rows("SELECT * FROM client_column_files WHERE client_id = ?", id)).length);
  ok("no write went to a route the fake OneDrive does not know", !said.some((x) => /no route|do not match|whole columns/.test(x)), said.filter((x) => /no route|do not match|whole columns/.test(x)).slice(0, 3));
}
if (process.env.DUMP) fs.writeFileSync(process.env.DUMP, JSON.stringify(booksOf(/./).map((x) => ({ name: x.name, sheets: Object.fromEntries(Object.entries(x.book.sheets).map(([k, s]) => [k, { rows: s.rows, hidden: [...s.hidden] }])) }))));
const bad = results.filter((r) => !r.pass);
console.log(`\n${results.length - bad.length} of ${results.length} passed`); for (const b of bad) console.log("FAILED: " + b.section + " / " + b.name);
process.exit(bad.length ? 1 : 0);
