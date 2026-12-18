/* Suite 190 (owner, 18 Dec 2026): "daily emails which we share, give option to turn on and off emails in the client card".
   Client card › Emails: an On / Off switch for each email about the client (Day summary, Posting / Submission / Rejections
   past TAT, AR past TAT, Monday digest). Off: that email is not sent for that client, the rest stays. Made-up people only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 900))); };
const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8"), src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const mails = [];
const fetchMock = async (url, init) => { if (url.includes("mail-hook.test")) { mails.push(JSON.parse(init.body)); return J({ ok: true }); } return J({ ok: false }, 404); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|OneDrive|5 PM|Ledger|QA|EV |Day summary)/.test(String(a[0]))) return; _log(...a); };
const T0 = Date.UTC(2026, 11, 9, 17, 0);   // Wed 9 Dec 2026, noon US Eastern
Date.now = () => T0;
const rig = await makeRig({ envExtra: { EMAIL_PROVIDER: "webhook", EMAIL_WEBHOOK_URL: "https://mail-hook.test/send", EMAIL_API_KEY: "x".repeat(40), APP_URL: "https://brahmastra.example.test" }, fetchMock });
Date.now = () => T0;
const { as, tryOp, sha, app } = rig;
const DB = rig.backend.env.DB, sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("users.save", { first_name: "Tara", last_name: "Lead", email: "tara.mo@purview-healthcare.com", designation: "Team Lead", role: "supervisor", capacity: 40, active: true });
const tara = (await A("users.list")).users.find((u) => u.name === "Tara Lead");
const cls = await rows("SELECT id, name FROM clients WHERE active = 1 ORDER BY name");
for (const c of cls) await sql("UPDATE clients SET scope_json = '[\"ar\"]', ar_mode = 'person', ar_lead = ? WHERE id = ?", tara.id, c.id);
const off = cls[0], on = cls[1];
const tick = async (cr) => { const waits = []; await rig.worker.default.scheduled({ cron: cr }, rig.backend.env, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits); };

S("1. The switches on the client card");
{
  const m = await A("clients.mails", { client_id: off.id });
  ok("four emails, all on to start", m.mails.length === 4 && m.mails.every((x) => x.on) && m.can_edit, m);
  ok("day summary, desks TAT, AR TAT, Monday digest", m.mails.map((x) => x.key).join() === "day,tat_desks,tat_ar,digest");
  const r = await A("clients.setMail", { client_id: off.id, kind: "day", on: false });
  ok("day summary switched off", r.changed && r.mails.find((x) => x.key === "day").on === false);
  const r2 = await A("clients.setMail", { client_id: off.id, kind: "day", on: false });
  ok("same again changes nothing", r2.changed === false);
  const cl = (await A("clients.list")).clients.find((c) => c.id === off.id);
  ok("client list carries what is off", JSON.stringify(cl.mails_off) === '["day"]', cl.mails_off);
  const h = await A("clients.history", { client_id: off.id });
  ok("the change is in the change history", h.rows.some((x) => x.action === "client.mails" && /Day summary email switched off/.test(x.detail)), h.rows.slice(0, 3));
  const bad = await tryOp(() => A("clients.setMail", { client_id: off.id, kind: "nope", on: false }));
  ok("unknown email refused", !bad.ok);
  const B = as((await login("aisha@purview-healthcare.com", "brahmastra-demo")).token);
  const bb = await tryOp(() => B("clients.setMail", { client_id: off.id, kind: "digest", on: false }));
  ok("a biller cannot switch emails", !bb.ok, bb);
  const ds = await A("daysum.get", { client_id: off.id });
  ok("day summary screen gives the switches too", ds.mails && ds.mails.find((x) => x.key === "day").on === false);
}

S("2. Off: no day summary for that client; others still go");
{
  rig.backend.env.DEMO = false;
  for (let i = 0; i < 6; i++) await tick("17 * * * *");
  Date.now = () => Date.UTC(2026, 11, 10, 3, 17);   // Wed 9 Dec 22:17 US Eastern
  for (let i = 0; i < 6; i++) await tick("* * * * *");
  ok("no day summary for the client switched off", !mails.some((x) => x.subject.startsWith(off.name + " ·")), mails.map((x) => x.subject));
  ok("the other client still gets it", mails.some((x) => x.subject.startsWith(on.name + " ·")), mails.map((x) => x.subject));
  const dm = (await rows("SELECT * FROM day_mails WHERE client_id = ?", off.id))[0];
  ok("the day is marked with why (not tried again every minute)", dm && dm.sent === 0 && /Switched off/.test(dm.error), dm);
  ok("its counts are still kept (tomorrow's start)", (await rows("SELECT COUNT(*) AS n FROM day_counts WHERE client_id = ?", off.id))[0].n >= 1);
  await A("clients.setMail", { client_id: off.id, kind: "day", on: true });
  ok("switched back on", (await A("clients.mails", { client_id: off.id })).mails.every((x) => x.on));
}

S("3. TAT reminders and the Monday digest honour the switch");
ok("TAT reminders leave out a client switched off for that kind", /mailOn\(c, "tat_" \+ kind\)/.test(W));
ok("the Monday digest leaves out a client switched off", /if \(!mailOn\(c, "digest"\)\) continue;/.test(W));
ok("the page has the Emails fold with On / Off", /<ClientMails c=\{c\}/.test(src) && /function ClientMails\(/.test(src) && /"clients\.setMail"/.test(src));
ok("the tile says when the day summary is off", /"Day summary email", "Switched off"/.test(src));

const failed = results.filter((r) => !r.pass);
console.log = _log;
if (failed.length) { console.log("\nFAILED:"); for (const f of failed) console.log(`  [${f.section}] ${f.name}`); }
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
