/* Suite 192 (owner, 21 Dec 2026, 2.197.0): "EOB of denial need to be uploaded ... give option to add path to upload EOB folder like we
   have for ledger". Every client has a OneDrive folder Production › Payment posting › Denial EOBs (Open in OneDrive / Copy path on the
   client card and the Ledger board). The posting team saves each denial EOB there with the Claim # in the file name; each ledger sync
   reads the folder (and the folders in it). A Denial row with no file waits: the supervisor cannot act on it. The note to AR carries the
   EOB's link. Made-up people, clients and claims only (Testpatient; a fake Microsoft Graph). */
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
const out = (it) => ({ id: it.id, name: it.name, webUrl: it.webUrl, parentReference: { driveId: "d1" }, ...(it.kind === "folder" ? { folder: {} } : { file: {} }) });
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
const [c1, c2, c3, c4, c5] = pool;
const day = serial("2026-12-08");
const base = (c) => ({ "Claim # / Invoice": c.claim_no, "Patient name": c.patient, DOS: c.dos ? serial(c.dos) : "", Location: "Downtown", Payer: c.payer, Billed: amt(c), "Posted by (Emp ID)": "P1", "Date worked": day });
const denial = (c, code) => ({ ...base(c), "Next step": "Denial", Reason: "Claim denied", "Denial code (CARC / RARC)": code, Comment: "Denied, made-up" });
put("posting", 3, denial(c3, "CO-50"));
put("posting", 4, denial(c4, "CO-16"));
put("posting", 5, { ...base(c5), "Next step": "Need AR assistance", Reason: "Underpayment", Comment: "Paid less, made-up" });
await A("ledger.setMode", { id: LP.id, mode: "live", note: "Live for the check, made-up" });
const sync = async () => { later(); await U.P1.as("ledger.sync", { id: LP.id }); };
const res = async (who = U.S1) => who.as("ledger.rows", { id: LP.id });
const rowOf = (r, n) => r.rows.find((x) => x.row_no === n);
const eobF = JSON.parse((await rows("SELECT od_prod_json FROM clients WHERE id = ?", cl.id))[0].od_prod_json).eob;

S("The Denial EOB folder, like the ledger's path");
{
  ok("every client gets Production › Payment posting › Denial EOBs in OneDrive", eobF && eobF.id && / › Production › Payment posting › Denial EOBs$/.test(eobF.path) && /^https:/.test(eobF.link), eobF);
  const r = await res(U.P1);
  ok("the Ledger board has its path and link (poster too)", r.eob_folder && r.eob_folder.path === eobF.path && r.eob_folder.link === eobF.link, r.eob_folder);
  const cg = (await A("clients.list")).clients.find((c) => c.id === cl.id);
  ok("the client card has it (od.scopes.eob)", cg.od && cg.od.scopes && cg.od.scopes.eob && cg.od.scopes.eob.path === eobF.path, cg.od && cg.od.scopes);
}

S("No EOB in the folder: the Denial row waits, the supervisor cannot act");
{
  await sync();
  const r = await res();
  ok("the Denial rows say the EOB is missing (also in the sheet's result column)", /denial EOB missing/.test(rowOf(r, 3).result) && /denial EOB missing/.test(cell("posting", 3, "Brahmastra result")) && rowOf(r, 3).eob_need === true && !rowOf(r, 3).eobs.length, [rowOf(r, 3).result, cell("posting", 3, "Brahmastra result")]);
  ok("a row that is not a Denial needs none", rowOf(r, 5).eob_need === false && !/EOB/.test(rowOf(r, 5).result), rowOf(r, 5).result);
  const d = await U.S1.as("ledger.decide", { id: LP.id, rows: [{ rid: cell("posting", 3, "Row ID"), decision: "As the poster said", comment: "Denial is right, made-up" }] });
  ok("the supervisor's action is skipped: save the EOB in the folder", d.done === 0 && /Denial EOB folder with the Claim #/.test(d.skipped[0].why), d);
}

S("The poster saves the EOBs: Claim # in the file name, also in a folder inside");
{
  mk(c3.claim_no + " CO-50.pdf", eobF.id, "file");
  const dec = mk("December", eobF.id, "folder");
  mk("Denial_" + c4.claim_no.toLowerCase() + ".PDF", dec.id, "file");
  mk("random scan 0001.pdf", eobF.id, "file");
  await sync();
  const r = await res();
  ok("row 3 finds its file", rowOf(r, 3).eobs.length === 1 && rowOf(r, 3).eobs[0].name === c3.claim_no + " CO-50.pdf" && /^https:\/\/od\.example\//.test(rowOf(r, 3).eobs[0].url), rowOf(r, 3).eobs);
  ok("row 4 finds its file in the folder inside (case does not matter)", rowOf(r, 4).eobs.length === 1, rowOf(r, 4).eobs);
  ok("the result says the EOB is in the folder", rowOf(r, 3).result === "Supervisor review: denial, EOB in the folder" && cell("posting", 3, "Brahmastra result") === "Supervisor review: denial, EOB in the folder", rowOf(r, 3).result);
  ok("a file with no Claim # of a Denial row is left alone", !r.rows.some((x) => (x.eobs || []).some((e) => /random/.test(e.name))));
}

S("Now the supervisor acts: the note to AR has the EOB's link");
{
  const d = await U.S1.as("ledger.decide", { id: LP.id, rows: [{ rid: cell("posting", 3, "Row ID"), decision: "As the poster said", comment: "Denial checked, AR to appeal, made-up" }] });
  ok("done", d.done === 1 && !d.skipped.length, d);
  const h = (await rows("SELECT * FROM handoffs WHERE claim_id = ? AND from_dept = 'to_ar' ORDER BY created_at DESC LIMIT 1", c3.id))[0];
  ok("the claim's note: Denial EOB in OneDrive, its name and link", h && new RegExp("Denial EOB in OneDrive: " + c3.claim_no + " CO-50\\.pdf \\(https://od\\.example/").test(h.note), h && h.note);
}

S("A file taken out of the folder: the row waits again");
{
  for (const [id, it] of OD.items) if (it.name.startsWith("Denial_")) OD.items.delete(id);
  await sync();
  const r = await res();
  ok("row 4 is missing its EOB again", /denial EOB missing/.test(rowOf(r, 4).result) && !rowOf(r, 4).eobs.length, rowOf(r, 4));
}

S("The page");
{
  const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
  ok("Ledger board: Denial EOB folder ↗, Copy EOB path, the EOB column, the missing chip", /Denial EOB folder ↗/.test(src) && /Copy EOB path/.test(src) && /function LedgerEobCell/.test(src) && /Denial EOB missing: <b>/.test(src));
  ok("client card: the Denial EOB folder row with Open in OneDrive and Copy path", /c\.od\.scopes\.eob\.path/.test(src) && /Denial EOB folder<div/.test(src));
  ok("no upload in Brahmastra (owner: a folder instead)", !/ledger\.eobAdd/.test(src));
}

console.log(`\n==== ${results.filter((x) => x.pass).length} passed, ${results.filter((x) => !x.pass).length} failed of ${results.length}`);
process.exit(results.every((x) => x.pass) ? 0 : 1);
