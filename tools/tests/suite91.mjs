/* Suite 91 (2.133.0 / page 2.148.0): the ledger page and AR. Owner rule: posting never closes an AR claim; a posted row puts the
   claim on "Posted · pending AR review to close" and the AR biller checks every CPT (a claim can be split) and closes it, or keeps it
   open with a reason and a follow-up date; a denial waits for the biller. The In AR inventory column, the From ledger counts for team
   leads, rows given to someone (bell, Done, the re-check that sends it back, the late note to the supervisor), the filters.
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
const [c1, c2, c3, c4, c5, c6] = pool;
// the claims are with the biller Bea (B1)
for (const c of [c1, c2, c3]) await DB.prepare("UPDATE claims SET assigned_to = ?, state = 'assigned' WHERE id = ?").bind(U.B1.id, c.id).run();
const day = serial("2026-12-08");
const base = (c) => ({ "Claim # / Invoice": c.claim_no, "Patient name": c.patient, DOS: c.dos ? serial(c.dos) : "", Location: "Downtown", Payer: c.payer, Billed: amt(c), "Posted by (Emp ID)": "P1", "Date worked": day });
const paid = (c, ref) => ({ ...base(c), "Check / EFT #": ref, "Check / EFT date": day, "Payment type": "EFT", "Posted date": day, Paid: amt(c), "Next step": "Posted - closed", Comment: "Paid in full, made-up" });
put("posting", 3, paid(c1, "EFT9001"));
put("posting", 4, paid(c2, "EFT9002"));
put("posting", 5, { ...base(c3), "Next step": "Denial", Reason: "Claim denied", "Denial code (CARC / RARC)": "CO-50", Comment: "Not covered, made-up" });
put("posting", 6, { ...base(c4), "Next step": "Poster to check", Comment: "wrong DOS, made-up" });
put("posting", 7, { ...base(c5), "Posted by (Emp ID)": "ZZ9", "Next step": "Poster to check", Comment: "check the payer, made-up" });
put("posting", 8, { ...base(c6), "Next step": "Poster to check", Comment: "amount looks off, made-up" });
await A("ledger.setMode", { id: LP.id, mode: "live", note: "Owner checked the would-do rows, made-up" });
later(); await U.P1.as("ledger.sync", { id: LP.id });
// 2.164.0 (owner): the Denial row waits for the posting supervisor; As the poster said sends it to AR
// 2.197.0 (owner): its EOB is saved in the client's EOB folder first (suite192)
mk(c3.claim_no + " CO-50 denial.pdf", JSON.parse((await rows("SELECT od_prod_json FROM clients WHERE id = ?", cl.id))[0].od_prod_json).eob.id, "file");
later(); await U.P1.as("ledger.sync", { id: LP.id });
await U.S1.as("ledger.decide", { id: LP.id, rows: [{ rid: cell("posting", 5, "Row ID"), decision: "As the poster said", comment: "Denial is right, AR to work it, made-up" }] });
later(); await U.P1.as("ledger.sync", { id: LP.id });
const lrows = async (who = U.S1) => (await who.as("ledger.rows", { id: LP.id }));
const rowOf = (res, n) => res.rows.find((r) => r.row_no === n);

S("A completed posting closes the claim, for audit only (2.260.0, owner 29 Dec 2026)");
{
  const k1 = await claim(c1.id);
  ok("a Posted - closed row: the claim is closed as posted, nothing left", k1.state === "closed" && k1.handoff_status === "posted" && k1.balance === 0 && k1.last_effective === "Posting Closed", [k1.state, k1.state_reason]);
  ok("the row says Posted and closed", cell("posting", 3, "Brahmastra result") === "Posted and closed", cell("posting", 3, "Brahmastra result"));
  ok("no review waits for AR", !(await rows("SELECT * FROM ledger_reviews WHERE claim_id = ? AND cleared_at IS NULL", c1.id)).length);
  ok("not on the biller's list to work", !(await U.B1.as("queue.list", {})).rows.some((r) => r.id === c1.id && r.state !== "closed"));
  ok("not in the pool", !(await U.T1.as("claims.eligible", { client_id: cl.id })).claims.some((r) => r.id === c1.id));
  ok("In AR inventory: Posted and closed: audit only", rowOf(await lrows(), 3).ar.label === "Posted and closed: audit only", rowOf(await lrows(), 3).ar);
  const rv3 = (await rows("SELECT * FROM ledger_reviews WHERE claim_id = ?", c3.id))[0];
  ok("a Denial row: the review kind is denial (pending biller review)", rv3 && rv3.kind === "denial", [rv3, cell("posting", 5, "Brahmastra result"), cell("posting", 5, "Problem")]);
}
// as a ledger row posted before 2.260.0 left them: open on the biller's list, waiting for AR to review and close
for (const [c, n, by] of [[c1, 3], [c2, 4]]) {
  await DB.prepare("UPDATE claims SET state = 'assigned', assigned_to = ?, handoff_status = 'posted', state_reason = 'Posted: AR to review and close', completed_at = NULL, balance = ? WHERE id = ?").bind(U.B1.id, amt(c), c.id).run();
  await DB.prepare("INSERT OR REPLACE INTO ledger_reviews (claim_id, client_id, kind, ledger_id, ledger_kind, title, rid, row_no, paid, code, reason, note, at, by_name) VALUES (?,?,'posted',?,'posting','Dec 2026',?,?,?,'','','',?,'Paul Poster')").bind(c.id, cl.id, LP.id, cell("posting", n, "Row ID"), n, amt(c), Date.now()).run();
}

S("AR sees it: the biller's worklist, the inventory, the claim page");
{
  const l1 = await U.T1.as("claims.list", { ledger_review: "posted", page_size: 50 });
  const r1 = l1.rows.find((r) => r.id === c1.id);
  ok("claims.list ledger_review=posted: the claim with its tag", r1 && r1.ledger_review && r1.ledger_review.label === "Posted · to close", r1 && r1.ledger_review);
  const l2 = await U.T1.as("claims.list", { ledger_review: "denial", page_size: 50 });
  ok("ledger_review=denial: Denial · pending biller review", l2.rows.some((r) => r.id === c3.id && r.ledger_review.label === "Denial · pending biller review") && !l2.rows.some((r) => r.id === c1.id), l2.total);
  const l3 = await U.T1.as("claims.list", { page_size: 500 });
  ok("the AR inventory list carries the tag", l3.rows.some((r) => r.id === c1.id && r.ledger_review) && l3.rows.filter((r) => r.ledger_review).every((r) => [c1.id, c2.id, c3.id].includes(r.id)));
  const wl = await U.B1.as("queue.list", {});
  ok("the biller's worklist carries the tag (posted and denial)", wl.rows.some((r) => r.id === c1.id && r.ledger_review && r.ledger_review.kind === "posted") && wl.rows.some((r) => r.id === c3.id && r.ledger_review && r.ledger_review.kind === "denial"), wl.rows.map((r) => r.ledger_review && r.ledger_review.kind));
  const bad1 = await T(() => U.T1.as("claims.list", { ledger_review: "nope" }));
  ok("an unknown review kind is refused", !bad1.ok && bad1.status === 400, bad1);
  const g = await U.B1.as("claims.get", { id: c1.id });
  ok("the claim page: the review, the ledger rows naming the claim, the keep-open reasons", g.ledger && g.ledger.review && g.ledger.review.kind === "posted" && g.ledger.rows.some((x) => x.row_no === 3 && x.check === "EFT9001") && g.ledger.keep_reasons.includes("Claim split: the rest is still to come"), g.ledger);
  ok("the claim page: billed CPT lines (each with found / paid rows) and the paid total", Array.isArray(g.ledger.lines) && Math.abs(g.ledger.paid_total - amt(c1)) < 0.01, g.ledger && g.ledger.paid_total);
  const g4 = await U.T1.as("claims.get", { id: c4.id });
  ok("a claim no ledger row names as acted has no review", !g4.ledger || !g4.ledger.review, g4.ledger);
}

S("Team lead: Needs attention › From ledger");
{
  const n = (await U.T1.as("ledger.reviewCounts", { client_id: cl.id })).counts;
  ok("counts by kind (any, posted, denial) and late", n.any >= 3 && n.posted >= 2 && n.denial >= 1 && n.late === 0, n);
  const no = await T(() => U.B1.as("ledger.reviewCounts", {}));
  ok("a biller cannot open the team lead counts", !no.ok && no.status === 403, no);
  await DB.prepare("UPDATE ledger_reviews SET at = at - ? WHERE client_id = ?").bind(3 * 86400000, cl.id).run();
  const n2 = (await U.T1.as("ledger.reviewCounts", { client_id: cl.id })).counts;
  ok("over 2 days waiting: counted as late", n2.late >= 3, n2);
}

S("The ledger page: In AR inventory");
{
  const res = await lrows();
  ok("row 3 (older): In AR inventory = Posted · to close (review)", rowOf(res, 3).ar.key === "review" && rowOf(res, 3).ar.label === "Posted · to close", rowOf(res, 3).ar);
  ok("the denial row: pending biller review", rowOf(res, 5).ar.key === "biller" && /Denial · pending biller review/.test(rowOf(res, 5).ar.label), rowOf(res, 5).ar);
  ok("a to-check row: open in AR with who has it", rowOf(res, 6).ar.key === "open", rowOf(res, 6).ar);
  ok("the supervisor gets the team list (who rows can be given to)", Array.isArray(res.team) && res.team.some((u) => u.emp_id === "P1"), res.team && res.team.length);
  ok("rows carry the filter fields (Payment type, Date worked)", rowOf(res, 3).data["Payment type"] === "EFT" && rowOf(res, 3).data["Date worked"] === day, rowOf(res, 3).data);
}

S("The AR biller closes it, or keeps it open");
{
  let r = await T(() => U.U1.as("ledger.reviewClose", { claim_id: c1.id, note: "" }));
  ok("someone not the biller or a team lead cannot close it", !r.ok && r.status === 403, r);
  r = await T(() => U.B1.as("ledger.reviewClose", { claim_id: c3.id, note: "" }));
  ok("a denial is not closed from the card (worked in AR)", !r.ok && r.status === 400, r);
  r = await T(() => U.B1.as("ledger.reviewKeep", { claim_id: c2.id, reason: "Because", follow_up: "2026-12-20" }));
  ok("keep open: the reason must be from the list", !r.ok && r.status === 400, r);
  r = await T(() => U.B1.as("ledger.reviewKeep", { claim_id: c2.id, reason: "Underpaid", follow_up: "2020-01-01" }));
  ok("keep open: the follow-up is today or later", !r.ok && r.status === 400, r);
  r = await T(() => U.B1.as("ledger.reviewKeep", { claim_id: c2.id, reason: "Other", follow_up: "2027-01-05", note: "" }));
  ok("keep open: Other needs a note", !r.ok && r.status === 400, r);
  await U.B1.as("ledger.reviewClose", { claim_id: c1.id, note: "Both CPTs paid, made-up" });
  const k1 = await claim(c1.id);
  ok("Close claim: all CPTs paid: closed, posted, balance 0", k1.state === "closed" && k1.handoff_status === "posted" && k1.balance === 0 && k1.state_reason === "Payment posted (AR reviewed)", [k1.state, k1.state_reason, k1.balance]);
  const rv = (await rows("SELECT * FROM ledger_reviews WHERE claim_id = ?", c1.id))[0];
  ok("the review is cleared (closed, by the biller)", rv.cleared_at && rv.cleared_how === "closed" && rv.cleared_name === "Bea Biller", rv);
  r = await T(() => U.B1.as("ledger.reviewClose", { claim_id: c1.id, note: "" }));
  ok("closed once: a second close is refused", !r.ok && r.status === 400, r);
  ok("the tag is gone from the list", !(await U.T1.as("claims.list", { ledger_review: "any", page_size: 50 })).rows.some((x) => x.id === c1.id));
  await U.B1.as("ledger.reviewKeep", { claim_id: c2.id, reason: "Claim split: the rest is still to come", follow_up: "2026-12-30", note: "Second CPT on the next EOB, made-up" });
  const k2 = await claim(c2.id);
  ok("Not all paid: keep open: open, reason and follow-up set", k2.state !== "closed" && k2.state_reason === "Kept open: Claim split: the rest is still to come" && k2.follow_up_on === "2026-12-30", [k2.state, k2.state_reason, k2.follow_up_on]);
  const res = await lrows();
  ok("ledger page: row 3 Closed in AR (biller reviewed)", rowOf(res, 3).ar.key === "closed" && rowOf(res, 3).ar.label === "Closed in AR (biller reviewed)", rowOf(res, 3).ar);
  ok("ledger page: row 4 Open in AR (biller kept it open)", rowOf(res, 4).ar.key === "open" && /kept it open/.test(rowOf(res, 4).ar.label), rowOf(res, 4).ar);
  const ev = await rows("SELECT * FROM claim_events WHERE claim_id = ? AND kind = 'ledger' ORDER BY at", c1.id);
  ok("the claim's history: posted by the ledger, then closed after AR review", ev.length === 2 && /Posted in the ledger/.test(ev[0].text) && /Closed after AR review/.test(ev[1].text), ev.map((e) => e.text));
  later(); await U.P1.as("ledger.sync", { id: LP.id });
  ok("the next sync does not post the closed claim again", cell("posting", 3, "Brahmastra result") !== "Posted: AR to review and close" || (await rows("SELECT 1 FROM claim_events WHERE claim_id = ? AND kind = 'ledger'", c1.id)).length === 2);
}

S("Give flagged rows to someone");
{
  const rid = (n) => cell("posting", n, "Row ID");
  let r = await T(() => U.P1.as("ledger.assign", { id: LP.id, rids: [rid(6)], note: "Fix the DOS please, made-up" }));
  ok("a poster cannot give rows", !r.ok && r.status === 403, r);
  r = await T(() => U.S1.as("ledger.assign", { id: LP.id, rids: [rid(6)], note: "" }));
  ok("a note is needed", !r.ok && r.status === 400, r);
  r = await U.S1.as("ledger.assign", { id: LP.id, rids: [rid(6), rid(7), rid(3)], note: "Fix the DOS please, made-up", due_at: NOW + 3600000 });
  ok("to who worked it (Emp ID): the flagged row given; a done row and an unknown Emp ID skipped with why", r.done === 1 && r.skipped.length === 2 && r.skipped.some((s) => /not flagged/.test(s.why)) && r.skipped.some((s) => /ZZ9 is not in Brahmastra/.test(s.why)), r);
  const nb = await notices(U.P1.id);
  ok("Paul gets a bell with the row, the claim # and the note (no patient name)", nb.length === 1 && nb[0].text.includes(c4.claim_no) && /Fix the DOS/.test(nb[0].text) && !nb[0].text.includes(c4.patient), nb.map((x) => x.text));
  const mine = await U.P1.as("ledger.mine", {});
  ok("Paul's list: the row given to him", mine.rows.length === 1 && mine.rows[0].row_no === 6 && mine.rows[0].by_name === "Sara Supervisor", mine.rows);
  ok("the ledger page shows Assigned to Paul", rowOf(await lrows(), 6).as_name === "Paul Poster");
  r = await U.S1.as("ledger.assign", { id: LP.id, rids: [rid(8)], user_id: U.U1.id, note: "Look at this one, made-up", due_at: NOW + 60000 });
  ok("all to one person (picked): given to Uma", r.done === 1 && rowOf(await lrows(), 8).as_name === "Uma Submitter", r);
  r = await T(() => U.U1.as("ledger.assignDone", { id: LP.id, rid: rid(6), note: "Fixed it, made-up" }));
  ok("only the person (or the supervisor) marks it done", !r.ok && r.status === 403, r);
  r = await T(() => U.P1.as("ledger.assignDone", { id: LP.id, rid: rid(6), note: "" }));
  ok("Done needs what was fixed", !r.ok && r.status === 400, r);
  await U.P1.as("ledger.assignDone", { id: LP.id, rid: rid(6), note: "Fixed the DOS, made-up" });
  const ns = await notices(U.S1.id);
  ok("the supervisor is told on Done", ns.some((x) => /Paul Poster marked ledger row 6/.test(x.text)), ns.map((x) => x.text));
  r = await T(() => U.P1.as("ledger.assignDone", { id: LP.id, rid: rid(6), note: "Fixed the DOS, made-up" }));
  ok("done once: a second Done is refused", !r.ok && r.status === 400, r);
  // the sheet was not really fixed: after the re-read the row comes back to Paul
  later(6 * 60); await minute();
  const a6 = (await rows("SELECT * FROM ledger_assign WHERE rid = ?", rid(6)))[0];
  ok("the problem is still in the sheet: the row comes back to Paul", a6.done_at == null && a6.back_n === 1, a6);
  ok("Paul is told it came back", (await notices(U.P1.id)).some((x) => /came back/.test(x.text)));
  // late: Uma's row was due in a minute
  const late = await rows("SELECT * FROM ledger_assign WHERE rid = ?", rid(8));
  ok("not done by its time: marked told", late[0].late_told === 1, late[0]);
  ok("the supervisor and backups are told it is late", (await notices(U.S1.id)).some((x) => /not done by its time \(Uma Submitter\)/.test(x.text)));
  // fixed for real now
  put("posting", 6, { "Next step": "Denial", Reason: "Claim denied", "Denial code (CARC / RARC)": "CO-97", Comment: "Denied after all, made-up" });
  await U.P1.as("ledger.assignDone", { id: LP.id, rid: rid(6), note: "Fixed: it is a denial, made-up" });
  later(6 * 60); await minute();
  const a6b = (await rows("SELECT * FROM ledger_assign WHERE rid = ?", rid(6)))[0];
  ok("fixed in the sheet: stays done (checked once)", a6b.done_at != null && a6b.rechecked === 1 && a6b.back_n === 1, a6b);
}

S("The page, the docs, the version");
{
  const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), readme = readmeAll(), css = fs.readFileSync(path.join(REPO, "index.html"), "utf8");
  ok("ledger filters: the always-shown ones and More filters, chips with ×, Clear all, CSV", /More filters/.test(src) && /Clear all/.test(src) && /chip-x/.test(src) && /"In AR inventory"/.test(src) && /"Posted by"/.test(src) && /Assigned to me/.test(src));
  ok("ledger page: Assign, Done…, the In AR inventory column", /function LedgerAssignModal\(/.test(src) && /function LedgerDoneModal\(/.test(src) && /rpc\("ledger\.assign"/.test(src) && /rpc\("ledger\.assignDone"/.test(src) && /lsort\.Th\("ar", "In AR inventory"\)/.test(src));
  ok("claim page card: Close claim: all CPTs paid / Not all paid: keep open", /function LedgerReviewCard\(/.test(src) && /Close claim: all CPTs paid/.test(src) && /Not all paid: keep open/.test(src) && /rpc\("ledger\.reviewClose"/.test(src) && /rpc\("ledger\.reviewKeep"/.test(src));
  ok("team lead Needs attention › From ledger", /function LedgerReviewsView\(/.test(src) && /"From ledger"/.test(src) && /useRpc\("ledger\.reviewCounts"/.test(src));
  ok("the tag in the worklist and the inventory", (src.match(/<LedgerReviewTag /g) || []).length >= 2);
  ok("the styles", /\.ar-tag/.test(css) && /\.chip-x/.test(css) && /\.ledger-review/.test(css));
  ok("docs: a completed posting closes the claim; the review; rows given", /A completed posting closes the claim, for audit only/.test(readme) && /Close claim: all CPTs paid/.test(readme) && /comes back/.test(readme) && /In AR inventory/.test(readme));
  ok("versions", /const VERSION = "2\.(?:(?:[2-9]\d\d|1(?:3[3-9]|[4-9]\d))|[2-9]\d\d)\.\d+"/.test(W) && /const APP_VERSION = "2\.(?:[2-9]\d\d|1(?:4[8-9]|[5-9]\d))\.\d+"/.test(src));
}

const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
