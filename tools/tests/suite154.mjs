/* Suite 154 (owner, 15 Dec 2026, 2.159.0 / page 2.172.0): earlier work shows on the claim. A claim worked before Brahmastra went
   live carries its old comment, date worked and status in the inventory. Opening the claim shows them first (Earlier work) and
   the timeline has them, also for claims loaded before each upload kept its own copy (shown from the claim itself), and with the
   file's other comment columns (AR Notes, Remarks). Made-up people and claims. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const part = async (name, fn) => { S(name); try { await fn(); } catch (e) { ok(name.split(":")[0] + ": the section ran to its end", false, String((e && e.stack) || e).slice(0, 700)); } };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({});
const { as, sha } = rig;
const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
const row1 = async (q, ...a) => (await rows(q, ...a))[0];
await rig.app.seedDemo(() => {});
const A = as((await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
const app = rig.app;
const sun = (await A("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
const TODAY = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const mdy = (n) => { const d = new Date(Date.parse(TODAY) - n * 86400000); return `${String(d.getUTCMonth() + 1).padStart(2, "0")}/${String(d.getUTCDate()).padStart(2, "0")}/${d.getUTCFullYear()}`; };
const R = (no, o) => ({ "Claim ID": no, "Patient Name": "Earlier, " + no, "Payer": "TestPayer", "DOS": mdy(80), "Balance": 150, "Comments": "-", "Date Worked": "-", "Status": "Un touch", "AR Notes": "", ...o });
const fileRows = [
  R("EW-1", { "Comments": "Called Aetna, ref 12345, claim denied for COB. Need to call patient for other insurance.", "Date Worked": mdy(20), "Status": "Denied", "AR Notes": "Patient said Medicare is primary" }),
  R("EW-2"),
  R("EW-3", { "Comments": "Sent appeal by fax on 11/20, follow up in 30 days", "Date Worked": mdy(10), "Status": "Appeal sent" }),
];
const idOf = async (no) => (await row1("SELECT id FROM claims WHERE claim_no = ?", no)).id;

await part("1: a worked claim shows its earlier comment when it opens", async () => {
  const t = app.tableFromObjects(fileRows), m = app.autoMap(t.headers), b = app.buildClaims({ rows: t.rows, mapping: m, kind: "mixed", today: TODAY });
  await app.uploadClaims({ client_id: sun.id, location_id: null, kind: "mixed", file_name: "naec-worked.xlsx", claims: b.claims, summary: { ...b.summary, mapping: m }, rows_read: t.rows.length });
  const g = await A("claims.get", { id: await idOf("EW-1") }), w = g.claim.earlier_work || [];
  ok("one earlier entry", w.length === 1, w);
  ok("with the full comment", w[0] && /claim denied for COB/.test(w[0].comments), w[0]);
  ok("with the date worked", w[0] && w[0].worked_on === new Date(Date.parse(TODAY) - 20 * 86400000).toISOString().slice(0, 10), w[0] && w[0].worked_on);
  ok("with the file's other comment column", w[0] && (w[0].other || []).some((o) => o.h === "AR Notes" && /Medicare is primary/.test(o.v)), w[0] && w[0].other);
  ok("the status from the file", w[0] && /Denied/i.test([w[0].status, w[0].sub_status, w[0].action].join(" ")), w[0]);
  const tl = (await A("claims.timeline", { id: await idOf("EW-1") })).items.filter((x) => x.kind === "file_work");
  ok("the timeline has it once", tl.length === 1 && /claim denied for COB/.test(tl[0].data.comments), tl);
  const f = await A("claims.get", { id: await idOf("EW-2") });
  ok("a fresh claim has no earlier work", (f.claim.earlier_work || []).length === 0, f.claim.earlier_work);
});

await part("2: a claim loaded before uploads kept their copy still shows it", async () => {
  const id = await idOf("EW-3");
  await sql("DELETE FROM claim_events WHERE claim_id = ? AND kind = 'file_work'", id);
  const w = (await A("claims.get", { id })).claim.earlier_work || [];
  ok("shown from the claim itself", w.length === 1 && w[0].legacy && /Sent appeal by fax/.test(w[0].comments), w);
  ok("on the day it was worked", w[0] && w[0].worked_on === new Date(Date.parse(TODAY) - 10 * 86400000).toISOString().slice(0, 10), w[0]);
  const tl = (await A("claims.timeline", { id })).items.filter((x) => x.kind === "file_work");
  ok("the timeline shows it too", tl.length === 1 && tl[0].data.legacy && /Sent appeal by fax/.test(tl[0].data.comments), tl);
  const c = await row1("SELECT created_at FROM claims WHERE id = ?", id);
  ok("placed before the upload line", tl[0] && tl[0].at < c.created_at, tl[0] && tl[0].at);
});

await part("3: the same file again adds no second entry", async () => {
  const t = app.tableFromObjects(fileRows), m = app.autoMap(t.headers), b = app.buildClaims({ rows: t.rows, mapping: m, kind: "mixed", today: TODAY });
  await app.uploadClaims({ client_id: sun.id, location_id: null, kind: "mixed", file_name: "naec-worked.xlsx", claims: b.claims, summary: { ...b.summary, mapping: m }, rows_read: t.rows.length });
  const w = (await A("claims.get", { id: await idOf("EW-1") })).claim.earlier_work || [];
  ok("still one entry", w.length === 1, w);
  const w3 = (await A("claims.get", { id: await idOf("EW-3") })).claim.earlier_work || [];
  ok("the old claim now has its copy, not two lines", w3.length === 1 && !w3[0].legacy, w3);
});

await part("4: a later file with a new comment adds a line, newest first", async () => {
  const later = [R("EW-1", { "Comments": "Called patient, got Medicare ID, billed Medicare", "Date Worked": mdy(5), "Status": "Billed to other payer" })];
  const t = app.tableFromObjects(later), m = app.autoMap(t.headers), b = app.buildClaims({ rows: t.rows, mapping: m, kind: "mixed", today: TODAY });
  await app.uploadClaims({ client_id: sun.id, location_id: null, kind: "mixed", file_name: "naec-worked-2.xlsx", claims: b.claims, summary: { ...b.summary, mapping: m }, rows_read: 1 });
  const w = (await A("claims.get", { id: await idOf("EW-1") })).claim.earlier_work || [];
  ok("two entries", w.length === 2, w.map((x) => x.comments));
  ok("newest first", w[0] && /billed Medicare/.test(w[0].comments) && /COB/.test(w[1].comments), w.map((x) => x.comments));
});

await part("5: the page and the rules", async () => {
  const P = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
  ok("the claim shows Earlier work first", /function EarlierWork/.test(P) && /<ReviewBox c=\{c\} \/>\s*<EarlierWork c=\{c\} \/>/.test(P));
  ok("the timeline names it", /Earlier work \(before Brahmastra\)/.test(P));
  ok("history: oldest at the top unless Newest first", /const items = newest \? sorted : \[\.\.\.sorted\]\.reverse\(\)/.test(P) && /HIST_ORDER_KEY = "brahmastra:history-order"/.test(P));
  ok("history: Jump to latest and date with time", /Jump to latest/.test(P) && /<span className="tm">\{fmtWhen\(it\.at\)\}<\/span>/.test(P));
  ok("the rules say the order", /Claim history order/.test(fs.readFileSync(path.join(REPO, "docs/rules/08-inventory-allocation-help.md"), "utf8")));
  ok("server 2.159.0 or later", (/const VERSION = "2\.[2-9]\d\d\.\d+"/.test(W) || /const VERSION = "2\.(159|1[6-9]\d)\.\d+"/.test(W)));
  ok("the rules say it", /Earlier work \(before Brahmastra\)/.test(fs.readFileSync(path.join(REPO, "docs/rules/08-inventory-allocation-help.md"), "utf8")));
});

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
