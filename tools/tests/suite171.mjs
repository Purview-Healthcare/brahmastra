/* Suite 171 (owner, NAEC, 18 Dec 2026, server 2.187.0 / page 2.202.0): the admin removes a past ledger (an import) that went wrong,
   so it can be imported again. Past ledgers in Would do mode only; a month's ledger and a Live ledger stay. Made-up data only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 700))); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({});
const { as, sha } = rig;
const DB = rig.backend.env.DB;
await rig.app.seedDemo(() => {});
const A = as((await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
const sun = (await A("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
const now = Date.now();
const mk = (id, month, history, mode) => DB.prepare("INSERT INTO ledgers (id, client_id, kind, month, title, mode, history, created_at) VALUES (?, ?, 'posting', ?, 'Jan-Dec 2026', ?, ?, ?)").bind(id, sun.id, month, mode, history, now).run();
await mk("lg-h", "hist-jan-dec-2026", 1, "would"); await mk("lg-m", "2026-12", 0, "would"); await mk("lg-l", "hist-other", 1, "live");
await DB.prepare("INSERT INTO ledger_rows (ledger_id, rid, row_no, hash, data_json, status, first_at, updated_at) VALUES ('lg-h', 'R1', 3, 'h', '{}', 'would', ?, ?)").bind(now, now).run();

S("Remove a past ledger");
let r = await rig.tryOp(() => A("ledger.remove", { id: "lg-h", note: "" }));
ok("a note is needed", !r.ok && r.status === 400, r);
r = await rig.tryOp(() => A("ledger.remove", { id: "lg-m", note: "Wrong file, made-up" }));
ok("a month's ledger cannot be removed", !r.ok && /Only a past ledger/.test(r.error || JSON.stringify(r)), r);
r = await rig.tryOp(() => A("ledger.remove", { id: "lg-l", note: "Wrong file, made-up" }));
ok("a Live past ledger cannot be removed", !r.ok && /Live ledger cannot be removed/.test(r.error || JSON.stringify(r)), r);
r = await A("ledger.remove", { id: "lg-h", note: "Over 6000 rows, importing split files, made-up" });
ok("a Would do past ledger is removed", r.removed === true, r);
const ls = (await A("ledger.list", { client_id: sun.id })).ledgers.map((l) => l.id);
ok("it leaves the list; the others stay", !ls.includes("lg-h") && ls.includes("lg-m") && ls.includes("lg-l"), ls);
const row = (await DB.prepare("SELECT active, month FROM ledgers WHERE id = 'lg-h'").all()).results[0];
ok("switched off, its key freed (the same title can be imported again)", row.active === 0 && row.month !== "hist-jan-dec-2026", row);
await mk("lg-h2", "hist-jan-dec-2026", 1, "would");
ok("a new import with the same title fits", (await DB.prepare("SELECT COUNT(*) AS n FROM ledgers WHERE month = 'hist-jan-dec-2026' AND active = 1").all()).results[0].n === 1);
r = await rig.tryOp(() => A("ledger.remove", { id: "lg-h", note: "Again, made-up" }));
ok("removed once only", !r.ok, r);
const au = (await DB.prepare("SELECT * FROM audit_log WHERE action = 'ledger.remove'").all()).results;
ok("in the audit trail", au.length === 1, au.length);

S("The page");
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
ok("Remove on the client card, admin, past ledger, not Live, with a note", /function LedgerRemoveModal\(/.test(src) && /me\.is_admin && l\.history && l\.mode !== "live" && <button className="btn sm danger"/.test(src) && /rpc\("ledger\.remove"/.test(src));
ok("admin-only op", /ledger\\\.\(import\|setMode\|reset\|remove\)\$/.test(W));
ok("versions", (/const VERSION = "2\.[2-9]\d\d\.\d+"/.test(W) || /const VERSION = "2\.1(?:8[7-9]|9\d)\.\d+"/.test(W)) && /const APP_VERSION = "2\.(?:20[2-9]|2[1-9]\d)\.\d+"/.test(src));

const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
