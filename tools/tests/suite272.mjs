/* Suite 271 (owner, 30 Dec 2026; server 2.290.0): the workflow test walks made-up claims through every role, for each way clients work, and takes
   everything away again. Here with a fake OneDrive and the every-minute job; on the live site it runs by itself after every release.
   Also: when something is really wrong, the test says so. Made-up people and patients only. */
import fs from "fs"; import path from "path";
import XLSX from "xlsx";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 1500))); };
const IST = 330 * 60000, atIST = (iso, hm) => Date.parse(iso + "T" + hm + ":00Z") - IST;
let NOW = atIST(process.argv[2] || "2027-01-12", "11:00"); const realNow = Date.now; Date.now = () => ++NOW;
const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
const LAYOUT = JSON.parse(W.match(/const LEDGER_LAYOUT = (\{.*?\});\n/)[1]), TWO = JSON.parse(W.match(/const LEDGER_TWO = (\{.*?\});\n/)[1]), TPL2 = W.match(/two: "([^"]+)"/)[1];
// ---- a fake OneDrive: folders, files, and the ledger workbooks (Ledger and Lists sheets by name) ----
const OD = { items: new Map(), seq: 0, books: new Map(), calls: [] };
const mk = (name, parent, kind) => { const id = "it" + (++OD.seq); const it = { id, name, parent, kind, webUrl: "https://od.example/" + id }; OD.items.set(id, it);
  if (kind === "file") { const k = /^Posting Ledger/.test(name) ? "posting" : /^Submission Ledger/.test(name) ? "submission" : /^Fax Entry Ledger/.test(name) ? "fax" : "";
    OD.books.set(id, k ? { kind: k, protected: true, sheets: { Ledger: [["group"], LAYOUT[k].map((c) => c.h + (c.need ? " *" : ""))], Lists: [] } } : { sheets: { Sheet1: [] } }); }
  return it; };
const child = (parent, name) => [...OD.items.values()].find((x) => x.parent === parent && x.name.toLowerCase() === name.toLowerCase());
const out = (it) => ({ id: it.id, name: it.name, webUrl: it.webUrl, parentReference: { driveId: "d1" }, ...(it.kind === "folder" ? { folder: {} } : { file: {} }) });
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const colNum = (s) => [...s].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0), colL = (n) => { let s = ""; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
// the .xlsx itself, for a drop down of the client's own (server 2.296.0): the made file with the header cells written since
const fileOf = (b) => { const z = XLSX.CFB.read(Buffer.from(b.bytes), { type: "buffer" }), text = (p) => Buffer.from(XLSX.CFB.find(z, p).content).toString("utf8"), tags = [...text("/xl/workbook.xml").matchAll(/<sheet [^>]*name="([^"]+)"[^>]*r:id="([^"]+)"/g)], rels = text("/xl/_rels/workbook.xml.rels"); let any = false;
  for (const [, name, id] of tags) { if (name === "Lists" || !b.sheets[name] || !b.sheets[name][1]) continue;
    const tag = rels.match(/<Relationship [^>]*>/g).find((t) => t.includes(`Id="${id}"`)), n = XLSX.CFB.find(z, "/xl/" + tag.match(/Target="\/?(?:xl\/)?([^"]+)"/)[1]); let x = Buffer.from(n.content).toString("utf8");
    const more = b.sheets[name][1].map((v, c) => [v, colL(c + 1) + "2"]).filter(([v, a]) => v && !x.includes(` r="${a}"`)).map(([v, a]) => `<c r="${a}" t="inlineStr"><is><t>${v}</t></is></c>`).join(""); if (!more) continue;
    any = true; x = x.replace(/(<row [^>]*r="2"[^>]*>[\s\S]*?)<\/row>/, (m, y) => y + more + "</row>"); n.content = Buffer.from(x); n.size = n.content.length; }
  return any ? XLSX.CFB.write(z, { type: "buffer", fileType: "zip", compression: true }) : Buffer.from(b.bytes); };
const graph = async (url, init) => {
  const m = (init && init.method) || "GET"; const u = new URL(url); const pth = decodeURIComponent(u.pathname.replace(/^\/v1\.0/, ""));
  OD.calls.push(m + " " + pth);
  if (OD.gate && m === "GET" && pth === "/drives/d1/items/" + OD.gate.id && ++OD.gate.n === 1) await OD.gate.wait;   // the first look at this folder takes long
  if (OD.gate && m === "PUT" && !OD.gate.put) { OD.gate.put = 1; await OD.gate.wait2; }   // and so does the first ledger the new run makes
  if (OD.busy && m === "PATCH") return J({ error: { message: "The file is locked" } }, 423);
  let r;
  if (m === "POST" && (r = pth.match(/^\/users\/[^/]+\/drive\/root\/children$/))) { const b = JSON.parse(init.body); if (child("root", b.name)) return J({}, 409); return J(out(mk(b.name, "root", "folder")), 201); }
  if (m === "GET" && (r = pth.match(/^\/users\/[^/]+\/drive\/root:\/(.+)$/))) { const it = child("root", r[1]); return it ? J(out(it)) : J({}, 404); }
  if (m === "POST" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/children$/))) { const b = JSON.parse(init.body); if (child(r[1], b.name)) return J({}, 409); return J(out(mk(b.name, r[1], "folder")), 201); }
  if (m === "POST" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/createLink$/))) return J({ link: { webUrl: "https://purview.sharepoint.example/share/" + r[1] } });
  if (m === "PUT" && (r = pth.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+):\/content$/))) { if (child(r[1], r[2])) return J({}, 409); const it = mk(r[2], r[1], "file"); const bk = OD.books.get(it.id); bk.bytes = init.body;
    // the two-sheet template, known by its bytes: the two sheets, their headers in row 2
    if (Buffer.from(init.body).toString("base64") === TPL2 && bk.kind === "submission") { bk.two = true; bk.sheets = { [TWO.fresh.name]: [["group"], TWO.fresh.cols.map((c) => c.h + (c.need ? " *" : ""))], [TWO.ar.name]: [["group"], TWO.ar.cols.map((c) => c.h + (c.need ? " *" : ""))], Lists: [] }; } return J(out(it), 201); }
  if ((r = pth.match(/^\/drives\/d1\/items\/([^/:]+)\/content$/))) { const b = OD.books.get(r[1]); if (m === "GET") return new Response(fileOf(b)); b.bytes = Buffer.from(init.body); b.at = NOW; return J(out(OD.items.get(r[1]))); }
  if ((r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/range\(address='([A-Z]+)(\d*):([A-Z]+)(\d*)'\)(\/format.*)?$/)) && (m === "GET" || (!r[7] && /columnHidden/.test(String(init.body))) || (r[7] && r[7] !== "/format/protection"))) {
    const b = OD.books.get(r[1]), c0 = colNum(r[3]) - 1, c1 = colNum(r[5]) - 1, off = (b.off = b.off || new Set()); if (!r[7] && (m === "GET" ? /select=columnHidden/.test(String(u)) : true)) { if (!r[4]) return J({ error: { message: "a whole column: the answer is too big" } }, 500); if (m === "GET") return J({ columnHidden: off.has(r[2] + c0) }); const h = JSON.parse(init.body).columnHidden; for (let c = c0; c <= c1; c++) h ? off.add(r[2] + c) : off.delete(r[2] + c); return J({ columnHidden: h }); }
    if (r[7]) return J({}); const rows = b.sheets[r[2]] || []; return J({ values: Array.from({ length: Number(r[6]) - Number(r[4]) + 1 }, (_, i) => Array.from({ length: c1 - c0 + 1 }, (_x, k) => { const v = (rows[Number(r[4]) - 1 + i] || [])[c0 + k]; return v == null ? "" : v; })) }); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+?):?$/))) { const it = child(r[1], r[2].replace(/:$/, "")); return it ? J(out(it)) : J({}, 404); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)$/))) { const it = OD.items.get(r[1]); return it ? J(out(it)) : J({}, 404); }
  if (m === "DELETE" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)$/))) { if (!OD.items.has(r[1])) return J({}, 404); if (OD.busyDelete) { OD.busyDelete--; return J({}, 423); } const gone = [r[1]]; while (gone.length) { const id = gone.pop(); for (const x of OD.items.values()) if (x.parent === id) gone.push(x.id); OD.items.delete(id); OD.books.delete(id); } return new Response(null, { status: 204 }); }
  if (m === "GET" && /^\/drives\/d1\/items\/[^/]+\/children$/.test(pth)) return J({ value: [...OD.items.values()].filter((x) => x.parent === pth.split("/")[4]).map(out) });
  const sheetOf = (id, nm) => { const b = OD.books.get(id); if (!b) return null; if (b.two && !b.sheets[nm]) return null; if (!b.sheets[nm]) b.sheets[nm] = []; return b.sheets[nm]; };
  if ((r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/protection\/(protect|unprotect)$/))) { OD.books.get(r[1]).protected = r[3] === "protect"; return J({}, 204); }
  if (m === "GET" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/usedRange/))) {
    const rows = sheetOf(r[1], r[2]); if (!rows) return J({ error: { code: "ItemNotFound" } }, 404); let n = rows.length; while (n > 0 && !(rows[n - 1] || []).some((v) => v !== "" && v != null)) n--;
    const w = Math.max(1, ...rows.slice(0, n).map((x) => (x || []).length));
    return J({ rowCount: Math.max(1, n), address: r[2] + "!A1:" + colL(w) + Math.max(1, n), values: n ? rows.slice(0, n).map((x) => Array.from({ length: w }, (_, i) => (x && x[i] != null ? x[i] : ""))) : [[""]] }); }
  if (m === "PATCH" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/range\(address='([A-Z]+):([A-Z]+)'\)\/format\/protection$/))) {
    const b = OD.books.get(r[1]); if (b.protected) return J({ error: { message: "The sheet is protected" } }, 400); (b.locked = b.locked || new Set()).add(r[3]); return J({}); }
  if (m === "PATCH" && (r = pth.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/range\(address='([A-Z]+)(\d+):[A-Z]+\d+'\)$/))) {
    const b = OD.books.get(r[1]); const rows = sheetOf(r[1], r[2]), at = Number(r[4]) - 1, c0 = colNum(r[3]) - 1, body = JSON.parse(init.body);
    // the Next step formula cells are never written; locked columns only while the sheet is unprotected
    if (b.two && r[2] !== "Lists") { const S0 = r[2] === TWO.ar.name ? TWO.ar : TWO.fresh, w = (body.values || body.formulas)[0].length, hit = S0.cols.slice(c0, c0 + w); if (hit.some((c) => c.kind === "next")) { OD.formulaHit = (OD.formulaHit || 0) + 1; }
      if (b.protected && hit.some((c) => c.g === "back" || c.g === "sup")) return J({ error: { message: "protected" } }, 400); }
    if (r[2] === "Ledger" && b.protected) { const w = (body.values || body.formulas)[0].length; if (LAYOUT[b.kind].some((c, i) => i >= c0 && i < c0 + w && (c.g === "back" || c.g === "sup" || c.kind === "formula"))) return J({ error: { message: "The cell you are trying to change is protected" } }, 400); }
    (body.values || body.formulas).forEach((row, i) => { const cur = rows[at + i] || []; row.forEach((v, k) => { cur[c0 + k] = v; }); rows[at + i] = cur; }); if (OD.cut && body.values && body.values.length > 5 && !OD.cut.has(r[1] + r[2])) { OD.cut.add(r[1] + r[2]); OD.dead = true; throw new Error("stopped"); } return J({}); }
  return J({ error: "fake graph: no route " + m + " " + pth }, 404);
};
const mails = [], fetchMock = async (url, init) => {
  if (url.includes("login.microsoftonline.com")) return J({ access_token: "t" });
  if (url.includes("graph.microsoft.com")) return graph(url, init);
  if (url.includes("resend.com")) { mails.push(init.body); return J({ id: "m" }); }
  return J({ ok: false }, 404);
};
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|OneDrive|5 PM|Ledger|Report columns|EV folders|Demo|Desk claims|Workflow test|Month files|Posting audit|NAEC)/.test(String(a[0]))) { if (process.env.V) _log(...a); return; } _log(...a); };
const rig = await makeRig({ envExtra: { MS_TENANT_ID: "t", MS_CLIENT_ID: "c", MS_CLIENT_SECRET: "s", EMAIL_PROVIDER: "resend", EMAIL_API_KEY: "k", REPORTS_AUTO: "off", WORKFLOW_TEST: "on" }, fetchMock });
const { as, tryOp, sha, app } = rig, DB = rig.backend.env.DB, rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
rig.liveEnv.DEMO = false;
const A = as((await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
const cron = async () => { const ps = []; await rig.worker.default.scheduled({ cron: "* * * * *" }, { ...rig.backend.env, ...rig.liveEnv, DEMO: false, DB }, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); };
const tables = (await rows("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")).map((t) => t.name).filter((t) => !["settings", "audit_log", "sessions", "op_speed", "client_snapshots", "inv_snapshots"].includes(t)), sum = async () => Object.fromEntries(await Promise.all(tables.map(async (t) => [t, JSON.stringify(await rows(`SELECT * FROM ${t}`))])));
const walk = async (max = 90) => { let n = 0, g; for (; n < max; n++) { await cron(); NOW += 60000; g = await A("wft.get"); if (!g.run) break; } return { g, n }; };
// WFT_DUMP=<folder>: the runs as saved, for the pictures (tools/browser/shot-wftest.cjs)
const dump = async (key, name) => { if (process.env.WFT_DUMP) fs.writeFileSync(path.join(process.env.WFT_DUMP, name + ".json"), (await rows("SELECT value_json FROM settings WHERE key = ?", key))[0].value_json); };
const show = (r) => r.ways.map((w) => `${w.key}: ${w.stopped ? "stopped at " + w.stopped + "; " : ""}${w.bad.map((b) => `${b.patient} (${b.claim}) ${b.col}: want ${b.want}, got ${b.got}`).join(" | ")} ## ${w.checks.filter((c) => !c.ok).map((c) => c.name + ": " + c.note).join(" | ")}`).join("\n     ");

S("1. A new release starts it by itself; every claim goes through every role");
const before = await sum(); let mid = null;
{
  await cron(); NOW += 60000; mid = await A("wft.get"); ok("it is on, for this version, by itself", mid.run && mid.run.version === mid.version && mid.run.why === "release" && mid.run.ways.length === 3, mid);
  const cl = (await A("clients.list")).clients.filter((c) => /^wft-/.test(c.id)); ok("three test clients, with test people only", cl.length === 3 && cl.every((c) => /^Test client/.test(c.name)), cl.map((c) => c.name));
  const twice = await tryOp(() => A("wft.start", {})); ok("a second one cannot be started", !twice.ok && /already/.test(twice.e), twice);
  for (let i = 0; process.env.WFT_DUMP && i < 4; i++) { await cron(); NOW += 60000; } if (process.env.WFT_DUMP) await dump("wft_run", "running");
  const { g, n } = await walk(); await dump("wft_last", "passed"); ok("it ends, in under 40 minutes", !g.run && g.last && n < 40, [n, g.run]);
  for (const w of g.last.ways) { ok(`${w.label}: all steps, nothing wrong`, !w.stopped && w.step === w.steps.length && !w.bad.length && w.checks.length > 15 && w.checks.every((c) => c.ok), [w.stopped, w.bad, w.checks.filter((c) => !c.ok)]);
    const a = w.claims.find((c) => c.key === "a").cells; ok(`${w.label}: the first claim is typed, submitted, worked, posted and audited`, ["typed", "sub", "lead", "ar", "post", "audit"].every((k) => a[k] && a[k].ok) && a.post.t === "Posted, closed" && /^(Audited|Rework, on)/.test(a.audit.t), a); ok(`${w.label}: Excel, team lead and backup counts are the same`, w.counts.excel === w.counts.lead && w.counts.lead === w.counts.backup && w.counts.excel >= 8, w.counts); }
  // REC item 5 (2.316.0): sent back to Submission by the AR team lead, on the desk and in its ledger, in every way
  for (const w of g.last.ways) ok(`${w.label}: a claim sent back to Submission is on the desk and in its ledger`, w.checks.some((c) => c.name === "The Submission desk has it again" && c.ok)
    && (w.checks.some((c) => c.name === "A new row of the Submission ledger, saying who sent it back and what to do" && c.ok) || (w.notes || []).some((t) => /Sent back to a desk/.test(t))), [w.checks.filter((c) => /Submission desk has it again|saying who sent it back/.test(c.name)), w.notes]);
  ok("the result: passed and clean", g.last.state === "passed" && g.last.clean === true && g.last.failed === 0 && g.hist.length === 1, g.last.state);
}

S("2. Nothing is left, nothing real is touched");
{
  const after = await sum(), diff = tables.filter((t) => before[t] !== after[t]); ok("every table is as it was before", !diff.length, diff);
  ok("no test person, client or sign-in is left", !(await rows("SELECT id FROM users WHERE id LIKE 'wft-%' UNION SELECT id FROM clients WHERE id LIKE 'wft-%' UNION SELECT user_id FROM sessions WHERE user_id LIKE 'wft-%'")).length);
  ok("no test folder or file is left in OneDrive", ![...OD.items.values()].some((x) => /Test client/.test(x.name)), [...OD.items.values()].map((x) => x.name));
  ok("the audit log keeps what was done", (await rows("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'wft.done'"))[0].n === 1 && (await rows("SELECT COUNT(*) AS n FROM audit_log WHERE user_name LIKE 'Test %'"))[0].n > 5);
  ok("no email went to anyone", !mails.length, mails.length); for (let i = 0; i < 3; i++) await cron(); ok("the same release is not tried again", !(await A("wft.get")).run);
}

S("3. Only the admin");
{
  const signIn = async (u) => { rig.liveEnv.DEMO = true; await DB.prepare("UPDATE users SET pass_hash = '', pass_salt = '' WHERE id = ?").bind(u.id).run(); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); const r = await as(null)("auth.login", { email: u.email, passHash: await sha("pw-" + u.email) }); rig.liveEnv.DEMO = false; return r; };
  const no = []; for (const role of ["user", "supervisor"]) { const u = (await rows("SELECT id, email FROM users WHERE role = ? AND active = 1 LIMIT 1", role))[0]; if (!u) continue; const l = as((await signIn(u)).token); ok(role + " is signed in", !!(await l("auth.me")).user);
    for (const op of ["wft.get", "wft.start", "wft.real"]) { const r = await tryOp(() => l(op, {})); no.push(!r.ok && /Admin|Supervisor/.test(r.e)); } }
  ok("others cannot open or start it", no.length >= 3 && no.every(Boolean), no);
}

S("4. When something is wrong, it says so, and still cleans up");
{
  const before4 = await sum();
  await A("wft.start", {}); let g = await A("wft.get"), swapped = false; ok("the button starts it, with the admin's name", g.run.why === "button" && !!g.run.by, g.run); OD.busyDelete = 2;
  for (let n = 0; n < 90 && g.run; n++) { await cron(); NOW += 60000; if (!swapped && (await rows("SELECT id FROM clients WHERE id = 'wft-rec'")).length) { swapped = true; await DB.prepare("UPDATE clients SET resp_team_json = '{\"posting\":[\"wft-u-po\"],\"submission\":[\"wft-u-s2\"]}' WHERE id = 'wft-rec'").run(); }   // as if the wrong person got the claims
    g = await A("wft.get"); }
  await dump("wft_last", "failed");
  const rec = g.last.ways[0], naec = g.last.ways[1]; ok("claims with the wrong person: named, with who should have them", g.last.state === "failed" && rec.bad.length >= 5 && rec.bad.some((b) => b.patient === "Testpatient Delta" && b.col === "sub" && /Responsible/.test(b.want)), rec.bad);
  const pub = JSON.stringify((await (await rig.worker.default.fetch(new Request("https://x.test/health"), { ...rig.backend.env, ...rig.liveEnv, DB })).json()).workflow_test); ok("the public health line: state and what is wrong, no names, no reasons", /"state":"failed"/.test(pub) && /rec: No claim number, sub/.test(pub) && !/Test Submitter|Row 3|wft-/.test(pub), pub);
  ok("the other ways are not blamed", !naec.bad.length && naec.checks.every((c) => c.ok), naec.bad); ok("a busy OneDrive folder: tried again until it is gone", g.last.clean && ![...OD.items.values()].some((x) => /Test client/.test(x.name)), g.last.left);
  const bell = await rows("SELECT text FROM user_notices WHERE text LIKE 'Workflow test of%'"); ok("the admin gets a bell line", bell.length >= 1 && /wrong/.test(bell[0].text), bell); await DB.prepare("DELETE FROM user_notices WHERE text LIKE 'Workflow test of%'").run();
  const after = await sum(), diff = tables.filter((t) => before4[t] !== after[t]); ok("everything is as it was before", !diff.length, diff);
}

S("4b. The server is stopped after the rows are in the Excel, before Brahmastra keeps it (30 Dec 2026, on the live site)");
{
  OD.cut = new Set(); await A("wft.start", {}); let g = await A("wft.get"), kills = 0;
  // stopped: from that moment nothing more reaches the database, until the next minute
  const prep = DB.prepare; DB.prepare = function (...a) { if (OD.dead) throw new Error("stopped"); return prep.apply(DB, a); };
  for (let n = 0; n < 120 && g.run; n++) { await cron().catch(() => {}); if (OD.dead) { OD.dead = false; kills++; } NOW += 60000; g = await A("wft.get"); }
  ok("cut off in all three ways, and no claim is in an Excel twice: passed", kills >= 3 && g.last.state === "passed" && g.last.clean, [kills, show(g.last)]);
  OD.cut = null; DB.prepare = prep;
}

S("4c. The server is stopped after a step's work, before the step is kept (30 Dec 2026, on the live site): every step, once");
for (const way of ["rec", "naec", "one"]) {
  await A("wft.start", {}); let g = await A("wft.get"), dead = false, kills = []; const prep = DB.prepare, seen = new Map();
  // the write that keeps a finished step is the one that does not get through, the first time
  DB.prepare = function (sql) { if (dead) throw new Error("stopped"); const st = prep.call(DB, sql); if (!/INTO settings/.test(sql)) return st;
    const bind = st.bind.bind(st); return { ...st, bind: (...a) => { if (a[0] === "wft_run") { const w = JSON.parse(a[1]).ways[way], at = w.step + "." + (w.step_n || 0); if (!w.on && seen.has("on") && seen.get("on") !== at && !seen.has(at)) { seen.set(at, 1); kills.push(at); dead = true; throw new Error("stopped"); } if (w.on) seen.set("on", w.on); } return bind(...a); } }; };
  for (let n = 0; n < 150 && g.run; n++) { await cron().catch(() => {}); if (dead) { dead = false; await prep.call(DB, "DELETE FROM settings WHERE key = 'wft_lock'").run(); } NOW += 60000; g = await A("wft.get"); }
  DB.prepare = prep; ok(`${way}: every step cut off once and done again: passed`, kills.length >= 12 && g.last.state === "passed" && g.last.clean, [kills, show(g.last)]);
}

S("4d. While it runs, its made-up people are in no real list and no real Excel (31 Dec 2026, on the live site)");
{
  await A("wft.start", {}); await cron(); NOW += 60000; const n = (await rows("SELECT id FROM users WHERE id LIKE 'wft-%' AND active = 1")).length;
  const c = (await rows("SELECT id FROM clients WHERE active = 1 AND id NOT LIKE 'wft-%' ORDER BY name LIMIT 1"))[0], emps = (id) => { const b = OD.books.get(id); return (b.sheets.Lists || []).map((r) => String(r[5] || "")).filter(Boolean); };
  await DB.prepare("UPDATE clients SET scope_json = '[\"ar\",\"submission\"]' WHERE id = ?").bind(c.id).run(); await DB.prepare("INSERT INTO client_columns (client_id, file, at) VALUES (?, 'submission', 1) ON CONFLICT DO NOTHING").bind(c.id).run();
  await DB.prepare("UPDATE users SET emp_id = 'REAL1', department = 'Submission' WHERE id = (SELECT id FROM users WHERE role = 'user' AND active = 1 AND id NOT LIKE 'wft-%' ORDER BY id LIMIT 1)").run();
  const made = await A("ledger.create", { client_id: c.id, kind: "submission" }), lg = (await rows("SELECT * FROM ledgers WHERE id = ?", made.id || made.ledgers[0].id))[0], t = (await rows("SELECT item_id FROM ledgers WHERE client_id = 'wft-one' AND kind = 'submission' LIMIT 1"))[0];
  ok("a real client's Emp ID drop down has no test person, the test client's has them", n > 5 && emps(lg.item_id).includes("REAL1") && !emps(lg.item_id).some((e) => /^WFT/.test(e)) && emps(t.item_id).includes("WFTS1"), [n, emps(lg.item_id), emps(t.item_id)]);
  const us = [...(await A("users.list")).users, ...(await A("users.directory")).people, ...(await A("ledger.rows", { id: lg.id })).team]; ok("nor any list of people to pick from", us.length > 5 && !us.some((u) => /^wft-/.test(u.id)), us.filter((u) => /^wft-/.test(u.id)).map((u) => u.name));
  await walk();
  // the files that took them in before: written again at the next read, once
  await DB.prepare("DELETE FROM settings WHERE key IN ('wft_lists', 'wft_last')").run(); await DB.prepare("UPDATE ledgers SET lists_at = 1798700000000 WHERE id = ?").bind(lg.id).run();
  OD.books.get(lg.item_id).sheets.Lists[1][5] = "WFTS1"; const had = emps(lg.item_id).includes("WFTS1"); await cron(); const at = (await rows("SELECT lists_at FROM ledgers WHERE id = ?", lg.id))[0].lists_at; ok("a file that has them is up for a new list", had && (at === null || (at > 1798700000000 && !emps(lg.item_id).some((e) => /^WFT/.test(e)))), at);
  await A("ledger.sync", { id: lg.id }); ok("and they are gone after the next read", !emps(lg.item_id).some((e) => /^WFT/.test(e)), emps(lg.item_id).slice(0, 5)); await walk();
}

S("4e. The minute after comes while the clean-up before a new run is still on (31 Dec 2026, on the live site)");
{
  await A("wft.start", {}); for (let i = 0; i < 3; i++) { await cron(); NOW += 60000; }
  // a run whose clean-up was given up: its clients are still there, and the next run takes them away first
  await DB.prepare("DELETE FROM settings WHERE key IN ('wft_run', 'wft_last', 'wft_lock')").run(); const f = (await rows("SELECT od_folder_id AS id FROM clients WHERE id = 'wft-rec'"))[0]; let go, go2; OD.gate = { id: f.id, n: 0, wait: new Promise((r) => { go = r; }), wait2: new Promise((r) => { go2 = r; }) };
  const slow = cron(); while (!OD.gate.n) await new Promise((r) => setTimeout(r, 5)); NOW += 60000; const next = cron(); for (let i = 0; i < 400 && !OD.gate.put; i++) await new Promise((r) => setTimeout(r, 5));
  const put = OD.gate.put; go(); await slow; go2(); await next; NOW += 60000; const { g } = await walk(150); OD.gate = null;
  ok("the late clean-up takes nothing of the new run: passed and clean", g.last && g.last.state === "passed" && g.last.clean, [put, g.last && show(g.last)]);
}

S("4f. A way that breaks off is not shown as finished (31 Dec 2026)");
{
  // the last run as it was on the live site: the first step failed, the counter is at the end
  const r = JSON.parse((await rows("SELECT value_json FROM settings WHERE key = 'wft_last'"))[0].value_json), was = JSON.stringify(r); Object.assign(r.ways.rec, { stopped: "Make the test client and its ledger", stop_at: 1 }); await DB.prepare("UPDATE settings SET value_json = ? WHERE key = 'wft_last'").bind(JSON.stringify(r)).run();
  const pub = (await (await rig.worker.default.fetch(new Request("https://x.test/health"), { ...rig.backend.env, ...rig.liveEnv, DB })).json()).workflow_test; ok("it says at which step", /^rec stopped at step 1 of \d+, naec (\d+)\/\1,/.test(pub.steps), pub.steps);
  await DB.prepare("UPDATE settings SET value_json = ? WHERE key = 'wft_last'").bind(was).run();
}

S("5. The real clients, only read");
{
  const b0 = await sum(), r = await A("wft.real", {}), b1 = await sum(); ok("counts for each client, no patient", r.clients.length > 0 && r.clients.every((c) => typeof c.open === "number" && !("patient" in c)), r); ok("nothing is written", tables.every((t) => b0[t] === b1[t]));
  // saved here, never in the Excel (the owner's find of 30 Dec 2026): named on the page within an hour, by itself
  const c = (await rows("SELECT id FROM clients WHERE active = 1 LIMIT 1"))[0].id, me = async () => { const x = (await A("wft.real", {})).clients.find((y) => y.id === c) || {}; return [x.stuck || 0, x.unread || 0]; }, was = await me(), month = new Date(NOW).toISOString().slice(0, 7);
  const cols = (at, todo) => DB.prepare("INSERT OR REPLACE INTO client_columns (client_id, file, at, todo) VALUES (?, 'rejection', ?, ?)").bind(c, at, todo).run();
  await cols(NOW - 60000, 1); const fresh = await me(); await cols(NOW - 2 * 3600000, 1); const old = await me(); await cols(NOW - 2 * 3600000, 0); const done = await me();
  ok("a column change not in the Excel after an hour is counted, a new or a finished one is not", fresh[0] === was[0] && old[0] === was[0] + 1 && done[0] === was[0], { was, fresh, old, done });
  await DB.prepare("INSERT INTO ledgers (id, client_id, kind, month, item_id, created_at, sync_json) VALUES ('t-l1', ?, 'fax', ?, 'x', 1, '{\"ok\":false,\"error\":\"x\"}')").bind(c, month).run();
  const row = (rid, w) => DB.prepare("INSERT INTO ledger_rows (ledger_id, rid, first_at, updated_at, work_json) VALUES ('t-l1', ?, 1, 1, ?)").bind(rid, w).run(); await row("r1", JSON.stringify({ step: "x", at: NOW - 2 * 3600000 })); await row("r2", JSON.stringify({ step: "x", at: NOW })); await row("r3", "");
  const l1 = await me(); ok("a status not in the Excel after an hour, and a ledger that cannot be read, are counted", l1[0] === was[0] + 1 && l1[1] === was[1] + 1, { was, l1 });
}
console.log(`\n==== ${results.length} checks, ${results.filter((r) => !r.pass).length} failed ====`);
process.exit(results.some((r) => !r.pass) ? 1 : 0);
