/* Suite 241 (owner, 29 Dec 2026; server 2.262.0): a new client's Submission and Posting ledgers are made by themselves, once their
   report columns are gone through (2.286.0, owner, 30 Dec 2026: suite270). Made-up people only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 900))); };
const IST = 330 * 60000, atIST = (iso, hm) => Date.parse(iso + "T" + hm + ":00Z") - IST;
let NOW = atIST("2026-12-22", "10:00");
const realNow = Date.now; Date.now = () => ++NOW;
const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
const LAYOUT = JSON.parse(W.match(/const LEDGER_LAYOUT = (\{.*?\});\n/)[1]);
// ---- a fake OneDrive: folders, files, and the ledger workbooks (Ledger and Lists sheets by name) ----
const OD = { items: new Map(), seq: 0, books: new Map(), calls: [] };
const mk = (name, parent, kind) => { const id = "it" + (++OD.seq); const it = { id, name, parent, kind, webUrl: "https://od.example/" + id }; OD.items.set(id, it);
  if (kind === "file") { const k = /^Posting Ledger/.test(name) ? "posting" : /^Submission Ledger/.test(name) ? "submission" : /^Fax Entry Ledger/.test(name) ? "fax" : "";
    OD.books.set(id, k ? { kind: k, protected: true, sheets: { Ledger: [["group"], LAYOUT[k].map((c) => c.h + (c.need ? " *" : ""))], Lists: [] } } : { sheets: { Sheet1: [] } }); }
  return it; };
const child = (parent, name) => [...OD.items.values()].find((x) => x.parent === parent && x.name.toLowerCase() === name.toLowerCase());
const out = (it) => ({ id: it.id, name: it.name, webUrl: it.webUrl, parentReference: { driveId: "d1" }, ...(it.kind === "folder" ? { folder: {} } : { file: {} }) });
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const colNum = (s) => [...s].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0), colL = (n) => { let s = ""; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const graph = async (url, init) => {
  const m = (init && init.method) || "GET"; const u = new URL(url); const pth = decodeURIComponent(u.pathname.replace(/^\/v1\.0/, ""));
  OD.calls.push(m + " " + pth);
  if (OD.down) return J({ error: { message: "down" } }, 503);
  if (OD.busy && m === "PATCH") return J({ error: { message: "The file is locked" } }, 423);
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
  return J({ error: "fake graph: no route " + m + " " + pth }, 404);
};
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const feed = [P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: "Sunrise Eye Care", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "B1", name: "Bea Biller", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "bea@purview-healthcare.com" }),
  P({ emp_id: "U1", name: "Uma Submitter", department: "Submission", project: "Sunrise Eye Care", reports_to: "Quin Submitlead", email: "uma@purview-healthcare.com" }),
  P({ emp_id: "U2", name: "Udit Submitter", department: "Submission", project: "Sunrise Eye Care", reports_to: "Quin Submitlead", email: "udit@purview-healthcare.com" }),
  P({ emp_id: "Q1", name: "Quin Submitlead", position: "Team Lead", department: "Submission", project: "Sunrise Eye Care", email: "quin@purview-healthcare.com" }),
  P({ emp_id: "X1", name: "Xena Poster", department: "Posting", project: "Sunrise Eye Care", email: "xena@purview-healthcare.com" }),
  P({ emp_id: "N1", name: "Nora Otherclient", department: "Submission", project: "Somewhere Else", email: "nora@purview-healthcare.com" }),
  P({ emp_id: "U3", name: "Usha Submitter", department: "Submission", project: "Sunrise Eye Care", reports_to: "Quin Submitlead", email: "usha@purview-healthcare.com" })];
const fetchMock = async (url, init) => {
  if (url.includes("login.microsoftonline.com")) return J({ access_token: "t" });
  if (url.includes("graph.microsoft.com")) return graph(url, init);
  if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed });
  return J({ ok: false }, 404);
};
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|OneDrive|5 PM|Ledger|QA|Production|New client|Month|EV|Posting)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { MS_TENANT_ID: "t", MS_CLIENT_ID: "c", MS_CLIENT_SECRET: "s", SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, tryOp, sha, app } = rig; const T = (fn) => tryOp(fn);
const DB = rig.backend.env.DB;
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users, U = {};
for (const e of feed) { const u = users.find((x) => x.name === e.name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); U[e.emp_id] = { ...u, as: as((await login(u.email, "pw-" + u.email)).token) }; }
const mine = (id, more = "") => rows("SELECT kind, month, mode, item_id, web_url, created_by_name FROM ledgers WHERE client_id = ?" + more + " ORDER BY kind", id);
const kinds = async (id) => (await mine(id)).map((l) => l.kind).join();
// Add client sends every report file the lead went through, kept as it is
const COLS = { posting: { hide: [], add: [] }, submission: { hide: [], add: [] } };
const keep = (id) => A("columns.save", { client_id: id, file: "submission", hide: [], add: [], seen: 0, keep: true });
const add = async (name, scope) => (await A("clients.save", { name, columns: COLS, locations: ["Main"], profile: { scope, targets: { ...(scope.includes("ar") ? { ar: 40 } : {}), ...(scope.includes("ev") ? { ev: 25 } : {}) },
  tat: { posting: 24, submission: 24 }, resp: { ar: { lead: U.T1.id }, ev: { lead: U.T1.id }, posting: { lead: U.X1.id }, submission: { lead: U.Q1.id }, subcheck: { mode: "biller", lead: "" } } } })).client;
// the files are made after the answer: wait until the work behind it is over
const settle = async () => { let n = -1; while (n !== OD.calls.length) { n = OD.calls.length; await new Promise((r) => setTimeout(r, 400)); } };
const hourly = async () => { NOW += 3600000; const ps = []; await rig.worker.default.scheduled({ cron: "17 * * * *" }, { ...rig.backend.env, ...rig.liveEnv, DEMO: false }, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); };

S("A new client has its ledgers from the start");
const hill = await add("Hilltop Eye Care", ["ar", "posting", "submission"]);
const both = await A("ledger.create", { client_id: hill.id });   // pressed while they are being made
ok("the button pressed at the same moment gives the same ledgers, no error", both.ledgers.length === 2, both);
await settle();
{
  const l = await mine(hill.id);
  ok("one Posting and one Submission ledger", l.map((x) => x.kind).join() === "posting,submission", l);
  ok("this month's, in Test mode, with a file and a link", l.every((x) => x.month === "2026-12" && x.mode === "would" && x.item_id && x.web_url), l);
  const seen = (await U.Q1.as("ledger.list", {})).ledgers.filter((x) => x.client_id === hill.id);
  ok("its Submission person opens it at once", seen.some((x) => x.kind === "submission"), seen);
  const again = await A("ledger.create", { client_id: hill.id });
  ok("Make this month's ledgers makes no second one", again.ledgers.every((x) => !x.made) && (await mine(hill.id)).length === 2, again);
}
S("Only the scope the client has");
const lake = await add("Lakeside Eye Care", ["ar", "submission"]), arOnly = await add("Meadow Eye Care", ["ar"]);
await settle();
ok("Submission only: no Posting ledger", (await kinds(lake.id)) === "submission", await kinds(lake.id));
ok("AR only: no ledger", (await kinds(arOnly.id)) === "", await kinds(arOnly.id));

S("Submission ticked later on the client card: its ledger comes once its columns are gone through, no hourly job");
{
  const cafe = await add("Harbor Eye Care", ["ar"]); await settle();
  ok("AR only: none yet", (await kinds(cafe.id)) === "", await kinds(cafe.id));
  const edit = (scope) => A("clients.save", { id: cafe.id, name: "Harbor Eye Care", profile: { scope, targets: { ar: 40 }, tat: { posting: 24, submission: 24 },
    resp: { ar: { lead: U.T1.id }, posting: { lead: U.X1.id }, submission: { lead: U.Q1.id }, subcheck: { mode: "biller", lead: "" } } } });
  await edit(["ar", "submission"]); await settle(); ok("Submission ticked and saved: it waits for its columns", (await kinds(cafe.id)) === "");
  await keep(cafe.id); await settle();
  ok("columns kept: the Submission ledger is there", (await kinds(cafe.id)) === "submission", await kinds(cafe.id));
  await edit(["ar", "submission"]); await settle();
  ok("saved again: still one", (await mine(cafe.id)).length === 1);
  await A("clients.save", { id: cafe.id, name: "Harbor Eye Care", code: "HEC" }); await settle();
  ok("a save without the profile makes nothing", (await mine(cafe.id)).length === 1);
}
S("The hourly job makes a missing one");
{
  // as a client made before this version
  await DB.prepare("DELETE FROM ledgers WHERE client_id = ?").bind(hill.id).run();
  const files = [...OD.items.values()].filter((x) => /Ledger - Hilltop/.test(x.name)).length;
  await DB.prepare("UPDATE clients SET active = 0 WHERE id = ?").bind(lake.id).run();
  await DB.prepare("DELETE FROM ledgers WHERE client_id = ?").bind(lake.id).run();
  for (let i = 0; i < 4; i++) await hourly();
  ok("both are there again", (await kinds(hill.id)) === "posting,submission", await kinds(hill.id));
  ok("the OneDrive file already there is used, not a second one", files === 2 && [...OD.items.values()].filter((x) => /Ledger - Hilltop/.test(x.name)).length === 2, files);
  ok("nothing for an inactive client, nor for AR only", (await kinds(lake.id)) === "" && (await kinds(arOnly.id)) === "");
  await DB.prepare("UPDATE clients SET scope_json = ? WHERE id = ?").bind(JSON.stringify(["ar", "submission"]), arOnly.id).run();
  await hourly(); ok("Submission added to the scope later: it waits for its columns", (await kinds(arOnly.id)) === "");
  await DB.prepare("INSERT INTO client_columns (client_id, file, at) VALUES (?, 'submission', 1)").bind(arOnly.id).run();
  for (let i = 0; i < 2; i++) await hourly();
  ok("columns kept: its ledger comes", (await kinds(arOnly.id)) === "submission", await kinds(arOnly.id));
  const n = (await rows("SELECT COUNT(*) AS n FROM ledgers"))[0].n; await hourly();
  ok("then nothing more is made", (await rows("SELECT COUNT(*) AS n FROM ledgers"))[0].n === n);
}
S("OneDrive down while the client is made");
{
  OD.down = true; const c = await add("Riverbend Eye Care", ["ar", "submission"]); await settle(); OD.down = false;
  ok("the client is made all the same, without a ledger", !!c.id && (await kinds(c.id)) === "", await kinds(c.id));
  for (let i = 0; i < 2; i++) await hourly();
  ok("the hourly job makes it", (await kinds(c.id)) === "submission", await kinds(c.id));
}

Date.now = realNow;
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
