/* Suite 235 (owner, 29 Dec 2026; server 2.251.0): the NAEC Master Conso: matched by unique ID, it fills Medical / Vision, the old status and the old comment; Claim type in the Submission ledger. Made-up people only. */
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
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|OneDrive|5 PM|Ledger)/.test(String(a[0]))) return; _log(...a); };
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
const cl = (await A("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
await DB.prepare("UPDATE clients SET submission_mode = 'person', submission_lead = ?, submission_backup = ? WHERE id = ?").bind(U.Q1.id, U.U2.id, cl.id).run();
const setTeam = (ids) => A("clients.saveDeskTeam", { client_id: cl.id, dept: "submission", team: ids });
await setTeam([U.U1.id, U.U2.id, U.U3.id]);
const loc = (await rows("SELECT name FROM locations WHERE client_id = ? AND active = 1 ORDER BY name LIMIT 1", cl.id))[0].name;
const bookOf = () => [...OD.books.values()].find((b) => b.kind === "submission" && b.sheets);
const col = (h) => LAYOUT.submission.find((x) => x.h === h).col - 1;
const ledgerRows = () => bookOf().sheets.Ledger.slice(2).filter((r) => r && r.some((v) => v !== "" && v != null));
const inv = (n, payer) => ({ row: n + 1, claim_no: String(46600000 + n), account_no: String(65600000 + n), patient: "Testpatient Inv" + n, dos: "2026-12-1" + (n % 10), payer, plan: payer, type: "Vision", balance: String(100 + n), location: loc, office: "", assign: "" });
const at = (cn) => ledgerRows().find((x) => String(x[col("Claim # / Invoice")]) === String(cn)), cell = (cn, h) => (at(cn) || [])[col(h)];
const Q = U.Q1.as, sync = async (id) => { NOW += 130000; return (await A("ledger.sync", { id })).results[0]; };
const board = async (who = Q) => who("ledger.rows", { id: LG.id });
const lrow = async (cn) => (await board()).rows.find((r) => r.claim_no === String(cn));
const RESUB = { status: "Claim In Process", sub_status: "Need to allow some time", action: "Need to Resubmit", bucket: "Purview", effective: "Pending-Submission" };
let LG;


const pay = (r, more = {}) => ({ client_id: cl.id, file: "Inventory.xlsx", pick: true, rows: r, ...more });
const E = (c, cn) => c.every.find((x) => x.claim_no === String(cn));

const APPX = fs.readFileSync(path.join(REPO, "app", "app.jsx"), "utf8");
const N = (i) => String(46600000 + i), UID = (i, p) => N(i) + "-" + p + "-DOWNTOWN";
const M = (claims, more = {}) => Q("subledger.master", { client_id: cl.id, file: "Console.xlsx", rows_n: claims.length, last: true, claims, ...more });
const mc = (i, payer, type, status, day, note = "", more = {}) => ({ uid: UID(i, payer), claim_no: N(i), payer, type, status, day, note, by: "Uma", old: [], ...more });
const iv = (n, payer, type, more = {}) => ({ ...inv(n, payer), type, uid: UID(n, payer), ...more });
S("1. The page reads the console");
{
  const src = APPX.slice(APPX.indexOf("const SUB_COLS"), APPX.indexOf("function subFileRows"));
  const { subMasterRead, subIsMaster, subClaimNo } = new Function("parseDateAny", src + "\nreturn { subMasterRead, subIsMaster, subClaimNo };")((v) => (typeof v === "number" ? new Date(Date.UTC(1899, 11, 30) + v * 86400000).toISOString().slice(0, 10) : String(v || "")));
  const H = ["UID", "Claim No", "Trim", "Order No", "Service Date", "Patient Name", "Insurance", "InsReceivable", "Location", "Type", "Old Status", "Allocation Date", "Allocation", "DOW", "Worked by", "Inventory Status", "Comment", "Category"];
  const R = (uid, st, day, cm, type = "Vision", loc = "NAEC") => [uid, uid.split("-")[0], "", "1", 46300, "Testpatient Secret", uid.split("-")[1], 10, loc, type, "Inflow", day, "Uma", day, "Uma", st, cm, ""];
  const sh = [{ name: "Sheet1", rows: [H, R("46600001-EYEMED-NAEC", "Pending", 46340, "old one"), R("46600001-eyemed-naec ", "Submitted", 46350, "sent"), R("46600001-EYEMED-NAEC", "Untouched", 46360, ""), R("46600002-AETNA-NAEC", "AR Assistance", 46350, "ask AR", "Medical")] }];
  const g = subMasterRead(sh, { code: "NAEC", name: "North" }), a = g.claims[0];
  ok("one item a unique ID, the latest work first; a row nobody worked never hides it", g.rows === 4 && g.claims.length === 2 && a.status === "Submitted" && a.day === "2026-11-24" && a.old.length === 2 && a.old[0].note === "old one", g);
  ok("no patient name in what the matching gets", !/Secret/.test(JSON.stringify(g.claims)));
  const mix = [{ name: "All", rows: [[...H, "Process"], [...R("46600001-EYEMED-NAEC", "Pending", 46340, ""), "NAEC"], [...R("46600009-EYEMED-REC", "Pending", 46340, ""), "REC"]] }];
  ok("a console of all clients: only this client's rows", subMasterRead(mix, { code: "NAEC", name: "North" }).claims.map((x) => x.claim_no).join() === "46600001");
  ok("told apart from the inventory file", subIsMaster(sh) && !subIsMaster([{ name: "S", rows: [["UID", "Claim No", "Carrier", "Plan", "Type"]] }]));
  ok("a file with only the unique ID: its claim number", subClaimNo("46600001-EYEMED-NAEC") === "46600001" && subClaimNo("46600001") === "46600001" && subClaimNo("AB-12") === "AB-12");
}
S("2. The Master Conso is saved");
{
  ok("a submitter who is not a backup cannot upload it", (await T(() => U.U1.as("subledger.master", { client_id: cl.id, claims: [], last: true }))).ok === false);
  ok("nothing in it: refused", (await T(() => M([]))).ok === false);
  const r = await M([mc(1, "EYEMED", "Vision", "Untouched", "2026-12-10"), mc(2, "AETNA", "Medical", "AR Assistance", "2026-12-11", "Need AR to check the plan"), mc(3, "EYEMED", "Vision", "Client Responsibility", "2026-12-11", "Client to send the ID"),
    mc(4, "EYEMED", "Vision", "Not Submitted", "2026-12-11", "Portal down"), mc(5, "EYEMED", "Vision", "Submitted", "2026-12-11", "Sent on portal", { old: [{ status: "Pending", note: "First try failed", by: "Mona", day: "2026-12-01" }] }), mc(6, "EYEMED", "Vision", "EV Assistance", "2026-12-11", "Check eligibility"),
    mc(7, "CIGNA", "Medical", "Submitted", "2026-12-11"), mc(8, "CIGNA", "Vision", "Submitted", "2026-12-11"), { uid: "", claim_no: "", payer: "X" }]);
  ok("saved, a row with no claim number is counted", r.saved === 8 && r.unread === 1, r);
  const m = await Q("subledger.meta", { client_id: cl.id }); ok("the box shows it: file, claims, who", m.master && m.master.claims === 8 && m.master.file_name === "Console.xlsx" && m.master.by_name === "Quin Submitlead", m.master);
  await M([mc(5, "EYEMED", "Vision", "Pending", "2026-12-01", "older file")]);
  ok("an older console never takes newer work out", (await rows("SELECT status FROM subled_master WHERE uid = ?", UID(5, "EYEMED")))[0].status === "Submitted");
}
const FILE = [iv(1, "EYEMED", ""), iv(2, "AETNA", ""), iv(3, "EYEMED", "Medical"), iv(4, "EYEMED", ""), iv(5, "EYEMED", ""), iv(6, "EYEMED", ""), iv(11, "EYEMED", ""), iv(12, "COMMERCIAL", "Medical", { plan: "GENERAL VISION SERVICES" }), iv(13, "CIGNA", ""), iv(14, "AETNA", "Medical")];
S("3. The inventory is matched by unique ID: status, comment, Medical or Vision");
{
  const c = await Q("subledger.check", pay(FILE)), e = (i) => E(c, N(i));
  ok("status of each claim", [1, 2, 3, 4, 5, 6, 11].map((i) => e(i).g).join() === "fresh,ar,client,unable,sent,ev,fresh", c.every.map((x) => [x.claim_no, x.g]));
  ok("with the console's comment, who and when", /Need AR to check/.test(e(2).note) && e(2).by === "Uma" && e(2).day === "2026-12-11" && e(2).from === "Master Conso" && e(2).label === "AR Assistance", e(2));
  ok("the unique ID is the console's", e(2).uid === UID(2, "AETNA") && e(2).console && !e(11).console && e(11).uid === UID(11, "EYEMED"), e(11));
  ok("type from the console, also when the file says another", e(1).ctype === "Vision" && e(2).ctype === "Medical" && e(3).ctype === "Vision" && e(3).type_from === "Master Conso", e(3));
  ok("not in the console: the payer's usual type, else the file's own Type", e(11).ctype === "Vision" && /This payer is Vision/.test(e(11).type_from) && e(14).ctype === "Medical" && e(14).type_from === "Inventory file", [e(11), e(14)]);
  ok("General Vision Services is Vision", e(12).ctype === "Vision", e(12));
  ok("a payer with both types: not guessed", e(13).ctype === "" && e(13).g === "fresh", e(13));
  await DB.prepare("INSERT INTO claims (id, client_id, match_key, claim_no, patient, payer, dos, billed, balance, state, last_note, last_worked_on, last_worked_by, created_at, updated_at) VALUES ('cx1',?,?,?,'Testpatient X','EYEMED','2026-12-11',100,100,'open','AR newer note','2026-12-15',?,1,1)").bind(cl.id, "claim:" + N(4), N(4), U.B1.id).run();
  await DB.prepare("INSERT INTO claims (id, client_id, match_key, claim_no, patient, payer, dos, billed, balance, state, last_note, last_worked_on, last_worked_by, created_at, updated_at) VALUES ('cx2',?,?,?,'Testpatient X','EYEMED','2026-12-11',100,100,'open','AR older note','2026-12-05',?,1,1)").bind(cl.id, "claim:" + N(5), N(5), U.B1.id).run();
  const d = await Q("subledger.check", pay(FILE));
  ok("the one worked last says it: AR's newer work wins, AR's older work does not", E(d, N(4)).g === "ar" && /AR newer/.test(E(d, N(4)).note) && E(d, N(5)).g === "sent" && E(d, N(5)).from === "Master Conso", [E(d, N(4)), E(d, N(5))]);
  const o = await Q("subledger.check", pay([iv(2, "MEDICARE", "")])); ok("same claim number, another insurance: not that claim", o.every[0].g === "fresh" && !o.every[0].console && !o.every[0].ctype, o.every[0]);
}
S("4. Assigned: Claim type is in the ledger by itself");
{
  const p1 = (i, who, g) => [inv(i, "").row, { u: U[who].id, g }];
  const r = await Q("subledger.add", pay(FILE, { rest: true, picks: Object.fromEntries([p1(2, "U1", "ar"), p1(6, "U3", "ev")]) }));
  ok("added: two picked, the fresh ones with nobody", r.add === 7 && r.nobody === 5, [r.add, r.nobody]);
  ok("Comment has the type, the old status and the old comment", /^Inventory 12\/22\/2026 · Medical · Before: AR Assistance \(12\/11\/2026, Uma\) · Need AR to check the plan: to work$/.test(cell(N(2), "Comment")), cell(N(2), "Comment"));
  const all = (await A("ledger.list", { client_id: cl.id })).ledgers; LG = all.find((l) => l.kind === "submission" && !l.history);
  // a file with no Category column yet: both columns are made at one read, side by side after the last one
  const L = bookOf().sheets.Ledger, ci = L[1].indexOf("Category"); if (ci >= 0) L.forEach((x) => x && x.splice(ci, 1));
  await sync(LG.id);
  const hd = bookOf().sheets.Ledger[1], ti = hd.indexOf("Claim type"), gi = hd.indexOf("Category");
  ok("the sheet has a Claim type column after Category, filled", ti > 0 && gi === ti - 1 && at(N(2))[ti] === "Medical" && at(N(6))[ti] === "Vision" && at(N(12))[ti] === "Vision" && !at(N(13))[ti] && at(N(2))[gi] === "Regular submission", [hd.slice(-4), at(N(2)).slice(-4)]);
  ok("the Ledger page has it", (await lrow(N(2))).ctype === "Medical" && (await lrow(N(13))).ctype === "");
  at(N(13))[ti] = "Medical"; at(N(12))[ti] = "Medical"; await sync(LG.id); await sync(LG.id);
  ok("one typed in the sheet stays", at(N(13))[ti] === "Medical" && (await lrow(N(13))).ctype === "Medical" && at(N(12))[ti] === "Medical", at(N(13))[ti]);
  // a row the team typed: from the console
  const row = []; row[col("Claim # / Invoice")] = N(7); row[col("Patient name")] = "Testpatient Typed"; row[col("Payer")] = "CIGNA"; row[col("DOS")] = 46360; bookOf().sheets.Ledger.push(row); await sync(LG.id);
  ok("a claim typed in the sheet gets its type from the console", at(N(7))[ti] === "Medical", at(N(7)));
  const n0 = OD.calls.length; await sync(LG.id); ok("nothing changed: nothing is written again", !OD.calls.slice(n0).some((x) => /^PATCH.*Ledger/.test(x)), OD.calls.slice(n0));
}
S("5. Earlier work has the console's comments");
{
  await Q("subledger.add", pay(FILE, { picks: { [inv(5, "").row]: { u: U.U1.id, g: "sent" } } })); await sync(LG.id);
  const row = await lrow(N(5)), h = await U.U1.as("ledger.lineHistory", { id: LG.id, rid: row.rid }), tx = h.earlier.map((x) => x.text).join(" | ");
  ok("the latest and the older one", /Master Conso · Sent on portal/.test(tx) && /First try failed/.test(tx), h.earlier);
}
S("6. Every column of the inventory file stays with the claim (2.267.0)");
{
  const f = { ...iv(31, "EYEMED", "Vision"), raw: { "Claim No": N(31), "Frame Total": "88.10", "Ordering Office": "Test Office" } };
  await Q("subledger.add", pay([f], { picks: { [f.row]: { u: U.U1.id, g: "fresh" } } })); await sync(LG.id);
  let r = await lrow(N(31)), h = await U.U1.as("ledger.lineHistory", { id: LG.id, rid: r.rid });
  ok("on the ledger line: the file's columns and the sheet's own", h.cols["Frame Total"] === "88.10" && h.cols["Ordering Office"] === "Test Office" && h.cols.Payer === "EYEMED" && h.cols.DOS === "12/11/2026", h.cols);
  // a one-sheet ledger with a column the team added
  const L = bookOf().sheets.Ledger, w = L[1].length + 1; L[1][w] = "Team remark"; at(N(31))[w] = "Ask twice"; await sync(LG.id);
  h = await U.U1.as("ledger.lineHistory", { id: LG.id, rid: r.rid }); ok("a column the team added to the sheet is read", h.cols["Team remark"] === "Ask twice", h.cols);
  await A("ledger.setMode", { id: LG.id, mode: "live", note: "Checked, made-up rows only" });
  for (const [k, v] of Object.entries({ "Submission date": 46378, "Submission type": "Fresh claim", Mode: "Electronic", Status: "Submitted", "Next step": "Submitted - AR follow up", "Submitted by (Emp ID)": "U1", "Date worked": 46378, Comment: "Sent today, made-up" })) at(N(31))[L[1].findIndex((x) => String(x || "").replace(/ \*$/, "") === k)] = v;
  const s1 = await sync(LG.id), c = (await rows("SELECT raw_json FROM claims WHERE client_id = ? AND claim_no = ?", cl.id, N(31)))[0], raw = JSON.parse((c || {}).raw_json || "{}");
  ok("submitted: the AR claim has all of them", raw["Frame Total"] === "88.10" && raw["Team remark"] === "Ask twice" && raw.Mode === "Electronic" && raw["Added by"] === "Submission ledger", [raw, s1, cell(N(31), "Problem")]);
}
S("7. Payment posting: every column of the sheet too");
{
  await A("ledger.create", { client_id: cl.id, kind: "posting" }); const PL = (await A("ledger.list", { client_id: cl.id })).ledgers.find((l) => l.kind === "posting" && !l.history), P = [...OD.books.values()].find((b) => b.kind === "posting" && b.sheets).sheets.Ledger;
  const h = P[1].map((x) => String(x || "").replace(/ \*$/, "")), r = [], w = h.length + 1; P[1][w] = "Bank note";
  for (const [k, v] of Object.entries({ "Claim # / Invoice": N(31), "Patient name": "Testpatient Inv31", Payer: "EYEMED", DOS: 46367, Billed: 131, Paid: 90, "Check / EFT #": "EFT-9", "Next step": "Need AR assistance" })) { if (h.indexOf(k) < 0) throw new Error("no column " + k); r[h.indexOf(k)] = v; }
  r[w] = "Two deposits"; P[2] = r; await sync(PL.id);
  const row = (await rows("SELECT rid FROM ledger_rows WHERE ledger_id = ?", PL.id))[0], H = await A("ledger.lineHistory", { id: PL.id, rid: row.rid });
  ok("on the Posting line: the sheet's columns and the one the team added", H.cols["Bank note"] === "Two deposits" && H.cols.Paid === "90" && H.cols["Check / EFT #"] === "EFT-9" && H.cols.DOS === "12/11/2026", H.cols);
}

Date.now = realNow;
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
