/* Suite 199 (2.214.0 / page 2.238.0; owner, 22 Dec 2026: "a separate tab like workflow client wise, whatever is assign to them they will
   see it"): Workflow shows each person only the clients and the parts of the scope they are set on, on the client card; a backup sees
   what the lead sees; the admin sees all; the charts follow the card. Also: a team lead only on EV no longer waits on "Loading". Made-up
   people only. */
import vm from "vm"; import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care";
const feed = [
  P({ emp_id: "M1", name: "Mona Manager", position: "Manager", project: SUN, email: "mona@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, reports_to: "Mona Manager", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "S1", name: "Sam Expert", position: "SME", project: SUN, reports_to: "Tina Lead", email: "sam@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: SUN, reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "A2", name: "Bela Agent", project: SUN, reports_to: "Tina Lead", email: "bela@purview-healthcare.com" }),
  P({ emp_id: "D1", name: "Pia Poster", department: "Posting", project: SUN, reports_to: "Mona Manager", email: "pia@purview-healthcare.com" }),
  P({ emp_id: "D2", name: "Pete Poster", department: "Posting", project: SUN, reports_to: "Mona Manager", email: "pete@purview-healthcare.com" }),
  P({ emp_id: "X1", name: "Asha Acting", position: "Acting SME", department: "Submission", project: "Other Clinic", reports_to: "Mona Manager", email: "asha@purview-healthcare.com" }),
  P({ emp_id: "X2", name: "Omar Acting", position: "Acting SME", project: "Other Clinic", reports_to: "Mona Manager", email: "omar@purview-healthcare.com" }),
  P({ emp_id: "X3", name: "Sue Submitter", department: "Submission", project: "Other Clinic", reports_to: "Mona Manager", email: "sue@purview-healthcare.com" }),
  P({ emp_id: "V1", name: "Eva Verify", position: "Team Lead", department: "Eligibility Verification", project: "Other Clinic", reports_to: "Mona Manager", email: "eva@purview-healthcare.com" }),
  P({ emp_id: "D3", name: "Polly Poster", department: "Posting", project: SUN, reports_to: "Mona Manager", email: "polly@purview-healthcare.com" }),
];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const fetchMock = async (url) => { if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed }); return J({ ok: false, error: "not here" }, 404); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, tryOp, sha, app } = rig; const T = (fn) => tryOp(fn);
const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
const row1 = async (q, ...a) => (await rows(q, ...a))[0];
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users; const U = (n) => { const u = users.find((x) => x.name === n); if (!u) throw new Error("no user " + n); return u; };
const firstIn = async (name) => { const u = U(name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); return as((await login(u.email, "pw-" + u.email)).token); };
const sun = (await A("clients.list")).clients.find((c) => c.name === SUN);
const TI = await firstIn("Tina Lead"), PI = await firstIn("Pia Poster"), AR = await firstIn("Arun Agent"), OM = await firstIn("Omar Acting"), MO = await firstIn("Mona Manager"), EV = await firstIn("Eva Verify");
const set = (cols) => sql(`UPDATE clients SET ${Object.keys(cols).map((k) => k + " = ?").join(", ")} WHERE id = ?`, ...Object.values(cols), sun.id);
const id = (n) => (n ? U(n).id : null);
const NONE = Object.fromEntries(["ar", "posting", "submission", "rejection", "ev"].flatMap((d) => [[d + "_mode", ""], [d + "_lead", null], [d + "_backup", null], [d + "_backup2", null]]).concat([["submission_check_mode", "biller"], ["submission_check_person", null]]));
await sql("UPDATE clients SET ar_mode = '', ar_lead = NULL, ar_backup = NULL, ar_backup2 = NULL");
await set({ ...NONE, scope_json: '["ar","posting","submission","rejection","ev"]' });
const mineOf = async (X) => (await X("workflow.mine")).clients;
const on = async (X) => { const c = (await mineOf(X)).find((x) => x.id === sun.id); return c ? c.mine.map((m) => m.key + ":" + m.as).join(",") : ""; };

S("1. Only what they are set on");
ok("a team lead on no client card sees no client", (await mineOf(TI)).length === 0, await mineOf(TI));
await set({ ar_mode: "person", ar_lead: id("Tina Lead"), posting_mode: "person", posting_lead: id("Pia Poster"), submission_mode: "person", submission_lead: id("Sue Submitter") });
ok("the AR person sees AR of that client, nothing else", (await on(TI)) === "ar:lead" && (await mineOf(TI)).length === 1, await mineOf(TI));
ok("the posting person sees Payment posting only", (await on(PI)) === "posting:lead", await on(PI));
ok("a biller on no card sees nothing", (await mineOf(AR)).length === 0);
ok("an SME on no card sees nothing", (await mineOf(OM)).length === 0);
await set({ ar_backup: id("Omar Acting"), rejection_mode: "person", rejection_lead: id("Pete Poster"), rejection_backup2: null, ar_backup2: id("Arun Agent") });
ok("backup 1 sees what the person sees", (await on(OM)) === "ar:backup", await on(OM));
ok("backup 2, a biller, too", (await on(AR)) === "ar:backup", await on(AR));
await set({ ar_backup: null, ar_backup2: null });
ok("taken off the card, it goes", (await on(OM)) === "" && (await on(AR)) === "");
await set({ submission_check_mode: "person", submission_check_person: id("Omar Acting") });
ok("who rechecks submitted claims sees Submission", (await on(OM)) === "submission:check", await on(OM));
{ const a = await mineOf(A), n = (await rows("SELECT id FROM clients WHERE active = 1 AND scope_json NOT IN ('', '[]')")).length, c = a.find((x) => x.id === sun.id);
  ok("the admin sees every client and every part of its scope", a.length >= n && c.mine.length === 5, { got: a.length, n, mine: c.mine }); }
ok("a manager sees the clients of their own projects", (await on(MO)).split(",").length === 5 && (await mineOf(MO)).every((c) => c.id === sun.id), await on(MO));
await set({ scope_json: '["posting","submission"]' });
ok("AR out of the scope of work: the AR person has nothing here", (await on(TI)) === "", await on(TI));
await set({ scope_json: '["ar","posting","submission","rejection","ev"]' });

S("2. The charts follow the client card");
const charts = vm.runInContext("wfCharts", app), one = async (X, k) => { const c = (await mineOf(X)).find((x) => x.id === sun.id); return { c, ch: charts(c).find((x) => x.key === k), all: charts(c).map((x) => x.key) }; };
const box = (ch, b) => ch.nodes.find((x) => x.id === b);
{ const { ch, all } = await one(TI, "ar"); ok("the AR person gets the AR chart only", all.join() === "ar", all);
  ok("their own steps are green and say You", ["inv", "give", "att", "dec"].every((b) => box(ch, b).mine && box(ch, b).who === "You"), ch.nodes);
  ok("someone else's step is not green", !box(ch, "post").mine && !box(ch, "work").mine);
  ok("the claims box opens Claims on that client", box(ch, "work").pages[0][0] === "claims" && box(ch, "work").pages[0][1].clientId === sun.id); }
await set({ ar_backup: id("Omar Acting"), submission_check_mode: "biller", submission_check_person: null });
{ const { ch } = await one(OM, "ar"); ok("a backup: the same boxes green, and whose backup", box(ch, "att").mine && box(ch, "att").who === "You, backup for Tina Lead", box(ch, "att")); }
await set({ scope_json: '["ar"]' });
{ const { ch } = await one(TI, "ar"); ok("AR only: no Submission or Payment posting box", !box(ch, "sub") && !box(ch, "post") && /not in our scope/.test(box(ch, "cl").d), ch.nodes.map((x) => x.id)); }
await set({ scope_json: '["ar","posting","submission","rejection","ev"]', ar_backup: null, posting_tat_hours: 12 });
{ const { ch } = await one(PI, "posting"); ok("posting without a ledger: the desk chart, with the client's own TAT", !box(ch, "rev") && /12 working hours/.test(box(ch, "do").d), box(ch, "do")); }
await sql("INSERT INTO ledgers (id, client_id, kind, month, created_at) VALUES ('wf-l', ?, 'posting', '2026-12', 1)", sun.id);
{ const { ch } = await one(PI, "posting"); ok("with a Posting ledger: the ledger chart and Supervisor review", box(ch, "rev") && box(ch, "rev").mine, ch.nodes.map((x) => x.id)); }
{ const c = (await mineOf(A)).find((x) => x.id === sun.id), a = charts(c); ok("the admin gets one chart for each team, with the real names", a.map((x) => x.key).join() === "ar,submission,posting,ev" && box(a[0], "inv").who === "Tina Lead", a.map((x) => x.key));
  const bad = []; for (const ch of a) { const ids = new Set(ch.nodes.map((x) => x.id)), at = new Set(ch.nodes.map((x) => x.col + ":" + x.row)); if (at.size !== ch.nodes.length) bad.push(ch.key + " boxes on top of each other"); ch.links.forEach(([x, y]) => { if (!ids.has(x) || !ids.has(y)) bad.push(ch.key + " " + x + ">" + y); }); }
  ok("every arrow joins two boxes, no box on another", !bad.length, bad); }
for (const sc of [["rejection"], ["submission"], ["posting"], ["ev"], ["ar", "submission"], ["ar", "posting"], ["ar", "ev"]]) {
  await set({ scope_json: JSON.stringify(sc) }); const a = charts((await mineOf(A)).find((x) => x.id === sun.id));
  ok("scope " + sc.join(" + ") + ": drawn, arrows whole", a.length === sc.length && a.every((ch) => { const ids = new Set(ch.nodes.map((x) => x.id)); return ch.links.every(([x, y]) => ids.has(x) && ids.has(y)); }), a.map((x) => x.key)); }

// owner, 29 Dec 2026 (page 2.308.0): "only AR submission is available, not the fresh submission"
{ const std = (name, ledger, as) => charts({ id: "x", name, scope: ["ar", "submission"], mine: [{ key: "submission", as: as || "std" }], people: { submission: { lead: "Sue Submitter", workers: [] } }, checker: "", tat: { submission: 48, recheck: 24, posting: 24 }, ledger: ledger || {}, pms: false })[0];
  const has = (ch, x, y) => ch.links.some((l) => l[0] === x && l[1] === y), clean = (ch) => new Set(ch.nodes.map((x) => x.col + ":" + x.row)).size === ch.nodes.length;
  const a = std("Hagion");
  ok("the standard chart has fresh claims next to AR claims, with no ledger too", box(a, "ar").t === "AR claim" && /^Fresh/.test(box(a, "new").t) && has(a, "new", "give") && has(a, "give", "do") && has(a, "ar", "do") && clean(a), a.nodes.map((x) => x.t));
  ok("a submitted fresh claim goes to AR, not to the recheck", has(a, "done", "fresh") && !has(a, "re", "fresh") && box(a, "fresh").end && /AR claim/.test(box(a, "re").d), a.links);
  ok("the late box says what is late and who acts", /Claim is late/.test(box(a, "you").t) && /^Supervisor/.test(box(a, "you").d) && box(a, "you").who === "Sue Submitter", box(a, "you"));
  const me = std("Hagion", { submission: true }, "lead"); ok("giving out fresh claims is the supervisor's own step", box(me, "give").mine && box(me, "give").who === "You" && !box(me, "new").mine, box(me, "give"));
  const na = std("NAEC", { submission: true }, "lead"); ok("NAEC: the supervisor uploads the inventory", /inventory is uploaded/.test(box(na, "new").d) && box(na, "new").mine, box(na, "new"));
  const fx = std("REC", { fax: true }); ok("a fax ledger: the fax goes straight to the submitter", has(fx, "new", "do") && !box(fx, "give") && has(fx, "done", "fresh") && clean(fx), fx.nodes.map((x) => x.id));
  const tw = std("REC", { submission: true, two: true }); ok("one workbook with two sheets: fresh claims start on their own sheet", has(tw, "new", "do") && /Fresh Claim Submission sheet/.test(box(tw, "new").d) && !box(tw, "give"), box(tw, "new"));
  const rj = charts({ id: "x", name: "R", scope: ["rejection"], mine: [{ key: "rejection", as: "std" }], people: {}, checker: "", tat: { submission: 48, recheck: 24 }, ledger: {}, pms: false })[0]; ok("rejections only: no fresh claims", !box(rj, "new") && !box(rj, "fresh")); }

S("3. The tab, and a team lead only on Eligibility Verification");
await set({ scope_json: '["ar","ev"]', ev_mode: "person", ev_lead: id("Eva Verify") });
const navFor = vm.runInContext("navFor", app), items = vm.runInContext("navItems", app), wfHas = vm.runInContext("wfHas", app), pagesOf = vm.runInContext("cmdkPages", app), stepsTo = vm.runInContext("helpNavSteps", app);
const tab = async (X) => { const me = (await X("auth.me")).user, ho = await X("handoffs.count"), nav = navFor(me, ho, null, null, null);
  if (items(nav).some(([k]) => k === "workflow")) return "on the bar";
  const k = pagesOf(me, nav, ho).filter(([v]) => v === "workflow").length, st = stepsTo("workflow", nav, me);
  return wfHas(me) && k === 1 && !!st ? 1 : !wfHas(me) && !k && !st ? 0 : "mixed"; };
ok("admin, team lead, manager and EV team lead have the side tab, Ctrl+K and Sarthi know it, and it is not on the top bar", (await tab(A)) === 1 && (await tab(TI)) === 1 && (await tab(MO)) === 1 && (await tab(EV)) === 1);
ok("a biller on no client card does not", (await tab(AR)) === 0);
await set({ ar_backup: id("Arun Agent") }); ok("a biller who is the AR backup does", (await tab(AR)) === 1 && (await on(AR)) === "ar:backup"); await set({ ar_backup: null });
ok("the EV team lead gets the EV chart of their client", (await on(EV)) === "ev:lead", await on(EV));
const evList = (await EV("users.list")).users; ok("their people lists hold EV people only (owner, 23 Dec 2026: an EV team lead has what AR's has)", evList.length > 0 && evList.every((u) => /^(ev|eligibility verification)$/i.test(u.department || "")), evList.map((u) => u.name + ":" + u.department));
ok("and the page no longer waits on it (it stayed on Loading)", /rpc\("users\.list"\)\.catch\(\(\) => \(\{ users: \[\] \}\)\)/.test(fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8")));
ok("they start on Reports, as every team lead; an EV person who is not a team lead starts on Eligibility Verification", /const home = me\.role === "supervisor" \? "dashboard" : evOnlyUi\(me\) \? "dentalev"/.test(fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8")));
ok("not signed in: refused", !(await T(() => as(null)("workflow.mine"))).ok);
{ const t = JSON.stringify(await mineOf(A)); ok("no claim or patient in the answer", !/patient|claim_no|dob/i.test(t)); }
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
ok("one chart at a time: small client buttons, a tab for each part of the scope", /className="wf-tabs"/.test(src) && /charts\.find\(\(x\) => x\.key === tab\) \|\| charts\[0\]/.test(src) && !/wfCharts\(c\)\.map\(\(ch\)/.test(src));
ok("the rules say so", /#### Workflow tab/.test(readmeAll()));

const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
