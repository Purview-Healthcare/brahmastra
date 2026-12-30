/* Suite 277 (owner, 30 Dec 2026, on a real client; server 2.296.0): a List or Yes / No column of the client's own is a real drop down in the Excel, not only a
   title. The fake OneDrive is suite 270's; here it also gives and takes the .xlsx itself (real zip, real XML). Made-up people and patients only. */
import XLSX from "xlsx"; import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 900))); };
const IST = 330 * 60000, atIST = (iso, hm) => Date.parse(iso + "T" + hm + ":00Z") - IST;
let NOW = atIST("2027-01-04", "13:00"); Date.now = () => ++NOW;
/* ---- a fake OneDrive that opens the real templates: cells, hidden columns, protection, copies */
const OD = { items: new Map(), seq: 0, books: new Map(), calls: [], busy: "", noHide: false };
OD.raw = new Map(); OD.at = new Map(); OD.ver = new Map(); OD.puts = []; OD.race = false;
const touch = (id) => { OD.at.set(id, NOW); OD.ver.set(id, (OD.ver.get(id) || 0) + 1); }, tagOf = (id) => `"{${id}},${OD.ver.get(id) || 0}"`;
const partOf = (buf, sheet) => { const z = XLSX.CFB.read(Buffer.from(buf), { type: "buffer" }), get = (p) => Buffer.from(XLSX.CFB.find(z, "/" + p).content).toString("utf8"), wb = get("xl/workbook.xml"), id = wb.match(new RegExp(`<sheet [^>]*name="${sheet}"[^>]*r:id="([^"]+)"`))[1], t = get("xl/_rels/workbook.xml.rels").match(/<Relationship [^>]*>/g).find((x) => x.includes(`Id="${id}"`)).match(/Target="([^"]+)"/)[1], p = t.startsWith("/") ? t.slice(1) : "xl/" + t; return { z, p, xml: get(p) }; };
// the file as OneDrive has it: the uploaded one with the cells written since
const fileOf = (id) => { let buf = OD.raw.get(id); const b = OD.books.get(id);
  for (const n of Object.keys(b.sheets).filter((x) => x !== "Lists")) { const { z, p, xml } = partOf(buf, n); let x = xml;
    b.sheets[n].rows.slice(0, 5).forEach((row, i) => { const more = row.map((v, c) => [v, colL(c + 1) + (i + 1)]).filter(([v, a]) => v !== "" && !new RegExp(`\\sr="${a}"`).test(x)).map(([v, a]) => `<c r="${a}" t="inlineStr"><is><t>${String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;")}</t></is></c>`).join("");
      if (more) x = x.replace(new RegExp(`(<row [^>]*r="${i + 1}"[^>]*>[\\s\\S]*?)</row>`), (m, y) => y + more + "</row>"); });
    if (x !== xml) { x = x.replace(/<dimension ref="[^"]*"\/>/, `<dimension ref="A1:${colL(Math.max(...b.sheets[n].rows.map((r) => r.length)))}${b.sheets[n].rows.length}"/>`); XLSX.CFB.find(z, "/" + p).content = Buffer.from(x); XLSX.CFB.find(z, "/" + p).size = Buffer.byteLength(x); buf = XLSX.CFB.write(z, { type: "buffer", fileType: "zip", compression: true }); } }
  return Buffer.from(buf); };
const drops = (id, sheet) => [...partOf(fileOf(id), sheet).xml.matchAll(/<dataValidation [^>]*sqref="([^"]+)"[^>]*><formula1>(Lists!\$(?:O|P|Q)\$2:[^<]+)<\/formula1>/g)].map((m) => m[1] + " " + m[2]);
const mk = (name, parent, kind) => { const id = "it" + (++OD.seq), it = { id, name, parent, kind, webUrl: "https://od.example/" + id }; OD.items.set(id, it); return it; };
const child = (parent, name) => [...OD.items.values()].find((x) => x.parent === parent && x.name.trim().toLowerCase() === name.trim().toLowerCase());
const out = (it) => ({ size: 9000, eTag: tagOf(it.id), lastModifiedDateTime: new Date(OD.at.get(it.id) || 0).toISOString(), id: it.id, name: it.name, webUrl: it.webUrl, parentReference: { driveId: "d1" }, ...(it.kind === "folder" ? { folder: {} } : { file: {} }) });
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
  if (m === "POST" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/copy$/))) { const b = JSON.parse(init.body); if (child(b.parentReference.id, b.name)) return J({}, 409); const it = mk(b.name, b.parentReference.id, "file"), src = OD.books.get(r[1]); OD.raw.set(it.id, OD.raw.get(r[1])); touch(it.id);
    OD.books.set(it.id, { sheets: Object.fromEntries(Object.entries(src.sheets).map(([k, s]) => [k, { ...s, rows: s.rows.map((x) => [...x]), hidden: new Set(s.hidden), unlocked: new Set(s.unlocked) }])) }); return J({}, 202); }
  if (m === "PUT" && (r = pth.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+):\/content$/))) { if (child(r[1], r[2])) return J({}, 409); const it = mk(r[2], r[1], "file"); OD.raw.set(it.id, Buffer.from(init.body)); touch(it.id); OD.books.set(it.id, openBook(init.body)); return J(out(it), 201); }
  if (m === "PUT" && (r = pth.match(/^\/drives\/d1\/items\/([^/:]+)\/content$/))) { const h = new Headers(init.headers).get("If-Match"); OD.puts.push(r[1]); if (OD.busy === r[1]) return J({}, 423); if (OD.race) { OD.race = false; touch(r[1]); } if (h && h !== tagOf(r[1])) return J({}, 412);
    const old = OD.books.get(r[1]), nw = openBook(init.body); for (const [n, s] of Object.entries(nw.sheets)) if (old && old.sheets[n]) { s.hidden = old.sheets[n].hidden; if (n === "Lists") s.rows = old.sheets[n].rows; }
    OD.raw.set(r[1], Buffer.from(init.body)); touch(r[1]); OD.books.set(r[1], nw); return J(out(OD.items.get(r[1]))); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/:]+)\/content$/))) return new Response(fileOf(r[1]));
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+?):?$/))) { const it = child(r[1], r[2].replace(/:$/, "")); return it ? J(out(it)) : J({}, 404); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)$/))) { const it = OD.items.get(r[1]); return it ? J(out(it)) : J({}, 404); }
  if ((r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets$/))) { const b = OD.books.get(r[1]); return b ? J({ value: Object.keys(b.sheets).map((n) => ({ id: b.sheets[n].id || (b.sheets[n].id = "sh" + (++OD.seq)), name: n, visibility: n === "Lists" ? "Hidden" : "Visible" })) }) : J({}, 404); }
  if ((r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/(create|close)Session$/))) { OD.sess = OD.sess || []; OD.sess.push(r[2]); return J({ id: "cluster=x&session=" + r[1] }, 201); }
  { const h = new Headers((init && init.headers) || {}); if (h.get("Authorization") !== "Bearer t") return J({}, 401); if (h.get("workbook-session-id")) OD.inSess = (OD.inSess || 0) + 1; if (OD.dead && m !== "GET") return new Promise(() => {}); }
  if (!(r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)(\/.*)?$/))) return J({ error: "fake graph: no route " + m + " " + pth }, 404);
  const b = OD.books.get(r[1]), s = b && (b.sheets[r[2]] || Object.values(b.sheets).find((x) => x.id === r[2])), rest = r[3] || "";
  if (!s) return J({ error: { code: "ItemNotFound" } }, 404);
  if (m !== "GET") touch(r[1]);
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
  if (OD.oneOnly && c1 > c0 && body.columnHidden !== undefined) return J({ error: { message: "one column only" } }, 400);
  if (OD.noHideAt === a[1] && body.columnHidden !== undefined) return J({ error: { message: "refused" } }, 400);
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

const waiting = async (id, file = "submission") => (await rows("SELECT todo, error FROM client_columns WHERE client_id = ? AND file = ?", id, file))[0];
const change = async (id, file, o) => { const x = await get(file, A, id); await A("columns.save", { client_id: id, file, hide: x.hide, add: x.add, lists: x.choices, seen: x.seen, ...o }); await settle(); };

S("1. The owner's case: a column off and two drop downs added, on a ledger that is there");
let C1, F1, s1;
{
  C1 = (await mkClient("Maple Eye Care", ["posting", "submission"], { columns: { submission: { hide: [], add: [], lists: {} }, posting: { hide: [], add: [], lists: {} } } })).client.id;
  F1 = booksOf(/^Submission Ledger - Maple/)[0].id; s1 = () => OD.books.get(F1).sheets.Ledger; const before = partOf(fileOf(F1), "Ledger").xml;
  await change(C1, "submission", { hide: ["CPT"], add: [{ h: "Dropdown test 1", k: "list", o: ["One", "Two & more"] }, { h: "Dropdown test 2", k: "yesno" }] });
  ok("CPT is gone and both titles are in at once", !seen(s1()).includes("CPT") && seen(s1()).includes("Dropdown test 1") && seen(s1()).includes("Dropdown test 2"), seen(s1()));
  ok("the choices are on the Lists tab", colVals(OD.books.get(F1).sheets.Lists, "O").join() === "One,Two & more" && colVals(OD.books.get(F1).sheets.Lists, "P").join() === "Yes,No");
  ok("a file written a moment ago is left alone, and it is not called an error", !OD.puts.length && (await waiting(C1)).todo === 1 && !(await waiting(C1)).error, await waiting(C1));
  await minute(); await minute(); const L = (h) => colL(colAt(s1(), h) + 1), a = L("Dropdown test 1"), b = L("Dropdown test 2");
  ok("then both are real drop downs", drops(F1, "Ledger").join("|") === `${a}3:${a}5002 Lists!$O$2:$O$31|${b}3:${b}5002 Lists!$P$2:$P$31`, [drops(F1, "Ledger"), await waiting(C1), seen(s1()).slice(-3), colAt(s1(), "Dropdown test 1"), colAt(s1(), "Dropdown test 2")]);
  ok("nothing is left to do", (await waiting(C1)).todo === 0 && !(await waiting(C1)).error, await waiting(C1));
  const after = partOf(fileOf(F1), "Ledger").xml, std = (x) => (x.match(/<dataValidation /g) || []).length; ok("the standard drop downs are all still there", std(after) === std(before) + 2 && Number(after.match(/<dataValidations [^>]*count="(\d+)"/)[1]) === std(after), [std(before), std(after)]);
  ok("the file still opens, with the same cells", openBook(fileOf(F1)).sheets.Ledger.rows[1].filter(Boolean).length === s1().rows[1].filter(Boolean).length && !!openBook(fileOf(F1)).sheets.Lists);
}
S("2. Later changes");
{
  const n = OD.puts.length; await change(C1, "submission", { add: [{ h: "Dropdown test 1", k: "list", o: ["One", "Two & more", "Three"] }, { h: "Dropdown test 2", k: "yesno" }] });
  ok("another choice: the Lists tab only, the file is not replaced", colVals(OD.books.get(F1).sheets.Lists, "O").join() === "One,Two & more,Three" && OD.puts.length === n && (await waiting(C1)).todo === 0, await waiting(C1));
  await change(C1, "submission", { add: [{ h: "Dropdown test 1", k: "list", o: ["One", "Two & more"] }] }); await minute(); await minute();
  ok("a drop down taken off is hidden and its rule goes", drops(F1, "Ledger").length === 1 && !seen(s1()).includes("Dropdown test 2"), [drops(F1, "Ledger"), await waiting(C1), seen(s1()).slice(-3), colAt(s1(), "Dropdown test 1"), colAt(s1(), "Dropdown test 2")]);
  await change(C1, "submission", { add: [{ h: "Dropdown test 1", k: "list", o: ["One", "Two & more"] }, { h: "Dropdown test 2", k: "text" }] }); await minute(); await minute();
  ok("back as Text: free typing", drops(F1, "Ledger").length === 1 && seen(s1()).includes("Dropdown test 2") && (await waiting(C1)).todo === 0, [drops(F1, "Ledger"), await waiting(C1), seen(s1()).slice(-3), colAt(s1(), "Dropdown test 1"), colAt(s1(), "Dropdown test 2")]);
}
S("3. Never over somebody's work");
{
  await change(C1, "posting", { add: [{ h: "Doctor", k: "list", o: ["A", "B"] }] }); const F2 = booksOf(/^Posting Ledger - Maple/)[0].id;
  OD.race = true; await minute(); await minute(); ok("changed between reading and saving: OneDrive says no, tried again", OD.puts.includes(F2)); await minute(); await minute(); ok("and it goes in after", drops(F2, "Ledger").length === 1 && (await waiting(C1, "posting")).todo === 0, await waiting(C1, "posting"));
  await change(C1, "posting", { add: [{ h: "Doctor", k: "list", o: ["A", "B"] }, { h: "Room", k: "yesno" }] }); OD.busy = F2; await minute(); await minute();
  const w = await waiting(C1, "posting"); ok("open in Excel: said why, nothing lost", w.todo === 1 && /open in Excel/.test(w.error) && seen(OD.books.get(F2).sheets.Ledger).includes("Room"), w);
  OD.busy = ""; for (let i = 0; i < 5; i++) await minute(); ok("closed: it goes in", drops(F2, "Ledger").length === 2 && (await waiting(C1, "posting")).todo === 0, drops(F2, "Ledger"));
}
S("5. The run after a save is cut off (Cloudflare gives it 30 seconds)");
{
  const g = await get("submission", A, C1), F3 = F1; OD.dead = true; await A("columns.save", { client_id: C1, file: "submission", hide: ["CPT", "Payer ID"], add: g.add, lists: { type: { off: [], add: ["Dropdown Test1"] }, mode: { off: ["Fax"], add: ["Dropdown Test 2"] } }, seen: g.seen }); await settle();
  OD.dead = false; ok("nothing is in yet, and it is still to do", !colVals(OD.books.get(F3).sheets.Lists, "I").includes("Dropdown Test1") && (await waiting(C1)).todo === 1);
  await minute(); const L = OD.books.get(F3).sheets.Lists; ok("the very next minute has it all: columns off, choices in", !seen(s1()).includes("Payer ID") && colVals(L, "I").includes("Dropdown Test1") && colVals(L, "C").includes("Dropdown Test 2") && !colVals(L, "C").includes("Fax") && !(await waiting(C1)).error, [await waiting(C1), colVals(L, "C"), colVals(L, "I")]);
  ok("many writes in one session, closed again", OD.inSess > 5 && OD.sess.filter((x) => x === "create").length >= OD.sess.filter((x) => x === "close").length && OD.sess.includes("close"), OD.sess);
}
S("6. OneDrive refuses to hide a column (a real client's ledger, 31 Dec 2026)");
{
  const g = await get("submission", A, C1); OD.oneOnly = true; OD.noHideAt = "G"; OD.calls.length = 0;
  await A("columns.save", { client_id: C1, file: "submission", hide: ["Account # / MRN", "Payer ID", "CPT", "Claim kind"], add: g.add, lists: { ...g.choices, type: { off: [], add: ["Dropdown Test9"] } }, seen: g.seen }); await settle(); await minute(); await minute();
  const h = seen(s1()); ok("the others are hidden all the same", !["Account # / MRN", "CPT", "Claim kind"].some((x) => h.includes(x)), h); ok("the refused one gets no width instead", OD.calls.some((x) => /range\(address='G:G'\)\/format$/.test(x)));
  ok("the choices are in", colVals(OD.books.get(F1).sheets.Lists, "I").includes("Dropdown Test9") && (await waiting(C1)).todo === 0, await waiting(C1)); OD.oneOnly = false; OD.noHideAt = "";
}
S("4. The appointment sheet");
{
  const c = (await mkClient("Cedar Eye Care", ["ev"], { columns: { ev: { hide: [], add: [{ h: "Called", k: "yesno" }], lists: {} } }, ev_make: { days: "1111100", per_location: false } })).client.id; for (let i = 0; i < 14; i++) await minute();
  const f = [...OD.items.values()].filter((x) => x.kind === "file" && OD.books.get(x.id) && Object.values(OD.books.get(x.id).sheets)[0].rows.some((r) => r.includes("Called"))), one1 = f.map((x) => drops(x.id, Object.keys(OD.books.get(x.id).sheets)[0]).length);
  ok("its own Yes / No column is a drop down in every sheet with a Lists tab", f.length > 0 && one1.every((n) => n === 1), one1); void c;
}
S("5. Ten patients typed by hand after the columns were changed, then a sync (owner, 31 Dec 2026)");
{
  const C = (await mkClient("Hollow Eye Care", ["submission"], { columns: { submission: { hide: [], add: [], lists: {} } } })).client.id;
  await change(C, "submission", { hide: ["Account # / MRN", "Payer ID", "CPT", "Clearinghouse batch #", "Payer claim # (ICN)", "Responsibility", "Claim kind", "Follow up after (days)"], add: [{ h: "Order ID", k: "text" }, { h: "Test Column", k: "text" }], lists: { type: { off: [], add: ["Dropdown Test1"] }, mode: { off: ["Fax"], add: ["Dropdown Test 2"] } } });
  for (let i = 0; i < 3; i++) await minute();
  const lg = (await lgs(C)).find((l) => l.kind === "submission"), bk = OD.books.get(lg.item_id), sh = bk.sheets.Ledger, h = seen(sh);
  ok("all eight columns are off, both new ones are there", !["Account # / MRN", "Payer ID", "CPT", "Clearinghouse batch #", "Payer claim # (ICN)", "Responsibility", "Claim kind", "Follow up after (days)"].some((x) => h.includes(x)) && h.includes("Order ID") && h.includes("Test Column"), h);
  ok("the sheet is locked again after the change", !!sh.prot); ok("the choices are in, Fax is out", colVals(bk.sheets.Lists, "I").includes("Dropdown Test1") && colVals(bk.sheets.Lists, "C").includes("Dropdown Test 2") && !colVals(bk.sheets.Lists, "C").includes("Fax"));
  ok("no change of a whole column was asked of OneDrive (its answer is too big, the run died there)", !OD.whole, OD.whole);
  await A("ledger.setMode", { id: lg.id, mode: "live", note: "Made-up rows only" });
  const day = Math.floor(NOW / 86400000) + 25569 - 1, cell = (r, k, v) => { r[colAt(sh, k)] = v; };
  for (let i = 1; i <= 10; i++) { const r = []; for (const [k, v] of Object.entries({ "Claim # / Invoice": "TEST-" + (900 + i), "Patient name": "Testpatient No" + i, DOS: day - 9, Location: "Main", Payer: "VSP", Billed: 100 + i, "Submission date": day, "Submission type": "Fresh claim", Mode: i === 2 ? "Dropdown Test 2" : "Electronic", Status: "Submitted", "Next step": "Submitted - AR follow up", Comment: "sent", "Submitted by (Emp ID)": i === 10 ? "Uma Submitter" : "U1", "Date worked": day, "Order ID": "ORD-" + i })) cell(r, k, v); sh.rows.push(Array.from(r, (v) => (v == null ? "" : v))); }
  NOW += 400000; const y = (await A("ledger.sync", { id: lg.id })).results[0], L = (await A("ledger.rows", { id: lg.id })).rows, by = (n) => L.find((r) => r.claim_no === "TEST-" + (900 + n));
  ok("all ten are read", y.ok && L.length === 10, y); ok("nine with an Emp ID went through", [1, 2, 3, 4, 5, 6, 7, 8, 9].every((n) => by(n).status !== "problem" && by(n).emp_id === "U1" && by(n).claim_id), L.map((r) => [r.claim_no, r.status, r.problem]));
  ok("a name instead of the Emp ID is told on the row, nothing is done with it", by(10).status === "problem" && /is not in Shastra/.test(by(10).problem) && !by(10).claim_id, by(10));
  ok("the nine claims are in Brahmastra", (await rows("SELECT COUNT(*) AS n FROM claims WHERE client_id = ?", C))[0].n === 9);
  const x10 = sh.rows.find((r) => r[colAt(sh, "Patient name")] === "Testpatient No10"); ok("the Excel says so too", /is not in Shastra/.test(cellOf(sh, x10, "Problem")));
  cell(x10, "Submitted by (Emp ID)", "U1"); NOW += 400000; await A("ledger.sync", { id: lg.id }); ok("with the Emp ID put in, the tenth goes through", (await rows("SELECT COUNT(*) AS n FROM claims WHERE client_id = ?", C))[0].n === 10);
}
const bad = results.filter((r) => !r.pass); console.log(`\n${results.length - bad.length} of ${results.length} passed`); if (bad.length) { for (const b of bad) console.log("FAILED: " + b.section + " / " + b.name); process.exit(1); } process.exit(0);
