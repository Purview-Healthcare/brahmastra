/* Suite 81 (2.124.0 / page 2.138.0): Files (Client > Month > Inventory and Production, one file per team, Source Brahmastra or
   Manual) and Type a claim (a Payment posting or Submission person types a claim they got from the client). Made-up people and
   claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care", LAKE = "Lakeview Dental Group";
const feed = [
  P({ emp_id: "M1", name: "Mona Manager", position: "Manager", project: SUN, also_on_projects: LAKE, email: "mona@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, reports_to: "Mona Manager", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "T2", name: "Lara Lead", position: "Team Lead", project: LAKE, reports_to: "Mona Manager", email: "lara@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: SUN, reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "A3", name: "Cyra Agent", project: LAKE, reports_to: "Lara Lead", email: "cyra@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Pia Poster", department: "Posting", project: SUN, reports_to: "Mona Manager", email: "pia@purview-healthcare.com" }),
  P({ emp_id: "D4", name: "Quin Submit", department: "Submission", project: SUN, reports_to: "Mona Manager", email: "quin@purview-healthcare.com" }),
];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const fetchMock = async (url) => { if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed }); return J({ ok: false, error: "not here" }, 404); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, tryOp, sha, app } = rig; const T = (fn) => tryOp(fn);
const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
const row1 = async (q, ...a) => (await rows(q, ...a))[0];
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const adminTok = (await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token, A = as(adminTok);
await A("roster.syncShastra");
const users = (await A("users.list")).users; const U = (n) => { const u = users.find((x) => x.name === n); if (!u) throw new Error("no user " + n); return u; };
const firstIn = async (name) => { const u = U(name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); return as((await login(u.email, "pw-" + u.email)).token); };
const clients = (await A("clients.list")).clients; const sun = clients.find((c) => c.name === SUN), lake = clients.find((c) => c.name === LAKE);
for (const [cl, dept, lead] of [[sun, "posting", "Pia Poster"], [sun, "submission", "Quin Submit"]]) await A("clients.saveResponsibility", { client_id: cl.id, dept, mode: "person", lead: U(lead).id, backup: null });
const AR = await firstIn("Arun Agent"), CY = await firstIn("Cyra Agent"), TI = await firstIn("Tina Lead");
const PI = await firstIn("Pia Poster"), QU = await firstIn("Quin Submit");
const todayIso = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), month = todayIso.slice(0, 7);
const PDF = Buffer.from("%PDF-1.4 made-up eob\n%%EOF").toString("base64");
const SAAG_POST = { status: "Claim Paid", sub_status: "EOB Available", action: "Need to Post/Posting Correction", bucket: "Closed", effective: "AR Closed-Pending Posting" };
const give = async (name, n, client) => { const pool = (await A("claims.list", { client_id: client.id, state: "open", page_size: 300 })).rows.filter((c) => !c.assigned_to).slice(0, n);
  await A("alloc.apply", { client_id: client.id, assignments: pool.map((c) => ({ id: c.id, user_id: U(name).id })) }); return pool.map((c) => c.id); };
const save = async (who, id) => { await who("attachments.add", { claim_id: id, name: "eob.pdf", type: "application/pdf", data: PDF }); await who("queue.open", { id });
  return who("queue.complete", { id, saag: SAAG_POST, note: { source: "Portal", findings: "Checked the payer portal, made-up note" }, desk: true }); };
const openH = async (id, dept) => (await rows("SELECT * FROM handoffs WHERE claim_id = ? AND dept = ? AND status IN ('pending','assigned','client') ORDER BY created_at DESC, rowid DESC", id, dept))[0];
const claim = (id) => row1("SELECT * FROM claims WHERE id = ?", id);
const bells = async (name) => (await rows("SELECT text FROM user_notices WHERE user_id = ? ORDER BY at", U(name).id)).map((x) => x.text);
const typ = (who, body) => T(() => who("desk.typeClaim", { client_id: sun.id, today: todayIso, ...body }));

S("Type a claim: Payment posting");
{
  let r = await typ(PI, { dept: "posting", claim_no: "TC-81001", patient: "Testpatient, Alpha", dos: "2026-10-01", payer: "Aetna", billed: "200", paid: "200", ref: "EFT-81001" });
  ok("not in the inventory, paid in full: added, closed as posted", r.ok && r.r.result === "new_closed", r);
  let c = r.ok && await claim(r.r.claim_id);
  ok("…the claim is closed (posted), balance 0", c && c.state === "closed" && c.handoff_status === "posted" && c.balance === 0, c && [c.state, c.handoff_status, c.balance]);
  r = await typ(PI, { dept: "posting", claim_no: "TC-81002", patient: "Testpatient, Beta", dos: "2026-10-02", payer: "Cigna", billed: "420", paid: "300", adjustment: "60" });
  ok("a balance left needs the reason", !r.ok && r.status === 400 && /reason/i.test(r.e), r);
  r = await typ(PI, { dept: "posting", claim_no: "TC-81002", patient: "Testpatient, Beta", dos: "2026-10-02", payer: "Cigna", billed: "420", paid: "300", adjustment: "60", post_reason: "Claim denied", comment: "CO-45 on line 2, made-up" });
  ok("not in the inventory, balance left (Claim denied): added to AR's open pool", r.ok && r.r.result === "new_open", r);
  c = r.ok && await claim(r.r.claim_id);
  ok("…open, on nobody's list, with the balance left", c && c.state === "open" && !c.assigned_to && c.balance === 60, c && [c.state, c.assigned_to, c.balance]);
  ok("…the AR team lead hears of it (claim number only)", (await bells("Tina Lead")).some((t) => t.includes("TC-81002") && /open pool/.test(t) && !t.includes("Testpatient")));
  ok("…it is in AR's pool (claims.list open, unassigned)", (await A("claims.list", { client_id: sun.id, state: "open", page_size: 500, q: "TC-81002" })).rows.some((x) => x.id === r.r.claim_id));
  r = await typ(PI, { dept: "posting", claim_no: "TC-81003", patient: "Testpatient, Gamma", dos: "2026-10-03", billed: "100", paid: "-5" });
  ok("a negative payment is refused", !r.ok && r.status === 400, r);
  r = await typ(PI, { dept: "posting", claim_no: "TC-81003", patient: "Testpatient, Gamma", dos: "2026-10-03", billed: "100", paid: "150" });
  ok("a payment over the balance is refused", !r.ok && r.status === 400, r);
  r = await typ(PI, { dept: "posting", claim_no: "TC-81003", patient: "Testpatient, Gamma", dos: "2026-10-03", billed: "100", paid: "40", post_reason: "Other" });
  ok("Other needs a comment", !r.ok && r.status === 400, r);
  // in the inventory: an open pool claim
  const pool = (await A("claims.list", { client_id: sun.id, state: "open", page_size: 300 })).rows.filter((x) => !x.assigned_to && x.claim_no && !/^TC-/.test(x.claim_no));
  const e1 = await claim(pool[0].id), e2 = await claim(pool[1].id);
  r = await typ(PI, { dept: "posting", claim_no: e1.claim_no, paid: String(e1.balance) });
  ok("in the inventory, paid in full: sent to AR (the team lead confirms)", r.ok && r.r.result === "to_ar" && r.r.claim_id === e1.id, r);
  const h1 = await row1("SELECT * FROM handoffs WHERE claim_id = ? AND from_dept = 'to_ar' ORDER BY created_at DESC", e1.id);
  ok("…a Sent back request with the reason to confirm", h1 && h1.status === "back" && h1.dept === "posting" && /confirm/i.test(h1.reason), h1);
  ok("…the claim waits for the team lead", (await claim(e1.id)).handoff_status === "posting_back");
  r = await typ(PI, { dept: "posting", claim_no: e2.claim_no, paid: "1", post_reason: "Claim already posted", ref: "EFT-old" });
  ok("in the inventory, Claim already posted: sent to AR to confirm", r.ok && r.r.result === "to_ar", r);
  r = await typ(PI, { dept: "posting", claim_no: "TC-81001", paid: "0", post_reason: "Claim already posted" });
  ok("a claim Posting already closed (posted) stays as it is, the note on it", r.ok && r.r.result === "closed_already" && (await claim(r.r.claim_id)).state === "closed", r);
}

S("Type a claim: Submission, and who may type");
{
  let r = await typ(QU, { dept: "submission", claim_no: "TC-81101", patient: "Testpatient, Delta", dos: "2026-09-20", payer: "UHC", billed: "350", sub_date: todayIso, sub_type: "Electronic", claim_type: "New" });
  ok("Submission, not in the inventory: added to AR's open pool", r.ok && r.r.result === "new_open", r);
  const c = r.ok && await claim(r.r.claim_id);
  ok("…open with the billed amount as the balance", c && c.state === "open" && c.balance === 350, c && [c.state, c.balance]);
  r = await typ(QU, { dept: "posting", claim_no: "TC-81102", paid: "10", billed: "10" });
  ok("a Submission person cannot type for Payment posting", !r.ok && r.status === 403, r);
  r = await typ(AR, { dept: "posting", claim_no: "TC-81103", paid: "10", billed: "10" });
  ok("an AR person cannot type claims here", !r.ok && r.status === 403, r);
  r = await T(() => PI("desk.typeClaim", { client_id: lake.id, dept: "posting", claim_no: "TC-81104", paid: "10", billed: "10", today: todayIso }));
  ok("not one of their clients: refused", !r.ok && r.status === 403, r);
  r = await typ(PI, { dept: "posting", paid: "10" });
  ok("no claim number (or patient and date of service): refused", !r.ok && r.status === 400, r);
  ok("audit line for typing", !!(await row1("SELECT 1 AS x FROM audit_log WHERE action = 'desk.typeClaim'")));
}

S("Production rows kept in Brahmastra, Source Brahmastra or Manual");
{
  const ids = await give("Arun Agent", 1, sun);
  await sql("UPDATE claims SET balance = 200 WHERE id = ?", ids[0]); await save(AR, ids[0]);
  const ar = await rows("SELECT * FROM prod_rows WHERE client_id = ? AND scope = 'ar'", sun.id);
  ok("an AR entry's row is kept (scope ar, from Brahmastra, this month)", ar.length >= 1 && ar.every((x) => x.source === "brahmastra" && x.month === month), ar.length);
  const h = await openH(ids[0], "posting");
  const r = await T(() => PI("handoffs.close", { id: h.id, outcome: "complete", today: todayIso, note: "Posted", rule: true, proof: { date: todayIso, ref: "CHK-8101", paid: "200", allowed: "200" } }));
  const ps = await rows("SELECT * FROM prod_rows WHERE client_id = ? AND scope = 'posting' AND source = 'brahmastra'", sun.id);
  ok("a desk's step row is kept (posting, from Brahmastra)", r.ok && ps.length >= 1, [r.e, ps.length]);
  const man = await rows("SELECT * FROM prod_rows WHERE client_id = ? AND source = 'manual'", sun.id);
  ok("typed claims are kept as Manual rows (posting and submission)", man.some((x) => x.scope === "posting") && man.some((x) => x.scope === "submission"), man.map((x) => x.scope));
  const one = man.find((x) => x.claim_no === "TC-81002"), v = one && JSON.parse(one.row_json);
  ok("…the posting row has the amounts and 'Typed by hand'", v && v.includes(300) && v.includes(60) && v.some((x) => /Typed by hand/.test(String(x))), v);
}

S("Files: the tree, a month, a file");
{
  const pt = await PI("files.tree");
  const ps = pt.clients.find((c) => c.id === sun.id);
  ok("Posting person: their client only, their own team's file only", pt.clients.length === 1 && ps && JSON.stringify(ps.scopes) === '["posting"]', pt.clients.map((c) => [c.name, c.scopes]));
  ok("…this month is listed with its rows", ps && ps.months[0].month === month && ps.months[0].rows.posting >= 3, ps && ps.months[0]);
  const pm = await PI("files.month", { client_id: sun.id, month });
  const pf = pm.files[0];
  ok("the month: one Posting file, its rows, typed by hand counted", pm.files.length === 1 && pf.scope === "posting" && pf.manual >= 4 && pf.rows > pf.manual, pm.files);
  ok("…the file name has the client and the month", /Posting production - [A-Z][a-z]{2} \d{4}\.xlsx$/.test(pf.name), pf.name);
  const fr = await PI("files.rows", { client_id: sun.id, month, scope: "posting" });
  ok("the file: Source first, then the team's columns", fr.header[0] === "Source" && fr.header[1] === "Client" && fr.fmt.length === fr.header.length, fr.header.slice(0, 3));
  ok("…rows say Manual or Brahmastra", fr.rows.some((x) => x[0] === "Manual") && fr.rows.some((x) => x[0] === "Brahmastra"));
  let r = await T(() => PI("files.rows", { client_id: sun.id, month, scope: "ar" }));
  ok("a Posting person cannot open the AR file", !r.ok && r.status === 403, r);
  r = await T(() => PI("files.month", { client_id: lake.id, month }));
  ok("…nor another client's files", !r.ok && r.status === 403, r);
  r = await T(() => CY("files.month", { client_id: sun.id, month }));
  ok("an AR person on another client cannot open them", !r.ok && r.status === 403, r);
  const ad = await A("files.rows", { client_id: sun.id, month, scope: "ar" });
  ok("admin: the AR file, Sr. No counted in the file", ad.header[1] === "Sr. No" && ad.rows.length >= 1 && ad.rows[0][1] === 1 && ad.rows[0][0] === "Brahmastra", ad.rows[0] && ad.rows[0].slice(0, 3));
  const tt = await TI("files.tree");
  const ts = tt.clients.find((c) => c.id === sun.id);
  ok("AR team lead: every team's file", ts && ["ar", "posting", "submission"].every((x) => ts.scopes.includes(x)), ts && ts.scopes);
  // the inventory folder: an upload this month
  const built = { claims: [{ claim_no: "UP-81001", patient: "Testpatient, Upload", dos: "2026-10-05", payer: "Aetna", balance: 90, match_key: "claim:up-81001", lines: 1, lines_json: [], raw: {} }], summary: {} };
  app.setToken(adminTok);
  const up = await T(() => app.uploadClaims({ client_id: sun.id, location_id: null, kind: "fresh", file_name: "Sunrise inventory made-up.xlsx", claims: built.claims, summary: built.summary, rows_read: 1 }));
  const tm = await TI("files.month", { client_id: sun.id, month });
  ok("Inventory: this month's uploads, file name and who", up.ok && tm.uploads.some((u) => u.file_name === "Sunrise inventory made-up.xlsx" && u.by_name), [up.e, tm.uploads.map((u) => u.file_name)]);
  r = await T(() => A("files.rows", { client_id: sun.id, month, scope: "nope" }));
  ok("an unknown team is refused", !r.ok && r.status === 403, r);
}

S("The page and the README");
{
  const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), readme = readmeAll(), w = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
  ok("page: Files page, Type a claim and the nav", /function FilesView\(/.test(src) && /function LedgerBoard\(/.test(src) && /\["files", "Files"\]/.test(src) && /view === "files" \? <FilesView/.test(src));
  // 2.139.0: the owner replaced Type a claim with the ledger (the desk's Ledger board; desk.typeClaim stays on the server)
  ok("page: the desk has the Ledger board instead of the Type a claim button", !/✍ Type a claim/.test(src) && /\["ledger", DESK_REGULAR\[desk\]/.test(src));
  ok("page: audit label for typing", /"desk\.typeClaim": "Typed a claim by hand"/.test(src));
  ok("README: Files and Type a claim", /\*\*Files, and Type a claim \(2\.124\.0\)\.\*\*/.test(readme));
  ok("versions", /const VERSION = "2\.(?:[2-9]\d\d|1(?:2[4-9]|3\d|[4-9]\d))\.[0-9]+"/.test(w) && /const APP_VERSION = "2\.(?:[2-9]\d\d|1(?:3[89]|[4-9]\d))\.[0-9]+"/.test(src));
}

const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
