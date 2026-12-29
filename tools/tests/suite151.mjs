/* Suite 151 (2.156.0 / page 2.170.0): Brahmastra makes the appointment sheets (owner, 15 Dec 2026). A client with no sheets of its
   own gets the default blank sheet (verifiers type their EMP ID) in Brahmastra Clients / <Client> / Eligibility Verification, and a
   plan for the whole client (or one per location) that makes one sheet a working day: the rest of this month (never a day before
   the plan) and next month at once, then every month on the 15th; the month's folder is the EV folder by itself. And the new client
   setup sheet (download, fill, read back). Made-up names only (a fake Microsoft Graph). */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 900))); };
const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8"), src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), readme = readmeAll();

// ---- a fake OneDrive (the Purviewautomate drive): folders, files by path, uploads, copies, sharing links ----
const OD = { items: new Map(), kids: new Map(), puts: [], n: 0 };
const item = (id, name, parent, extra = {}) => { const it = { id, name, webUrl: "https://od.example/" + id, parentReference: { driveId: "d1", id: parent }, ...extra }; OD.items.set(id, it);
  if (parent) OD.kids.set(parent, [...(OD.kids.get(parent) || []).filter((k) => k.id !== id), it]); return it; };
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const kidsNamed = (p, name) => (OD.kids.get(p) || []).find((k) => k.name.toLowerCase() === String(name).toLowerCase());
item("root", "root", null, { folder: {} });
const graph = async (url, init = {}) => {
  const u = new URL(url), m = (init.method || "GET").toUpperCase(), p = decodeURIComponent(u.pathname.replace(/^\/v1\.0/, "")); let r;
  if ((r = p.match(/^\/users\/[^/]+\/drive\/root\/children$/)) && m === "POST") { const b = JSON.parse(init.body); if (kidsNamed("root", b.name)) return J({ error: "nameAlreadyExists" }, 409); return J(item("f" + (++OD.n), b.name, "root", { folder: {} }), 201); }
  if ((r = p.match(/^\/users\/[^/]+\/drive\/root:\/(.+)$/))) { const k = kidsNamed("root", r[1]); return k ? J(k) : J({ error: "nf" }, 404); }
  if ((r = p.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+?):\/content$/)) && m === "PUT") {
    if (kidsNamed(r[1], r[2])) return J({ error: "nameAlreadyExists" }, 409);
    OD.puts.push({ name: r[2], bytes: init.body ? init.body.length : 0 }); return J(item("u" + (++OD.n), r[2], r[1], { file: {} }), 201);
  }
  if ((r = p.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+?):?$/))) { const k = kidsNamed(r[1], r[2]); return k ? J(k) : J({ error: { code: "itemNotFound" } }, 404); }
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/children$/)) && m === "POST") { const b = JSON.parse(init.body); if (kidsNamed(r[1], b.name)) return J({ error: "nameAlreadyExists" }, 409); return J(item("f" + (++OD.n), b.name, r[1], { folder: {} }), 201); }
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/children$/))) return J({ value: OD.kids.get(r[1]) || [] });
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/createLink$/))) return J({ link: { webUrl: "https://od.example/share/" + r[1] } });
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/copy$/)) && m === "POST") {
    const b = JSON.parse(init.body); if (kidsNamed(b.parentReference.id, b.name)) return J({ error: "nameAlreadyExists" }, 409);
    item("c" + (++OD.n), b.name, b.parentReference.id, { file: {} }); return new Response(null, { status: 202, headers: { Location: "https://monitor.example/x" } });
  }
  if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)$/))) return OD.items.has(r[1]) ? J(OD.items.get(r[1])) : J({ error: "nf" }, 404);
  return J({ error: "not faked: " + m + " " + p }, 404);
};
const fetchMock = async (url, init) => {
  if (url.includes("login.microsoftonline.com")) return J({ access_token: "t" });
  if (url.includes("graph.microsoft.com")) return graph(url, init);
  return J({ ok: false }, 404);
};
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest|OneDrive|5 PM|Ledger|QA|EV |Appointment)/.test(String(a[0]))) return; _log(...a); };
// Wednesday 9 December 2026, 10:00 in India
const T0 = Date.UTC(2026, 11, 9, 4, 30);
const realNow = Date.now; Date.now = () => T0;
const rig = await makeRig({ envExtra: { MS_TENANT_ID: "t", MS_CLIENT_ID: "c", MS_CLIENT_SECRET: "s" }, fetchMock });
const { as, tryOp, sha, app } = rig;
const DB = rig.backend.env.DB;
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
const me = (await A("auth.me")).user;
const pathTo = (...segs) => { let p = "root"; for (const s of segs) { const k = kidsNamed(p, s); if (!k) return null; p = k.id; } return p; };
const names = (fid) => (OD.kids.get(fid) || []).map((k) => k.name).sort();
const evClient = (name, locations, ev_make, scope = ["ev"]) => A("clients.save", { name, locations, ev_make, profile: { scope, targets: { ev: 30, ar: 40 }, tat: {}, resp: { ev: { lead: me.id }, ar: { lead: me.id } } } });

S("1. The default blank sheet");
{
  const H = JSON.parse(W.match(/const APT_TPL_HEADERS = (\[.*\]);/)[1]);
  const pick = (n) => { const s = W.indexOf(n); let d = 0, i = W.indexOf("{", s); for (let j = i; ; j++) { if (W[j] === "{") d++; if (W[j] === "}" && --d === 0) return W.slice(s, j + 1); } };
  const norm = eval("(" + W.match(/const evNormHead = ([^\n]*);/)[1] + ")");
  const COLS = eval(W.slice(W.indexOf("const EV_PROD_COLS = ") + 21, W.indexOf("];", W.indexOf("const EV_PROD_COLS = ")) + 1));
  const match = new Function("evNormHead", "return " + pick("function evMatchCols").replace("function evMatchCols", "function"))(norm);
  const m = match(H, COLS), at = (k) => H[m[k]];
  ok("the EV reader finds every column it counts", at("emp_id") === "Verifier's EMP ID" && at("day") === "Appointment Date" && at("patient") === "Patient Name" && at("payer") === "Primary Insurance"
    && at("form_type") === "Form Type" && at("status") === "Status" && at("pat_type") === "Patient Type" && at("location") === "Location" && at("urgent") === "Urgent", m);
  ok("verifiers type their EMP ID: no name column", !H.some((h) => /name/i.test(h) && !/patient/i.test(h)), H);
  const pageCols = JSON.parse(src.match(/const APT_DEFAULT_COLS = (\[.*\]);/)[1].replace("Verifier's", "Verifier\\u0027s"));
  ok("the page lists the same columns as the sheet", JSON.stringify(pageCols) === JSON.stringify(H), [pageCols, H]);
  ok("made by a script, not by hand", /APT_TPL_START \(made by tools\/apt\/apt_template\.py/.test(W) && fs.existsSync(path.join(REPO, "tools/apt/apt_template.py")));
}

S("2. A new EV client: Brahmastra makes the sheets");
let smile;
{
  const r = await evClient("Test Smile EV", [], { days: "1111100" });
  smile = r.client.id;
  ok("created, with the sheets made", r.ev_make && r.ev_make.plans === 1 && !r.ev_make.later && (r.ev_warnings || []).length === 0, r);
  const ev = pathTo("Brahmastra Clients", "Test Smile EV", "Eligibility Verification");
  ok("the blank sheet is in the client's Eligibility Verification folder", ev && names(ev).includes("Blank appointment sheet - Test Smile EV.xlsx") && OD.puts.some((x) => /Blank appointment sheet - Test Smile EV/.test(x.name) && x.bytes > 10000), ev && names(ev));
  const dec = pathTo("Brahmastra Clients", "Test Smile EV", "Eligibility Verification", "2026", "12. December"), jan = pathTo("Brahmastra Clients", "Test Smile EV", "Eligibility Verification", "2027", "01. January");
  const dn = dec ? names(dec) : [];
  ok("December: from today (Wed 9th) to the 31st, Monday to Friday: 17 sheets", dn.length === 17 && dn[0] === "Test Smile EV Appointment 12-09-2026.xlsx" && !dn.some((n) => /12-0[1-8]-2026/.test(n)) && !dn.some((n) => /12-(12|13|19|20|26|27)-2026/.test(n)), dn);
  ok("January 2027: every working day, 21 sheets", jan && names(jan).length === 21 && names(jan)[0] === "Test Smile EV Appointment 01-01-2027.xlsx", jan && names(jan));
  const plan = (await rows("SELECT * FROM apt_plans WHERE client_id = ?", smile))[0];
  ok("one plan for the whole client, made on the 15th from now on", plan && plan.location_id === "" && plan.label === "Made by Brahmastra" && plan.make_day === 15 && plan.days === "1111100" && plan.folder_pattern === "{YYYY}/{NN}. {Month}", plan);
  const f = await rows("SELECT month, kind, found_by FROM ev_folders WHERE client_id = ? ORDER BY month", smile);
  ok("this month's and next month's EV folders are set by themselves", f.length === 2 && f[0].month === "2026-12" && f[1].month === "2027-01" && f.every((x) => x.kind === "prod" && x.found_by === "plan"), f);
  ok("the change history says so", (await rows("SELECT detail FROM audit_log WHERE action = 'apt.default' AND client_id = ?", smile)).some((x) => /whole client/.test(x.detail) && /38 sheets made now/.test(x.detail)));
  const again = await A("aptplans.makeDefault", { client_id: smile });
  ok("asked again: no second plan, nothing made twice", again.plans === 0 && (await rows("SELECT COUNT(*) AS n FROM apt_plans WHERE client_id = ?", smile))[0].n === 1, again);
}

S("3. A sheet per location, Monday to Saturday");
{
  const r = await evClient("Test Two Towns EV", ["North Point", "South Bay"], { days: "1111110", per_location: true });
  const id = r.client.id;
  ok("one plan per location", r.ev_make && r.ev_make.plans === 2, r);
  const north = pathTo("Brahmastra Clients", "Test Two Towns EV", "Eligibility Verification", "North Point", "2026", "12. December");
  const n = north ? names(north) : [];
  ok("each location's sheets in its own folder, named with the location; Saturdays too", n.length === 20 && n.includes("Test Two Towns EV North Point Appointment 12-12-2026.xlsx") && !n.some((x) => /12-13-2026/.test(x)), n);
  const lf = await rows("SELECT f.month, l.name FROM ev_folders f JOIN locations l ON l.id = f.location_id WHERE f.client_id = ? ORDER BY l.name, f.month", id);
  ok("each location's EV folder is set by itself", lf.length === 4 && lf[0].name === "North Point", lf);
}

S("4. On the client card, and when it cannot be made");
{
  const r = await evClient("Test Later EV", [], undefined);
  ok("no choice sent: no plan (the team pastes its own folder links)", !r.ev_make && (await rows("SELECT COUNT(*) AS n FROM apt_plans WHERE client_id = ?", r.client.id))[0].n === 0);
  const m = await A("aptplans.makeDefault", { client_id: r.client.id, days: "1111100" });
  ok("the client card's button makes them later", m.plans === 1 && m.sheets === 38, m);
  const ar = (await A("clients.save", { name: "Test Only AR Co", profile: { scope: ["ar"], targets: { ar: 40 }, tat: {}, resp: { ar: { lead: me.id } } } })).client.id;
  const e = await tryOp(() => A("aptplans.makeDefault", { client_id: ar }));
  ok("not for a client with no Eligibility Verification", !e.ok && /no Eligibility Verification/.test(e.e), e);
  const d0 = await tryOp(() => A("aptplans.makeDefault", { client_id: smile, days: "0000000" }));
  ok("at least one working day", !d0.ok && /working days/.test(d0.e), d0);
  rig.liveEnv.MS_CLIENT_SECRET = "";
  const off = await evClient("Test No Office EV", [], { days: "1111100" });
  ok("Microsoft 365 not set up: the client is still made, and it says why", !!off.client.id && (off.ev_warnings || []).some((w) => /Appointment sheets: Microsoft 365 is not set up/.test(w)), off);
  rig.liveEnv.MS_CLIENT_SECRET = "s";
}

S("5. The new client setup sheet");
{
  const XLSX = (await import("module")).createRequire(import.meta.url)("xlsx");
  const wb = app.setupSheetBook(), ws = wb.Sheets[wb.SheetNames[0]];
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
  ok("the sheet has Step, Field, Answer, Choices and a hidden Key", JSON.stringify(aoa[0]) === JSON.stringify(["Step", "Field", "Answer", "Choices / example", "Key"]) && ws["!cols"][4].hidden === true);
  ok("people by EMP ID only", aoa.filter((r) => /EMP ID/.test(r[1])).length >= 10 && !aoa.some((r) => /name/i.test(r[1]) && /team lead|supervisor|biller/i.test(r[1])));
  const some = (await A("users.list")).users.filter((u) => u.active).slice(0, 3);
  for (const [i, u] of some.entries()) await DB.prepare("UPDATE users SET emp_id = ? WHERE id = ?").bind("TP90" + i, u.id).run();
  const people = (await A("users.list")).users.filter((u) => u.active && /^TP90/.test(u.emp_id || ""));
  const [p1, p2, p3] = people;
  const set = (key, v) => { const r = aoa.find((x) => x[4] === key); r[2] = v; };
  set("name", "Test Sheet Dental"); set("scope_ev", "Yes"); set("scope_ar", "yes"); set("scope_posting", "No"); set("locations", "North Point, South Bay, North Point");
  set("target_ar", "40"); set("target_ev", "30 a day"); set("ev_make", "Yes"); set("ev_days", "Mon-Sat"); set("ev_per_loc", "Yes");
  set("lead_ar", p1.emp_id.toLowerCase()); set("backup_ar", p2.emp_id + ", " + p3.emp_id); set("lead_ev", p2.emp_id); set("billers", p1.emp_id + ", ZZ9999");
  const back = XLSX.utils.sheet_to_json(XLSX.read(XLSX.write((() => { const b = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(b, XLSX.utils.aoa_to_sheet(aoa), "Client setup"); return b; })(), { type: "array", bookType: "xlsx" }), { type: "array" }).Sheets["Client setup"], { header: 1, raw: false, defval: "" });
  const r = app.readSetupSheet(back, people);
  const P = r.patch;
  ok("details, scope and locations are read", P.name === "Test Sheet Dental" && JSON.stringify(P.scope) === JSON.stringify(["ar", "ev"]) && JSON.stringify(P.locations) === JSON.stringify(["North Point", "South Bay"]), P);
  ok("targets read as numbers (30 a day is 30)", P.targets.ar === 40 && P.targets.ev === 30 && P.follow_up_days === undefined, P);
  ok("the setup sheet does not ask for a follow-up (fixed rule: due 15 days after the date worked)", !/follow-up days/i.test(JSON.stringify(XLSX.utils.sheet_to_json(app.setupSheetBook().Sheets["Client setup"], { header: 1 }))));
  ok("appointment sheets: Brahmastra makes them, Monday to Saturday, a sheet per location", P.evMode === "make" && P.evDays === "1111110" && P.evPerLoc === true, P);
  ok("people by EMP ID (any case), up to 2 backups", P.resp.ar.lead === p1.id && P.resp.ar.backup === p2.id && P.resp.ar.backup2 === p3.id && P.resp.ev.lead === p2.id, P.resp);
  ok("an unknown EMP ID is said, not guessed", P.billers.length === 1 && P.billers[0] === p1.id && r.issues.some((x) => /AR biller: no active person with EMP ID ZZ9999/.test(x)), r.issues);
  ok("working days read many ways", app.setupDays("Mon-Fri") === "1111100" && app.setupDays("Mon, Wed, Fri") === "1010100" && app.setupDays("monday to saturday") === "1111110" && app.setupDays("Fri-Mon") === "1000111" && app.setupDays("someday") === null);
  ok("a folder link means the team keeps its own sheets", app.readSetupSheet([[ "", "", "https://x.example/f", "", "ev_link"]], people).patch.evMode === "link");
  ok("the page has the buttons", /Download setup sheet<\/button>/.test(src) && /Fill from setup sheet<input type="file"/.test(src) && /Still needed: \{missing\.join/.test(src) && /team: isNew \? Object\.fromEntries\(f\.scope\.map\(\(k\) => \[k, newTeamOf\(f, k\)\]\)\)/.test(src));
}

S("6. The page");
{
  ok("step 5: Brahmastra makes the sheets is the default", /evMode: "make"/.test(src) && /Brahmastra makes the sheets<\/b> <span className="pill">default<\/span>/.test(src) && /We already have sheets/.test(src));
  ok("the save sends the choice, or the folder links, not both", /ev_make: isNew && f\.scope\.includes\("ev"\) && f\.evMode === "make"/.test(src) && /ev_folders: isNew && f\.scope\.includes\("ev"\) && f\.evMode !== "make"/.test(src));
  ok("the client card has the button", /rpc\("aptplans\.makeDefault"/.test(src) && />Brahmastra makes the sheets<\/button>/.test(src));
  ok("plain change-history label", /"apt\.default": "Brahmastra makes the appointment sheets"/.test(src));
  ok("never a sheet for a day before the plan", /if \(from && `\$\{y\}-\$\{aptPad\(m\)\}-\$\{aptPad\(d\)\}` < from\) continue;/.test(W));
  ok("the rules say so", /Brahmastra makes the sheets/.test(readme) && /Verifier's EMP ID/.test(readme) && /rest of this month/i.test(readme) && /setup sheet/i.test(readme));
}

Date.now = realNow;
const failed = results.filter((r) => !r.pass);
console.log = _log;
if (failed.length) { console.log("\nFAILED:"); for (const f of failed) console.log(`  [${f.section}] ${f.name}`); }
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
