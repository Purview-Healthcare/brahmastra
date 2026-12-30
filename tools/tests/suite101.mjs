/* Suite 101 (owner, 12 Dec 2026, 2.135.1): feedback screenshots and files are deleted after 90 days by the hourly job (the
   message stays and the inbox says so), and the page carries its content policy. Made-up data only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 300))); };
const rig = await makeRig({});
const { as, tryOp, sha, app } = rig; const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const A = as((await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
const at = async (ms, fn) => { const real = Date.now; Date.now = () => ms; try { return await fn(); } finally { Date.now = real; } };
const runJob = (ms) => at(ms, async () => { const ps = []; await rig.worker.default.scheduled({ cron: "17 * * * *" }, { ...rig.backend.env, ...rig.liveEnv, DEMO: false, DB }, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); });
S("Feedback files after 90 days");
const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const r = await A("feedback.send", { kind: "bug", message: "Made-up QA feedback with a picture", page: "#/qa", files: [{ name: "screen.png", type: "image/png", b64: png }] });
ok("feedback with a screenshot is kept", r.ok !== false && (await rows("SELECT * FROM feedback_files")).length === 1, r);
const fb = (await rows("SELECT id, at FROM feedback"))[0];
await runJob(fb.at + 89 * 86400000);
ok("at 89 days the screenshot is still there", (await rows("SELECT * FROM feedback_files")).length === 1);
await runJob(fb.at + 91 * 86400000);
ok("after 90 days the hourly job deletes it", (await rows("SELECT * FROM feedback_files")).length === 0);
const list = await A("feedback.list", { show: "all" }), row = list.rows.find((x) => x.id === fb.id);
ok("the message, who sent it and when stay", row && row.message === "Made-up QA feedback with a picture" && row.user_name && row.at === fb.at, row);
ok("the inbox knows the files were removed", row && row.files.length === 1 && row.files[0].removed === true && !row.files[0].id, row && row.files);
await runJob(fb.at + 92 * 86400000);
ok("the next run leaves it as it is", JSON.stringify((await A("feedback.list", { show: "all" })).rows.find((x) => x.id === fb.id).files) === JSON.stringify(row.files));
S("Page content policy");
{
  const html = fs.readFileSync(path.join(REPO, "index.html"), "utf8"), m = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/);
  ok("the page has a content policy", !!m);
  const c = m ? m[1] : "";
  ok("scripts only from Brahmastra itself, and the ones written in the page by their hash (2.317.0)", /script-src 'self'( 'sha256-[A-Za-z0-9+/=]{44}'){3} 'wasm-unsafe-eval';/.test(c) && !/cdnjs/.test(html));
  const { stampCsp } = (await import("module")).createRequire(import.meta.url)("../csp.cjs");
  ok("the hashes are the ones of the scripts in the page", stampCsp(html) === html && stampCsp(html.replace("ALLOWED_DOMAINS: [", "ALLOWED_DOMAINS:  [")) !== html);
  ok("data goes only to Brahmastra's server and Microsoft", /connect-src 'self' https:\/\/brahmastra-api\.purviewautomate\.workers\.dev/.test(c) && /graph\.microsoft\.com/.test(c) && !/connect-src[^;]*\s(\*|https:)(\s|;)/.test(c));
  ok("no plug-ins, no base change", /object-src 'none'/.test(c) && /base-uri 'self'/.test(c));
}
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
ok("the inbox says files were removed after 90 days", /removed after 90 days \(the message is kept\)/.test(src));
const failed = results.filter((x) => !x.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
