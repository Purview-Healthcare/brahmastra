/* Suite 86 (2.128.0 / page 2.142.0): the QA tracker. Every client gets a QA tracker a month in Brahmastra Reports / <team lead> /
   <client> / QA tracker, from the template (Third Eye's columns, dropdowns, locked formula columns); Brahmastra reads Audit Data
   every hour or on Read now and keeps the month's figures only; until a row is typed it says QA in process; the quality shows on
   the client's card, Team status, the dashboards, stack ranking, Drishti's AR Quality KPI, the evening email and the Monday digest.
   Made-up people and audits only (a fake Microsoft Graph). */
import fs from "fs"; import path from "path"; import { createRequire } from "module";
import { makeRig, REPO } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const require = createRequire(import.meta.url); const XLSX = require("xlsx");
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 900))); };
const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8"), src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), readme = readmeAll();
const TPL = W.match(/const QA_TPL_B64 = "([A-Za-z0-9+/=]+)"/)[1];

// ---- a fake OneDrive by path: files made with PUT, read back by id; Audit Data values set by the test ----
const OD = { byPath: new Map(), byId: new Map(), seq: 0, values: new Map(), puts: [] };
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const graph = async (url, init = {}) => {
  const u = new URL(url), m = (init.method || "GET").toUpperCase(), pth = decodeURIComponent(u.pathname.replace(/^\/v1\.0/, ""));
  let r;
  if ((r = pth.match(/^\/users\/[^/]+\/drive\/root:\/(.+):\/content$/)) && m === "PUT") {
    if (OD.byPath.has(r[1])) return J({ error: "exists" }, 409);
    const id = "q" + (++OD.seq), it = { id, name: r[1].split("/").pop(), webUrl: "https://od.example/" + id, parentReference: { driveId: "d1" } };
    OD.byPath.set(r[1], it); OD.byId.set(id, it); OD.puts.push(r[1]); return J(it, 201);
  }
  if ((r = pth.match(/^\/users\/[^/]+\/drive\/root:\/(.+):$/)) && m === "GET") { const it = OD.byPath.get(r[1]); return it ? J(it) : J({ error: "nf" }, 404); }
  if ((r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/createLink$/))) return J({ link: { webUrl: "https://purview.sharepoint.example/share/" + r[1] } });
  if ((r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/Audit Data\/usedRange/))) return J({ address: "'Audit Data'!A1:AS10", values: OD.values.get(r[1]) || [["Claim and biller"], HEAD] });
  return J({ error: "not faked: " + m + " " + pth }, 404);
};
const fetchMock = async (url, init) => {
  if (url.includes("login.microsoftonline.com")) return J({ access_token: "t" });
  if (url.includes("graph.microsoft.com")) return graph(url, init);
  return J({ ok: false }, 404);
};
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|OneDrive|5 PM|Ledger|QA)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { MS_TENANT_ID: "t", MS_CLIENT_ID: "c", MS_CLIENT_SECRET: "s" }, fetchMock });
const { as, tryOp, sha, app } = rig;
const DB = rig.backend.env.DB, sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
const wb = XLSX.read(Buffer.from(TPL, "base64"), { type: "buffer", cellFormula: true, sheetStubs: true });
const ad = wb.Sheets["Audit Data"], HEAD = XLSX.utils.sheet_to_json(ad, { header: 1, range: 1 })[0];

S("The template: Third Eye's columns, lists, locked formula columns");
{
  ok("tabs: Read me, Audit Data, Error Parameters, Validation, Lists (hidden)", ["Read me", "Audit Data", "Error Parameters", "Validation", "Lists"].every((n) => wb.SheetNames.includes(n)) && (wb.Workbook.Sheets.find((x) => x.name === "Lists") || {}).Hidden === 1);
  ok("the columns Third Eye reads", ["Sr. No", "Associate Name", "Emp. ID", "Team Lead", "IG Claim ID#/Charge ID#", "DOS", "Payer", "Date Worked", "Audit Date", "Week", "Auditor Name", "QA Status", "Fatal Error Count", "Major Error Count",
    "Non - Fatal Error Count", "Defects / Error Count", "Total Deduction", "Final Audit Score %", "Findings", "Feedback Status", "Rebuttal Status", "Re-Audit By - Ops", "Re-Audit Verdict - QA", "Rework Needed - QA", "Rework Complete - QA"].every((h) => HEAD.includes(h)), HEAD);
  ok("error columns end in (F), (M) or (NF)", HEAD.filter((h) => /\((F|M|NF)\)$/.test(h)).length >= 3);
  const col = (h) => XLSX.utils.encode_col(HEAD.indexOf(h));
  ok("Final Audit Score % is a formula: any fatal error scores 0", /IF\(.+>0,0,MAX\(0,1-/.test((ad[col("Final Audit Score %") + "3"] || {}).f || ""), (ad[col("Final Audit Score %") + "3"] || {}).f);
  ok("Emp. ID and Team Lead come from Validation", /Validation!\$B/.test((ad[col("Emp. ID") + "3"] || {}).f || "") && /Validation!\$C/.test((ad[col("Team Lead") + "3"] || {}).f || ""));
  const x = fs.readFileSync(path.join(REPO, "tools/qa/qa_template.py"), "utf8");
  ok("the sheet is protected and the formula columns locked (purple), input columns unlocked", /p\.sheet = True/.test(x) && /if k == "lock": cell\.value = f\.get\(h\); cell\.fill = LOCKFILL; cell\.protection = Protection\(locked=True\)/.test(x) && /else: cell\.protection = Protection\(locked=False\)/.test(x));
  ok("no patient data in the template: the rows are empty", XLSX.utils.sheet_to_json(ad, { header: 1, range: 2 }).every((r) => !r[HEAD.indexOf("Associate Name")]));
}

S("Made for a client in Brahmastra Clients / client / QA / QA AR");
const cl = (await A("clients.list")).clients.find((c) => c.active);
let qt;
{
  const r = await A("qa.make", { client_id: cl.id });
  ok("made, with the path and a share link", r.made && /^Brahmastra Clients › .+ › QA › QA AR › QA - .+ - AR - [A-Z][a-z]+ \d{4}\.xlsx$/.test(r.path) && /^https:/.test(r.web_url), r);
  ok("the file went to the client's QA › QA AR folder (2.165.0, owner)", OD.puts.some((p) => p.startsWith("Brahmastra Clients/") && p.includes("/QA/QA AR/QA - ")), OD.puts);
  ok("asking again does not make a second file", !(await A("qa.make", { client_id: cl.id })).made && OD.puts.length === 1);
  qt = (await rows("SELECT * FROM qa_trackers WHERE client_id = ?", cl.id))[0];
  const l = await A("qa.list", {});
  const q = l.clients.find((c) => c.client_id === cl.id);
  ok("before any audit: QA in process everywhere", q && q.state === "in_process" && q.shown === "QA in process" && q.score == null, q);
  ok("clients with no tracker yet say QA in process too", l.clients.every((c) => c.client_id === cl.id || c.shown === "QA in process"));
  const audit = (await rows("SELECT detail FROM audit_log WHERE action = 'qa.make'")).map((x) => x.detail);
  ok("the change history says it was made", audit.some((d) => /QA tracker .+ made: Brahmastra Clients › .+ › QA › QA AR/.test(d)));
}

S("Read: the month's figures only, each biller's quality");
const ppl0 = await rows("SELECT id, name FROM users WHERE role = 'user' AND active = 1 ORDER BY name LIMIT 2");
await sql("UPDATE users SET emp_id = 'QA9001' WHERE id = ?", ppl0[0].id); await sql("UPDATE users SET emp_id = 'QA9002' WHERE id = ?", ppl0[1].id);
const ppl = [{ ...ppl0[0], emp_id: "QA9001" }, { ...ppl0[1], emp_id: "QA9002" }];
{
  const blank = HEAD.map(() => ""), row = (o) => { const r = [...blank]; for (const [k, v] of Object.entries(o)) r[HEAD.indexOf(k)] = v; return r; };
  const fatalCol = HEAD.find((h) => /\(F\)$/.test(h)), majCol = HEAD.find((h) => /\(M\)$/.test(h));
  const day = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), serial = Math.round(Date.parse(day + "T00:00:00Z") / 86400000) + 25569;
  OD.values.set(qt.item_id, [["Claim and biller"], HEAD,
    row({ "Associate Name": ppl[0].name, "Emp. ID": ppl[0].emp_id, "IG Claim ID#/Charge ID#": "T-1", "Audit Date": serial, [majCol]: "Yes", "Fatal Error Count": 0, "Major Error Count": 1, "Non - Fatal Error Count": 0, "Final Audit Score %": 0.85 }),
    row({ "Associate Name": ppl[0].name, "Emp. ID": ppl[0].emp_id, "IG Claim ID#/Charge ID#": "T-2", "Audit Date": serial, [fatalCol]: "Yes", "Fatal Error Count": 1, "Major Error Count": 0, "Non - Fatal Error Count": 0, "Final Audit Score %": 0, "Rebuttal Status": "Yes" }),
    row({ "Associate Name": ppl[1].name, "Emp. ID": ppl[1].emp_id, "IG Claim ID#/Charge ID#": "T-3", "Audit Date": serial, "Fatal Error Count": 0, "Major Error Count": 0, "Non - Fatal Error Count": 0, "Final Audit Score %": 1 }),
    row({ "IG Claim ID#/Charge ID#": "T-4 no associate yet" })]);
  const r = await A("qa.read", { client_id: cl.id });
  ok("Read now: 3 audits (a row with no Associate Name does not count), quality = the average Final Audit Score %", r.audits === 3 && Math.abs(r.score - (0.85 + 0 + 1) / 3) < 0.0002 && r.shown === "61.7%", r);
  const t = (await rows("SELECT * FROM qa_trackers WHERE id = ?", qt.id))[0], st = JSON.parse(t.stats_json);
  ok("counts: 1 fatal, 1 major, 1 rebuttal open, 2 billers", st.fatal === 1 && st.major === 1 && st.rebuttals_open === 1 && st.billers === 2, st);
  ok("each biller matched to their person by Emp ID, worst first", st.by_user[0].user_id === ppl[0].id && st.by_user[0].score === 0.425 && st.by_user[1].user_id === ppl[1].id, st.by_user);
  ok("today's audits by day", st.by_day[day] && st.by_day[day].audits === 3 && st.by_day[day].fatal === 1, st.by_day);
  ok("no claim number, patient or finding is kept", !/T-1|T-2|T-3/.test(t.stats_json));
  const l = await A("qa.list", { client_id: cl.id }), q = l.clients[0];
  ok("the client's card: the score, the billers and the file", q.state === "ok" && q.shown === "61.7%" && q.by_user.length === 2 && l.files.length === 1 && /^https:/.test(q.web_url), q);
  ok("each person's quality for Team status", l.people[ppl[0].id] && l.people[ppl[0].id].score === 0.425 && l.people[ppl[1].id].score === 1, l.people);
}

S("Everywhere: stack ranking, Drishti, the evening email, the digest");
{
  const first = new Date(Date.now() + 330 * 60000).getUTCDate() === 1;   // a stack counts through yesterday: on the 1st this month has nobody yet
  const sm = await A("stack.month", { month: new Date(Date.now() + 330 * 60000).toISOString().slice(0, 7) });
  const me = (sm.rows || []).find((x) => x.id === ppl[0].id);
  ok("stack ranking: quality from the QA tracker when nobody typed one", first ? !sm.rows.length : !!me && (me.quality === 0.425 && me.quality_from === "qa"), me && [me.quality, me.quality_from]);
  const mo = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 7);
  const no = await A("stack.save", { month: mo, user_id: ppl[0].id, field: "quality", value: "99" }).then(() => "", (e) => String(e.message || e));
  ok("someone with an audit: quality is not typed (owner, 24 Dec 2026)", /QA audits/.test(no), no);
  await rig.backend.env.DB.prepare("INSERT INTO stack_typed (month, subject_id, field, value, note, by_id, by_name, at) VALUES (?,?,'quality','0.99','','x','Test Lead',1)").bind(mo, ppl[0].id).run();
  const m2 = (await A("stack.month", { month: mo })).rows.find((x) => x.id === ppl[0].id);
  ok("one typed before the audit no longer counts", first ? !m2 : m2.quality === 0.425 && m2.quality_from === "qa" && !m2.quality_typed, m2 && [m2.quality, m2.quality_from]);
  ok("Drishti: a month with no AR Quality gets the QA tracker's, a Quality Drishti has is kept", /async function drishtiOverview\(env\) \{ return drWithQa\(env, await drishtiOverview0\(env\)\); \}/.test(W) && /if \(drHasVal\(\{\}, crit\.quality\)\) return p;/.test(W) && /method: "qa"/.test(W));
  ok("Drishti: its source says QA tracker in Brahmastra", /cell\.method === "qa" \? "QA tracker in Brahmastra/.test(W));
  const tp = await A("tat.preview", { kind: "ar" });
  ok("the evening AR email gives each client's quality when it goes", !tp.mail || /Quality this month \(QA tracker\)/.test(tp.mail.html), tp.mail && tp.mail.subject);
  ok("the email builder: quality per client and yesterday's audits", /Quality this month \(QA tracker\)/.test(W) && /const qaM = kind === "ar" \? await qaMonth/.test(W));
  ok("the Monday digest: a Quality column and line per client", /hcell\("Quality", "center"\)/.test(W) && /quality \$\{qaShown\(d\.qa\)\}/.test(W) && /const qaM = await qaMonth\(env, ids, today\.slice\(0, 7\)\)/.test(W));
}

S("Who: team leads read and make; billers do not; the hourly job");
{
  const B = as((await login("aisha@purview-healthcare.com", "brahmastra-demo")).token);
  const e = await tryOp(() => B("qa.list", {}));
  ok("a biller cannot read the QA figures", e && e.ok === false && e.status === 403, e);
  ok("qa.make and qa.read are edits; qa. is for team leads and up", /qa\\\.\(make\|read\)\$\|/.test(W) && W.match(/const SUPERVISOR_OPS = [^\n]+/)[0].includes("|qa\\.|"));
  await sql("DELETE FROM qa_trackers"); OD.byPath.clear(); OD.puts.length = 0;
  const waits = []; await rig.worker.default.scheduled({ cron: "0 * * * *" }, rig.backend.env, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits);
  ok("the hourly job makes this month's trackers (a few a run)", (await rows("SELECT COUNT(*) AS n FROM qa_trackers WHERE item_id <> ''"))[0].n >= 1);
}

S("The page, help, README, versions");
{
  ok("the client's card has a Quality box: Open QA tracker, Copy path, Read now, the billers", /function ClientQa\(/.test(src) && /Open QA tracker ↗/.test(src) && /rpc\("qa\.read"/.test(src) && /Make the QA tracker now/.test(src));
  ok("QA in process when nothing is typed", /QA in process/.test(src));
  ok("Team status: a Quality (QA) column per person and per team lead", />Quality \(QA\)<\/th>/.test(src) && /qaPeople\[r\.id\]/.test(src));
  ok("the dashboards: a Quality column by client", (src.match(/<QaBadge q=\{qaC\[/g) || []).length === 2);
  ok("help topic", /id: "qatracker"/.test(src));
  ok("README tells the rules", /## The QA tracker and quality everywhere \(2\.128\.0\)/.test(readme) && /QA in process/.test(readme) && /Locked columns/.test(readme));
  ok("server 2.128.x and page 2.142.x", /const VERSION = "2\.(?:(?:2\d\d|1(?:2[89]|3\d|[4-9]\d))|[2-9]\d\d)\.\d+"/.test(W) && /APP_VERSION = "2\.(?:[3-9]\d\d|2\d\d|1(?:4[2-9]|[5-9]\d))\.\d+"/.test(src));
}

const failed = results.filter((r) => !r.pass);
console.log = _log;
if (failed.length) { console.log("\nFAILED:"); for (const f of failed) console.log(`  [${f.section}] ${f.name}`); }
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
