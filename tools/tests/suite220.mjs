/* Suite 220 (server 2.234.0 / page 2.270.0, owner 25 Dec 2026): the standard workflow. Every client follows it; a change wanted for one
   client is asked on the client card (or while creating it), goes by email to the feedback people and into their Feedback inbox, and
   they mark it done (on the card or in the inbox, the same item). Made-up people and clients only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
const css = fs.readFileSync(path.join(REPO, "index.html"), "utf8");
const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
const rig = await makeRig({});
const { as, tryOp, sha, app } = rig;
const DB = rig.backend.env.DB, rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const sup = (await login("supervisor@purview-healthcare.com", "brahmastra-demo"));
const A = as(sup.token), me = sup.user;
const cl = (await A("clients.list")).clients, c = cl[0];
const B = as((await login("aisha@purview-healthcare.com", "brahmastra-demo")).token);
const bme = (await B("auth.me")).user || {};

S("1. Every client starts on the standard workflow");
{
  ok("clients.list gives each client its workflow changes (none yet)", cl.every((x) => Array.isArray(x.wf_asks) && x.wf_asks.length === 0));
  ok("clients.list says whether this person reads the feedback (marks changes done)", typeof (await A("clients.list")).wf_reader === "boolean");
}

S("2. Asking a change: saved, in the Feedback inbox, emailed to the feedback people");
{
  if (me.is_admin) await A("feedback.setRecipients", { ids: [me.id] });
  const short = await tryOp(() => A("clients.wfAsk", { client_id: c.id, text: "fax" }));
  ok("a change needs a few words", short && !short.ok && /few words/.test(short.e || ""), short);
  const r = await A("clients.wfAsk", { client_id: c.id, text: "Client sends EOBs by fax, not portal. Posting picks them from the fax folder daily." });
  ok("the change is saved", r.ok && r.id);
  const a = (await rows("SELECT * FROM client_wf_asks WHERE id = ?", r.id))[0];
  ok("it is open, with who asked", a && a.status === "open" && a.user_name === me.name && a.client_id === c.id);
  const fb = (await rows("SELECT * FROM feedback WHERE id = ?", a.feedback_id))[0];
  ok("it is in the Feedback inbox as a workflow change, naming the client", fb && fb.kind === "workflow" && fb.message.includes(c.name) && fb.message.includes("fax folder") && fb.status === "new");
  ok("the emails go to the feedback people (recorded on the inbox item)", fb && (fb.emailed_to !== "" || fb.email_error !== ""), fb);
  const card = (await A("clients.list")).clients.find((x) => x.id === c.id);
  ok("the client card lists it, open", card.wf_asks.length === 1 && card.wf_asks[0].status === "open" && card.wf_asks[0].text.includes("fax"));
  const inbox = await tryOp(() => A("feedback.list", { show: "new" }));
  if (inbox.ok && inbox.r.rows) ok("the inbox labels it Workflow change for a client", inbox.r.rows.some((x) => x.id === a.feedback_id && x.kind_label === "Workflow change for a client"));
  ok("an audit line is written", (await rows("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'clients.wfAsk' AND client_id = ?", c.id))[0].n === 1);
  const bb = await tryOp(() => B("clients.wfAsk", { client_id: c.id, text: "A biller asking for a change here" }));
  ok("a biller cannot ask a workflow change", bme.role !== "supervisor" && bb && !bb.ok, bb);
}

S("3. Mark done: on the card and in the inbox, the same item");
{
  const a = (await rows("SELECT * FROM client_wf_asks WHERE client_id = ? ORDER BY at DESC", c.id))[0];
  const bd = await tryOp(() => B("clients.wfDone", { id: a.id }));
  ok("someone who does not read the feedback cannot mark it done", bd && !bd.ok, bd);
  if (me.is_admin || (await A("clients.list")).wf_reader) {
    await A("clients.wfDone", { id: a.id });
    const a2 = (await rows("SELECT * FROM client_wf_asks WHERE id = ?", a.id))[0], f2 = (await rows("SELECT status FROM feedback WHERE id = ?", a.feedback_id))[0];
    ok("done on the card: done in the inbox too", a2.status === "done" && a2.done_by_name === me.name && f2.status === "done");
    await A("clients.wfDone", { id: a.id, done: false });
    ok("it can be opened again", (await rows("SELECT status FROM client_wf_asks WHERE id = ?", a.id))[0].status === "open" && (await rows("SELECT status FROM feedback WHERE id = ?", a.feedback_id))[0].status === "new");
    await A("feedback.setStatus", { id: a.feedback_id, status: "done" });
    ok("done in the inbox: done on the card too", (await rows("SELECT status FROM client_wf_asks WHERE id = ?", a.id))[0].status === "done");
  } else ok("the demo supervisor reads the feedback", false);
}

S("4. The page");
{
  ok("New client has a needed Workflow line after Report columns, nothing picked, with the note and See the standard workflow", /<Step n="cols" title="1\. Report columns" fold must=[\s\S]{0,1200}<Step n="wf" title="2\. Workflow" fold must=/.test(src) && /checked=\{f\.wfMode === "standard"\}/.test(src) && /<b>This is the standard workflow\.<\/b> If this client needs any change, write it here\. It goes by email to the people set to receive feedback/.test(src) && /See the standard workflow/.test(src));
  ok("Standard workflow, no changes or Changes needed; the change is sent on Create client", /Standard workflow, no changes/.test(src) && /<b>Changes needed<\/b>/.test(src) && /if \(isNew && r && r\.client && f\.wfMode === "changes"\) \{ try \{ await rpc\("clients\.wfAsk"/.test(src));
  ok("Create client stops when Changes needed has no words", /if \(isNew && f\.wfMode === "changes" && !wfTextOk\(f\.wfText\)\) \{ setErr\(/.test(src));
  ok("the client card has the Workflow line above People and desks", /<ClientWorkflowLine c=\{c\} ctx=\{ctx\} me=\{me\}[^>]*\/>\}\n\s*<details className="fold" open=\{focusPeople\}><summary><b>People and desks<\/b>/.test(src));
  ok("the line shows Standard workflow, Changes asked · waiting, Standard + changes done", /Changes asked · waiting/.test(src) && /Standard \+ changes done/.test(src) && />Standard workflow<\/span>/.test(src));
  ok("Open the workflow draws the Workflow tab's own chart from the client card", /function WfStandardModal/.test(src) && /wfCharts\(c\)/.test(src.slice(src.indexOf("function WfStandardModal"), src.indexOf("function WfStandardModal") + 400)) && /wfStdClient\(c\.id, c\.name, profileFrom\(c\), ctx\.users, c\)/.test(src));
  ok("the standard chart draws every ticked part (not only the viewer's own)", /mine: scope\.map\(\(key\) => \(\{ key, as: "std" \}\)\)/.test(src) && /const on = \(k\) => mine\(k\) \|\| as\[k\] === "std";/.test(src) && /if \(on\("ar"\)\) \{/.test(src));
  ok("Mark done only for the feedback people", /\{reader && <button type="button" className="btn sm link" disabled=\{busy\} onClick=\{\(\) => done\(a, a\.status !== "done"\)\}>\{a\.status === "done" \? "Open it again" : "Mark done"\}/.test(src));
  ok("the style is there", /\.wf-ask\{/.test(css));
  ok("server: the table, the ops, the text limit", /CREATE TABLE IF NOT EXISTS client_wf_asks/.test(W) && /"clients\.wfAsk": async/.test(W) && /"clients\.wfDone": async/.test(W) && /"clients\.wfAsk": \{ text: \[2000/.test(W));
  ok("the rules say it", /Standard workflow/.test(rules) && /Changes asked · waiting/.test(rules));
  ok("versions", /const VERSION = "2\.(2(3[4-9]|[4-9]\d)|[3-9]\d\d)\.\d+"/.test(W) && /APP_VERSION = "2\.(2(7\d|[89]\d)|[3-9]\d\d)\.\d+"/.test(src));
}

const failed = results.filter((r) => !r.pass);
console.log = _log;
if (failed.length) { console.log("\nFAILED:"); for (const f of failed) console.log(`  [${f.section}] ${f.name}`); }
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
