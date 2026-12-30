/* Suite 257 (owner, 30 Dec 2026; server 2.278.0 / page 2.324.0): "Show the ledger and production files to the team?", Yes or No for each scope, on Add client and Edit profile. Made-up people only. */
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



const relog = async (k) => (U[k].as = as((await login(U[k].email, "pw-" + U[k].email)).token)), get = async (who = A) => (await who("clients.list")).clients.find((c) => c.id === cl.id);
const N = (i) => String(46600000 + i), day = 86400000, D = () => new Date(NOW + IST).toISOString().slice(0, 10);
const setShow = async (show) => { const c = await get(); return tryOp(() => A("clients.save", { id: cl.id, name: c.name, code: c.code || "", follow_up_days: c.follow_up_days, active: true, seen: c.stamp, profile: {
  scope: c.scope_of_work, targets: { ar: 40, ...(c.targets || {}) }, tat: { posting: 24, submission: 24 }, target_why: "agreed with the client today", resp: Object.fromEntries(c.scope_of_work.map((k) => [k, c[k + "_lead"] ? { lead: c[k + "_lead"], backup: c[k + "_backup"] || "" } : { lead: U.T1.id }])), show } })); };
await DB.prepare("UPDATE clients SET scope_json = ? WHERE id = ?").bind(JSON.stringify(["ar", "posting", "submission", "rejection"]), cl.id).run();
const put = (lg, rid, no, next, wd, emp, st = next ? "recorded" : "todo") => DB.prepare("INSERT INTO ledger_rows (ledger_id, rid, row_no, data_json, claim_no, emp_id, next_step, status, first_at, updated_at, work_day) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
  .bind(lg, rid, no, JSON.stringify({ "Claim # / Invoice": N(no), "Patient name": "Testpatient " + no }), N(no), emp, next, st, NOW, NOW, wd).run();
const T0 = D(), Y = new Date(NOW + IST - day).toISOString().slice(0, 10);
for (const [id, kind, url] of [["LS", "submission", "s"], ["LP", "posting", "p"]]) {
  await DB.prepare("DELETE FROM ledgers WHERE client_id = ? AND kind = ?").bind(cl.id, kind).run();
  await DB.prepare("INSERT INTO ledgers (id, client_id, kind, month, title, mode, web_url, path, created_at) VALUES (?,?,?,?,'December 2026','live',?,?,?)").bind(id, cl.id, kind, T0.slice(0, 7), "https://od.example/" + url, "Brahmastra Clients/" + url, NOW).run();
  const emp = kind === "posting" ? "X1" : "U1", dn = kind === "posting" ? "Posted - closed" : "Submitted - AR follow up";
  await put(id, id + "1", 3, dn, Y, emp); await put(id, id + "2", 4, dn, T0, emp); await put(id, id + "3", 5, "", "", emp); await put(id, id + "4", 6, dn, Y, "ZZ"); }
await A("clients.saveDeskTeam", { client_id: cl.id, dept: "posting", team: [U.X1.id] }).catch(() => {});
await DB.prepare("UPDATE clients SET posting_mode = 'person', posting_lead = ?, od_link = 'https://od.example/root', od_production_link = 'https://od.example/prod', workbook_link = 'https://od.example/wb' WHERE id = ?").bind(U.T1.id, cl.id).run();
const rowsOf = async (k, id) => { const r = await tryOp(() => U[k].as("ledger.rows", { id })); return r.ok ? r.data || r.value || r.res || r : r; };
S("0. Not answered: as it always was");
{
  await relog("U1"); await relog("X1"); const c = await get(U.U1.as);
  ok("no answer kept", Object.values((await get()).files_show).every((v) => !v), (await get()).files_show);
  const b = await U.U1.as("ledger.rows", { id: "LS" }); ok("a submitter sees every row and the Excel", !b.counts_only && b.rows.length === 4 && !!b.ledger.web_url, b.rows.length);
  ok("no production files for the team, as before", !(await U.U1.as("files.tree")).clients.length);
  ok("nothing hidden on the client card", /od\.example/.test(JSON.stringify(c)));
}
S("1. Edit profile: Yes and No by scope");
{
  const r = await setShow({ ar: "yes", posting: "yes", submission: "no" }); ok("saved", r.ok, r);
  const c = await get(); ok("kept by scope; Rejections follow Submission", c.files_show.submission === "no" && c.files_show.rejection === "no" && c.files_show.posting === "yes" && c.files_show.ar === "yes", c.files_show);
  const au = JSON.stringify(await rows("SELECT * FROM audit_log ORDER BY rowid DESC LIMIT 5")); ok("in the change history", /ledger and production files hidden from the team/.test(au), au.slice(0, 600));
  const r2 = await setShow({ submission: "maybe" }); ok("a wrong word changes nothing", r2.ok && (await get()).files_show.submission === "no", r2);
  await setShow(undefined); ok("not sent (an older page): kept", (await get()).files_show.submission === "no");
}
S("2. Submission: No");
{
  await relog("U1"); const b = await U.U1.as("ledger.rows", { id: "LS" });
  ok("claims to work and today's only", b.counts_only && b.rows.map((x) => x.claim_no).sort().join() === [N(4), N(5)].join(), b.rows.map((x) => x.claim_no));
  ok("no Excel link", !b.ledger.web_url && !b.ledger.path && !/od\.example/.test(JSON.stringify(await U.U1.as("ledger.list", { client_id: cl.id }))));
  // 2.289.0 (owner: "selected hide still showing??"): the Fax entry ledger, a two-sheet ledger and the next month's have no link either
  const nx = (() => { const [y, m] = T0.slice(0, 7).split("-").map(Number); return m === 12 ? (y + 1) + "-01" : y + "-" + String(m + 1).padStart(2, "0"); })();
  for (const [id, kind, month, layout] of [["LF", "fax", T0.slice(0, 7), ""], ["LN", "submission", nx, "two"]])
    await DB.prepare("INSERT INTO ledgers (id, client_id, kind, month, title, mode, web_url, path, layout, created_at) VALUES (?,?,?,?,'x','live',?,?,?,?)").bind(id, cl.id, kind, month, "https://od.example/" + id, "Brahmastra Clients/" + id, layout, NOW).run();
  await DB.prepare("UPDATE clients SET resp_team_json = ? WHERE id = ?").bind(JSON.stringify({ submission: [U.U1.id] }), cl.id).run(); await relog("U1"); await relog("Q1");
  const lst = await U.U1.as("ledger.list", { client_id: cl.id }); ok("the next month's two-sheet ledger: no link", lst.ledgers.some((l) => l.id === "LN" && l.locked) && !/od\.example/.test(JSON.stringify(lst)), lst.ledgers);
  await put("LF", "LF1", 3, "", "", "U1"); const fb = (await U.U1.as("ledger.faxBoard", { client_id: cl.id })).ledgers; ok("the Fax entry ledger's box: locked, no link", fb.some((l) => l.id === "LF" && l.locked) && !/od\.example/.test(JSON.stringify(fb)) && !fb[0].web_url && !fb[0].path, fb);
  ok("the lead still has both links", (await U.Q1.as("ledger.faxBoard", { client_id: cl.id })).ledgers.some((l) => l.web_url) && /od\.example\/LN/.test(JSON.stringify(await U.Q1.as("ledger.list", { client_id: cl.id }))));
  await DB.prepare("DELETE FROM ledgers WHERE id IN ('LF','LN')").run(); await DB.prepare("DELETE FROM ledger_rows WHERE ledger_id = 'LF'").run();
  ok("no link to the client's folders", !/od\.example/.test(JSON.stringify(await get(U.U1.as))));
  ok("no files", !(await U.U1.as("files.tree")).clients.length && !(await T(() => U.U1.as("files.rows", { client_id: cl.id, month: T0.slice(0, 7), scope: "submission" }))).ok);
  const m = await U.U1.as("subwork.mine", { from: Y, to: T0 }); ok("earlier days as counts", m.on && m.days.map((d) => d.day + d.total).join() === T0 + "1," + Y + "1" && !m.more.length, m);
  await DB.prepare("UPDATE ledgers SET history = 1 WHERE id = 'LS'").run(); const h = await T(() => U.U1.as("ledger.rows", { id: "LS" })); ok("a past ledger is refused", !h.ok, h); await DB.prepare("UPDATE ledgers SET history = 0 WHERE id = 'LS'").run();
  await relog("U2"); await relog("Q1");
  for (const k of ["U2", "Q1", "T1"]) { const x = await U[k].as("ledger.rows", { id: "LS" }); ok((k === "U2" ? "the backup" : "a team lead") + " sees everything", !x.counts_only && x.rows.length === 4 && !!x.ledger.web_url, x.rows.length); }
}
S("3. Payment posting: Yes, then No");
{
  await relog("X1"); let b = await U.X1.as("ledger.rows", { id: "LP" }); ok("Yes: every row", !b.counts_only && b.rows.length === 4);
  const tr = await U.X1.as("files.tree"); ok("Yes: the posting files open for the team, only posting", tr.clients.some((c) => c.id === cl.id && c.scopes.join() === "posting"), tr.clients);
  ok("not the Submission's", !(await T(() => U.X1.as("files.rows", { client_id: cl.id, month: T0.slice(0, 7), scope: "submission" }))).ok);
  await setShow({ posting: "no", submission: "no" }); await relog("X1"); b = await U.X1.as("ledger.rows", { id: "LP" });
  ok("No: to work and today's only", b.counts_only && b.rows.map((x) => x.claim_no).sort().join() === [N(4), N(5)].join(), b.rows.map((x) => x.claim_no));
  ok("No: no link to the posting Excel either (2.289.0)", !b.ledger.web_url && !b.ledger.path && !/od\.example/.test(JSON.stringify(await U.X1.as("ledger.list", { client_id: cl.id }))));
  ok("No: no files", !(await U.X1.as("files.tree")).clients.length);
  const m = await U.X1.as("subwork.mine", { from: Y, to: T0 }), p = m.more.find((x) => x.desk === "posting"); ok("counts by date", !!p && p.days.map((d) => d.day + d.total).join() === T0 + "1," + Y + "1" && !m.clients.length, m);
}
S("4. AR: No");
{
  const cs = await rows("SELECT id FROM claims WHERE client_id = ? ORDER BY id LIMIT 4", cl.id);
  for (const [i, at] of [[0, NOW - day], [1, NOW - 1000]]) await DB.prepare("UPDATE claims SET state = 'completed', assigned_to = ?, completed_at = ? WHERE id = ?").bind(U.B1.id, at, cs[i].id).run();
  const mine = async () => { const r = await U.B1.as("queue.list", { day_from_ms: 0, client_id: cl.id }), l = r.claims || r.rows || r.items; return [cs[0], cs[1]].map((c) => l.some((x) => x.id === c.id)).join(); };
  let q = 0; for (const [i, at] of [[0, NOW - day], [1, NOW - 1000]]) await DB.prepare("INSERT INTO notes (id, claim_id, user_id, kind, comment, created_at) VALUES (?, ?, ?, 'work', 'called the payer', ?)").bind("ar" + ++q, cs[i].id, U.B1.id, at).run();
  await relog("B1");
  ok("Yes: My day can go back", (await mine()) === "true,true", await mine());
  ok("Yes: My work has both days, the files open", (await U.B1.as("history.mine", { from_ms: 0, to_ms: NOW + 1000 })).rows.length === 2 && (await U.B1.as("files.tree")).clients.length === 1);
  await setShow({ ar: "no" }); await relog("B1");
  ok("No: My day has today's only, whatever day is asked", (await mine()) === "false,true", await mine());
  ok("No: My work has today's only, no files", (await U.B1.as("history.mine", { from_ms: 0, to_ms: NOW + 1000 })).rows.length === 1 && !(await U.B1.as("files.tree")).clients.length);
  const m = await U.B1.as("subwork.mine", { from: Y, to: T0 }), a = m.more.find((x) => x.desk === "ar"); ok("counts by date", !!a && a.days.map((d) => d.day + d.total).join() === T0 + "1," + Y + "1", m);
  ok("no claim or patient in the counts", !/466000|Testpatient|payer/i.test(JSON.stringify(m)));
  await relog("T1"); ok("the team lead keeps the files", (await U.T1.as("files.tree")).clients.some((c) => c.id === cl.id && c.scopes.includes("ar")));
}
S("5. Add client: a must for every scope but EV");
{
  const mk = (name, scope, show) => T(() => A("clients.save", { name, active: true, follow_up_days: 30, locations: [], profile: { scope, targets: { ar: 40, ev: 25 }, tat: { posting: 24, submission: 24 }, resp: Object.fromEntries(scope.map((k) => [k, { lead: U.T1.id }])), team: Object.fromEntries(scope.map((k) => [k, [k === "ar" ? U.B1.id : k === "posting" ? U.X1.id : U.U1.id]])), show } }));
  const a = await mk("Testclient One", ["ar", "submission"], { ar: "yes" }); ok("one scope not answered: refused, and says which", !a.ok && /Submission/.test(a.error || a.message || JSON.stringify(a)), a);
  const b = await mk("Testclient Two", ["ar", "submission", "ev"], { ar: "yes", submission: "no" }); ok("all answered: made (EV is not asked)", b.ok, b);
  const c = (await A("clients.list")).clients.find((x) => x.name === "Testclient Two"); ok("kept", c && c.files_show.ar === "yes" && c.files_show.submission === "no" && !c.files_show.posting, c && c.files_show);
}
S("6. NAEC");
{
  await DB.prepare("UPDATE clients SET code = 'NAEC', files_show_json = '' WHERE id = ?").bind(cl.id).run(); let c = await get();
  ok("No for Submission and Rejections, the rest as before", c.files_show.submission === "no" && c.files_show.rejection === "no" && !c.files_show.posting && !c.files_show.ar, c.files_show);
  await setShow(c.files_show); ok("saving the card unchanged keeps nothing new", (await rows("SELECT files_show_json AS j FROM clients WHERE id = ?", cl.id))[0].j === "");
  await setShow({ submission: "yes", rejection: "yes" }); await relog("U1"); const b = await U.U1.as("ledger.rows", { id: "LS" }); ok("its lead can turn it to Yes", !b.counts_only && b.rows.length === 4 && !!b.ledger.web_url);
}

Date.now = realNow;
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
