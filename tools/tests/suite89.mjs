/* Suite 89 (2.131.0 / page 2.146.0): Eligibility Verification clients. Adding a client with only Eligibility Verification works
   (no follow-up, no AR target, a daily EV target, no location needed, the creator plus a second supervisor), the month's
   OneDrive folders (appointment sheets and QA, for the whole client or a location's own) are read by Brahmastra every hour,
   the new month's folder is found by its name, and the supervisors are reminded each morning until it is added.
   Made-up people and made-up patients only (a fake Microsoft Graph). */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 900))); };
const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8"), src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), readme = readmeAll();

// ---- a fake OneDrive: folders, files, sheets; share links resolve by the link ----
const OD = { items: new Map(), kids: new Map(), sheets: new Map(), csv: new Map(), calls: [] };
const item = (id, name, parent, extra = {}) => { const it = { id, name, webUrl: "https://od.example/" + id, parentReference: { driveId: "d1", id: parent }, ...extra }; OD.items.set(id, it);
  if (parent) OD.kids.set(parent, [...(OD.kids.get(parent) || []).filter((k) => k.id !== id), it]); return it; };
const folder = (id, name, parent) => item(id, name, parent, { folder: { childCount: 0 } });
const file = (id, name, parent, etag) => item(id, name, parent, { file: {}, eTag: etag || "e1" });
const unfile = (id) => { const it = OD.items.get(id); OD.items.delete(id); OD.kids.set(it.parentReference.id, (OD.kids.get(it.parentReference.id) || []).filter((k) => k.id !== id)); };
const linkOf = (id) => "https://purview-my.sharepoint.example/:f:/g/personal/x/" + id;
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const graph = async (url, init = {}) => {
  const u = new URL(url), m = (init.method || "GET").toUpperCase(), p = decodeURIComponent(u.pathname.replace(/^\/v1\.0/, ""));
  OD.calls.push(m + " " + p); let r;
  if ((r = p.match(/^\/shares\/u!([^/]+)\/driveItem$/))) {
    const link = Buffer.from(r[1].replace(/_/g, "/").replace(/-/g, "+"), "base64").toString("utf8"), id = link.split("/").pop();
    return OD.items.has(id) ? J(OD.items.get(id)) : J({ error: "nf" }, 404);
  }
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/children$/))) return OD.gone === r[1] ? J({ error: { code: "itemNotFound", message: "The resource could not be found." } }, 404) : J({ value: OD.kids.get(r[1]) || [] });
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/content$/))) return OD.csv.has(r[1]) ? new Response(OD.csv.get(r[1]), { status: 200 }) : J({ error: "nf" }, 404);
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets$/))) return J({ value: (OD.sheets.get(r[1]) || []).map((s) => ({ id: s.id, name: s.name, visibility: s.hidden ? "Hidden" : "Visible" })) });
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/usedRange\(valuesOnly=true\)$/))) { const s = (OD.sheets.get(r[1]) || []).find((x) => x.id === r[2]); if (s && s.big) return J({ error: { code: "RangeExceedsLimit", message: "The cell count in the range has exceeded the maximum supported number." } }, 400); return s ? J({ values: s.values }) : J({ error: "nf" }, 404); }
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/range\(address='A(\d+):CZ(\d+)'\)$/))) { const s = (OD.sheets.get(r[1]) || []).find((x) => x.id === r[2]); const n = Number(r[4]) - Number(r[3]) + 1;
    return J({ values: Array.from({ length: n }, (_, i) => s.values[Number(r[3]) - 1 + i] || ["", ""]) }); }
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)$/))) return OD.items.has(r[1]) ? J(OD.items.get(r[1])) : J({ error: "nf" }, 404);
  return J({ error: "not faked: " + m + " " + p }, 404);
};
const mails = [];
const fetchMock = async (url, init) => {
  if (url.includes("login.microsoftonline.com")) return J({ access_token: "t" });
  if (url.includes("graph.microsoft.com")) return graph(url, init);
  if (url.includes("api.resend.com") || url.includes("sendgrid") || url.includes("mail")) { mails.push(JSON.parse(init.body || "{}")); return J({ id: "m" + mails.length }); }
  return J({ ok: false }, 404);
};
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|OneDrive|5 PM|Ledger|QA|EV )/.test(String(a[0]))) return; _log(...a); };
// 9 December 2026, 10:00 in India
const T0 = Date.UTC(2026, 11, 9, 4, 30);
const realNow = Date.now; Date.now = () => T0;
const rig = await makeRig({ envExtra: { MS_TENANT_ID: "t", MS_CLIENT_ID: "c", MS_CLIENT_SECRET: "s" }, fetchMock });
Date.now = () => T0;
const { as, tryOp, sha, app } = rig;
const DB = rig.backend.env.DB, sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
let A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
const relog = async () => { A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token); };
for (const [f, l] of [["Tara", "Lead"], ["Vik", "Lead"]]) await A("users.save", { first_name: f, last_name: l, email: f.toLowerCase() + ".lead@purview-healthcare.com", designation: "Team Lead", role: "supervisor", capacity: 40, active: true });
const users = (await A("users.list")).users;
const me = (await A("auth.me")).user;
const sups = ["Tara Lead", "Vik Lead"].map((n) => users.find((u) => u.name === n));
const biller = users.find((u) => u.active && u.role === "user");
await sql("UPDATE users SET emp_id = 'EV901' WHERE id = ?", biller.id);
await sql("UPDATE users SET emp_id = 'EV902' WHERE id = ?", sups[1].id);
const cron = async () => { const waits = []; await rig.worker.default.scheduled({ cron: "0 * * * *" }, rig.backend.env, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits); };

const PROD_HEAD = ["Appointment Date", "Employee ID", "Patient Name", "Primary Insurance", "Form Type", "Status", "Est Plan Entry Time (h:mm)"];
const QA_HEAD = ["Audit Date", "Employee ID", "Auditor", "Patient Name", "Score", "Result", "Error"];
// the December folders: Appointments Dec 2026 (two sheets in a workbook, one hidden, and a CSV), QA Dec 2026
folder("root", "EV", null); folder("cl1", "Smile Dental", "root");
folder("pdec", "Appointments Dec 2026", "cl1"); folder("qdec", "QA Dec 2026", "cl1");
file("wb1", "Dec 01.xlsx", "pdec", "a1");
OD.sheets.set("wb1", [
  { id: "s1", name: "Sheet1", values: [["Smile Dental appointment sheet"], PROD_HEAD, ["2026-12-01", "EV901", "Test Patient A", "Test Payer", "Full", "Done", "0:20"], ["2026-12-01", "EV902", "Test Patient B", "Test Payer", "Full", "Done", "0:15"], ["2026-12-01", "", "Test Patient C", "Test Payer", "Full", "Done", "0:10"]] },
  { id: "s2", name: "Old", hidden: true, values: [PROD_HEAD, ["2026-12-01", "EV901", "Hidden Patient", "X", "Full", "Done", "0:20"]] },
]);
file("csv1", "Dec 02.csv", "pdec", "c1");
OD.csv.set("csv1", PROD_HEAD.join(",") + "\n2026-12-02,EV901,\"Test, Patient D\",Test Payer,Full,Done,0:30\n");
file("wbq", "QA Dec.xlsx", "qdec", "q1");
OD.sheets.set("wbq", [{ id: "s1", name: "Audits", values: [QA_HEAD, ["2026-12-01", "EV901", "Test Auditor", "Test Patient A", "100%", "Pass", ""]] }]);
file("junk", "notes.docx", "pdec", "x");

S("1. The page: adding an EV-only client no longer sends you back to Manage");
{
  ok("the profile carries the EV supervisors (the cause of the crash)", /ev: pick\("ev_mode", "ev_lead", "ev_backup"\)/.test(src));
  ok("the form reads f.resp[s] safely", /if \(!\(f\.resp\[s\] && f\.resp\[s\]\.lead\)\)/.test(src));
  ok("the creator is the accountable EV supervisor on a new client", /p\.resp\.ev = \{ \.\.\.p\.resp\.ev, lead: me\.id \}/.test(src));
  ok("a daily EV target, 25 to start", /p\.targets = \{ \.\.\.p\.targets, ev: 25 \}/.test(src) && /label="Daily EV target"/.test(src));
  ok("no follow-up for EV only", /None: EV has no follow-up/.test(src));
  ok("location optional for every client (2.153.0)", !/m\.push\("a location"\)/.test(src) && /Optional\. Only one place\? Leave it empty/.test(src));
  ok("EV: one supervisor, two more optional (2.153.0; in RACI › Accountable since 2.259.0)", /ev \? "Supervisor…" : "Team lead…"/.test(src) && /<th>Backup 1<\/th><th>Backup 2<\/th>/.test(src) && /all three get the month-end reminder/.test(src));
  ok("a new EV client does not need the folder (optional, 2.153.0)", !/m\.push\("this month's appointment sheets folder/.test(src) && /optional: add them now or later on the client card/.test(src));
  ok("folders for the whole client and, optionally, each location", /Whole client: appointment sheets folder \(production\)/.test(src) && /A location keeps its own sheets\?/.test(src));
  ok("the save sends ev_folders and says any that did not open", /ev_folders: isNew && f\.scope\.includes\("ev"\)/.test(src) && /r\.ev_warnings/.test(src));
  ok("the client card has the EV folders box", /function ClientEvFolders\(/.test(src) && /const ev = \(c\.scope_of_work \|\| \[\]\)\.includes\("ev"\)/.test(src) && /\{ev && <details className="fold" open=\{evOnlyScope\(c\.scope_of_work\)\}>[^\n]*<ClientEvFolders c=\{c\} me=\{me\} \/>/.test(src));
  ok("an EV-only client has no AR QA tracker or ledgers on its card", /if \(!evOnlyScope\(scope\)\) lines\.ar\.push\(\{ id: "qa_ar"/.test(src) && /if \(has\("posting"\)\)/.test(src) && /if \(has\("submission"\)\)/.test(src) && /!evOnlyScope\(c\.scope_of_work\) && <ClientQa/.test(src));
  ok("the card turns red with the month's links needed", /ev-need/.test(src) && /folder links needed/.test(src));
  ok("a help topic", /id: "evfolders"/.test(src));
  ok("plain change-history labels", /"ev\.folder": "Set a client's EV folder"/.test(src) && /"ev\.folderRemove": "Took off a client's EV folder"/.test(src));
}

S("2. Adding an EV-only client: no location, two supervisors, a target");
let cid;
{
  const base = { name: "Smile Dental", code: "SMD", profile: { scope: ["ev"], targets: { ev: 25 }, tat: {}, resp: { ev: { lead: me.id, backup: "", backup2: "" } } } };
  const e1 = await tryOp(() => A("clients.save", { ...base, profile: { ...base.profile, targets: {} } }));
  ok("one supervisor is enough (2.153.0): only the target is asked for here", !e1.ok && !/second supervisor/.test(e1.e) && /daily target/.test(e1.e), e1 && e1.e);
  ok("no location is not asked for", e1 && !/location/.test(e1.e), e1 && e1.e);
  const e2 = await tryOp(() => A("clients.save", { ...base, profile: { ...base.profile, targets: {}, resp: { ev: { lead: me.id, backup: sups[0].id } } } }));
  ok("the daily EV target is needed", !e2.ok && /daily target for Eligibility Verification/.test(e2.e), e2 && e2.e);
  const eAr = await tryOp(() => A("clients.save", { name: "Plain AR Co", profile: { scope: ["ar"], targets: { ar: 40 }, resp: { ar: { lead: me.id } } } }));
  ok("an AR client with no location is made (the client is the one place, 2.153.0)", eAr.ok && !!(eAr.r && eAr.r.client && eAr.r.client.id), eAr && eAr.e);
  const r = await A("clients.save", { ...base, profile: { ...base.profile, resp: { ev: { lead: me.id, backup: sups[0].id, backup2: sups[1].id } } },
    ev_folders: [{ location: "", kind: "prod", link: linkOf("pdec") }, { location: "", kind: "qa", link: linkOf("qdec") }, { location: "", kind: "qa", link: "" }] });
  cid = r.client.id;
  ok("created with no location", !!cid && (await rows("SELECT COUNT(*) AS n FROM locations WHERE client_id = ?", cid))[0].n === 0, r);
  ok("no folder warnings", Array.isArray(r.ev_warnings) && r.ev_warnings.length === 0, r.ev_warnings);
  // 2.133.1: the save answers at once; the sheets are read after it (ctx.waitUntil, else the hourly job). A folder of many daily
  // sheets kept the page on Saving… for minutes.
  ok("the save does not wait for the sheets (nothing read yet)", (await rows("SELECT COUNT(*) AS n FROM dentalev_rows WHERE client_id = ?", cid))[0].n === 0
    && (await rows("SELECT read_at FROM ev_folders WHERE client_id = ?", cid)).every((x) => x.read_at == null));
  { const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
    ok("the server reads them after the answer (ctx.waitUntil) on the client save and the folder save", /function evReadLater\(env, ctx, ids, tok\)[\s\S]{0,200}ctx\.waitUntil/.test(W) && /evReadLater\(env, ctx, readIds, tok\)/.test(W) && /evReadLater\(env, ctx, \[r\.id\], null\)/.test(W)); }
  await A("evfolders.read", { client_id: cid, force: true });
  const c = (await rows("SELECT * FROM clients WHERE id = ?", cid))[0];
  ok("the three supervisors are kept", c.ev_mode === "person" && c.ev_lead === me.id && c.ev_backup === sups[0].id && c.ev_backup2 === sups[1].id, c);
  ok("the EV target is kept", JSON.parse(c.targets_json).ev === 25, c.targets_json);
  { const ff = await rows("SELECT ff.name, f.web_url FROM ev_folder_files ff JOIN ev_folders f ON f.id = ff.folder_id WHERE f.client_id = ? AND f.web_url <> ''", cid);
    const lk = (await A("dentalev.rows", { client_id: cid, month: "2026-12" })).links || {};
    ok("each sheet read has its own link to open it (2.135.6)", ff.length > 0 && ff.every((x) => lk[x.name] === x.web_url.replace(/\/+$/, "") + "/" + encodeURIComponent(x.name)), [ff.length, Object.keys(lk).length]); }
  const gaps = (await A("clients.list")).clients.find((x) => x.id === cid);
  ok("the profile is complete (no missing location)", gaps && !(gaps.profile_gaps || []).some((g) => /location/.test(g)), gaps && gaps.profile_gaps);
}

S("3. The folders are read: rows, employee IDs, data issues");
{
  const fs_ = await rows("SELECT * FROM ev_folders WHERE client_id = ? ORDER BY kind", cid);
  ok("two folders for December: appointment sheets and QA", fs_.length === 2 && fs_.every((f) => f.month === "2026-12" && f.drive_id === "d1") && fs_.map((f) => f.kind).join() === "prod,qa", fs_);
  const pr = await rows("SELECT * FROM dentalev_rows WHERE client_id = ? ORDER BY day, patient", cid);
  ok("production rows from the workbook and the CSV (hidden sheet and .docx skipped)", pr.length === 4 && !pr.some((x) => x.patient === "Hidden Patient"), pr.map((x) => x.patient));
  ok("the employee ID finds the person", pr.find((x) => x.patient === "Test Patient A").user_id === biller.id);
  ok("a row with no employee ID goes under Data issues", pr.find((x) => x.patient === "Test Patient C").issue !== "");
  ok("CSV quotes are read", pr.some((x) => x.patient === "Test, Patient D" && x.mins === 30));
  ok("each row says the folder file it came from", pr.every((x) => /^EV folder: Dec 0[12]\.(xlsx|csv)$/.test(x.file)), pr.map((x) => x.file));
  const qa = await rows("SELECT * FROM dentalev_qa WHERE client_id = ?", cid);
  ok("QA rows from the QA folder", qa.length === 1 && qa[0].score === 100, qa);
  const prod = fs_.find((f) => f.kind === "prod");
  ok("the folder keeps its totals", prod.files_n === 2 && prod.rows_n === 3 && prod.issues_n === 1 && prod.read_error === "", prod);
  const l = await A("evfolders.list", { client_id: cid });
  ok("the card list: December, both folders, nothing needed, can edit", l.month === "2026-12" && l.folders.length === 2 && !l.needs_prod && l.can_edit && l.files[prod.id].length === 2, l);
  const audit = (await rows("SELECT detail FROM audit_log WHERE action = 'ev.folder' AND client_id = ?", cid)).map((x) => x.detail);
  ok("the change history says the folders were set", audit.length === 2 && audit.some((d) => /Appointment sheets folder for 2026-12 set to Appointments Dec 2026/.test(d)), audit);
}

S("4. Every hour: only changed sheets are read again; a sheet taken out takes its rows out");
{
  OD.calls.length = 0;
  Date.now = () => T0 + 60 * 60000; await cron();
  ok("nothing changed: the workbook is not opened again", !OD.calls.some((c) => /wb1\/workbook/.test(c)), OD.calls);
  OD.sheets.get("wb1")[0].values.push(["2026-12-03", "EV901", "Test Patient E", "Test Payer", "Full", "Done", "0:20"]);
  file("wb1", "Dec 01.xlsx", "pdec", "a2");
  Date.now = () => T0 + 120 * 60000; await cron();
  ok("a changed sheet is read again", (await rows("SELECT COUNT(*) AS n FROM dentalev_rows WHERE client_id = ? AND issue = ''", cid))[0].n === 4);
  unfile("csv1");
  const r = await A("evfolders.read", { client_id: cid, force: true });
  ok("Read now works", r.ok && r.folders.length === 2 && r.folders.every((f) => !f.error), r);
  ok("the CSV's rows left with it", !(await rows("SELECT patient FROM dentalev_rows WHERE client_id = ?", cid)).some((x) => x.patient === "Test, Patient D"));
  const f = (await rows("SELECT * FROM ev_folders WHERE client_id = ? AND kind = 'prod'", cid))[0];
  ok("totals follow", f.files_n === 1 && f.rows_n === 3, f);
}

S("5. A location's own folder; links that are not folders");
let cid2, locN;
{
  folder("cl2", "Bright Dental", "root"); folder("pnorth", "North Dec 2026", "cl2"); folder("pall", "Bright Dec 2026", "cl2");
  file("wbn", "N1.xlsx", "pnorth", "n1");
  OD.sheets.set("wbn", [{ id: "s1", name: "S", values: [[...PROD_HEAD, "Location"], ["2026-12-04", "EV901", "Test Patient N", "P", "Full", "Done", "0:20", "Somewhere else"]] }]);
  file("afile", "just a file.xlsx", "cl2", "f");
  const r = await A("clients.save", { name: "Bright Dental", locations: ["North", "South"], profile: { scope: ["ev", "ar"], targets: { ev: 30, ar: 40 }, tat: {}, resp: { ev: { lead: me.id, backup: sups[0].id }, ar: { lead: me.id } } },
    ev_folders: [{ location: "North", kind: "prod", link: linkOf("pnorth") }, { location: "", kind: "prod", link: linkOf("afile") }, { location: "Nowhere", kind: "qa", link: linkOf("pall") }] });
  cid2 = r.client.id;
  await A("evfolders.read", { client_id: cid2, force: true });
  ok("the client is made even when a folder link is wrong", !!cid2);
  ok("a file link is refused: a folder is needed", r.ev_warnings.some((w) => /a file, not a folder/.test(w)), r.ev_warnings);
  ok("an unknown location is said", r.ev_warnings.some((w) => /No location Nowhere/.test(w)), r.ev_warnings);
  locN = (await rows("SELECT id FROM locations WHERE client_id = ? AND name = 'North'", cid2))[0].id;
  const f = (await rows("SELECT * FROM ev_folders WHERE client_id = ?", cid2));
  ok("North's own folder is kept for North", f.length === 1 && f[0].location_id === locN, f);
  const pr = await rows("SELECT * FROM dentalev_rows WHERE client_id = ?", cid2);
  ok("a row from North's folder counts for North", pr.length === 1 && pr[0].location === "North" && pr[0].file === "EV folder: North / N1.xlsx", pr);
  const s = await A("evfolders.save", { client_id: cid2, kind: "prod", month: "2026-12", link: linkOf("pall") });
  ok("the whole-client folder is added from the card; its sheets are read after the answer", s.ok && s.folder.name === "Bright Dec 2026" && s.read === null, s);
  const rd = (await A("evfolders.read", { client_id: cid2, force: true })).folders.find((x) => x.id === s.folder.id);
  ok("read: the whole-client folder has no sheets of its own", rd && rd.files === 0, rd);
  const bad = await tryOp(() => A("evfolders.save", { client_id: cid2, kind: "prod", month: "2026-12", link: "not a link" }));
  ok("a link must start with https://", !bad.ok && /https:\/\//.test(bad.e));
  const tok = (await login(biller.email, "brahmastra-demo").catch(() => null));
  if (tok && tok.token) { const e = await tryOp(() => as(tok.token)("evfolders.save", { client_id: cid2, kind: "qa", link: linkOf("pall") })); ok("a biller cannot set EV folders", !e.ok && /supervisors|denied|not allowed|scope/i.test(e.e), e && e.e); }
  else ok("a biller cannot set EV folders (checked on the server)", /Only the client's supervisors set its EV folders/.test(W));
}

S("6. A new month: last month kept and still read until the 5th, the new folder found by name, a reminder until added");
{
  folder("pjan", "Appointments Jan 2027", "cl1");
  file("wbj", "Jan 02.xlsx", "pjan", "j1");
  OD.sheets.set("wbj", [{ id: "s1", name: "S", values: [PROD_HEAD, ["2027-01-02", "EV901", "Test Patient J", "P", "Full", "Done", "0:20"]] }]);
  // 2 January 2027, 08:30 in India: before the reminder hour
  const jan2 = Date.UTC(2027, 0, 2, 3, 0);
  OD.sheets.get("wb1")[0].values.push(["2026-12-31", "EV901", "Test Patient Late", "Test Payer", "Full", "Done", "0:20"]);
  file("wb1", "Dec 01.xlsx", "pdec", "a3");
  Date.now = () => jan2; await relog(); await cron();
  const jf = await rows("SELECT * FROM ev_folders WHERE client_id = ? AND month = '2027-01'", cid);
  ok("January's appointment sheets folder found by name", jf.length === 1 && jf[0].kind === "prod" && jf[0].found_by === "auto" && jf[0].name === "Appointments Jan 2027", jf);
  ok("its sheet is read", (await rows("SELECT COUNT(*) AS n FROM dentalev_rows WHERE client_id = ? AND month = '2027-01'", cid))[0].n === 1);
  ok("December's folder is still read on the 2nd (a late entry counts)", (await rows("SELECT COUNT(*) AS n FROM dentalev_rows WHERE client_id = ? AND patient = 'Test Patient Late'", cid))[0].n === 1);
  ok("no QA folder named for January: not made up", !jf.some((f) => f.kind === "qa"));
  const l = await A("evfolders.list", { client_id: cid });
  ok("the card: January, December under history, read until the 5th", l.month === "2027-01" && l.history.length === 2 && l.history.every((f) => f.month === "2026-12") && l.prev_read_until === 5 && !l.needs_prod, l);
  ok("no reminder before 9 AM", (await rows("SELECT COUNT(*) AS n FROM user_notices WHERE client_id = ? AND text LIKE 'Add %EV folder links%'", cid2))[0].n === 0);
  // 10:00 in India: Bright Dental has no January folder (its name carries no match)
  Date.now = () => jan2 + 90 * 60000; mails.length = 0; await cron();
  const n2 = await rows("SELECT user_id, text, view FROM user_notices WHERE client_id = ? AND text LIKE 'Add %EV folder links%'", cid2);
  ok("the EV supervisors get a bell to add January's links", n2.length === 2 && n2.every((x) => /Add January's EV folder links for Bright Dental/.test(x.text) && x.view === "clients") && new Set(n2.map((x) => x.user_id)).has(me.id), n2);
  ok("Smile Dental (folder found) gets none", (await rows("SELECT COUNT(*) AS n FROM user_notices WHERE client_id = ? AND text LIKE 'Add January%'", cid))[0].n === 0);
  Date.now = () => jan2 + 150 * 60000; await cron();
  ok("once a day only", (await rows("SELECT COUNT(*) AS n FROM user_notices WHERE client_id = ? AND text LIKE 'Add %EV folder links%'", cid2))[0].n === 2);
  const l2 = await A("evfolders.list", { client_id: cid2 });
  ok("Bright Dental's card is red: January's links needed", l2.needs_prod && l2.folders.length === 0 && l2.history.length === 2, l2);
  // 3 January: added, no more reminders
  folder("pjanb", "Bright Jan 2027", "cl2");
  const jan3 = Date.UTC(2027, 0, 3, 5, 0); Date.now = () => jan3; await relog();
  await A("evfolders.save", { client_id: cid2, kind: "prod", month: "2027-01", link: linkOf("pjanb") });
  await cron();
  ok("added: no reminder the next day", (await rows("SELECT COUNT(*) AS n FROM user_notices WHERE client_id = ? AND text LIKE 'Add %EV folder links%'", cid2))[0].n === 2);
  // 6 January: December is no longer read
  OD.sheets.get("wb1")[0].values.push(["2026-12-31", "EV901", "Test Patient Too Late", "Test Payer", "Full", "Done", "0:20"]);
  file("wb1", "Dec 01.xlsx", "pdec", "a4");
  Date.now = () => Date.UTC(2027, 0, 6, 5, 0); await relog(); await cron();
  ok("after the 5th last month's folder is history only", (await rows("SELECT COUNT(*) AS n FROM dentalev_rows WHERE patient = 'Test Patient Too Late'"))[0].n === 0);
}

S("6b. New year: folders kept by year (2026 > Great Falls > 12. December) are found under 2027 (22 Dec 2026)");
{
  folder("y26", "2026", "cl2"); folder("gf26", "Great Falls", "y26"); folder("d26", "12. December", "gf26");
  folder("y27", "2027", "cl2"); folder("gf27", "Great Falls", "y27"); folder("j27", "01. January", "gf27");
  folder("br27", "Brambleton", "y27"); folder("j27b", "01. January", "br27");   // the other town's January must not be taken
  Date.now = () => Date.UTC(2027, 0, 6, 6, 0); await relog();
  await sql("DELETE FROM ev_folders WHERE client_id = ?", cid2);
  await sql("INSERT INTO ev_folders (id, client_id, location_id, month, kind, link, drive_id, item_id, name, web_url, found_by, set_by_name, set_at) VALUES ('evy', ?, '', '2026-12', 'prod', '', 'd1', 'd26', '12. December', '', 'hand', 'Test', 1)", cid2);
  await cron();
  const f = await rows("SELECT * FROM ev_folders WHERE client_id = ? AND month = '2027-01'", cid2);
  ok("January is found under 2027, same town", f.length === 1 && f[0].item_id === "j27" && f[0].name === "01. January" && f[0].found_by === "auto", f);
  // the next month in the same year: "01. January" to "02. February"
  folder("f27", "02. February", "gf27"); Date.now = () => Date.UTC(2027, 1, 2, 6, 0); await relog(); await cron();
  const f2 = await rows("SELECT * FROM ev_folders WHERE client_id = ? AND month = '2027-02'", cid2);
  ok("and February next to January", f2.length === 1 && f2[0].item_id === "f27", f2);
  Date.now = () => Date.UTC(2027, 0, 6, 5, 0); await relog();
}

S("6c. Next month's links added ahead; a sheet too big to send whole; a folder deleted in OneDrive (owner, 22 Dec 2026)");
{
  Date.now = () => Date.UTC(2026, 11, 22, 6, 0); await relog();
  folder("cl3", "Ahead Dental", "root"); folder("a26", "12. December", "cl3"); folder("a27", "01. January", "cl3"); folder("y27v", "2027", "cl3");
  file("ad", "Dec 21.xlsx", "a26", "d1"); OD.sheets.set("ad", [{ id: "s1", name: "S", big: true, values: [PROD_HEAD, ["2026-12-21", "EV901", "Test Patient P", "P", "Full", "Done", "0:20"], ...Array.from({ length: 2100 }, (_, i) => (i === 2099 ? ["2026-12-21", "EV902", "Test Patient Last", "P", "Full", "Done", "0:20"] : ["", "", ""]))] }]);
  file("aj", "Jan 04.xlsx", "a27", "j1"); OD.sheets.set("aj", [{ id: "s1", name: "S", values: [PROD_HEAD, ["2027-01-04", "EV901", "Test Patient Q", "P", "Full", "Done", "0:20"]] }]);
  const cid3 = (await A("clients.save", { name: "Ahead Dental", locations: ["North"], profile: { scope: ["ev"], targets: { ev: 30 }, tat: {}, resp: { ev: { lead: me.id, backup: sups[0].id } } } })).client.id;
  const cnt = async (m) => (await rows("SELECT COUNT(*) AS n FROM dentalev_rows WHERE client_id = ? AND month = ? AND issue = ''", cid3, m))[0].n;
  await A("evfolders.save", { client_id: cid3, kind: "prod", month: "2026-12", link: linkOf("a26") });
  await A("evfolders.read", { client_id: cid3, force: true });
  ok("a sheet too big to send whole is read in parts, to its last row", (await cnt("2026-12")) === 2, await rows("SELECT name, rows_n, error FROM ev_folder_files WHERE name = 'Dec 21.xlsx'"));
  const s = await A("evfolders.save", { client_id: cid3, kind: "prod", month: "2027-01", link: linkOf("a27") });
  await A("evfolders.read", { client_id: cid3, force: true }); await cron();
  const l = await A("evfolders.list", { client_id: cid3 });
  ok("January's link saved in December: December's folder and rows stay", s.ahead && l.month === "2026-12" && l.next === "2027-01" && l.folders.length === 1 && l.folders[0].name === "12. December" && l.next_folders.length === 1 && l.next_folders[0].name === "01. January" && (await cnt("2026-12")) === 2, l);
  ok("January's sheets are read before the 1st too (owner, 22 Dec 2026, 2.214.0)", (await cnt("2027-01")) === 1 && l.next_folders[0].read_at > 0);
  const far = await tryOp(() => A("evfolders.save", { client_id: cid3, kind: "prod", month: "2027-02", link: linkOf("a27") }));
  ok("only one month ahead", !far.ok && /next month/.test(far.e), far.e);
  // this month taken off, next month's kept: the card is calm and nobody is reminded (owner, 22 Dec 2026, Costa)
  { const f12 = await rows("SELECT * FROM ev_folders WHERE client_id = ? AND month = '2026-12'", cid3); await sql("DELETE FROM ev_folders WHERE client_id = ? AND month = '2026-12'", cid3);
    const n0 = async () => (await rows("SELECT COUNT(*) AS n FROM ev_reminders WHERE client_id = ?", cid3))[0].n, was = await n0(); await cron();
    const c1 = await A("evfolders.list", { client_id: cid3 });
    ok("December off, January in: not red, no reminder", f12.length === 1 && !c1.needs_prod && c1.folders.length === 0 && c1.next_folders.length === 1 && (await n0()) === was, c1);
    const f1 = await rows("SELECT * FROM ev_folders WHERE client_id = ? AND month = '2027-01'", cid3); await sql("DELETE FROM ev_folders WHERE client_id = ? AND month = '2027-01'", cid3); await cron();
    ok("neither month in: red, and reminded", (await A("evfolders.list", { client_id: cid3 })).needs_prod && (await n0()) === was + 1);
    for (const f of [...f12, ...f1]) await sql(`INSERT INTO ev_folders (${Object.keys(f).join(",")}) VALUES (${Object.keys(f).map(() => "?").join(",")})`, ...Object.values(f)); }
  // the folder is deleted in OneDrive: said in plain words, rows stay
  OD.kids.delete("a26"); const real = OD.gone; OD.gone = "a26";
  await A("evfolders.read", { client_id: cid3, force: true });
  const g = (await A("evfolders.list", { client_id: cid3 })).folders[0];
  ok("a deleted folder says so in plain words; its rows stay", /^Folder not found in OneDrive/.test(g.read_error) && (await cnt("2026-12")) === 2, g.read_error);
  // QA kept in a year folder and one already named January go on by themselves
  await sql("INSERT INTO ev_folders (id, client_id, location_id, month, kind, link, drive_id, item_id, name, web_url, found_by, set_by_name, set_at) VALUES ('evq', ?, '', '2026-12', 'qa', 'x', 'd1', 'y27v', '2027', '', '', 'Test', 1)", cid3);
  Date.now = () => Date.UTC(2027, 0, 1, 6, 0); await relog(); await cron();
  const j = await rows("SELECT kind, name, found_by, item_id FROM ev_folders WHERE client_id = ? AND month = '2027-01' ORDER BY kind", cid3);
  ok("on the 1st: January is read; the year folder goes on", (await cnt("2027-01")) === 1 && j.length === 2 && j[0].item_id === "a27" && j[1].item_id === "y27v" && j[1].found_by === "auto", j);
  OD.gone = real; Date.now = () => Date.UTC(2027, 0, 6, 5, 0); await relog();
  ok("the card has the month to pick and Add next month's links", /aria-label="Month"/.test(src) && /Add \{nl\} folder links/.test(src));
}

S("7. Taking a folder off; AR places leave EV-only clients out");
{
  const f = (await rows("SELECT * FROM ev_folders WHERE client_id = ? AND month = '2027-01'", cid))[0];
  await A("evfolders.remove", { id: f.id });
  ok("the folder and its rows are gone", (await rows("SELECT COUNT(*) AS n FROM ev_folders WHERE id = ?", f.id))[0].n === 0 && (await rows("SELECT COUNT(*) AS n FROM dentalev_rows WHERE client_id = ? AND month = '2027-01'", cid))[0].n === 0);
  ok("the change history says so", (await rows("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'ev.folderRemove'"))[0].n === 1);
  ok("the AR QA tracker job skips EV-only clients", /sc\.length && sc\.every\(\(k\) => k === "ev"\)/.test(W) && (await rows("SELECT COUNT(*) AS n FROM qa_trackers WHERE client_id = ?", cid))[0].n === 0);
  ok("EV people can use the folder ops", /EV_ALLOWED[^\n]*evfolders/.test(W));
}

S("8. The rules are written down");
{
  ok("the EV rules say how the folders work", /appointment sheets folder/i.test(readme) && /5th/.test(readme) && /9 AM/.test(readme) && /found by (its )?name/i.test(readme));
  ok("the EV rules say an EV-only client needs no location and no follow-up", /Eligibility Verification only[\s\S]{0,400}(no|not need a) location/i.test(readme) || /EV-only client[\s\S]{0,300}location/i.test(readme));
}

Date.now = realNow;
S("Change a saved folder (2.133.1)");
{
  ok("each saved folder has Change: another link, or another location / sheet type", /title="Paste another folder link, or move it to another location" onClick=\{\(\) => setEdit\(\{ location_id: f\.location_id \|\| "", kind: f\.kind, link: f\.link \|\| "", month: f\.month, from: f \}\)\}>Change<\/button>/.test(src));
  ok("moved to another place: the old folder is taken off, so no sheet counts twice", /edit\.from && \(\(edit\.from\.location_id \|\| ""\) !== \(edit\.location_id \|\| ""\) \|\| edit\.from\.kind !== edit\.kind\)\) await rpc\("evfolders\.remove", \{ id: edit\.from\.id \}\)/.test(src));
  ok("a new link for the same place replaces the old one (one folder per place, month and kind)", /SELECT id FROM ev_folders WHERE client_id = \? AND location_id = \? AND month = \? AND kind = \?/.test(W));
}

S("First names matched in the EV supervisor's span; empty rows skipped (2.133.2)");
{
  // made-up people: under me (the client's EV lead) by Reports to, two levels; one outside; two with the same first name
  for (let i = 1; i <= 5; i++) await A("users.save", { first_name: "Span" + i, last_name: "Testperson", email: "span" + i + ".test@purview-healthcare.com", designation: "Agent", role: "user", capacity: 40, active: true });
  const all5 = (await A("users.list")).users, pool = [1, 2, 3, 4, 5].map((i) => all5.find((u) => u.email === "span" + i + ".test@purview-healthcare.com"));
  const set = (u, name, emp, boss) => sql("UPDATE users SET name = ?, emp_id = ?, reports_to_name = ? WHERE id = ?", name, emp, boss, u.id);
  await set(pool[0], "Chaitanya Testrao", "EV951", me.name);
  await set(pool[1], "Yugandhar Testkumar", "EV952", "Chaitanya Testrao");
  await set(pool[2], "Manasvi Testshah", "EV953", "Someone Else Entirely");
  await set(pool[3], "Sam Testone", "EV954", me.name);
  await set(pool[4], "Sam Testtwo", "EV955", me.name);
  const day = "2026-12-03", R = (verifier, extra = {}) => ({ day, verifier, patient: "Test Patient " + verifier, form_type: "Full", status: "Eligible", ...extra });
  const r = await A("dentalev.upload", { client_id: cid, file: "Names test.xlsx", sheet: "Sheet1", rows: [
    R("chaitanya"), R("V Yugandhar"), R("Manasvi"), R("Sam"), R("Chaitanya/Sam"), R("", { emp_id: "EV952", patient: "Test Patient Emp" }),
    { day, verifier: "", patient: "Test Patient Empty", status: "" }, { day: "", verifier: "", patient: "Test Patient Empty2", status: "" }, { day, verifier: "", patient: "", status: "" }, { day: "", verifier: "" }] });
  const got = await rows("SELECT verifier, emp_id, user_id, issue, patient FROM dentalev_rows WHERE client_id = ? AND file = 'Names test.xlsx'", cid);
  const by = (p) => got.find((x) => x.patient === p);
  ok("a first name in the lead's span is that person in Shastra (their Emp ID, full name)", by("Test Patient chaitanya") && by("Test Patient chaitanya").issue === "" && by("Test Patient chaitanya").user_id === pool[0].id && by("Test Patient chaitanya").verifier === "Chaitanya Testrao", by("Test Patient chaitanya"));
  ok("an initial is ignored and two levels down still counts (V Yugandhar)", by("Test Patient V Yugandhar") && by("Test Patient V Yugandhar").user_id === pool[1].id && by("Test Patient V Yugandhar").issue === "", by("Test Patient V Yugandhar"));
  ok("someone outside the span is not matched (data issue)", by("Test Patient Manasvi") && by("Test Patient Manasvi").issue === "not in Shastra", by("Test Patient Manasvi"));
  ok("a name two people share is not guessed", by("Test Patient Sam") && by("Test Patient Sam").issue === "not in Shastra");
  ok("two names in one cell (owner, 2.135.3): the last one that is one person on the team gets it (Sam is two people, so Chaitanya)", by("Test Patient Chaitanya/Sam") && by("Test Patient Chaitanya/Sam").issue === "" && by("Test Patient Chaitanya/Sam").user_id === pool[0].id, by("Test Patient Chaitanya/Sam"));
  ok("an Emp ID in the sheet wins", by("Test Patient Emp") && by("Test Patient Emp").emp_id === "EV952" && by("Test Patient Emp").issue === "");
  ok("a patient with no name and no status is kept and highlighted: not worked (owner, 2.135.5)", by("Test Patient Empty") && by("Test Patient Empty").issue === "not worked (no name, no status)", by("Test Patient Empty"));
  ok("a patient with no date is kept and highlighted: no date", by("Test Patient Empty2") && by("Test Patient Empty2").issue === "no date", by("Test Patient Empty2"));
  ok("truly blank rows (no patient, no name, nothing) are skipped, not data issues", got.length === 8, got.length);
  ok("the upload answer counts them", r.skipped === 2 && r.kept === 4 && r.not_worked === 1, r);
}

const failed = results.filter((r) => !r.pass);
console.log = _log;
if (failed.length) { console.log("\nFAILED:"); for (const f of failed) console.log(`  [${f.section}] ${f.name}`); }
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
