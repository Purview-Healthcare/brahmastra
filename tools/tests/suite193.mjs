/* Suite 193 (owner, 21 Dec 2026, 2.199.0): the client card's Files table. "Current path, then Sync now, next Edit ... give it for
   everyone"; by team: AR inventory, production, QA; EV production, QA; Submission ledger, QA, Rejection ledger; Posting ledger, QA
   (+ EOB folder). Edit: type or paste a path or link, or pick from OneDrive. Made-up people and clients (a fake Graph). */
import fs from "fs"; import path from "path"; import { createRequire } from "module";
import { makeRig, REPO } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const require = createRequire(import.meta.url); const XLSX = require("xlsx");
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 900))); };
const IST = 330 * 60000, atIST = (iso, hm) => Date.parse(iso + "T" + hm + ":00Z") - IST;
let NOW = atIST("2026-12-09", "10:00");
const realNow = Date.now; Date.now = () => ++NOW;
const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
const LAYOUT = JSON.parse(W.match(/const LEDGER_LAYOUT = (\{.*?\});\n/)[1]);
const TPL = { posting: W.match(/posting: "([A-Za-z0-9+/=]+)"/)[1], submission: W.match(/submission: "([A-Za-z0-9+/=]+)" \}/)[1] };

// ---- a fake OneDrive: folders, files, and the ledger workbooks (Ledger and Lists sheets by name) ----
const OD = { items: new Map(), seq: 0, books: new Map(), calls: [] };
const mk = (name, parent, kind) => { const id = "it" + (++OD.seq); const it = { id, name, parent, kind, webUrl: "https://od.example/" + id }; OD.items.set(id, it);
  if (kind === "file") { const k = /^Posting Ledger/.test(name) ? "posting" : /^Submission Ledger/.test(name) ? "submission" : "";
    OD.books.set(id, k ? { kind: k, protected: true, sheets: { Ledger: [["group"], LAYOUT[k].map((c) => c.h + (c.need ? " *" : ""))], Lists: [] } } : { sheets: { Sheet1: [] } }); }
  return it; };
const child = (parent, name) => [...OD.items.values()].find((x) => x.parent === parent && x.name.toLowerCase() === name.toLowerCase());
const pathOf = (id) => { const names = []; let p = id; while (p && p !== "root") { const x = OD.items.get(p); if (!x) break; names.unshift(x.name); p = x.parent; } return names; };
const out = (it) => ({ id: it.id, name: it.name, webUrl: it.webUrl, parentReference: { driveId: "d1", ...(it.parent ? { id: it.parent, path: "/drive/root:" + (it.parent === "root" ? "" : "/" + pathOf(it.parent).join("/")) } : {}) }, ...(it.kind === "folder" ? { folder: {} } : { file: {} }) });
OD.items.set("root", { id: "root", name: "root", parent: null, kind: "folder", webUrl: "https://od.example/root" });
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const colNum = (s) => [...s].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0), colL = (n) => { let s = ""; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const graph = async (url, init) => {
  const m = (init && init.method) || "GET"; const u = new URL(url); const pth = decodeURIComponent(u.pathname.replace(/^\/v1\.0/, ""));
  OD.calls.push(m + " " + pth);
  let r;
  if (m === "POST" && (r = pth.match(/^\/users\/[^/]+\/drive\/root\/children$/))) { const b = JSON.parse(init.body); if (child("root", b.name)) return J({}, 409); return J(out(mk(b.name, "root", "folder")), 201); }
  if (m === "GET" && (r = pth.match(/^\/users\/[^/]+\/drive\/root:\/(.+)$/))) { const it = child("root", r[1]); return it ? J(out(it)) : J({}, 404); }
  if (m === "POST" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/children$/))) { const b = JSON.parse(init.body); if (child(r[1], b.name)) return J({}, 409); return J(out(mk(b.name, r[1], "folder")), 201); }
  if (m === "POST" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/createLink$/))) return J({ link: { webUrl: "https://purview.sharepoint.example/share/" + r[1] } });
  if (m === "PUT" && (r = pth.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+):\/content$/))) { if (child(r[1], r[2])) return J({}, 409); const it = mk(r[2], r[1], "file"); OD.books.get(it.id).bytes = init.body; return J(out(it), 201); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+?):?$/))) { const it = child(r[1], r[2].replace(/:$/, "")); return it ? J(out(it)) : J({}, 404); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)$/))) { const it = OD.items.get(r[1]); return it ? J(out(it)) : J({}, 404); }
  const sheetOf = (id, nm) => { const b = OD.books.get(id); if (!b) return null; if (!b.sheets[nm]) b.sheets[nm] = []; return b.sheets[nm]; };
  if ((r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/protection\/(protect|unprotect)$/))) { OD.books.get(r[1]).protected = r[3] === "protect"; return J({}, 204); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/usedRange/))) {
    const bk = OD.books.get(r[1]); if (!bk || !bk.sheets[r[2]]) return J({ error: { code: "ItemNotFound" } }, 404);
    const rows = sheetOf(r[1], r[2]); let n = rows.length; while (n > 0 && !(rows[n - 1] || []).some((v) => v !== "" && v != null)) n--;
    const w = Math.max(1, ...rows.slice(0, n).map((x) => (x || []).length));
    return J({ rowCount: Math.max(1, n), address: r[2] + "!A1:" + colL(w) + Math.max(1, n), values: n ? rows.slice(0, n).map((x) => Array.from({ length: w }, (_, i) => (x && x[i] != null ? x[i] : ""))) : [[""]] }); }
  if (m === "PATCH" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/range\(address='([A-Z]+):([A-Z]+)'\)\/format\/protection$/))) {
    const b = OD.books.get(r[1]); if (b.protected) return J({ error: { message: "The sheet is protected" } }, 400); (b.locked = b.locked || new Set()).add(r[3]); return J({}); }
  if (m === "PATCH" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/range\(address='([A-Z]+)(\d+):[A-Z]+\d+'\)$/))) {
    const b = OD.books.get(r[1]); const rows = sheetOf(r[1], r[2]), at = Number(r[4]) - 1, c0 = colNum(r[3]) - 1, body = JSON.parse(init.body);
    if (r[2] === "Ledger" && b.protected) { const w = (body.values || body.formulas)[0].length; if (LAYOUT[b.kind].some((c, i) => i >= c0 && i < c0 + w && (c.g === "back" || c.g === "sup" || c.kind === "formula"))) return J({ error: { message: "The cell you are trying to change is protected" } }, 400); }
    (body.values || body.formulas).forEach((row, i) => { const cur = rows[at + i] || []; row.forEach((v, k) => { cur[c0 + k] = v; }); rows[at + i] = cur; }); return J({}); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/children$/))) return J({ value: [...OD.items.values()].filter((x) => x.parent === r[1]).map((x) => ({ ...out(x), size: 100, lastModifiedDateTime: new Date(Date.now()).toISOString() })) });
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets$/))) { const b = OD.books.get(r[1]); return b ? J({ value: Object.keys(b.sheets).map((name) => ({ name })) }) : J({}, 404); }
  if (m === "PATCH" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)$/))) { const it = OD.items.get(r[1]); if (!it) return J({}, 404); Object.assign(it, JSON.parse(init.body)); return J(out(it)); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/root:\/(.+?):?$/))) { let at = "root"; for (const nm of r[1].split("/")) { const x = child(at, nm); if (!x) return J({}, 404); at = x.id; } return J(out(OD.items.get(at))); }
  if (m === "GET" && (r = pth.match(/^\/shares\/([^/]+)\/driveItem$/))) { const it = [...OD.items.values()].find((x) => "u!" + Buffer.from(x.webUrl).toString("base64").replace(/=+$/, "").replace(/\//g, "_").replace(/\+/g, "-") === r[1]); return it ? J(out(it)) : J({}, 404); }
  return J({ error: "fake graph: no route " + m + " " + pth }, 404);
};
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const feed = [P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: "Sunrise Eye Care", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "P1", name: "Paul Poster", department: "Posting", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "paul@purview-healthcare.com" }),
  P({ emp_id: "S1", name: "Sara Supervisor", position: "Team Lead", department: "Posting", project: "Sunrise Eye Care", email: "sara@purview-healthcare.com" }),
  P({ emp_id: "B1", name: "Bea Biller", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "bea@purview-healthcare.com" }),
  P({ emp_id: "U1", name: "Uma Submitter", department: "Submission", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "uma@purview-healthcare.com" })];
const fetchMock = async (url, init) => {
  if (url.includes("login.microsoftonline.com")) return J({ access_token: "t" });
  if (url.includes("graph.microsoft.com")) return graph(url, init);
  if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed });
  return J({ ok: false }, 404);
};
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|OneDrive|5 PM|Ledger)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { MS_TENANT_ID: "t", MS_CLIENT_ID: "c", MS_CLIENT_SECRET: "s", SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, tryOp, sha, app } = rig; const T = (fn) => tryOp(fn);
const DB = rig.backend.env.DB;
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
const claim = async (id) => (await rows("SELECT * FROM claims WHERE id = ?", id))[0];
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users, U = {};
for (const e of feed) { const u = users.find((x) => x.name === e.name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); U[e.emp_id] = { ...u, as: as((await login(u.email, "pw-" + u.email)).token) }; }
const cl = (await A("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
await DB.prepare("UPDATE clients SET posting_mode = 'person', posting_lead = ?, posting_backup = ?, submission_mode = 'person', submission_lead = ? WHERE id = ?").bind(U.P1.id, U.S1.id, U.U1.id, cl.id).run();
const pool = (await rows("SELECT * FROM claims WHERE client_id = ? AND state IN ('open','assigned') AND claim_no <> '' AND balance > 50 ORDER BY claim_no LIMIT 12", cl.id));
const amt = (c) => (c.billed != null ? c.billed : c.balance);
const serial = (iso) => Math.round(Date.parse(iso + "T00:00:00Z") / 86400000) + 25569;
const bookOf = (kind) => [...OD.books.values()].find((b) => b.kind === kind && b.sheets);
const put = (kind, rowNo, o) => { const b = bookOf(kind); const L = LAYOUT[kind]; const arr = b.sheets.Ledger[rowNo - 1] || []; for (const [h, v] of Object.entries(o)) { const c = L.find((x) => x.h === h); if (!c) throw new Error("no column " + h); arr[c.col - 1] = v; } b.sheets.Ledger[rowNo - 1] = arr; };
const cell = (kind, rowNo, h) => { const b = bookOf(kind); const c = LAYOUT[kind].find((x) => x.h === h); return ((b.sheets.Ledger[rowNo - 1] || [])[c.col - 1]); };
const later = (s = 130) => { NOW += s * 1000; };
const minute = async () => { const waits = []; await rig.worker.default.scheduled({ cron: "* * * * *" }, rig.backend.env, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits); };
const notices = async (uid) => rows("SELECT * FROM user_notices WHERE user_id = ? AND kind = 'ledger' ORDER BY at", uid);

await A("ledger.create", { client_id: cl.id });

const LP = (await A("ledger.list", { client_id: cl.id })).ledgers.find((l) => l.kind === "posting");
const od = async () => JSON.parse((await rows("SELECT od_prod_json FROM clients WHERE id = ?", cl.id))[0].od_prod_json);
const crow = async () => (await rows("SELECT * FROM clients WHERE id = ?", cl.id))[0];
const C0 = await crow(), odn = C0.od_name || cl.name;

S("Folders: QA Submission is made for every client");
{
  const o = await od();
  ok("QA › QA Submission folder made (qa_submission)", o.qa_submission && o.qa_submission.id && / › QA › QA Submission$/.test(o.qa_submission.path), o.qa_submission);
  ok("the hourly folder job also looks for clients without it", /od_prod_json NOT LIKE '%qa_submission%'/.test(W));
}

S("Pick from OneDrive: files.browse");
{
  const b = await A("files.browse", { client_id: cl.id });
  ok("starts at the client's folder, with its path", b.at.id === C0.od_folder_id && b.at.path === "Brahmastra Clients › " + odn, b.at);
  ok("lists the folders inside (Inventory, Production, QA), folders first", ["Inventory", "Production", "QA"].every((n) => b.kids.some((k) => k.folder && k.name === n)), b.kids);
  ok("can go up (to Brahmastra Clients)", !!b.up && (await A("files.browse", { client_id: cl.id, item_id: b.up })).at.path === "Brahmastra Clients");
  const prod = b.kids.find((k) => k.name === "Production");
  const pp = await A("files.browse", { client_id: cl.id, item_id: (await A("files.browse", { client_id: cl.id, item_id: prod.id })).kids.find((k) => k.name === "Payment posting").id });
  ok("Excel files show too (the ledger), for picking a ledger's file", pp.kids.some((k) => !k.folder && /^Posting Ledger/.test(k.name)), pp.kids);
}

S("Edit a folder: typed path, pasted link, picked");
{
  const top = OD.items.get(C0.od_folder_id);
  const eob2 = mk("EOBs 2026", top.id, "folder");
  const r = await A("files.set", { client_id: cl.id, key: "eob", value: "Brahmastra Clients › " + odn + " › EOBs 2026" });
  const o = await od();
  ok("typed path: the EOB folder now points there", r.path === "Brahmastra Clients › " + odn + " › EOBs 2026" && o.eob.id === eob2.id && o.eob.hand === 1, { r, eob: o.eob });
  const cg = (await A("clients.list")).clients.find((c) => c.id === cl.id);
  ok("the client card shows the new path", cg.od.scopes.eob.path === r.path, cg.od.scopes.eob);
  const lg = (await A("ledger.rows", { id: LP.id }));
  ok("the Ledger board's EOB folder is the new one", lg.eob_folder && lg.eob_folder.path === r.path, lg.eob_folder);
  const au = await rows("SELECT * FROM audit_log WHERE action = 'files.set' ORDER BY at DESC LIMIT 1");
  ok("kept in the change history (from, to)", au[0] && /EOB folder changed from .* to .*EOBs 2026/.test(au[0].detail || au[0].note || JSON.stringify(au[0])), au[0]);
  const inv2 = mk("Inventory files", top.id, "folder");
  await A("files.set", { client_id: cl.id, key: "inventory", value: inv2.webUrl });
  const c2 = await crow();
  ok("pasted link: AR inventory moves (uploads go there)", c2.od_inventory_id === inv2.id && (await od()).inventory.id === inv2.id, c2.od_inventory_id);
  const qa = OD.items.get((await od()).qa.id), sq = mk("Submission QA sheets", qa.id, "folder");
  await A("files.set", { client_id: cl.id, key: "qa_submission", item_id: sq.id });
  ok("picked: Submission QA points to the picked folder", (await od()).qa_submission.id === sq.id);
  await A("clients.setupFolders", { client_id: cl.id }).catch(() => null);
  const o2 = await od();
  ok("Make folders again keeps the hand-set folders", o2.eob.id === eob2.id && o2.inventory.id === inv2.id && o2.qa_submission.id === sq.id && (await crow()).od_inventory_id === inv2.id, o2);
}

S("Edit refuses what would go wrong");
{
  const e1 = await T(() => A("files.set", { client_id: cl.id, key: "eob", value: "Brahmastra Clients › " + odn + " › Nothing here" }));
  ok("a path that is not there: not found", /did not find/.test(e1.e || ""), e1);
  const ledgerFile = [...OD.items.values()].find((x) => /^Posting Ledger/.test(x.name));
  const e2 = await T(() => A("files.set", { client_id: cl.id, key: "ar", item_id: ledgerFile.id }));
  ok("a file for a folder line: refused", /pick the folder, not a file/.test(e2.e || ""), e2);
  const e3 = await T(() => A("files.set", { client_id: cl.id, key: "ar", item_id: C0.od_folder_id }));
  ok("the client's own top folder: refused", /top folder/.test(e3.e || ""), e3);
  const e4 = await T(() => U.P1.as("files.set", { client_id: cl.id, key: "eob", value: "x y z" }));
  ok("a poster cannot change paths", /team lead/.test(e4.e || ""), e4);
  const e5 = await T(() => A("files.set", { client_id: cl.id, key: "made_up", value: "Brahmastra Clients" }));
  ok("an unknown line: refused", /Which line/.test(e5.e || ""), e5);
}

S("Edit a ledger: point it at another Excel file");
{
  const pf = OD.items.get((await od()).posting.id);
  const other = mk("Posting Ledger - Dec copy.xlsx", pf.id, "file");
  const r = await A("files.set", { client_id: cl.id, key: "ledger:" + LP.id, item_id: other.id });
  const L = (await rows("SELECT * FROM ledgers WHERE id = ?", LP.id))[0];
  ok("the ledger reads the new file (path, link)", L.item_id === other.id && /Posting Ledger - Dec copy\.xlsx$/.test(L.path) && r.path === L.path, { L: [L.item_id, L.path], r });
  const fol = OD.items.get((await od()).posting.id);
  const e1 = await T(() => A("files.set", { client_id: cl.id, key: "ledger:" + LP.id, item_id: fol.id }));
  ok("a folder for a ledger: refused (pick the .xlsx file)", /Excel file/.test(e1.e || ""), e1);
  await DB.prepare("INSERT INTO ledger_rows (ledger_id, rid, row_no, acted_hash) VALUES (?,?,?,?)").bind(LP.id, "r-made-up", 9, "h").run().catch(async () => {
    const cols = (await rows("PRAGMA table_info(ledger_rows)")).filter((c) => c.notnull && c.dflt_value == null && !["ledger_id", "rid"].includes(c.name)).map((c) => c.name);
    await DB.prepare(`INSERT INTO ledger_rows (ledger_id, rid, acted_hash${cols.map((c) => ", " + c).join("")}) VALUES (?,?,?${cols.map(() => ",?").join("")})`).bind(LP.id, "r-made-up", "h", ...cols.map(() => 0)).run(); });
  const back = [...OD.items.values()].find((x) => /^Posting Ledger/.test(x.name) && x.id !== other.id);
  const r2 = await A("files.set", { client_id: cl.id, key: "ledger:" + LP.id, item_id: back.id });
  const old = (await rows("SELECT * FROM ledgers WHERE id = ?", LP.id))[0], now1 = (await rows("SELECT * FROM ledgers WHERE client_id = ? AND kind = 'posting' AND history = 0 AND active = 1", cl.id));
  ok("once Brahmastra acted on rows, the old file is kept as a past ledger and a new ledger reads the picked file", r2.kept_old && old.history === 1 && /\(old file\)$/.test(old.title) && now1.length === 1 && now1[0].item_id === back.id && now1[0].month === LP.month, { r2, old: [old.history, old.title], now1: now1.map((x) => [x.item_id, x.month]) });
  // 2.205.0 (owner, REC: "the Excel sheet which I just loaded ... has all the payment posting details"): the production file is read as it is
  const prodF = mk("Payment posting Production - Sunrise - Dec 2026.xlsx", pf.id, "file");
  const PH = ["Client", "UID", "Date", "Patient", "Invoice", "Insurance", "Location", "CPT", "Billed", "Balance", "Check / EFT #", "Check / EFT date", "Payment type", "Posted date", "Allowed", "Paid", "Adjustment", "EMPID", "Posted by", "Status", "Comment"];
  const prow = (inv, paid, st) => ["Sunrise", "", "12/01/2026", "Test Patient " + inv, inv, "Made-up Payer", "Main", "99213", 120, 0, "CHK" + inv, "12/02/2026", "Check", "12/03/2026", 100, paid, 20, "E900", "", st, "made-up row"];
  OD.books.set(prodF.id, { sheets: { "Payment posting": [PH, prow("INV-5001", 100, "Posted - closed"), prow("INV-5002", 0, "Denial"), prow("INV-5001", 100, "Posted - closed")] } });
  const before = JSON.stringify(OD.books.get(prodF.id));
  const r3 = await A("files.set", { client_id: cl.id, key: "ledger:" + now1[0].id, item_id: prodF.id });
  const L3 = (await rows("SELECT * FROM ledgers WHERE client_id = ? AND kind = 'posting' AND history = 0 AND active = 1", cl.id))[0];
  const lr = await rows("SELECT rid, claim_no, next_step, emp_id FROM ledger_rows WHERE ledger_id = ? ORDER BY row_no", L3.id);
  ok("the production file (no Ledger sheet) is taken as the ledger and its Payment posting tab is read by column names", r3.sync && r3.sync.ok && r3.sync.rows === 3 && r3.sync.read_only === "Payment posting" && L3.item_id === prodF.id
    && lr.length === 3 && lr[0].claim_no === "INV-5001" && lr[1].next_step === "Denial" && lr[0].emp_id === "E900", { sync: r3.sync, lr });
  ok("two same rows get their own ids (#2), and a second sync keeps the same ids", lr[0].rid !== lr[2].rid && /-2$/.test(lr[2].rid), lr.map((x) => x.rid));
  ok("nothing is written in the production file (no purple columns, no Lists tab)", JSON.stringify(OD.books.get(prodF.id)) === before);
  const unthrottle = () => DB.prepare("UPDATE ledgers SET last_sync_at = NULL WHERE id = ?").bind(L3.id).run();
  await unthrottle();
  const s2 = await A("ledger.sync", { id: L3.id }).catch((e) => ({ e: String(e.message || e) }));
  const lr2 = await rows("SELECT rid FROM ledger_rows WHERE ledger_id = ? AND gone = 0 ORDER BY row_no", L3.id);
  ok("sync again: same row ids, nothing gone", s2.results && s2.results[0].ok && !s2.results[0].recent && JSON.stringify(lr2.map((x) => x.rid)) === JSON.stringify(lr.map((x) => x.rid)), { s2, lr2 });
  // 22 Dec 2026 (seen live on REC and NAEC): the production file's own Status words were "not in the list", so every row was a problem
  OD.books.set(prodF.id, { sheets: { "Payment posting": [PH, prow("INV-5101", 100, "Posted"), prow("INV-5102", 0, "Need assistance from AR"), prow("INV-5103", 100, "Something else")] } });
  await unthrottle(); await A("ledger.sync", { id: L3.id });
  const pw = await rows("SELECT claim_no, next_step, status, problem FROM ledger_rows WHERE ledger_id = ? AND gone = 0 ORDER BY row_no", L3.id);
  ok("the production file's words are understood: Posted, Need assistance from AR (the Comment is the reason)", pw.length === 3 && pw[0].next_step === "Posted - closed" && pw[1].next_step === "Need AR assistance"
    && !/not in the list|Pick the Reason/.test(pw[0].problem + pw[1].problem), pw);
  ok("a word nobody knows is still a problem", pw[2].status === "problem" && /"Something else" is not in the list/.test(pw[2].problem), pw[2]);
  // a past-months ledger turned Live, a row of someone who left (Emp ID not in Shastra): the sync failed on the claim's note
  const pc = (await rows("SELECT id, claim_no, billed, balance FROM claims WHERE client_id = ? AND state = 'open' AND claim_no <> '' AND handoff_status = '' AND COALESCE(billed, balance) > 0 LIMIT 1", cl.id))[0], amt = pc.billed != null ? pc.billed : pc.balance;
  const lrow = prow(pc.claim_no, amt, "Posted"); lrow[8] = amt; lrow[14] = amt; lrow[16] = 0; lrow[17] = "GONE1";
  OD.books.set(prodF.id, { sheets: { "Payment posting": [PH, lrow] } });
  await DB.prepare("UPDATE ledgers SET history = 1, mode = 'live', last_sync_at = NULL WHERE id = ?").bind(L3.id).run();
  const s3 = await A("ledger.sync", { id: L3.id }).catch((e) => ({ e: String(e.message || e) }));
  const nt = await rows("SELECT user_id, user_name FROM notes WHERE claim_id = ? ORDER BY created_at DESC LIMIT 1", pc.id), ls = await rows("SELECT status, result, problem FROM ledger_rows WHERE ledger_id = ? AND gone = 0", L3.id);
  ok("Live past ledger, Emp ID not in Shastra: synced, the note is Brahmastra's", s3.results && s3.results[0].ok && nt[0] && nt[0].user_id === "brahmastra" && ls[0].status === "closed", { s3, nt, ls });
  await DB.prepare("UPDATE ledgers SET history = 0, mode = 'would' WHERE id = ?").bind(L3.id).run();
  await unthrottle();
  OD.books.set(prodF.id, { sheets: { "Payment posting": [["Totals"], ["x", "y"]] } });
  const e4 = await A("ledger.sync", { id: L3.id }).catch((e) => ({ e: String(e.message || e) }));
  ok("a tab with no Claim # / Invoice column: says so, with the first row", /no header row with a Claim # or Invoice column/.test(JSON.stringify(e4)), e4);
  OD.books.set(prodF.id, { sheets: { "Payment posting": [PH, prow("INV-5001", 100, "Posted - closed")] } });
}

S("This month's ledger not made yet: Edit > Create new / Select from OneDrive (owner, 21 Dec 2026)");
{
  await DB.prepare("UPDATE ledgers SET month = '2026-01' WHERE client_id = ? AND kind = 'posting' AND history = 0").bind(cl.id).run();
  const pf2 = OD.items.get((await od()).posting.id), own = mk("REC posting my file.xlsx", pf2.id, "file");
  OD.books.set(own.id, { sheets: { "Payment posting": [["Invoice", "Patient", "Paid", "Status"], ["INV-7001", "Test Patient Z", 10, "Posted - closed"]] } });
  const r = await A("files.set", { client_id: cl.id, key: "ledgernew:posting", item_id: own.id });
  const L = (await rows("SELECT * FROM ledgers WHERE client_id = ? AND kind = 'posting' AND month = ?", cl.id, new Date(Date.now() + IST).toISOString().slice(0, 7)))[0];
  ok("Select: this month's Posting ledger is made, reading the picked file", L && L.item_id === own.id && r.sync && r.sync.rows === 1, { r, L });
  await DB.prepare("DELETE FROM ledgers WHERE id = ?").bind(L.id).run();
  const r2 = await A("files.set", { client_id: cl.id, key: "ledgernew:posting", action: "new" });
  const L2 = (await rows("SELECT * FROM ledgers WHERE client_id = ? AND kind = 'posting' AND month = ?", cl.id, new Date(Date.now() + IST).toISOString().slice(0, 7)))[0];
  ok("Create new: this month's Posting ledger is made from the template", L2 && OD.books.get(L2.item_id) && OD.books.get(L2.item_id).sheets.Ledger && r2.path, { r2 });
  const e = await T(() => A("files.set", { client_id: cl.id, key: "ledgernew:nope", action: "new" }));
  ok("an unknown kind: refused", /Which ledger/.test(e.e || ""), e);
}

S("Edit a ledger: Create new ledger (owner, 21 Dec 2026)");
{
  const cur = (await rows("SELECT * FROM ledgers WHERE client_id = ? AND kind = 'posting' AND history = 0 AND active = 1", cl.id))[0];
  const r = await A("files.set", { client_id: cl.id, key: "ledger:" + cur.id, action: "new" });
  const L = (await rows("SELECT * FROM ledgers WHERE client_id = ? AND kind = 'posting' AND history = 0 AND active = 1", cl.id))[0];
  const f = OD.items.get(L.item_id);
  ok("a new ledger file is made next to the old one, named (2) ..., and the month's ledger reads it", r.made && f && / \(\d+\)\.xlsx$/.test(f.name) && /^Posting Ledger/.test(f.name) && OD.books.get(f.id).sheets.Ledger && L.path === r.path, { r, name: f && f.name });
  const e = await T(() => A("files.set", { client_id: cl.id, key: "eob", action: "new" }));
  ok("a folder line is not made new", /Only a ledger or a production file/.test(e.e || ""), e);
}

S("Edit a production file: Create new / Select from OneDrive; files.current");
{
  const r = await A("files.set", { client_id: cl.id, key: "prod:ar", action: "new" });
  const cu = await A("files.current", { client_id: cl.id });
  ok("Create new: a new AR production file (2), and Brahmastra writes there now", r.made && / AR Production - .* \(2\)\.xlsx$/.test(r.path) && cu.prod.ar && cu.prod.ar.path === r.path && cu.prod.ar.hand, { r, cur: cu.prod.ar });
  const rf = OD.items.get((await od()).rejection.id), mine = mk("Rejections Production - my copy.xlsx", rf.id, "file");
  const r2 = await A("files.set", { client_id: cl.id, key: "prod:rejection", item_id: mine.id });
  ok("Select: the Rejection ledger line uses the picked file", /my copy\.xlsx$/.test(r2.path) && (await A("files.current", { client_id: cl.id })).prod.rejection.path === r2.path, r2);
  const e = await T(() => A("files.set", { client_id: cl.id, key: "prod:ar", item_id: rf.id }));
  ok("a folder for a production file: refused", /Excel file/.test(e.e || ""), e);
}

S("EOB, not Denial EOB (owner, 21 Dec 2026)");
{
  const o = await od(), eob = OD.items.get(o.eob.id);
  // a client made before: its folder was called Denial EOBs
  const C1 = await crow(), raw = JSON.parse(C1.od_prod_json); eob.name = "Denial EOBs"; raw.eob = { id: eob.id, link: "https://x.example/e", path: "Brahmastra Clients › " + odn + " › Production › Payment posting › Denial EOBs" };
  await DB.prepare("UPDATE clients SET od_prod_json = ? WHERE id = ?").bind(JSON.stringify(raw), cl.id).run();
  await A("clients.setupFolders", { client_id: cl.id }).catch(() => null);
  const o2 = await od();
  ok("the old Denial EOBs folder is renamed EOB in OneDrive and on the card", eob.name === "EOB" && / › Payment posting › EOB$/.test(o2.eob.path) && o2.eob.id === eob.id, { name: eob.name, path: o2.eob.path });
  const J1 = fs.readFileSync(path.join(REPO, "app", "app.jsx"), "utf8"), W1 = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
  ok("no 'Denial EOB' left on the page or in messages", !/Denial EOB/.test(J1) && W1.includes('const EOB_FOLDER = "EOB"') && !/Denial EOB folder|Denial EOB missing|Denial EOB in OneDrive/.test(W1));
  ok("Edit: Create new / Select from OneDrive; no Change the title", /Create new \{what\}/.test(J1) && /Select \{what\} from OneDrive/.test(J1) && !/"Change the title"/.test(J1));
}

S("Sync now on a production line; QA file goes in a hand-set QA folder");
{
  const r = await A("files.flush", { client_id: cl.id, scope: "rejection" });
  ok("files.flush answers what was written and what waits", typeof r.waiting === "number" && typeof r.written === "number", r);
  const e = await T(() => U.P1.as("files.flush", { client_id: cl.id, scope: "ar" }));
  ok("a poster cannot", e.ok === false && e.status === 403, e);
  const qa = OD.items.get((await od()).qa.id), nq = mk("AR QA 2027", qa.id, "folder");
  await A("files.set", { client_id: cl.id, key: "qa_ar", item_id: nq.id });
  await DB.prepare("DELETE FROM qa_trackers WHERE client_id = ?").bind(cl.id).run();
  const m = await A("qa.make", { client_id: cl.id });
  ok("the new month's AR QA tracker is made in the new folder", m.made && / › QA › AR QA 2027 › QA - /.test(m.path) && [...OD.items.values()].some((x) => x.parent === nq.id && /^QA - /.test(x.name)), m);
}

S("Page: one Files table by team");
{
  const J1 = fs.readFileSync(path.join(REPO, "app", "app.jsx"), "utf8");
  ok("ClientFiles on the client card, old OneDrive box gone", /<ClientFiles c=\{c\}/.test(J1) && !/<b>OneDrive:<\/b>/.test(J1));
  ok("the four teams, in the owner's order", /FILES_GROUPS = \[\["ar", "AR"\], \["ev", "Eligibility Verification \(EV\)"\], \["submission", "Submission"\], \["posting", "Payment posting"\]\]/.test(J1));
  ok("each line the owner named", ["AR inventory", "AR production", "AR QA", "EV production", "EV QA", "Submission ledger", "Submission QA", "Rejection ledger", "Posting ledger", "Posting QA", "EOB folder"].every((w) => J1.includes('what: "' + w + '"') || J1.includes('"' + w + '"')));
  ok("Edit: type or paste, or pick from OneDrive", /Type or paste/.test(J1) && /Pick from OneDrive/.test(J1) && /files\.browse/.test(J1) && /"files\.set"/.test(J1));
  ok("rare ledger steps in the ⋯ menu", /More ledger steps/.test(J1) && /Make this month's ledgers<\/button>/.test(J1) && /Import past ledger<\/button>/.test(J1));
}

console.log(`\n==== ${results.filter((x) => x.pass).length} passed, ${results.filter((x) => !x.pass).length} failed of ${results.length}`);
process.exit(results.every((x) => x.pass) ? 0 : 1);
