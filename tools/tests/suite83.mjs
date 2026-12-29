/* Suite 83 (2.125.0 / page 2.139.0): the ledgers. A client's monthly Payment posting and Submission ledgers made in OneDrive from
   the templates (dropdowns, a hidden Lists sheet the sync fills with the client's locations, payers and Emp IDs from Shastra, locked
   purple columns); the sync reads the Ledger sheet, judges every row with the owner's closing checks, says what it would do in
   Test mode and acts only when the admin turns the ledger Live: close the claim, mark it submitted, send it to the AR team lead
   (as Send claims to AR did), or keep it open with the problem written in the row; the supervisor decides kept-open rows in the
   sheet (by Emp ID) or in Brahmastra; deleted rows undo nothing; AR's claims for a desk come in as new rows; the minute schedule.
   Made-up people, clients and claims only (Testpatient; a fake Microsoft Graph). */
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
  return J({ error: "fake graph: no route " + m + " " + pth }, 404);
};
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const feed = [P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: "Sunrise Eye Care", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "P1", name: "Paul Poster", department: "Posting", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "paul@purview-healthcare.com" }),
  P({ emp_id: "S1", name: "Sara Supervisor", position: "Team Lead", department: "Posting", project: "Sunrise Eye Care", email: "sara@purview-healthcare.com" }),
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

S("The templates");
{
  for (const k of ["posting", "submission"]) {
    const wb = XLSX.read(Buffer.from(TPL[k], "base64"), { type: "buffer" });
    const head = XLSX.utils.sheet_to_json(wb.Sheets.Ledger, { header: 1 })[1].map((h) => String(h).replace(/ \*$/, ""));
    ok(k + ": the Ledger sheet's header row is the layout the sync reads", JSON.stringify(head) === JSON.stringify(LAYOUT[k].map((c) => c.h)), head);
    ok(k + ": Read me, Ledger and a hidden Lists sheet", JSON.stringify(wb.SheetNames) === JSON.stringify(["Read me", "Ledger", "Lists"]) && wb.Workbook.Sheets[2].Hidden === 1, [wb.SheetNames, wb.Workbook && wb.Workbook.Sheets]);
  }
  const fs2 = fs.readFileSync(path.join(REPO, "tools/ledger/ledger_posting.xlsx"));
  ok("the embedded posting template is the one tools/ledger/ledger_template.py made", fs2.toString("base64") === TPL.posting);
  const py = fs.readFileSync(path.join(REPO, "tools/ledger/ledger_template.py"), "utf8");
  ok("dropdowns (strict for Next step, Reason, Location, Emp ID, Supervisor decision), date and amount checks, a protected sheet", /errorStyle="stop" if strict/.test(py) && /"!A"/.test(py) && /"!D"/.test(py) && /"!F"/.test(py) && /"!H"/.test(py) && /type="date"/.test(py) && /type="decimal"/.test(py) && /p\.sheet = True/.test(py));
  ok("2.171.0: the Supervisor columns and Balance left are locked in the template, like the purple ones", /locked=\(groups\[h\] in \("back", "sup", "cat"\) or k == "formula"\)/.test(py) && /cell\.protection = Protection\(locked=True\)/.test(py));
  ok("the Emp ID is the only way to name a person in the ledger (no name columns for the team)", LAYOUT.posting.filter((c) => c.g !== "back").every((c) => !/name\)?$/i.test(c.h) || c.h === "Patient name"));
}

S("Making a client's ledgers");
{
  let r = await T(() => U.P1.as("ledger.create", { client_id: cl.id }));
  ok("a Posting person cannot make the ledgers", !r.ok && r.status === 403, r);
  r = await A("ledger.create", { client_id: cl.id });
  ok("the admin makes this month's Posting and Submission ledgers", r.ledgers.length === 2 && r.ledgers.every((l) => l.made && /Brahmastra Clients › .* › Production › (Payment posting|Submission) › (Posting|Submission) Ledger - .* - Dec 2026\.xlsx$/.test(l.path)), r);
  ok("each has an organisation edit link (Open in OneDrive)", r.ledgers.every((l) => /^https:\/\/purview\.sharepoint\.example\/share\//.test(l.web_url)));
  const again = await A("ledger.create", { client_id: cl.id });
  ok("asked again: the same files, not new ones", again.ledgers.every((l) => !l.made) && [...OD.items.values()].filter((i) => /Ledger - /.test(i.name)).length === 2, again);
  const lists = bookOf("posting").sheets.Lists;
  const emp = lists.slice(1).map((x) => x[5]).filter(Boolean);
  ok("the Lists sheet: the client's locations, payers and the Posting team's Emp IDs with names from Shastra", lists[0][3] === "Location" && lists.slice(1).some((x) => x[3]) && lists.slice(1).some((x) => x[4]) && emp.includes("P1") && emp.includes("S1") && !emp.includes("U1")
    && lists.slice(1).some((x) => x[5] === "P1" && x[6] === "Paul Poster"), lists.slice(0, 4));
  const ls = await U.P1.as("ledger.list", { client_id: cl.id });
  ok("the Posting person sees the Posting ledger only", ls.ledgers.length === 1 && ls.ledgers[0].kind === "posting" && ls.ledgers[0].mode === "would", ls.ledgers.map((l) => l.kind));
  const lu = await U.U1.as("ledger.list", { client_id: cl.id });
  ok("the Submission person sees the Submission ledger only", lu.ledgers.length === 1 && lu.ledgers[0].kind === "submission");
}
const LP = (await A("ledger.list", { client_id: cl.id })).ledgers.find((l) => l.kind === "posting"), LS = (await A("ledger.list", { client_id: cl.id })).ledgers.find((l) => l.kind === "submission");
const [c1, c2, c3, c4, c5, c7, c8] = pool;
const day = serial("2026-12-08");
const base = (c) => ({ "Claim # / Invoice": c.claim_no, "Patient name": c.patient, DOS: c.dos ? serial(c.dos) : "", Location: "Downtown", Payer: c.payer, Billed: amt(c), "Posted by (Emp ID)": "P1", "Date worked": day });
put("posting", 3, { ...base(c1), "Check / EFT #": "EFT1001", "Check / EFT date": day, "Payment type": "EFT", "Posted date": day, Allowed: amt(c1) - 10, Paid: amt(c1) - 10, Adjustment: 10, "Next step": "Posted - closed", Comment: "Paid in full, made-up" });
put("posting", 4, { ...base(c2), "Check / EFT #": "EFT1002", "Check / EFT date": day, "Payment type": "EFT", "Posted date": day, Paid: 20, "Next step": "Posted - closed" });
put("posting", 5, { ...base(c3), "Next step": "Need client assistance", Reason: "Need EOB / ERA from the client", Comment: "No EOB in the portal, made-up" });
put("posting", 6, { ...base(c4), "Next step": "Denial", Reason: "Claim denied" });
put("posting", 7, { ...base(c5), "Posted by (Emp ID)": "ZZ9", "Next step": "Poster to check", Comment: "wrong DOS, made-up" });
put("posting", 8, { "Claim # / Invoice": "", "Patient name": "Testpatient, Nobody", DOS: serial("2026-10-02"), Location: "Downtown", Payer: "Aetna", Billed: 100, "Check / EFT #": "EFT1008", "Check / EFT date": day, "Payment type": "EFT", "Posted date": day, Paid: 100, "Next step": "Posted - closed", "Posted by (Emp ID)": "P1", "Date worked": day });
put("posting", 9, { ...base(c7), "Next step": "Poster to check", Comment: "check the payer, made-up" });
put("posting", 10, { ...base(c8), "Check / EFT #": "EFT1010", "Check / EFT date": day, "Payment type": "EFT", "Posted date": serial("2026-12-20"), Paid: amt(c8), "Next step": "Posted - closed" });

S("Test mode: every row judged, nothing changes in AR");
{
  const before = await Promise.all(pool.map((c) => claim(c.id)));
  const r = await U.P1.as("ledger.sync", { id: LP.id });
  const s = r.results[0];
  ok("Sync now reads the 8 rows and acts on none", s.ok && s.rows === 8 && s.acted === 0, s);
  ok("row 3 (all checks pass): Test mode: close the claim", cell("posting", 3, "Brahmastra result") === "Test mode: close the claim", cell("posting", 3, "Brahmastra result"));
  ok("row 4 (amounts do not add up): Supervisor review with the balance left written (owner, 16 Dec 2026)", cell("posting", 4, "Brahmastra result") === "Supervisor review: amounts do not add up" && /Balance left is \$\d+\.\d\d, not \$0\.00/.test(cell("posting", 4, "Problem")), [cell("posting", 4, "Brahmastra result"), cell("posting", 4, "Problem")]);
  // 2.164.0 (owner): a row the poster sends to AR waits for the posting supervisor first
  ok("row 5 (client assistance with a reason): Supervisor review", cell("posting", 5, "Brahmastra result") === "Supervisor review: poster asks client assistance", cell("posting", 5, "Brahmastra result"));
  ok("row 6 (denial with no code): Needs fixing, Denial code missing", cell("posting", 6, "Brahmastra result") === "Needs fixing" && /Denial code missing/.test(cell("posting", 6, "Problem")));
  ok("row 7 (an Emp ID not in Shastra): the problem says so", /Emp ID ZZ9 is not in Shastra/.test(cell("posting", 7, "Problem")), cell("posting", 7, "Problem"));
  ok("row 8 (paid, not in Brahmastra): Recorded only", /^Recorded only/.test(cell("posting", 8, "Brahmastra result")));
  ok("row 9: To check (poster)", cell("posting", 9, "Brahmastra result") === "To check (poster)");
  ok("row 10 (posted date in the future): Kept open, Posted date is in the future", /Posted date is in the future/.test(cell("posting", 10, "Problem")));
  ok("the sheet carries Emp ID only: the name columns stay empty (owner, 17 Dec 2026)", cell("posting", 3, "Posted by (name)") === "" && cell("posting", 3, "Supervisor (name)") === "" && cell("posting", 3, "Posted by (Emp ID)") !== "");
  ok("every row got a Row ID and a Synced on", [3, 4, 5, 6, 7, 8, 9, 10].every((n) => /^R[0-9A-F]{9}$/.test(cell("posting", n, "Row ID")) && / IST$/.test(cell("posting", n, "Synced on"))));
  const after = await Promise.all(pool.map((c) => claim(c.id)));
  ok("nothing changed in AR (state, balance, notes)", after.every((c, i) => c.state === before[i].state && c.balance === before[i].balance && c.updated_at === before[i].updated_at));
  ok("the purple columns were written with the sheet unprotected, then protected again", bookOf("posting").protected === true && OD.calls.some((x) => /protection\/unprotect$/.test(x)));
  const again = await U.P1.as("ledger.sync", { id: LP.id });
  ok("Sync now again within 20 seconds: the last result, no second read", again.results[0].recent === true);
  later(); const n0 = OD.calls.filter((x) => /^PATCH .*Ledger\/range/.test(x)).length;
  const third = await U.P1.as("ledger.sync", { id: LP.id });
  ok("a sync with nothing changed writes nothing to the sheet", third.results[0].wrote === 0 && OD.calls.filter((x) => /^PATCH .*Ledger\/range/.test(x)).length === n0, third.results[0]);
  const rr = await U.P1.as("ledger.rows", { id: LP.id });
  ok("the desk's dashboard rows: status, result, claim, patient and DOS", rr.rows.length === 8 && rr.rows.find((x) => x.row_no === 3).status === "would" && rr.rows.find((x) => x.row_no === 4).status === "review" && rr.rows.some((x) => x.patient && x.dos), rr.rows.map((x) => x.status));
  const no = await T(() => U.U1.as("ledger.rows", { id: LP.id }));
  ok("the Submission person cannot open the Posting ledger", !no.ok && no.status === 403, no);
}

S("Live: Brahmastra acts");
{
  let r = await T(() => U.S1.as("ledger.setMode", { id: LP.id, mode: "live", note: "Trial looks right, made-up" }));
  ok("only the admin turns a ledger Live", !r.ok && r.status === 403, r);
  r = await T(() => A("ledger.setMode", { id: LP.id, mode: "live", note: "" }));
  ok("turning Live needs a note", !r.ok && r.status === 400, r);
  await A("ledger.setMode", { id: LP.id, mode: "live", note: "Owner checked the would-do rows, made-up" });
  later();
  const s = (await U.P1.as("ledger.sync", { id: LP.id })).results[0];
  ok("the sync acts on the rows that pass (close); the client-assistance row waits for the supervisor", s.ok && s.acted === 1 && s.counts.review === 2, s);
  const k1 = await claim(c1.id);
  // 2.133.0 owner rule: posting never closes an AR claim; it waits for the AR biller to check every CPT and close
  ok("row 3's claim is NOT closed: posted, waiting for AR to review and close", k1.state !== "closed" && k1.handoff_status === "posted" && k1.state_reason === "Posted: AR to review and close", k1);
  ok("row 3: Posted: AR to review and close", cell("posting", 3, "Brahmastra result") === "Posted: AR to review and close", cell("posting", 3, "Brahmastra result"));
  ok("row 5's claim is not sent yet: nothing in AR changed", !/_back$/.test((await claim(c3.id)).handoff_status || ""));
  const rid5 = cell("posting", 5, "Row ID");
  const d5 = await U.S1.as("ledger.decide", { id: LP.id, rows: [{ rid: rid5, decision: "As the poster said", comment: "Client must send the EOB, made-up" }] });
  ok("the posting supervisor: As the poster said (client)", d5.done === 1 && !d5.skipped.length, d5);
  later(); await U.P1.as("ledger.sync", { id: LP.id });
  const k3 = await claim(c3.id);
  ok("row 5's claim waits for the AR team lead (In process, off the pool)", k3.state === "in_process" && /_back$/.test(k3.handoff_status) && /waiting for the team lead/.test(k3.state_reason), k3);
  const fd = await U.T1.as("attention.fromDesks", {});
  ok("the team lead sees it in Needs attention › From desks", fd.rows.some((x) => x.claim_id === c3.id), fd.rows.length);
  ok("row 5: Supervisor: sent to client via the AR team lead, answer: Waiting for the AR team lead", /^Supervisor: sent to client/.test(cell("posting", 5, "Brahmastra result")) && cell("posting", 5, "AR / TL answer") === "Waiting for the AR team lead", [cell("posting", 5, "Brahmastra result"), cell("posting", 5, "AR / TL answer")]);
  const k2 = await claim(c2.id);
  ok("row 4 (kept open) did not close its claim", k2.state !== "closed", k2.state);
  const ev = await rows("SELECT * FROM claim_events WHERE claim_id = ? AND kind = 'ledger'", c1.id);
  ok("the claim's history says the ledger posted it for AR to close", ev.length === 1 && /AR to review and close/.test(ev[0].text), ev);
  // a change to an acted row: judged again; the claim is not closed twice
  put("posting", 3, { Comment: "Paid in full, ERA attached, made-up" }); later();
  await U.P1.as("ledger.sync", { id: LP.id });
  ok("an edited row whose claim already waits for AR: Already with AR to close, no second history line", cell("posting", 3, "Brahmastra result") === "Already with AR to close" && (await rows("SELECT 1 FROM claim_events WHERE claim_id = ? AND kind = 'ledger'", c1.id)).length === 1);
}

S("The supervisor decides kept-open rows (in Brahmastra only; the sheet's Supervisor columns are locked, 2.171.0)");
{
  const LPrec = (await rows("SELECT locked_v FROM ledgers WHERE id = ?", LP.id))[0];
  ok("the older file's Supervisor and Balance left columns were locked once at a sync", LPrec.locked_v === 1 && [...(bookOf("posting").locked || [])].length === 4, [LPrec, [...(bookOf("posting").locked || [])]]);
  put("posting", 4, { "Supervisor decision": "Close - with comment", "Supervisor comment": "Small balance written off by the client, made-up", "Supervisor Emp ID": "S1" }); later();
  await U.P1.as("ledger.sync", { id: LP.id });
  ok("a decision typed in the sheet is not read: the claim is not posted, and Brahmastra blanks the Supervisor columns", (await claim(c2.id)).state_reason !== "Posted: AR to review and close" && /^(Kept open|Supervisor review)/.test(cell("posting", 4, "Brahmastra result"))
    && cell("posting", 4, "Supervisor decision") === "" && cell("posting", 4, "Supervisor Emp ID") === "", [cell("posting", 4, "Brahmastra result"), cell("posting", 4, "Supervisor decision")]);
  const d4 = await U.S1.as("ledger.decide", { id: LP.id, rows: [{ rid: cell("posting", 4, "Row ID"), decision: "Close - with comment", comment: "Small balance written off by the client, made-up" }] });
  later(); await U.P1.as("ledger.sync", { id: LP.id });
  const k2 = await claim(c2.id);
  ok("the client's Posting supervisor posts it in Brahmastra with the comment; AR still closes it", d4.done === 1 && k2.state !== "closed" && k2.state_reason === "Posted: AR to review and close" && cell("posting", 4, "Brahmastra result") === "Supervisor: posted, AR to review and close" && cell("posting", 4, "Supervisor (name)") === "", [d4, k2.state, cell("posting", 4, "Brahmastra result")]);
  ok("Brahmastra writes the decision, comment and Emp ID into the locked Supervisor columns", cell("posting", 4, "Supervisor decision") === "Close - with comment" && /written off/.test(cell("posting", 4, "Supervisor comment")) && cell("posting", 4, "Supervisor Emp ID") === "S1",
    [cell("posting", 4, "Supervisor decision"), cell("posting", 4, "Supervisor comment"), cell("posting", 4, "Supervisor Emp ID")]);
  ok("row 5 (As the poster said, client): the sheet says Send to client", cell("posting", 5, "Supervisor decision") === "Send to client" && cell("posting", 5, "Supervisor Emp ID") === "S1", cell("posting", 5, "Supervisor decision"));
  ok("the sheet is protected again after the write", bookOf("posting").protected === true);
  const rid9 = cell("posting", 9, "Row ID");
  let r = await T(() => U.P1.as("ledger.decide", { id: LP.id, rids: [rid9], decision: "Send to AR", comment: "Payer is wrong in the inventory, made-up" }));
  ok("in Brahmastra: the poster cannot decide", !r.ok && r.status === 403, r);
  r = await T(() => U.S1.as("ledger.decide", { id: LP.id, rids: [rid9], decision: "Send to AR", comment: "" }));
  ok("in Brahmastra: a comment is needed", !r.ok && r.status === 400, r);
  r = await U.S1.as("ledger.decide", { id: LP.id, rids: [rid9, cell("posting", 3, "Row ID")], decision: "Send to AR", comment: "Payer is wrong in the inventory, made-up" });
  ok("in Brahmastra: the supervisor sends a to-check row to the AR team lead; a closed row is skipped with why", r.done === 1 && r.skipped.length === 1 && /not waiting for the supervisor/.test(r.skipped[0].why), r);
  ok("that claim now waits for the AR team lead", (await claim(c7.id)).state === "in_process");
  later(); await U.P1.as("ledger.sync", { id: LP.id });
  ok("the next sync writes the decision into the row (and does not act on it again)", cell("posting", 9, "Brahmastra result") === "Supervisor: sent to AR team lead" && (await rows("SELECT COUNT(*) AS n FROM handoffs WHERE claim_id = ? AND from_dept = 'to_ar'", c7.id))[0].n === 1, cell("posting", 9, "Brahmastra result"));
}

S("Deleted rows, rows from AR, the minute schedule");
{
  const b = bookOf("posting"), gone = b.sheets.Ledger[4]; b.sheets.Ledger[4] = []; later();
  const n0 = (await rows("SELECT COUNT(*) AS n FROM user_notices WHERE text LIKE '%deleted from%'"))[0].n;
  await U.P1.as("ledger.sync", { id: LP.id });
  const g = await rows("SELECT * FROM ledger_rows WHERE ledger_id = ? AND gone = 1", LP.id);
  ok("a deleted row is kept as deleted; its claim is not changed back", g.length === 1 && (await claim(c3.id)).state === "in_process", g.length);
  ok("the team lead hears of it once", (await rows("SELECT COUNT(*) AS n FROM user_notices WHERE text LIKE '%deleted from%'"))[0].n > n0);
  b.sheets.Ledger[4] = gone;
  const cAR = pool[9];
  await DB.prepare("INSERT INTO ledger_out (id, ledger_id, claim_id, note, at) VALUES ('o1', ?, ?, 'From AR (Need to Post): Tina Lead', ?)").bind(LP.id, cAR.id, Date.now()).run();
  later(); await U.P1.as("ledger.sync", { id: LP.id });
  const last = b.sheets.Ledger.length;
  ok("a claim AR sent to the desk is a new row (claim filled, From AR: to work)", cell("posting", last, "Claim # / Invoice") === cAR.claim_no && cell("posting", last, "Brahmastra result") === "From AR: to work", [cell("posting", last, "Claim # / Invoice"), cell("posting", last, "Brahmastra result")]);
  // a Without EOB line typed in AR (owner, 16 Dec 2026): the row comes filled, naming the AR biller
  const cR = pool[8], recR = { DOS: "2026-11-02", CPT: "92014", Billed: 200, Allowed: 150, Paid: 120, Adjustment: 50, "Co-pay": 30, "Patient resp": 30, "Check / EFT #": "EFT-55", "Check / EFT date": "2026-12-05", "Payment type": "EFT", Comment: "From AR (Without EOB: Client update): typed by Arun Agent" };
  await DB.prepare("INSERT INTO ledger_out (id, ledger_id, claim_id, note, at, rec_json) VALUES ('o2', ?, ?, ?, ?, ?)").bind(LP.id, cR.id, recR.Comment, Date.now(), JSON.stringify(recR)).run();
  later(); await U.P1.as("ledger.sync", { id: LP.id });
  const lr = b.sheets.Ledger.length;
  ok("a Without EOB line from AR is a new row with its amounts, EFT and the AR biller's name (From AR: to work)", cell("posting", lr, "Claim # / Invoice") === cR.claim_no && cell("posting", lr, "Paid") === 120 && cell("posting", lr, "Check / EFT #") === "EFT-55" && cell("posting", lr, "CPT") === "92014" && /typed by Arun Agent/.test(cell("posting", lr, "Comment")) && cell("posting", lr, "Brahmastra result") === "From AR: to work",
    ["Claim # / Invoice", "Paid", "Check / EFT #", "CPT", "Comment", "Brahmastra result"].map((h) => cell("posting", lr, h)));
  const before = (await rows("SELECT last_sync_at FROM ledgers WHERE id = ?", LS.id))[0].last_sync_at, snap0 = (await rows("SELECT value_json FROM settings WHERE key = 'snap_at'"))[0];
  later();
  const waits = []; await rig.worker.default.scheduled({ cron: "* * * * *" }, rig.backend.env, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits);
  const after = (await rows("SELECT last_sync_at FROM ledgers WHERE id = ?", LS.id))[0].last_sync_at, snap1 = (await rows("SELECT value_json FROM settings WHERE key = 'snap_at'"))[0];
  ok("the minute schedule syncs ledgers due (not synced for 2 minutes)", after && after !== before, [before, after]);
  ok("the minute schedule runs nothing else (no snapshot)", JSON.stringify(snap0) === JSON.stringify(snap1));
  const toml = fs.readFileSync(path.join(REPO, "wrangler.toml"), "utf8");
  ok("wrangler.toml has the minute schedule", /crons = \["\* \* \* \* \*"/.test(toml));
}

S("New submissions, Test mode (2.200.0): a Fresh claim that is not in Brahmastra");
const NS = (no, o = {}) => ({ "Claim # / Invoice": no, "Patient name": "Testpatient, Newsub " + no.replace(/\d/g, (d) => "abcdefghij"[d]), DOS: serial("2026-12-01"), Location: "Downtown", Payer: "Aetna", Billed: 250, "Submission date": day, "Submission type": "Fresh claim", Mode: "Electronic", Status: "Submitted", "Next step": "Submitted - AR follow up", "Submitted by (Emp ID)": "U1", "Date worked": day, ...o });
const newClaims = async (no) => rows("SELECT * FROM claims WHERE client_id = ? AND claim_no = ?", cl.id, no);
{
  put("submission", 3, {}); put("submission", 4, {});   // rows 3 and 4 are typed in the next section: empty rows, as Excel gives them
  put("submission", 5, NS("NEW-9001", { "Account # / MRN": "MRN-77", CPT: "92014", "Payer ID": "60054", "Follow up after (days)": 20 }));
  put("submission", 6, NS("NEW-9002", { "Submission type": "Corrected claim" }));
  put("submission", 7, NS("NEW-9003", { Payer: "" }));
  put("submission", 8, NS("NEW-9004"));
  put("submission", 9, NS("NEW-9004"));
  put("submission", 10, NS("NEW-9001", { "Submission date": serial("2026-12-07") }));
  put("submission", 11, NS("NEW-9005", { Location: "Nowhere Clinic" }));
  put("submission", 12, NS("", { "Patient name": "Testpatient, Nonumber" }));
  later(); await U.U1.as("ledger.sync", { id: LS.id });
  ok("Test mode: the row says the claim would be added to AR as submitted", cell("submission", 5, "Brahmastra result") === "Test mode: add to AR as submitted, AR follow up" && !cell("submission", 5, "Problem"), [cell("submission", 5, "Brahmastra result"), cell("submission", 5, "Problem")]);
  ok("Test mode: nothing is added to AR", (await rows("SELECT id FROM claims WHERE client_id = ? AND claim_no LIKE 'NEW-900%'", cl.id)).length === 0);
  ok("a type that is not Fresh claim is kept open: only a Fresh claim is added by itself", cell("submission", 6, "Brahmastra result") === "Kept open" && /only a Fresh claim is added by itself\. Pick Need AR assistance/.test(cell("submission", 6, "Problem")), [cell("submission", 6, "Brahmastra result"), cell("submission", 6, "Problem")]);
  ok("a new claim without its Payer is kept open, with what is missing", cell("submission", 7, "Brahmastra result") === "Kept open" && /A new claim needs Payer/.test(cell("submission", 7, "Problem")), cell("submission", 7, "Problem"));
  ok("the same new claim twice on one day: the second row is kept open", /^Test mode: add to AR/.test(cell("submission", 8, "Brahmastra result")) && cell("submission", 9, "Brahmastra result") === "Kept open" && /already submitted on this day in another row/.test(cell("submission", 9, "Problem")), [cell("submission", 8, "Brahmastra result"), cell("submission", 9, "Problem")]);
  ok("a Location that is not the client's is kept open", cell("submission", 11, "Brahmastra result") === "Kept open" && /Location "Nowhere Clinic" is not one of the client's/.test(cell("submission", 11, "Problem")), cell("submission", 11, "Problem"));
}

S("Submission ledger");
{
  const s1 = pool[10], s2 = pool[11];
  put("submission", 3, { "Claim # / Invoice": s1.claim_no, "Patient name": s1.patient, DOS: s1.dos ? serial(s1.dos) : "", Location: "Downtown", Payer: s1.payer, Billed: amt(s1), "Submission date": day, "Submission type": "Fresh claim", Mode: "Electronic", Status: "Accepted by clearinghouse", "Next step": "Submitted - AR follow up", "Follow up after (days)": 20, "Submitted by (Emp ID)": "U1", "Date worked": day });
  put("submission", 4, { "Claim # / Invoice": s2.claim_no, "Patient name": s2.patient, DOS: serial("2026-12-08"), Location: "Downtown", Payer: s2.payer, Billed: amt(s2), "Submission date": serial("2026-12-01"), "Submission type": "Fresh claim", Mode: "Electronic", Status: "Submitted", "Next step": "Submitted - AR follow up", "Submitted by (Emp ID)": "U1", "Date worked": day });
  await A("ledger.setMode", { id: LS.id, mode: "live", note: "Owner checked the would-do rows, made-up" }); later();
  await U.U1.as("ledger.sync", { id: LS.id });
  const k = await claim(s1.id);
  ok("Submitted - AR follow up with every check passing: marked submitted with its follow-up", k.handoff_status === "submitted" && k.follow_up_on >= "2026-12-28" && /^Submitted: AR follow up on/.test(cell("submission", 3, "Brahmastra result")), [k.handoff_status, k.follow_up_on, cell("submission", 3, "Brahmastra result")]);
  ok("a submission date before the DOS keeps it open with the problem, and its claim is not marked submitted", cell("submission", 4, "Brahmastra result") === "Kept open" && /Submission date is before the DOS/.test(cell("submission", 4, "Problem")) && (await claim(s2.id)).handoff_status !== "submitted", [cell("submission", 4, "Brahmastra result"), cell("submission", 4, "Problem")]);
}

S("New submissions, Live (2.200.0, owner 18 Dec 2026): added to AR as submitted, with the follow-up");
{
  const n1 = await newClaims("NEW-9001"), k = n1[0] || {};
  const loc = (await rows("SELECT id FROM locations WHERE client_id = ? AND name = 'Downtown'", cl.id))[0];
  ok("the new claim is in AR once: submitted, Worked on nobody's list, Pending-Collectible Insurance (Payer)", n1.length === 1 && k.state === "completed" && k.handoff_status === "submitted" && !k.assigned_to && k.last_effective === "Pending-Collectible Insurance" && k.last_bucket === "Payer" && k.match_key === "claim:new-9001",
    [n1.length, k.state, k.handoff_status, k.assigned_to, k.last_effective, k.match_key]);
  ok("with what the row said: patient, DOS, payer, account #, CPT, billed (the balance too), the location, no upload", k.patient === "Testpatient, Newsub NEW-jaab" && k.dos === "2026-12-01" && k.payer === "Aetna" && k.account_no === "MRN-77" && k.cpt === "92014" && k.billed === 250 && k.balance === 250
    && k.location_id === loc.id && !k.batch_id && !k.first_batch_id && k.inventory_kind === "fresh" && !k.worked_before, [k.patient, k.dos, k.payer, k.account_no, k.cpt, k.billed, k.balance, k.location_id]);
  ok("its follow-up is the days in the row (20) from today, on a working day; a second row of the same claim marked it again, not added twice", k.follow_up_on >= "2026-12-24" && k.follow_up_on <= "2027-01-05" && /^Submitted: added to AR, follow up on/.test(cell("submission", 5, "Brahmastra result")) && /^Submitted: AR follow up on/.test(cell("submission", 10, "Brahmastra result")),
    [k.follow_up_on, cell("submission", 5, "Brahmastra result"), cell("submission", 10, "Brahmastra result")]);
  const notes = await rows("SELECT comment, user_name FROM notes WHERE claim_id = ? ORDER BY created_at", k.id), ev = await rows("SELECT kind, text, user_name FROM claim_events WHERE claim_id = ? ORDER BY at", k.id);
  ok("the claim's history and note say it came from the Submission ledger, by who submitted it", ev.some((e) => e.kind === "ledger" && /^Added to AR from the Submission ledger \(new claim\): submitted, follow up/.test(e.text) && e.user_name === "Uma Submitter") && notes.some((n) => /New claim, added to AR as submitted\. Submitted 12\/08\/2026 \(Fresh claim, Electronic\)/.test(n.comment)), [ev, notes]);
  const tl = await A("claims.timeline", { id: k.id });
  const first = (tl.items || tl.timeline || tl.events || []).find((i) => i.kind === "loaded");
  ok("the claim's timeline: added to AR by Submission (not in the inventory file)", first && first.data.no_file && first.data.from_desk === "submission", first);
  ok("the kept-open rows added nothing: not a Fresh claim, no payer, a wrong location", (await newClaims("NEW-9002")).length === 0 && (await newClaims("NEW-9003")).length === 0 && (await newClaims("NEW-9005")).length === 0);
  ok("the same new claim twice on a day: added once", (await newClaims("NEW-9004")).length === 1 && cell("submission", 9, "Brahmastra result") === "Kept open");
  const nn = await rows("SELECT * FROM claims WHERE client_id = ? AND patient = 'Testpatient, Nonumber'", cl.id);
  ok("a new claim without a number gets Brahmastra's own (BR-...), found again by patient and DOS", nn.length === 1 && /^BR-/.test(nn[0].claim_no) && /^fp:/.test(nn[0].match_key) && nn[0].handoff_status === "submitted", nn.map((x) => [x.claim_no, x.match_key]));
  const el = await A("claims.eligible", { client_id: cl.id, today: "2026-12-10" });
  ok("it is not in the pool before its follow-up date", !el.claims.some((c) => c.id === k.id));
  const el2 = await A("claims.eligible", { client_id: cl.id, today: k.follow_up_on, scored: true }), mine = el2.claims.find((c) => c.id === k.id);
  ok("on its follow-up date it joins the pool as AR follow-up after submission", mine && /AR follow-up after submission due/.test(mine.priority_reason), mine && mine.priority_reason);
  const lst = await A("claims.list", { client_id: cl.id, state: "completed", page_size: 300 }), got = await A("claims.get", { id: k.id });
  const st = await T(() => A("claims.stats", { client_id: cl.id })), inv = await T(() => A("inventory.status", { client_id: cl.id }));
  ok("the screens read it: the Claims list (Worked), the claim itself, the stats and Inventory status", lst.rows.some((c) => c.id === k.id) && got.claim.id === k.id && got.claim.handoff_status === "submitted" && st.ok !== false && inv.ok !== false, [lst.rows.length, st.ok === false && st, inv.ok === false && inv]);
  const nNotes = notes.length;
  later(); await U.U1.as("ledger.sync", { id: LS.id });
  ok("the next sync adds nothing again", (await newClaims("NEW-9001")).length === 1 && (await rows("SELECT id FROM notes WHERE claim_id = ?", k.id)).length === nNotes && /^Submitted: added to AR, follow up on/.test(cell("submission", 5, "Brahmastra result")), cell("submission", 5, "Brahmastra result"));
  ok("the Ledger board's row carries the new claim", (await rows("SELECT claim_id, status FROM ledger_rows WHERE ledger_id = ? AND claim_no = 'NEW-9001' ORDER BY row_no", LS.id)).every((r) => r.claim_id === k.id && r.status === "submitted"));
  // fixed in the sheet: the row is read again and the claim is added
  put("submission", 7, { Payer: "VSP" }); later(); await U.U1.as("ledger.sync", { id: LS.id });
  const n3 = await newClaims("NEW-9003");
  ok("a kept-open row fixed in the sheet (the Payer typed): the claim is added on the next sync", n3.length === 1 && n3[0].payer === "VSP" && n3[0].handoff_status === "submitted" && /^Submitted: added to AR/.test(cell("submission", 7, "Brahmastra result")) && !cell("submission", 7, "Problem"), [n3.length, cell("submission", 7, "Brahmastra result"), cell("submission", 7, "Problem")]);
  // a past ledger adds no claims
  const r = await A("ledger.import", { client_id: cl.id, kind: "submission", title: "Jan to Nov 2026", key: "hist-sub-2026", rows: [
    { "Claim # / Invoice": "OLD-7001", "Patient name": "Testpatient, Oldsub", DOS: "2026-03-04", Location: "Downtown", Payer: "VSP", Billed: 120, "Submission date": "03/20/2026", "Submission type": "Fresh claim", Mode: "Electronic", Status: "Submitted", "Next step": "Submitted - AR follow up" }] });
  later(); await A("ledger.sync", { id: r.id });
  await A("ledger.setMode", { id: r.id, mode: "live", note: "Past ledger turned Live, made-up" }); later(); await A("ledger.sync", { id: r.id });
  const hb = OD.books.get((await rows("SELECT item_id FROM ledgers WHERE id = ?", r.id))[0].item_id), hc = (h) => hb.sheets.Ledger[2][LAYOUT.submission.find((c) => c.h === h).col - 1];
  ok("a past (imported) Submission ledger adds no claims, even Live: kept open, pick Need AR assistance", hc("Brahmastra result") === "Kept open" && hc("Problem") === "Claim not in Brahmastra: pick Need AR assistance to add it" && (await newClaims("OLD-7001")).length === 0, [hc("Brahmastra result"), hc("Problem")]);
  const audit = await rows("SELECT detail FROM audit_log WHERE action = 'ledger.act' AND detail LIKE '%new claim%' ORDER BY at DESC LIMIT 5");
  ok("the audit log counts the new claims", audit.some((a) => /new claims? added to AR as submitted/.test(a.detail)), audit);
}

S("The admin's import of past ledgers (the REC trial)");
{
  let r = await T(() => U.S1.as("ledger.import", { client_id: cl.id, kind: "posting", title: "Jan to Nov 2026", key: "hist-2026", rows: [] }));
  ok("only the admin imports", !r.ok && r.status === 403, r);
  r = await T(() => A("ledger.import", { client_id: cl.id, kind: "posting", title: "Jan to Nov 2026", key: "hist-2026", rows: [{ "Patient": "x" }] }));
  ok("a column that is not the ledger's is refused", !r.ok && r.status === 400 && /Not a column/.test(r.e), r);
  r = await A("ledger.import", { client_id: cl.id, kind: "posting", title: "Jan to Nov 2026", key: "hist-2026", rows: [
    { "Patient name": "Testpatient, Hist", DOS: "2026-03-04", Location: "Downtown", Payer: "VSP", Billed: 120, "Check / EFT #": "H1", "Check / EFT date": "03/20/2026", "Payment type": "Eyefinity", "Posted date": "03/21/2026", Paid: 120, "Next step": "Posted - closed" }] });
  const lg = (await rows("SELECT * FROM ledgers WHERE id = ?", r.id))[0];
  ok("a past-months ledger: its own file, Test mode, history", r.made && r.written === 1 && lg.mode === "would" && lg.history === 1 && /Posting Ledger - .* - Jan to Nov 2026\.xlsx$/.test(lg.path), [r, lg.mode]);
  const hb = OD.books.get(lg.item_id);
  ok("its rows are written under the header, dates as Excel dates, the formula kept", hb.sheets.Ledger[2][2] === "Testpatient, Hist" && typeof hb.sheets.Ledger[2][3] === "number" && /^=IF\(H3=/.test(hb.sheets.Ledger[2][LAYOUT.posting.find((c) => c.h === "Balance left").col - 1]), hb.sheets.Ledger[2]);
  later(); await A("ledger.sync", { id: r.id });
  ok("past rows need no Emp ID; a paid claim not in Brahmastra is Recorded only", /^Recorded only/.test(hb.sheets.Ledger[2][LAYOUT.posting.find((c) => c.h === "Brahmastra result").col - 1]), hb.sheets.Ledger[2].slice(-7));
}

S("One sync of a ledger at a time (2.125.1); the admin reads a Test mode ledger again");
{
  const H = (await rows("SELECT * FROM ledgers WHERE kind = 'posting' AND history = 1"))[0];
  const extra = Array.from({ length: 6 }, (_, i) => ({ "Patient name": "Testpatient, Twin" + i, DOS: "2026-04-0" + (i + 1), Location: "Downtown", Payer: "VSP", Billed: 50, "Check / EFT #": "T" + i, "Check / EFT date": "04/20/2026", "Payment type": "EFT", "Posted date": "04/21/2026", Paid: 50, "Next step": "Posted - closed" }));
  const w = await A("ledger.import", { client_id: cl.id, kind: "posting", title: "Jan to Nov 2026", key: "hist-2026", rows: extra, append: true });
  ok("six more past rows added to the same file", !w.made && w.written === 6, w);
  later();
  const both = await Promise.all([A("ledger.sync", { id: H.id }), A("ledger.sync", { id: H.id })]);
  const n = (await rows("SELECT COUNT(*) AS n FROM ledger_rows WHERE ledger_id = ? AND gone = 0", H.id))[0].n;
  ok("Sync now twice at once: one reads the sheet, the other is told it is busy", both.filter((x) => x.results[0].busy).length === 1 && both.filter((x) => !x.results[0].busy && x.results[0].ok).length === 1, both.map((x) => x.results[0]));
  ok("...so every new row is kept once, not twice (7 rows in the sheet, 7 in Brahmastra)", n === 7, n);
  const lk = (await rows("SELECT sync_lock FROM ledgers WHERE id = ?", H.id))[0];
  ok("...and the ledger is free again after the sync", lk.sync_lock == null, lk);
  let r = await T(() => U.S1.as("ledger.reset", { id: H.id, note: "made-up" }));
  ok("only the admin reads a ledger again", !r.ok && r.status === 403, r);
  r = await T(() => A("ledger.reset", { id: H.id, note: "" }));
  ok("a note is needed", !r.ok && r.status === 400, r);
  r = await T(() => A("ledger.reset", { id: LS.id, note: "Rows were kept twice, made-up" }));
  ok("a Live ledger is never read again from the start", !r.ok && r.status === 400 && /Test mode/.test(r.e), r);
  await DB.prepare("UPDATE ledger_rows SET gone = 0, rid = rid || 'x' WHERE ledger_id = ? AND row_no = 3").bind(H.id).run();
  r = await A("ledger.reset", { id: H.id, note: "Rows were kept twice, made-up" });
  const after = await rows("SELECT rid, gone FROM ledger_rows WHERE ledger_id = ?", H.id);
  const sheetRids = OD.books.get(H.item_id).sheets.Ledger.slice(2).map((x) => x[LAYOUT.posting.find((c) => c.h === "Row ID").col - 1]).filter(Boolean);
  ok("read again: Brahmastra keeps exactly the sheet's rows, with the sheet's Row IDs", r.ok && after.length === 7 && after.every((x) => !x.gone && sheetRids.includes(x.rid)), [r.ok, after.length, sheetRids.length]);
}

S("Emp ID from names (2.177.0, owner, 17 Dec 2026: everything is tracked by Emp ID)");
{
  const H = (await rows("SELECT * FROM ledgers WHERE kind = 'posting' AND history = 1"))[0];
  const book = OD.books.get(H.item_id), L = LAYOUT.posting, cc = L.find((c) => c.h === "Comment").col - 1, ec = L.find((c) => c.h === "Posted by (Emp ID)").col - 1;
  const sh = book.sheets.Ledger, set = (rowNo, com, emp) => { const a = sh[rowNo - 1]; a[cc] = com; a[ec] = emp; };
  set(3, "By: Paul", ""); set(4, "Called payer | By: Paul Poster", ""); set(5, "By: Nobody Known", ""); set(6, "Plain note only", ""); set(7, "By: Paul", "P1");
  let r = await T(() => U.P1.as("ledger.fillEmp", { id: H.id, dry: true }));
  ok("only the admin", !r.ok && r.status === 403, r);
  r = await A("ledger.fillEmp", { id: H.id, dry: true });
  ok("preview: 4 rows have a name, 2 Emp IDs to fill, 1 left (nobody in Shastra's list), nothing written", r.dry && r.rows === 4 && r.filled === 2 && r.unmatched === 1 && r.unlisted.length === 1 && r.unlisted[0].why === "nobody in Shastra's list"
    && sh[2][cc] === "By: Paul" && sh[2][ec] === "", r);
  r = await A("ledger.fillEmp", { id: H.id });
  ok("filled: the Emp ID is written and 'By: name' is taken out; other comment text stays; the unmatched name stays", r.ok !== false && r.wrote && sh[2][ec] === "P1" && sh[2][cc] === "" && sh[3][ec] === "P1" && sh[3][cc] === "Called payer"
    && sh[4][ec] === "" && sh[4][cc] === "By: Nobody Known" && sh[5][cc] === "Plain note only" && sh[6][ec] === "P1" && sh[6][cc] === "", [sh[2][cc], sh[2][ec], sh[3][cc], sh[3][ec], sh[6][cc]]);
  ok("the sheet is protected again", book.protected === true);
  r = await A("ledger.fillEmp", { id: H.id });
  ok("a second press changes nothing (the unmatched name only)", !r.wrote && r.filled === 0 && r.unmatched === 1, r);
  r = await T(() => A("ledger.fillEmp", { id: LP.id }));
  ok("a Live ledger is refused", !r.ok && r.status === 400 && /Test mode/.test(r.e), r);
}

S("The page, the README, the versions");
{
  const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), readme = readmeAll();
  ok("client card: Ledgers with Open in OneDrive, Copy path, Sync now; the admin turns it Live with a note", /function ClientLedgers\(/.test(src) && /Open in OneDrive ↗/.test(src) && /Copy path/.test(src) && /rpc\("ledger\.setMode"/.test(src) && /<ClientLedgers c=\{c\} lq=\{lq\} me=\{me\} \/>/.test(src) && /<ClientFiles c=\{c\} lq=\{ledgerQ\}/.test(src));   // 2.199.0: under the Files table
  ok("desk: the Ledger board with filters, rows picked at once, cards and the row and claim count on top (owner, 23 Dec 2026) and a Ledger type picker", /function LedgerBoard\(/.test(src) && !/ledger-side/.test(src) && /className="ledger-cards"/.test(src) && /className="small ledger-shown"/.test(src) && /claimsOf\(rows\)/.test(src) && /aria-label="Ledger type"/.test(src)
    && /type="checkbox" checked=\{allOn\}/.test(src) && /optsOf\(\(r\) => r\.next_step\)/.test(src) && /rpc\("ledger\.decide"/.test(src));
  ok("client card: the admin's Names to Emp IDs button on a Test mode ledger, with a preview before Fill now (2.177.0)", /function LedgerFillEmpModal\(/.test(src) && /rpc\("ledger\.fillEmp"/.test(src) && /Names to Emp IDs/.test(src) && /Fill now/.test(src));
  ok("Type a claim and Send claims to AR are gone from the page", !/✍ Type a claim/.test(src) && !/⤴ Send claims to AR/.test(src) && !/rpc\("desk\.typeClaim"/.test(src) && !/rpc\("desk\.toAR"/.test(src));
  ok("README: the ledger rules", /\*\*Ledgers \(2\.125\.0\)\.\*\*/.test(readme) && /Test mode/.test(readme) && /Patient resp = Deductible \+ Co-insurance \+ Co-pay/.test(readme) && /One sync of a ledger runs at a time \(2\.125\.1\)/.test(readme));
  ok("versions", /const VERSION = "2\.(?:(?:2\d\d|1(?:2[5-9]|3\d|[4-9]\d))|[2-9]\d\d)\.\d+"/.test(W) && /const APP_VERSION = "2\.(?:[3-9]\d\d|2\d\d|1(?:39|[4-9]\d))\.\d+"/.test(src));
}

const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
