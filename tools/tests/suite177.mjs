/* Suite 177 (owner, 21 Dec 2026, server 2.198.0 / page 2.214.0): "i want edit or change option in the card". Edit on each ledger of the
   client card: the admin or the client's team lead changes its title; the admin adds rows to a past ledger (ledger.import, append,
   the ledger's own key), never to a month's ledger. Made-up data only. */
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
const mk = (id, month, history, title) => DB.prepare("INSERT INTO ledgers (id, client_id, kind, month, title, mode, history, created_at) VALUES (?, ?, 'posting', ?, ?, 'would', ?, ?)").bind(id, sun.id, month, title, history, now).run();
await mk("lg-a", "hist-jan-jun-2026", 1, "Jan-Jun 2026"); await mk("lg-b", "hist-jul-dec-2026", 1, "Jul-Dec 2026"); await mk("lg-m", "2026-12", 0, "Dec 2026");

S("Change the title");
let r = await rig.tryOp(() => A("ledger.edit", { id: "lg-a", title: "x" }));
ok("a title of 3 letters at least", !r.ok && r.status === 400, r);
r = await rig.tryOp(() => A("ledger.edit", { id: "lg-a", title: "jul-dec 2026" }));
ok("not the title of another ledger of the same kind", !r.ok && /already called/.test(r.error || JSON.stringify(r)), r);
r = await A("ledger.edit", { id: "lg-a", title: "  NAEC Posting   Jan-Jun 2026 " });
ok("saved, spaces tidied", r.title === "NAEC Posting Jan-Jun 2026", r);
const l1 = (await A("ledger.list", { client_id: sun.id })).ledgers.find((l) => l.id === "lg-a");
ok("the card lists the new title, same key", l1.title === "NAEC Posting Jan-Jun 2026" && l1.month === "hist-jan-jun-2026", l1);
r = await A("ledger.edit", { id: "lg-m", title: "December 2026" });
ok("a month's ledger can be renamed too", r.title === "December 2026", r);
r = await A("ledger.edit", { id: "lg-m", title: "December 2026" });
ok("the same title: nothing to do", r.renamed === false, r);
const au = (await DB.prepare("SELECT * FROM audit_log WHERE action = 'ledger.edit'").all()).results;
ok("in the audit trail", au.length === 2 && /title changed to/.test(au[0].detail || au[0].details || JSON.stringify(au[0])), au);

S("Add rows: only to a past ledger");
r = await rig.tryOp(() => A("ledger.import", { client_id: sun.id, kind: "posting", title: "Dec 2026", key: "2026-12", rows: [], append: true }));
ok("never into a month's ledger", !r.ok && /only to a past ledger/.test(r.error || JSON.stringify(r)), r);

S("Who");
const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
ok("checks the admin or the client's team lead", /"ledger\.edit": async[\s\S]{0,400}user\.is_admin \|\| \(user\.role === "supervisor" && !deskOf\(user\) && canEditClient\(user, lg\.client_id\)\)/.test(W));
ok("view-only scope blocks it", /ledger\\\.\(create\|edit\|/.test(W));

S("The page");
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
ok("Edit on each ledger of the client card", /canMake && <button className="btn sm" disabled=\{busy\} onClick=\{\(\) => setEd\(l\)\}/.test(src) && /function LedgerEditModal\(/.test(src));
ok("title through ledger.edit; rows through ledger.import with the ledger's key and append", /rpc\("ledger\.edit", \{ id: l\.id/.test(src) && /rpc\("ledger\.import", \{ client_id: c\.id, kind: l\.kind, title: l\.title, key: l\.month, rows: [^}]*append: true \}/.test(src));
ok("add rows: admin and past ledger only; kind checked; 6000 limit", /canAdd = me\.is_admin && l\.history/.test(src) && /r\.kind !== l\.kind/.test(src) && /LEDGER_ROWS_LIMIT = 6000/.test(src));
ok("versions", /const VERSION = "2\.(?:(19[89]|[2-9]\d\d)|[2-9]\d\d)\.\d+"/.test(W) && /const APP_VERSION = "2\.(21[4-9]|2[2-9]\d|[3-9]\d\d)\.\d+"/.test(src));

const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
