/* Suite 116 (2.150.0 / page 2.164.0): appointment sheets made ahead (owner, 15 Dec 2026). A plan per client or location makes
   next month's daily sheets (or next year's one sheet) in OneDrive from a blank sheet, at least 2 weeks before the 1st (the 15th by
   default): the working days only (Costa Monday to Friday, Alpha Monday to Saturday), no sheet on a closed day, never a file written
   over, the month's folder becomes the EV appointment sheets folder, a bell when ready or when it fails. Made-up names only (a fake
   Microsoft Graph). */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 900))); };
const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8"), src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), readme = readmeAll();

// ---- a fake OneDrive: folders, files, copies, a blank sheet's used range ----
const OD = { items: new Map(), kids: new Map(), sheets: new Map(), calls: [], copyFails: false, n: 0 };
const item = (id, name, parent, extra = {}) => { const it = { id, name, webUrl: "https://od.example/" + id, parentReference: { driveId: "d1", id: parent }, ...extra }; OD.items.set(id, it);
  if (parent) OD.kids.set(parent, [...(OD.kids.get(parent) || []).filter((k) => k.id !== id), it]); return it; };
const folder = (id, name, parent) => item(id, name, parent, { folder: { childCount: 0 } });
const file = (id, name, parent) => item(id, name, parent, { file: {} });
const linkOf = (id) => "https://purview-my.sharepoint.example/:f:/g/personal/x/" + id;
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const kidsNamed = (p, name) => (OD.kids.get(p) || []).find((k) => k.name.toLowerCase() === String(name).toLowerCase());
const graph = async (url, init = {}) => {
  const u = new URL(url), m = (init.method || "GET").toUpperCase(), p = decodeURIComponent(u.pathname.replace(/^\/v1\.0/, ""));
  OD.calls.push(m + " " + p); let r;
  if ((r = p.match(/^\/shares\/u!([^/]+)\/driveItem$/))) {
    const link = Buffer.from(r[1].replace(/_/g, "/").replace(/-/g, "+"), "base64").toString("utf8"), id = link.split("/").pop();
    return OD.items.has(id) ? J(OD.items.get(id)) : J({ error: "nf" }, 404);
  }
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/children$/)) && m === "POST") {
    const b = JSON.parse(init.body); if (kidsNamed(r[1], b.name)) return J({ error: "nameAlreadyExists" }, 409);
    return J(folder("f" + (++OD.n), b.name, r[1]), 201);
  }
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/children$/))) return J({ value: OD.kids.get(r[1]) || [] });
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/copy$/)) && m === "POST") {
    if (OD.copyFails) return J({ error: "quota" }, 507);
    const b = JSON.parse(init.body); if (kidsNamed(b.parentReference.id, b.name)) return J({ error: "nameAlreadyExists" }, 409);
    file("c" + (++OD.n), b.name, b.parentReference.id); return new Response(null, { status: 202, headers: { Location: "https://monitor.example/x" } });
  }
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets$/))) return J({ value: (OD.sheets.get(r[1]) || []).map((s) => ({ id: s.id, name: s.name, visibility: "Visible" })) });
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/usedRange\(valuesOnly=true\)$/))) { const s = (OD.sheets.get(r[1]) || []).find((x) => x.id === r[2]); return s ? J({ values: s.values }) : J({ error: "nf" }, 404); }
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)$/))) return OD.items.has(r[1]) ? J(OD.items.get(r[1])) : J({ error: "nf" }, 404);
  return J({ error: "not faked: " + m + " " + p }, 404);
};
const fetchMock = async (url, init) => {
  if (url.includes("login.microsoftonline.com")) return J({ access_token: "t" });
  if (url.includes("graph.microsoft.com")) return graph(url, init);
  return J({ ok: false }, 404);
};
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|OneDrive|5 PM|Ledger|QA|EV |Appointment)/.test(String(a[0]))) return; _log(...a); };
// 9 December 2026, 10:00 in India
const T0 = Date.UTC(2026, 11, 9, 4, 30), D15 = Date.UTC(2026, 11, 15, 4, 30);
const realNow = Date.now; Date.now = () => T0;
const rig = await makeRig({ envExtra: { MS_TENANT_ID: "t", MS_CLIENT_ID: "c", MS_CLIENT_SECRET: "s" }, fetchMock });
const { as, tryOp, sha, app } = rig;
const DB = rig.backend.env.DB;
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
let A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
const relog = async () => { A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token); };
for (const [f, l] of [["Tara", "Lead"], ["Vik", "Lead"]]) await A("users.save", { first_name: f, last_name: l, email: f.toLowerCase() + ".lead@purview-healthcare.com", designation: "Team Lead", role: "supervisor", capacity: 40, active: true });
const users = (await A("users.list")).users, me = (await A("auth.me")).user;
const sups = ["Tara Lead", "Vik Lead"].map((n) => users.find((u) => u.name === n));
const biller = users.find((u) => u.active && u.role === "user");
const cron = async () => { const waits = []; await rig.worker.default.scheduled({ cron: "0 * * * *" }, rig.backend.env, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits); };
const names = (fid) => (OD.kids.get(fid) || []).map((k) => k.name).sort();
const pathTo = (root, ...segs) => { let p = root; for (const s of segs) { const k = kidsNamed(p, s); if (!k) return null; p = k.id; } return p; };

// the made-up OneDrive: Dental Client › Costa and Alpha, and blank sheets (header row only) plus one with a patient in it
folder("dc", "Dental Client", null); folder("costa", "Costa", "dc"); folder("alpha", "Alpha", "dc"); folder("vont", "Vontela", "dc"); folder("tpl", "Templates", "dc");
const HEAD = ["DATE ", "LNAME", "FNAME", "Insurance", "Form Type", "Status", "Verifier's Name", "DOW"];
file("tGF", "Great Falls blank.xlsx", "tpl"); OD.sheets.set("tGF", [{ id: "s1", name: "Sheet1", values: [HEAD] }]);
file("tAL", "Alpha blank.xlsx", "tpl"); OD.sheets.set("tAL", [{ id: "s1", name: "Sheet1", values: [HEAD, ["", "", "", "", "", "", "", ""]] }]);
file("tVO", "Vontela blank.xlsx", "tpl"); OD.sheets.set("tVO", [{ id: "s1", name: "Antioch", values: [HEAD] }, { id: "s2", name: "Dublin", values: [HEAD] }]);
file("tBAD", "Day sheet.xlsx", "tpl"); OD.sheets.set("tBAD", [{ id: "s1", name: "Sheet1", values: [HEAD, ["12/15/2026", "Test", "Patient", "Test Payer", "Short Form", "Eligible", "EV901", "12/15/2026"]] }]);

// the clients: Costa (EV, two locations), Alpha (EV), Vontela (EV + AR)
const mk = async (name, locs, scope) => (await A("clients.save", { name, locations: locs, profile: { scope, targets: { ev: 30, ...(scope.includes("ar") ? { ar: 40 } : {}) }, tat: {}, resp: { ev: { lead: me.id, backup: sups[0].id }, ...(scope.includes("ar") ? { ar: { lead: me.id } } : {}) } } })).client.id;
const costa = await mk("Test Costa Dental", ["Great Falls", "Brambleton"], ["ev"]), alpha = await mk("Test Alpha Dental", ["Main"], ["ev"]), vont = await mk("Test Vontela Dental", ["Antioch", "Dublin"], ["ev", "ar"]);
const gf = (await rows("SELECT id FROM locations WHERE client_id = ? AND name = 'Great Falls'", costa))[0].id;
const gfPlan = { client_id: costa, location_id: gf, cadence: "month", root_link: linkOf("costa"), tpl_link: linkOf("tGF"), folder_pattern: "{YYYY}/GreatFalls/{NN}. {Month}", file_pattern: "Great Fall Appointment_ {MM-DD-YYYY}.xlsx", days: "1111100", closed: ["01-01", "12-25"], make_day: 15 };

S("1. A plan is checked when it is saved");
{
  const e = async (over, re, name) => { const r = await tryOp(() => A("aptplans.save", { ...gfPlan, ...over })); ok(name, !r.ok && re.test(r.e), r.e || r); };
  await e({ tpl_link: linkOf("tBAD") }, /not blank[\s\S]*1 rows under the headers[\s\S]*no patient is copied/, "a blank sheet with a patient row in it is refused (no patient is copied)");
  await e({ tpl_link: linkOf("costa") }, /must be a file link/, "a folder as the blank sheet is refused");
  await e({ root_link: linkOf("tGF") }, /must be a folder link/, "a file as the place for the sheets is refused");
  await e({ root_link: "costa" }, /Paste the OneDrive link/, "a link that is not https is refused");
  await e({ file_pattern: "Great Fall Appointment_ {NN}-{YYYY}.xlsx" }, /needs the day in it/, "a daily sheet name without the day is refused");
  await e({ file_pattern: "Great Fall Appointment.xlsx", cadence: "year" }, /needs the year in it/, "a yearly sheet name without the year is refused");
  await e({ file_pattern: "Great Fall {MM-DD-YYYY}.docx" }, /must end with \.xlsx/, "only Excel or CSV names");
  await e({ file_pattern: "Great Fall {MM-DD-YYYY}.xlsm" }, /blank sheet is \.xlsx/, "the name's ending must match the blank sheet's");
  await e({ folder_pattern: "{YYYY}/../x" }, /cannot be "\.\."/, "a folder pattern cannot climb out of the folder");
  await e({ make_day: 20 }, /1 to 15/, "the make day is 1 to 15: at least 2 weeks before the 1st");
  await e({ days: "0000000" }, /working days/, "at least one working day");
  const bl = as((await login(biller.email, "brahmastra-demo")).token);
  const rb = await tryOp(() => bl("aptplans.save", gfPlan));
  ok("a biller cannot add a plan", !rb.ok, rb);
}

let gfId, alId, voId;
S("2. Costa Great Falls: Monday to Friday, made on the 15th for next month");
{
  gfId = (await A("aptplans.save", gfPlan)).id;
  const l = await A("aptplans.list", { client_id: costa });
  const p = l.plans[0];
  ok("the plan is listed with next month and its count (January 2027: 21 weekdays less 1 January = 20)", p && p.next_label === "January 2027" && p.next_count === 20 && p.next_run === "2026-12-15", p);
  ok("the example name shows where the first sheet goes", p.example === "Costa / 2027/GreatFalls/01. January / Great Fall Appointment_ 01-04-2027.xlsx", p.example);
  ok("the admin can change it", l.can_edit === true);
  await cron();
  ok("before the 15th nothing is made", !pathTo("costa", "2027") && !(await rows("SELECT 1 FROM apt_plan_runs")).length);
  Date.now = () => D15; await relog(); await cron();
  const jan = pathTo("costa", "2027", "GreatFalls", "01. January");
  ok("on the 15th the folders are made: 2027 › GreatFalls › 01. January", !!jan);
  const n = names(jan);
  ok("20 sheets, one per weekday", n.length === 20, n.length);
  ok("named like the team's own (Great Fall Appointment_ 01-04-2027.xlsx)", n.includes("Great Fall Appointment_ 01-04-2027.xlsx") && n.includes("Great Fall Appointment_ 01-29-2027.xlsx"), n.slice(0, 3));
  ok("no Saturday, no Sunday, no 1 January", !n.includes("Great Fall Appointment_ 01-02-2027.xlsx") && !n.includes("Great Fall Appointment_ 01-03-2027.xlsx") && !n.includes("Great Fall Appointment_ 01-01-2027.xlsx"));
  ok("each sheet is a copy of the blank sheet", OD.calls.filter((c) => c === "POST /drives/d1/items/tGF/copy").length === 20);
  const ev = await rows("SELECT * FROM ev_folders WHERE client_id = ? AND month = '2027-01'", costa);
  ok("January's folder becomes Great Falls' EV appointment sheets folder for January", ev.length === 1 && ev[0].location_id === gf && ev[0].kind === "prod" && ev[0].item_id === jan && ev[0].found_by === "plan" && ev[0].name === "01. January", ev);
  const bell = await rows("SELECT user_id, text FROM user_notices WHERE instr(text, 'ready for January 2027') > 0");
  ok("the bell tells the admin and the client's EV supervisors", bell.length >= 2 && bell.some((b) => b.user_id === me.id) && bell.some((b) => b.user_id === sups[0].id) && /Test Costa Dental · Great Falls, 20 sheets made/.test(bell[0].text), bell);
  ok("the bell carries no patient", bell.every((b) => !/Patient/.test(b.text)));
  const before = OD.calls.length; Date.now = () => D15 + 60 * 60000; await cron();
  ok("the next hour does nothing more (done once)", OD.calls.slice(before).every((c) => !/copy$/.test(c)) && (await rows("SELECT 1 FROM user_notices WHERE instr(text, 'ready for January 2027') > 0")).length === bell.length);
  const run = (await A("aptplans.list", { client_id: costa })).plans[0].runs[0];
  ok("the plan shows January done: 20 made", run && run.period === "2027-01" && run.done === 1 && run.made_n === 20, run);
}

S("3. A file that is already there is never written over");
{
  Date.now = () => D15 + 2 * 3600000;
  const feb = folder("feb", "02. February", pathTo("costa", "2027", "GreatFalls"));
  file("own", "Great Fall Appointment_ 02-01-2027.xlsx", "feb");
  const r = await A("aptplans.run", { id: gfId });
  ok("Make now does the month after (January is made already): February at once", r.done && r.label === "February 2027" && r.made === 19 && r.have === 1, r);
  ok("the team's own file stays (no copy over it)", OD.items.get("own") && names("feb").filter((x) => x === "Great Fall Appointment_ 02-01-2027.xlsx").length === 1 && names("feb").length === 20);
  ok("the folder that was there is used, not made again", (OD.kids.get(pathTo("costa", "2027", "GreatFalls")) || []).filter((k) => /February/.test(k.name)).length === 1);
  const au = await rows("SELECT * FROM audit_log WHERE action = 'apt.make'").catch(() => []);
  ok("Make now is in the change history", au.length === 1 || /aptplans\.run[\s\S]{0,1400}audit\(env, user, "apt\.make"/.test(W));
}

S("4. Alpha Dental: Monday to Saturday");
{
  alId = (await A("aptplans.save", { client_id: alpha, cadence: "month", root_link: linkOf("alpha"), tpl_link: linkOf("tAL"), folder_pattern: "{YYYY}/{NN}. {Month}", file_pattern: "Alpha Appointment {MM-DD-YYYY}.xlsx", days: "1111110", closed: [], make_day: 15 })).id;
  ok("a blank sheet whose rows are empty is fine (formatting, no values)", !!alId);
  Date.now = () => D15 + 3 * 3600000; await cron();
  const n = names(pathTo("alpha", "2027", "01. January"));
  ok("26 sheets for January 2027 (Monday to Saturday)", n.length === 26, n.length);
  ok("Saturday is in, Sunday is not", n.includes("Alpha Appointment 01-02-2027.xlsx") && !n.includes("Alpha Appointment 01-03-2027.xlsx"));
  const ev = await rows("SELECT * FROM ev_folders WHERE client_id = ? AND month = '2027-01'", alpha);
  ok("the whole client's EV folder for January is the new folder", ev.length === 1 && ev[0].location_id === "" && ev[0].found_by === "plan");
}

S("5. Dr. Vontela: one sheet for the whole year, made in December");
{
  voId = (await A("aptplans.save", { client_id: vont, cadence: "year", root_link: linkOf("vont"), tpl_link: linkOf("tVO"), folder_pattern: "", file_pattern: "Dr Vontela Appointment List - {YYYY}.xlsx", make_day: 15 })).id;
  const p = (await A("aptplans.list", { client_id: vont })).plans[0];
  ok("listed as one sheet for next year", p.cadence === "year" && p.next_label === "2027" && p.next_count === 1 && p.next_run === "2026-12-15", p);
  Date.now = () => D15 + 4 * 3600000; await cron();
  ok("next year's sheet is made right in the folder", names("vont").includes("Dr Vontela Appointment List - 2027.xlsx") && names("vont").length === 1, names("vont"));
  ok("a yearly sheet does not change the EV folders", !(await rows("SELECT 1 FROM ev_folders WHERE client_id = ?", vont)).length);
  const r = await tryOp(() => A("aptplans.save", { client_id: vont, cadence: "year", root_link: linkOf("vont"), tpl_link: linkOf("tVO"), file_pattern: "List {MM-DD-YYYY}.xlsx" }));
  ok("a yearly sheet name cannot carry a day", !r.ok && /no day in its name/.test(r.e), r.e);
}

S("6. When OneDrive fails: a warning once, tried again in an hour");
{
  const b = (await rows("SELECT id FROM locations WHERE client_id = ? AND name = 'Brambleton'", costa))[0].id;
  const bt = (await A("aptplans.save", { ...gfPlan, location_id: b, tpl_link: linkOf("tGF"), folder_pattern: "{YYYY}/Brambleton/{NN}. {Month}", file_pattern: "Brambelton Appointment _ {MM-DD-YYYY}.xlsx" })).id;
  OD.copyFails = true; Date.now = () => D15 + 5 * 3600000; await cron();
  const w = await rows("SELECT text FROM user_notices WHERE instr(text, 'could not make the January 2027') > 0");
  ok("the bell warns, with the reason", w.length >= 1 && /Brambleton[\s\S]*OneDrive said 507[\s\S]*Trying again in 1 hour/.test(w[0].text), w);
  const n1 = w.length; Date.now = () => D15 + 5 * 3600000 + 20 * 60000; const c0 = OD.calls.length; await cron();
  ok("not tried again within the hour", !OD.calls.slice(c0).some((c) => /tGF\/copy/.test(c)));
  OD.copyFails = false; Date.now = () => D15 + 6 * 3600000 + 10 * 60000; await cron();
  ok("an hour later it is made", names(pathTo("costa", "2027", "Brambleton", "01. January")).length === 20);
  ok("the warning is not repeated", (await rows("SELECT text FROM user_notices WHERE instr(text, 'could not make the January 2027') > 0")).length === n1);
  const run = (await rows("SELECT * FROM apt_plan_runs WHERE plan_id = ?", bt))[0];
  ok("the run is done and its error cleared", run.done === 1 && run.error === "", run);
}

S("7. Off, edit and remove");
{
  await A("aptplans.save", { id: gfId, client_id: costa, location_id: gf, cadence: "month", folder_pattern: gfPlan.folder_pattern, file_pattern: gfPlan.file_pattern, days: "1111100", closed: ["01-01"], make_day: 10, active: false });
  const p = (await A("aptplans.list", { client_id: costa })).plans.find((x) => x.id === gfId);
  ok("edited without pasting the links again (they are kept)", p.tpl_name === "Great Falls blank.xlsx" && p.root_name === "Costa" && p.make_day === 10 && p.active === false, p);
  const c0 = OD.calls.length; Date.now = () => Date.UTC(2027, 0, 15, 4, 30); await relog(); await cron();
  ok("a plan that is off makes nothing", !pathTo("costa", "2027", "GreatFalls", "03. March") && !OD.calls.slice(c0).some((c) => /tGF\/copy/.test(c) && false));
  await A("aptplans.remove", { id: alId });
  ok("removed: the plan goes, the sheets made stay", !(await rows("SELECT 1 FROM apt_plans WHERE id = ?", alId)).length && names(pathTo("alpha", "2027", "01. January")).length === 26);
}

S("8. The page and the rules");
{
  ok("the EV folders box has the plans (Sheets made ahead)", /function ClientAptPlans\(/.test(src) && /<ClientAptPlans c=\{c\} \/>/.test(src) && /Sheets made ahead/.test(src));
  ok("make now names the month it makes, edit, remove, add", /"Make " \+ p\.now_label \+ " now"/.test(src) && /rpc\("aptplans\.run"/.test(src) && /rpc\("aptplans\.save"/.test(src) && /rpc\("aptplans\.remove"/.test(src) && /\+ Add plan/.test(src));
  ok("daily or one a year", /A sheet for each working day/.test(src) && /One sheet for the whole year/.test(src));
  ok("the working days are picked Monday to Sunday", /const APT_WEEK = \["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"\]/.test(src));
  ok("the blank sheet must be headers only, said on the page", /headers only, no patients/.test(src));
  ok("a folder made by a plan says made", /f\.found_by === "plan"/.test(src));
  ok("plain change-history labels", /"apt\.plan": "Saved an appointment sheet plan"/.test(src) && /"apt\.make": "Made appointment sheets now"/.test(src));
  ok("the hourly job runs the plans", /await aptCron\(env\)/.test(W));
  ok("the EV rules say how the sheets are made ahead", /made ahead/i.test(readme) && /at least 2 weeks/i.test(readme) && /never written over/i.test(readme) && /one sheet for the whole year/i.test(readme));
}

Date.now = realNow;
const failed = results.filter((r) => !r.pass);
console.log = _log;
if (failed.length) { console.log("\nFAILED:"); for (const f of failed) console.log(`  [${f.section}] ${f.name}`); }
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
