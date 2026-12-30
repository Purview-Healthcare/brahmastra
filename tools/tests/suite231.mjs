/* Suite 231 (server 2.247.0 / page 2.293.0; owner, 29 Dec 2026: "build a & b"): every CSV / Excel download and every file taken off a
   claim is in the Audit trail, never with a patient's detail; the OneDrive sign-in ends with Brahmastra's own sign-out. Made-up data only. */
import fs from "fs"; import vm from "vm";
import { makeRig, REPO } from "./rig.mjs";
const results = []; const S = (n) => console.log("\n## " + n);
const ok = (name, cond, info) => { results.push(!!cond); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 600))); };
const P = fs.readFileSync(REPO + "/app/app.jsx", "utf8");
const rig = await makeRig({}); const { as, sha, app, tryOp } = rig, DB = rig.backend.env.DB, all = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const token = (await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token, A = as(token);
const cls = (await A("clients.list")).clients.filter((c) => c.active), c = (await A("claims.list", { client_id: cls[0].id, state: "", page_size: 1 })).rows[0];
const last = async (action) => (await all("SELECT * FROM audit_log WHERE action = ? ORDER BY at DESC, rowid DESC", action))[0];
const signIn = async (u, dept) => { await DB.prepare("UPDATE users SET department = ? WHERE id = ?").bind(dept, u.id).run(); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-made-up") }).catch(() => {});
  await DB.prepare("UPDATE users SET must_change = 0 WHERE id = ?").bind(u.id).run().catch(() => {}); return as((await as(null)("auth.login", { email: u.email, passHash: await sha(pwOf(u)) })).token); };
const pwOf = () => "brahmastra-demo";

S("A download is written down");
{
  await A("export.log", { name: "Claims.csv", rows: 500, clients: [cls[0].id] }); let x = await last("export.page");
  ok("who, the file, how many rows, the client", x.user_name && x.client_id === cls[0].id && x.detail === "Claims.csv · 500 rows", x);
  await A("export.log", { name: "One.csv", rows: 1, clients: [cls[0].name.toUpperCase()] }); x = await last("export.page"); ok("a client by its name; one row", x.client_id === cls[0].id && x.detail === "One.csv · 1 row", x);
  await A("export.log", { name: "Two.xlsx", rows: 12, lines: true, clients: [cls[0].id, cls[1].name, "nobody"] }); x = await last("export.page");
  ok("more than one client: their names, an unknown one left out", x.client_id === null && x.detail === "Two.xlsx · 12 lines · " + [cls[0].name, cls[1].name].sort().join(", "), x);
  for (const bad of [{}, { name: "" }, { name: {} }]) ok("no name: refused " + JSON.stringify(bad), !(await tryOp(() => A("export.log", bad))).ok);
  await A("export.log", { name: "odd.csv", rows: "x", clients: { a: 1 } }); x = await last("export.page"); ok("odd input does no harm", x.detail === "odd.csv · 0 rows", x);
  ok("nobody signed in: refused", !(await tryOp(() => as(null)("export.log", { name: "a.csv", rows: 1 }))).ok);
  const users = (await A("users.list")).users.filter((u) => u.active && u.role === "user");
  for (const [i, d] of ["Eligibility Verification", "Posting", "Submission", "AR"].entries()) { const u = users[i % users.length], T = await signIn(u, d).catch((e) => null); if (!T) { ok("sign in " + d, false); continue; }
    const r = await tryOp(() => T("export.log", { name: d + ".csv", rows: 2 })); ok("someone on " + d + " is logged too", r.ok && (await last("export.page")).user_id === u.id, r); }
}
S("The files the server gives rows for");
{
  await A("handoffs.export", { scope: "posting", client_id: cls[0].id }); let x = await last("export.desk"); ok("a desk file: its rows and client", x.client_id === cls[0].id && / · \d+ rows?$/.test(x.detail), x);
  await A("files.rows", { client_id: cls[0].id, scope: "ar" }); x = await last("export.file"); ok("a production file: its name, rows and client", x.client_id === cls[0].id && /\.xlsx · \d+ rows?$/.test(x.detail), x);
}
S("A file taken off a claim");
{
  const f = (await A("attachments.add", { claim_id: c.id, name: "Made Up Person EOB.txt", type: "text/plain", data: btoa("made up") })).attachment;
  await A("attachments.delete", { id: f.id }); const x = await last("file.remove");
  ok("who and which claim, by the claim's id only", x && x.user_name && x.client_id === c.client_id && x.detail === c.id, x);
  ok("never the file's name, a patient or a claim number in the trail", !JSON.stringify(await all("SELECT detail FROM audit_log")).includes("Made Up Person") && !JSON.stringify(await all("SELECT detail FROM audit_log WHERE action = 'file.remove'")).includes(c.claim_no));
  const r = (await A("audit.list", { action: "file.remove" })).rows; ok("the page's list looks the claim number up", r.length === 1 && r[0].claim_no === c.claim_no, r);
  ok("a refused removal writes nothing", !(await tryOp(() => A("attachments.delete", { id: f.id }))).ok && (await all("SELECT * FROM audit_log WHERE action = 'file.remove'")).length === 1);
  ok("the Downloads filter shows all three kinds", new Set((await A("audit.list", { action: "export" })).rows.map((y) => y.action)).size === 3);
}
S("The page");
{
  const run = (js) => vm.runInContext(js, app);
  ok("every file made in the page goes through the two logged ways", (P.match(/XLSX\.writeFile\(/g) || []).length === 1 && (P.match(/\btype: "text\/csv/g) || []).length === 1);
  ok("rows are counted under the headings, line breaks in a cell too", run(`csvRows(${JSON.stringify('A,B\r\n1,"two\nlines"\r\n2,"say ""hi"""')})`) === 2 && run('csvRows("A,B")') === 0);
  ok("the audit words are there", /"export\.page": "/.test(P) && /"file\.remove": "/.test(P));
  // its own app id's keys go, everyone else's stay
  const src = P.slice(P.indexOf("  async forget() {"), P.indexOf("  async request(url"));
  const store = (o) => { const s = { ...o }; Object.defineProperty(s, "removeItem", { value: (k) => { delete s[k]; } }); return s; };
  const L = store({ "msal.3.token.keys.AAA-1": "x", "msal.3|u.t|login|accesstoken|aaa-1|t|files": "x", "msal.aaa-1.active-account-filters": "x", "msal.3.account.keys": "x", "msal.3|u.t|login|t": "x", "msal.3.token.keys.bbb-2": "x", "brahmastra:prefs": "x" });
  app.__L = L; app.__SS = store({ "msal.aaa-1.interaction": "x", keep: "x" });
  await run(`(async () => { const localStorage = __L, sessionStorage = __SS, MS_CFG = { clientId: "AAA-1" }, msMock = () => null; let MSAL_P = 1; ${P.match(/const msKeysGone = .*\n/)[0]} const o = { ${src} }; await o.forget(); globalThis.__M = MSAL_P; })()`);
  ok("sign-out clears what is under Brahmastra's own app id, and nothing else", Object.keys(L).sort().join() === "brahmastra:prefs,msal.3.account.keys,msal.3.token.keys.bbb-2,msal.3|u.t|login|t" && Object.keys(app.__SS).join() === "keep" && app.__M === null, Object.keys(L));
  ok("both ways out call it, and it never holds sign-out up", /function signedOut\(\) \{ setToken\(null\); msForget\(\);/.test(P) && /msForget\(\); setToken\(null\); setMe\(null\);/.test(P) && /const msForget = \(\) => \{ msx\.forget\(\)\.catch\(\(\) => \{\}\); \};/.test(P));
}
const failed = results.filter((r) => !r).length;
console.log(`\n==== ${results.length - failed} passed, ${failed} failed of ${results.length}`);
process.exit(failed ? 1 : 0);
