/* Suite 73: what the browser tester found on the live code (made-up data only). The two screen ones also have browser checks in
   tools/browser/workflows.cjs (Inventory status's Open buttons, the bare start address). */
import fs from "fs";
import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 500))); };
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), html = fs.readFileSync(path.join(REPO, "index.html"), "utf8");
const rig = await makeRig({});
const app = rig.app;
await app.seedDemo(() => {});
const A = rig.as((await rig.as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await rig.sha("brahmastra-demo") })).token);

S("1. Inventory status › Pending with the desks: the Open buttons never put the click into the address");
ok("the Open button calls open() with nothing (the click event once went into go()'s pick and the app stopped)", /onClick=\{\(\) => b\.open\(\)\}/.test(src) && !/onClick=\{b\.open\}/.test(src));
ok("no button anywhere hands its click to a function that takes an optional argument for go(): none is written onClick={x.open}", !/onClick=\{[a-zA-Z_]+\.open\}/.test(src));

S("2. Back or Forward to the bare start address (#/)");
ok("an empty address is the start page (not ignored)", /const h = navFromHistory\(\) \|\| \{ view: null, params: null \}/.test(src));
ok("the guard compares the page on screen with where the address goes (the start page for #/), as go() does", /typedLayerFor\(\{ view: shownRef\.current \|\| cur\.view/.test(src) && /view: h\.view \|\| startRef\.current/.test(src) && /const home = [^;]*me\.role === "supervisor" \? "dashboard"/.test(src) && /startRef\.current = home;/.test(src));

S("3. A client's AR target: from 1 to 5000, said plainly on the form and by the server");
{ const users = (await A("users.list")).users, lead = users.find((u) => u.role === "supervisor" && u.active) || users[0];
  const save = (ar) => A("clients.save", { name: "Target Range Clinic " + ar, locations: ["Main"], profile: { scope: ["ar"], targets: { ar }, resp: { ar: { lead: lead.id } } } }).then((r) => ({ ok: true, r }), (e) => ({ ok: false, e: e.message }));
  let r = await save(6000);
  ok("6000 is refused with the range: \"a daily target for AR follow-up from 1 to 5000 (not 6000)\"", !r.ok && /daily target for AR follow-up from 1 to 5000 \(not 6000\)/.test(r.e), r);
  r = await save("");
  ok("none at all still asks for it, with the range", !r.ok && /daily target for AR follow-up \(1 to 5000\)/.test(r.e), r);
  r = await save(5000);
  ok("5000 saves", r.ok, r);
  const f = { name: "X", scope: ["ar"], targets: { ar: "6000" }, tat: {}, resp: { ar: { lead: "someone" }, subcheck: { mode: "biller" } } };
  const m = app.profileMissing(f, 1);
  ok("the form says so before Save: \"AR follow-up target from 1 to 5000\" (Save stays off)", m.some((x) => /target from 1 to 5000/.test(x)), m);
  ok("and 5000 on the form is fine", !app.profileMissing({ ...f, targets: { ar: "5000" } }, 1).some((x) => /target/.test(x))); }

S("4. Stack report column sub-labels readable in every theme");
ok("the sub-labels (done / expected · %, AL · LWP, a day) use the readable slate ink, not the faint one", /\.stk-t th small\{[^}]*color:var\(--slate\)/.test(html) && !/\.stk-t th small\{[^}]*color:var\(--faint\)/.test(html));
ok("slate is set in every theme", (html.match(/--slate:/g) || []).length >= 4);

S("5. Team task update: more than the person's share is said plainly");
{ const i = src.indexOf("function TaskUpdateModal("), part = src.slice(i, src.indexOf("\nfunction ", i + 10));
  ok("a count over the share blocks Save with \"Still needed: a count no more than N (your share)\"", /const over = Math\.round\(Number\(f\.done\) \|\| 0\) > row\.share/.test(part) && /why = over \? `a count no more than \$\{row\.share\} \(your share\)`/.test(part));
  ok("and the box says \"Cannot be more than N\" under it, instead of saving a smaller number quietly", /Cannot be more than \{row\.share\}/.test(part)); }

const failed = results.filter((x) => !x.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
for (const f of failed) console.log("FAILED: [" + f.section + "] " + f.name);
process.exit(failed.length ? 1 : 0);
