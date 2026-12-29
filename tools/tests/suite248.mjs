/* Suite 248 (owner, 29 Dec 2026, security check, 2.267.0): a client is pointed only at files inside its own OneDrive folder. The team lead of one
   client cannot open, list or link another client's files; the admin can link a file kept elsewhere; EV folders kept outside: the admin
   adds the first, the client's supervisors the next months. Made-up people and clients (a fake Graph, taken from suite 193). */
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

const lake = (await A("clients.list")).clients.find((c) => /Lakeview/.test(c.name));
await A("clients.setupFolders", { client_id: lake.id });
const own = (await rows("SELECT * FROM clients WHERE id = ?", cl.id))[0], LC = (await rows("SELECT * FROM clients WHERE id = ?", lake.id))[0];
const T1 = U.T1.as, OUT = /own OneDrive folder/;
const secret = mk("Posting Ledger - Lakeview old.xlsx", LC.od_folder_id, "file"), priv = mk("Posting Ledger - private.xlsx", "root", "file");
const mineF = mk("Posting Ledger - Sunrise new.xlsx", own.od_folder_id, "file"), mineDir = mk("EOBs 2026", own.od_folder_id, "folder");
const refused = async (name, fn) => { const r = await T(fn); ok(name, !r.ok && OUT.test(r.message || r.error || JSON.stringify(r)), r); };

S("Pick from OneDrive");
{ ok("the lead does not see the other client", !!LC.od_folder_id && !(await T1("clients.list")).clients.some((c) => c.id === lake.id));
  const b = await T1("files.browse", { client_id: cl.id });
  ok("the lead opens their own client's folder", b.at.id === own.od_folder_id && b.kids.length > 0);
  ok("and cannot go above it", b.up === "");
  const inn = await T1("files.browse", { client_id: cl.id, item_id: mineDir.id });
  ok("a folder inside opens, with Up", inn.at.id === mineDir.id && inn.up === own.od_folder_id);
  await refused("the folder above is refused", () => T1("files.browse", { client_id: cl.id, item_id: OD.items.get(own.od_folder_id).parent }));
  await refused("the other client's folder is refused", () => T1("files.browse", { client_id: cl.id, item_id: LC.od_folder_id }));
  await refused("the whole OneDrive is refused", () => T1("files.browse", { client_id: cl.id, item_id: "root" }));
  ok("the admin still goes up", !!(await A("files.browse", { client_id: cl.id })).up); }

S("Link a file or a folder");
{ const key = "ledger:" + LP.id, was = JSON.stringify(await rows("SELECT * FROM ledgers WHERE id = ?", LP.id));
  await refused("the other client's file, picked", () => T1("files.set", { client_id: cl.id, key, item_id: secret.id }));
  await refused("the other client's file, by link", () => T1("files.set", { client_id: cl.id, key, value: secret.webUrl }));
  await refused("the other client's file, by path", () => T1("files.set", { client_id: cl.id, key, value: pathOf(secret.id).join(" › ") }));
  await refused("a private file by link", () => T1("files.set", { client_id: cl.id, key, value: priv.webUrl }));
  await refused("a private file as the production file", () => T1("files.set", { client_id: cl.id, key: "prod:ar", value: priv.webUrl }));
  await refused("the other client's folder as the EOB folder", () => T1("files.set", { client_id: cl.id, key: "eob", item_id: LC.od_inventory_id }));
  ok("nothing changed on the ledger", JSON.stringify(await rows("SELECT * FROM ledgers WHERE id = ?", LP.id)) === was);
  const twin = mk(OD.items.get(own.od_folder_id).name + " 2", OD.items.get(own.od_folder_id).parent, "folder"), tf = mk("Posting Ledger - twin.xlsx", twin.id, "file");
  await refused("a folder whose name only starts like the client's", () => T1("files.set", { client_id: cl.id, key, item_id: tf.id }));
  const r = await T1("files.set", { client_id: cl.id, key, value: mineF.webUrl });
  ok("their own client's file links as before", /Sunrise new/.test(r.path), r);
  ok("their own client's folder links as before", /EOBs 2026/.test((await T1("files.set", { client_id: cl.id, key: "eob", item_id: mineDir.id })).path));
  const ad = await A("files.set", { client_id: cl.id, key, value: priv.webUrl });
  ok("the admin can link a file kept elsewhere", /private/.test(ad.path), ad); }

S("EV folders kept outside the client's folder");
{ await DB.prepare("UPDATE clients SET scope_json = ?, ev_lead = ? WHERE id = ?").bind(JSON.stringify(["ar", "posting", "submission", "ev"]), U.T1.id, cl.id).run();
  const dir = (...names) => { let at = "root"; for (const n of names) at = (child(at, n) || mk(n, at, "folder")).id; return OD.items.get(at); };
  const dec = dir("Dental Client", "Sun", "2026", "12. December"), jan = dir("Dental Client", "Sun", "2027", "01. January"), oth = dir("Dental Client", "Lake", "2027", "01. January");
  const save = (as1, it, month, x = {}) => as1("evfolders.save", { client_id: cl.id, kind: "prod", month, link: it.webUrl, ...x });
  await refused("the lead cannot add the first one", () => save(T1, dec, "2026-12"));
  await refused("nor by the ids the page sends", () => save(T1, dec, "2026-12", { drive_id: "d1", item_id: dec.id }));
  ok("the admin adds it", (await save(A, dec, "2026-12")).ok);
  ok("then the lead adds the next month (another year)", (await save(T1, jan, "2027-01")).ok);
  await refused("the same month of another client is refused", () => save(T1, oth, "2027-01"));
  await refused("the folder above is refused", () => save(T1, dir("Dental Client", "Sun"), "2027-01"));
  ok("a folder inside the client's own is fine", (await save(T1, mineDir, "2026-12", { kind: "qa" })).ok);
  const plan = { client_id: cl.id, cadence: "month", label: "x", folder_pattern: "{YYYY}/{NN}. {Month}", file_pattern: "Sun {MM-DD-YYYY}.xlsx", days: "1111100", closed: [], make_day: 15 };
  await refused("sheets made ahead: a place outside", () => T1("aptplans.save", { ...plan, root_link: dir("Dental Client").webUrl, tpl_link: mineF.webUrl }));
  await refused("sheets made ahead: a blank sheet outside", () => T1("aptplans.save", { ...plan, root_link: mineDir.webUrl, tpl_link: secret.webUrl })); }

S("People without the right");
{ const e = await T(() => U.B1.as("files.browse", { client_id: cl.id })); ok("a biller is still refused", !e.ok); }

console.log(`\n==== ${results.filter((x) => x.pass).length} passed, ${results.filter((x) => !x.pass).length} failed of ${results.length}`);
process.exit(results.every((x) => x.pass) ? 0 : 1);
