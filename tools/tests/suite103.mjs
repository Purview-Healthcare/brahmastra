/* Suite 103 (owner, 14 Dec 2026, 2.136.0): a clear RACI for every desk. Accountable = the desk's team lead (with backups);
   Responsible = who works the claims, no limit, filled from Purview Shastra (the people who report to that team lead) until a
   team lead edits it. A posting claim can be given to anyone Responsible. Made-up people only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 400))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", exit_date: null, email: "" }, o);
const feed = [
  P({ emp_id: "M1", name: "Joseph Manager", position: "Manager", project: "Sunrise Eye Care", email: "joseph@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: "Sunrise Eye Care", reports_to: "Joseph Manager", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "T2", name: "Paula PostLead", position: "Team Lead", department: "Posting", project: "Sunrise Eye Care", reports_to: "Joseph Manager", email: "paula@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Pia Poster", department: "Posting", project: "Other Practice", reports_to: "Paula PostLead", email: "pia@purview-healthcare.com" }),
  P({ emp_id: "D2", name: "Pete Poster", department: "Posting", project: "Other Practice", reports_to: "Paula PostLead", email: "pete@purview-healthcare.com" }),
  P({ emp_id: "D3", name: "Sana Sme", position: "SME", department: "Posting", project: "Other Practice", reports_to: "Paula PostLead", email: "sana@purview-healthcare.com" }),
  P({ emp_id: "D4", name: "Polly Deep", department: "Posting", project: "Other Practice", reports_to: "Sana Sme", email: "polly@purview-healthcare.com" }),
  P({ emp_id: "X1", name: "Ari Notposting", department: "AR", project: "Other Practice", reports_to: "Paula PostLead", email: "ari@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: "Sunrise Eye Care", reports_to: "Tina Lead", email: "arun@purview-healthcare.com" })];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock: async (url) => url.includes("brahmastra_roster") ? J({ ok: true, rows: feed }) : J({ ok: false }, 404) });
const { as, tryOp, sha, app } = rig; const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users, U = (n) => users.find((u) => u.name === n);
const firstIn = async (name, email) => { await as(null)("auth.firstPassword", { user_id: U(name).id, passHash: await sha("pw-" + email) }); return as((await login(email, "pw-" + email)).token); };
const TI = await firstIn("Tina Lead", "tina@purview-healthcare.com"), PA = await firstIn("Paula PostLead", "paula@purview-healthcare.com"), PI = await firstIn("Pia Poster", "pia@purview-healthcare.com"), AR = await firstIn("Arun Agent", "arun@purview-healthcare.com");
const sun = (await A("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
await sql("UPDATE clients SET scope_json = ? WHERE id = ?", JSON.stringify(["ar", "posting"]), sun.id);
await A("clients.saveResponsibility", { client_id: sun.id, dept: "posting", mode: "person", lead: U("Paula PostLead").id });

S("Responsible is filled from Shastra");
let rl = await A("raci.list"), row = rl.rows.find((r) => r.client_id === sun.id), post = row && row.desks.find((d) => d.key === "posting");
const names = (xs) => xs.map((p) => p.name).sort().join(", ");
ok("one line per desk: AR follow-up and Payment posting", row && row.desks.map((d) => d.key).join() === "ar,posting", row && row.desks.map((d) => d.key));
ok("Payment posting: Accountable is the team lead", post && post.a.length === 1 && post.a[0].name === "Paula PostLead", post && post.a);
ok("Responsible: everyone on Posting who reports to her, two levels down too, no limit (not her AR report, not herself)", post && names(post.r) === "Pete Poster, Pia Poster, Polly Deep, Sana Sme" && post.auto === true, post && names(post.r));
const ar = row.desks.find((d) => d.key === "ar");
ok("AR's line: the client's billers are Responsible", ar && ar.ar === true);

S("Giving out a posting claim");
const cl = (await A("claims.list", { client_id: sun.id, state: "open", page_size: 3 })).rows[0];
await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, due_at, lead_id) VALUES ('h103', ?, ?, 'posting', 'pending', ?, 'Arun Agent', ?, ?)", cl.id, sun.id, Date.now(), Date.now() + 86400000, U("Paula PostLead").id);
await sql("UPDATE claims SET state = 'in_process' WHERE id = ?", cl.id);
const hl = await PA("handoffs.list", {});
const opts = (hl.assignees || {})[sun.id + "|posting"] || [];
ok("the assign list shows her whole team (not only the team lead)", ["Pia Poster", "Pete Poster", "Sana Sme", "Polly Deep", "Paula PostLead"].every((n) => opts.some((o) => o.name === n)), opts.map((o) => o.name));
const as1 = await tryOp(() => PA("handoffs.assign", { id: "h103", user_id: U("Pia Poster").id }));
ok("she gives it to Pia (Responsible, not on the client in Shastra)", as1.ok, as1);
const pl = await PI("handoffs.list", {});
ok("Pia sees it on her desk", pl.rows.some((h) => h.id === "h103"), pl.rows.map((h) => h.id));
await sql("UPDATE claims SET balance = 80 WHERE id = ?", cl.id);
const done = await tryOp(() => PI("handoffs.close", { id: "h103", outcome: "complete", note: "Posted", proof: { date: new Date().toISOString().slice(0, 10), ref: "CHK-103", allowed: "80", paid: "80" } }));
ok("Pia completes it", done.ok, done);
await sql("INSERT INTO handoffs (id, claim_id, client_id, dept, status, created_at, created_by_name, due_at, lead_id) VALUES ('h103b', ?, ?, 'posting', 'pending', ?, 'Arun Agent', ?, ?)", cl.id, sun.id, Date.now(), Date.now() + 86400000, U("Paula PostLead").id);
const bad = await tryOp(() => PA("handoffs.assign", { id: "h103b", user_id: U("Ari Notposting").id }));
ok("someone not on the desk's team is still refused", !bad.ok, bad);

S("Editing who works it");
const e1 = await tryOp(() => AR("clients.saveDeskTeam", { client_id: sun.id, dept: "posting", team: [U("Pia Poster").id] }));
ok("a biller cannot change it", !e1.ok && e1.status === 403, e1);
const e2 = await TI("clients.saveDeskTeam", { client_id: sun.id, dept: "posting", team: [U("Pia Poster").id, U("Arun Agent").id] });
row = (await A("raci.list")).rows.find((r) => r.client_id === sun.id); post = row.desks.find((d) => d.key === "posting");
ok("a team lead sets it: any people, kept as set (not from Shastra any more)", e2.ok && names(post.r) === "Arun Agent, Pia Poster" && post.auto === false, post && names(post.r));
const e3 = await TI("clients.saveDeskTeam", { client_id: sun.id, dept: "posting", team: null });
row = (await A("raci.list")).rows.find((r) => r.client_id === sun.id); post = row.desks.find((d) => d.key === "posting");
ok("Back to Shastra fills it from Shastra again", e3.auto === true && post.auto === true && names(post.r) === "Pete Poster, Pia Poster, Polly Deep, Sana Sme", post && names(post.r));
const e4 = await tryOp(() => TI("clients.saveDeskTeam", { client_id: sun.id, dept: "ar", team: [] }));
ok("AR's team is not set here (Clients › Billers)", !e4.ok && /Billers/.test(e4.e || ""), e4);
ok("the change is in the audit trail", (await DB.prepare("SELECT COUNT(*) n FROM audit_log WHERE action = 'client.deskTeam'").all()).results[0].n === 2);

S("Page and docs");
{
  const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
  ok("the RACI tab: one line per desk, the note that Responsible is filled from Shastra, an editor with Back to Shastra", /function DeskTeamModal/.test(src) && /filled from Purview Shastra/.test(src) && /Back to Shastra/.test(src) && /from Shastra<\/div>/.test(src));
  ok("the client profile says it too", /Who works each desk \(Responsible, no limit\) is filled from Purview Shastra/.test(src) && /Team lead \(accountable\)…/.test(src));
  ok("the person who makes a client is AR's Accountable by default (kept)", /ar_lead/.test(W));
}
const failed = results.filter((x) => !x.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
