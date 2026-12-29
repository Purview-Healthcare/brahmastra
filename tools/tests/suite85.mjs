/* Suite 85 (2.127.0 / page 2.141.0): Needs attention by category. Sent back is split by who sent it (each desk, and the admin
   returning a whole desk); 3+ follow-ups, still open lists the claims billers followed up on 3 times or more that are not paid and
   not waiting on the client (a highlight: nothing about the claim changes). Made-up claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({});
const { as, tryOp, sha, app } = rig;
const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8"), readme = readmeAll();
const biller = (await rows("SELECT id, name FROM users WHERE role = 'user' AND active = 1 LIMIT 1"))[0];
const open = await rows("SELECT id, client_id FROM claims WHERE state IN ('open','assigned','in_progress') LIMIT 6");
const now = Date.now(); let k = 0;
const note = (cid, uid, at) => sql("INSERT INTO notes (id, claim_id, user_id, user_name, kind, comment, created_at) VALUES (?,?,?,?,'work','Called the payer',?)", "t85n" + (k++), cid, uid, "x", at);

S("3+ follow-ups, still open: 3 entries or more by billers, not paid, not waiting on the client");
{
  const before = (await A("attention.followUps", {})).rows.length;
  for (let i = 0; i < 3; i++) await note(open[0].id, biller.id, now - (5 - i) * 86400000);
  for (let i = 0; i < 2; i++) await note(open[1].id, biller.id, now - i * 3600000);
  for (let i = 0; i < 4; i++) await note(open[2].id, biller.id, now - i * 3600000);
  await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, due_at) VALUES ('t85h1', ?, ?, 'ar', 'client', ?, ?)", open[2].id, open[2].client_id, now, now);
  const sup = (await rows("SELECT id FROM users WHERE email = 'supervisor@purview-healthcare.com'"))[0];
  for (let i = 0; i < 3; i++) await note(open[3].id, sup.id, now - i * 3600000);
  const r = (await A("attention.followUps", {})).rows, ids = r.map((x) => x.id);
  ok("a claim with 3 biller entries is listed, with the count, biller and last note", ids.includes(open[0].id) && r.find((x) => x.id === open[0].id).follow_ups >= 3 && "last_note" in r[0] && "biller_name" in r[0]);
  ok("2 entries is not enough", !ids.includes(open[1].id) || (await rows("SELECT COUNT(*) AS n FROM notes n JOIN users u ON u.id = n.user_id AND u.role = 'user' WHERE n.claim_id = ? AND n.kind = 'work'", open[1].id))[0].n >= 3);
  ok("a claim waiting on the client is not listed", !ids.includes(open[2].id));
  ok("team lead entries do not count", !ids.includes(open[3].id) || (await rows("SELECT COUNT(*) AS n FROM notes n JOIN users u ON u.id = n.user_id AND u.role = 'user' WHERE n.claim_id = ? AND n.kind = 'work'", open[3].id))[0].n >= 3);
  await sql("UPDATE claims SET state = 'closed' WHERE id = ?", open[0].id);
  ok("a paid (closed) claim drops off", !(await A("attention.followUps", {})).rows.some((x) => x.id === open[0].id));
  await sql("UPDATE claims SET state = 'open' WHERE id = ?", open[0].id);
  const c = await A("attention.count", {});
  ok("the count gives followups3 apart from n (a highlight, nothing waits on the team lead)", typeof c.followups3 === "number" && c.followups3 === (await A("attention.followUps", {})).rows.length && c.followups3 > before - 1, c);
  ok("a client filter narrows the list", (await A("attention.followUps", { client_id: open[0].client_id })).rows.every((x) => x.client_id === open[0].client_id));
  ok("billers cannot read it (team leads only)", W.match(/const SUPERVISOR_OPS = [^\n]+/)[0].includes("|attention\\.|"));
  ok("nothing about the claim changes: the op only reads", !/attention\.followUps[\s\S]{0,1200}?(UPDATE|INSERT|DELETE)/.test(W.slice(W.indexOf('"attention.followUps"'), W.indexOf('"attention.followUps"') + 1200)));
}

S("Sent back is split by who sent it: each desk, and the admin returning a whole desk");
{
  // 2.146.0: a claim given out after it came back no longer counts, so the made-up claims were given out before the return
  const mk = async (id, cl, dept, reason) => { await sql("UPDATE claims SET assigned_at = CASE WHEN assigned_at IS NULL THEN NULL ELSE ? END, reviewed_at = NULL WHERE id = ?", now - 2000, cl.id);
    return sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, due_at, done_at, reason) VALUES (?,?,?,?, 'back', ?, ?, ?, ?)", id, cl.id, cl.client_id, dept, now - 1000, now, now - 500, reason); };
  const base = (await A("attention.count", {})).by_desk;
  await mk("t85b1", open[4], "posting", "Amount mismatch");
  await mk("t85b2", open[5], "subcheck", "Missing claim data");
  const c = await A("attention.count", {});
  ok("by_desk has posting, submission, rejection and admin", c.by_desk && ["posting", "submission", "rejection", "admin"].every((x) => typeof c.by_desk[x] === "number"));
  ok("a Posting return counts under posting", c.by_desk.posting === base.posting + 1, [base, c.by_desk]);
  ok("a Submission check return counts under submission", c.by_desk.submission === base.submission + 1, [base, c.by_desk]);
  await sql("UPDATE handoffs SET reason = ? WHERE id = 't85b1'", "Returned to AR by the admin");
  const c2 = await A("attention.count", {});
  ok("the admin's return of a whole desk counts on its own, not under the desk", c2.by_desk.admin === base.admin + 1 && c2.by_desk.posting === base.posting, c2.by_desk);
  ok("from_desks is the sum of the desks", c2.from_desks === Object.values(c2.by_desk).reduce((a, x) => a + x, 0), c2);
  ok("returnAll writes the same reason the split reads", /reason = ADMIN_RETURN_REASON/.test(W) && /const ADMIN_RETURN_REASON = "Returned to AR by the admin"/.test(W));
}

S("2.201.0: 3+ follow-ups is a Claims filter (Any, 3+, 4+, 5+ or a typed number), by the same rule");
{
  const L = async (extra) => A("claims.list", { page_size: 500, ...extra });
  const r3 = await L({ min_followups: 3 }), ids3 = r3.rows.map((x) => x.id), old = (await A("attention.followUps", {})).rows.map((x) => x.id);
  ok("3+ lists exactly the claims the old 3+ list had", r3.total === old.length && old.every((id) => ids3.includes(id)), [r3.total, old.length]);
  ok("each row carries its follow-up count", r3.rows.length > 0 && r3.rows.every((x) => typeof x.follow_ups === "number" && x.follow_ups >= 3));
  ok("a claim with 3 biller entries is in 3+", ids3.includes(open[0].id));
  ok("a claim waiting on the client is not", !ids3.includes(open[2].id));
  const r4 = await L({ min_followups: 4 });
  ok("4+ is narrower and every row has 4 or more", r4.total <= r3.total && r4.rows.every((x) => x.follow_ups >= 4) && !r4.rows.some((x) => x.id === open[0].id));
  await note(open[0].id, biller.id, now - 1000); await note(open[0].id, biller.id, now - 500);
  ok("a typed number works (5 or more)", (await L({ min_followups: 5 })).rows.some((x) => x.id === open[0].id));
  ok("a typed number is kept between 1 and 99", (await L({ min_followups: 500 })).total === (await L({ min_followups: 99 })).total && (await L({ min_followups: 0 })).total === (await L({ min_followups: 1 })).total);
  ok("it works with other filters (client)", (await L({ min_followups: 3, client_id: open[0].client_id })).rows.every((x) => x.client_id === open[0].client_id));
  ok("the cards above the list count the same claims", (await A("claims.summary", { min_followups: 3 })).total.n === (await L({ min_followups: 3 })).total);
  ok("without the filter rows carry no follow_ups (no extra cost)", !("follow_ups" in ((await L({})).rows[0] || {})));
  ok("the list only reads: nothing about the claim changes", (await rows("SELECT state FROM claims WHERE id = ?", open[0].id))[0].state === "open");
}

S("The page: categories on the left, Every desk together; 3+ follow-ups is a Claims filter");
{
  ok("the category panel is there", /className="[^"]*attn-cats"/.test(src) && /Every desk together/.test(src));
  // 2.160.0 (owner): a left tab shows a number only when something waits (no "0")
  ok("a left tab shows a number only when something waits", /\{n > 0 && <span className=\{"badge " \+ \(late \? "red" : "amber"\)\}>/.test(src) && /\{c\.from_desks > 0 && <span className="badge gray">/.test(src));
  ok("2.160.0: Brahmastra's Dates go to Third Eye (brahmastra:period), so its audits follow them", /type: "brahmastra:period", from: f\.from, to: f\.to/.test(src));
  ok("Team tasks stays a top tab (the browser check clicks it)", /Team tasks/.test(src));
  ok("FromDesksView takes an only filter and hides the Department filter then", /function FromDesksView\([^)]*only/.test(src));
  ok("2.217.0: Needs attention has no 3+ follow-ups item any more", !/\["fu3", /.test(src) && !/function FollowUps3View/.test(src));
  ok("2.217.0: Claims has the Follow-ups box (3+, 4+, 5+, Type a number) for team leads", /const FU_PICKS = \[3, 4, 5\]/.test(src) && /function FollowUpsPick/.test(src) && /Type a number/.test(src) && /me\.role === "supervisor" && <FollowUpsPick value=\{f\.min_followups\}/.test(src));
  ok("2.217.0: each claim in the filtered list shows its count", /r\.follow_ups != null \? <span/.test(src));
  ok("the layout has CSS for phone width", /\.attn-lay/.test(fs.readFileSync(path.join(REPO, "index.html"), "utf8")));
  ok("README tells the rule", /3\+ follow-ups, still open/.test(readme) && /Every desk together/.test(readme));
  ok("server 2.127.x and page 2.141.x", /const VERSION = "2\.(?:(?:2\d\d|1(?:2[7-9]|3\d|[4-9]\d))|[2-9]\d\d)\.\d+"/.test(W) && /APP_VERSION = "2\.(?:[3-9]\d\d|2\d\d|1(?:4[1-9]|[5-9]\d))\.\d+"/.test(src));
}

const failed = results.filter((r) => !r.pass);
console.log = _log;
if (failed.length) { console.log("\nFAILED:"); for (const f of failed) console.log(`  [${f.section}] ${f.name}`); }
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
