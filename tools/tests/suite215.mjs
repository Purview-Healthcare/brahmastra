/* Suite 215 (page 2.264.0; owner, 24 Dec 2026: "not always users will know what questions to ask", then "Only in Sarthi"): Sarthi's
   Everything you can do. Every feature has a name, a line on what it does and steps; each person is offered only what they can open;
   the admin sees all; the new features are found by Sarthi's search too. */
import fs from "fs"; import vm from "vm";
import { makeRig, REPO } from "./rig.mjs";
const results = []; const S = (n) => console.log("\n## " + n);
const ok = (name, cond, info) => { results.push(!!cond); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 600))); };
const { app } = await makeRig({});
const X = (n) => vm.runInContext(n, app);
const T = X("HELP_TOPICS"), G = X("GUIDE"), guideFor = X("guideFor"), navFor = X("navFor"), openable = X("openableViews"), steps = X("helpSteps"), search = X("helpSearch"), wfHas = X("wfHas");
const src = fs.readFileSync(REPO + "/app/app.jsx", "utf8"), css = fs.readFileSync(REPO + "/index.html", "utf8");
S("The list");
const rows = G.flatMap(([, r]) => r);
ok("100 features in 12 groups", rows.length === 100 && G.length === 12, [rows.length, G.length]);
ok("each one is a Sarthi topic with steps", rows.every(([id]) => { const t = T.find((x) => x.id === id); return t && t.s.length; }), rows.filter(([id]) => !T.some((x) => x.id === id)).map((r) => r[0]));
ok("no feature twice, by id or by name", new Set(rows.map((r) => r[0])).size === rows.length && new Set(rows.map((r) => r[1])).size === rows.length);
ok("names and lines are short, no long dash", rows.every(([, n, d]) => n.length <= 42 && d && d.length <= 60 && !/[\u2013\u2014]/.test(n + d)), rows.filter(([, n, d]) => n.length > 42 || d.length > 60).map((r) => r[1]));
S("Each person sees their own");
const P = { biller: { role: "user", name: "A", department: "AR" }, lead: { role: "supervisor", name: "B", department: "AR" }, post: { role: "supervisor", name: "C", department: "Posting" }, sub: { role: "user", name: "D", department: "Submission" },
  evlead: { role: "supervisor", name: "E", department: "EV" }, ev: { role: "user", name: "F", department: "EV" }, admin: { role: "supervisor", name: "G", department: "AR", is_admin: true } };
const seen = {}, noWay = [];
for (const [k, me] of Object.entries(P)) {
  const nav = navFor(me, null, null, null, null), al = [...openable(me, nav, null), ...(wfHas(me) ? ["workflow"] : [])], desk = !!X("deskOf")(me, null), grp = me.role === "supervisor" ? (desk ? "dl" : "l") : desk ? "d" : "b";
  const list = guideFor(me, nav, al, grp).flatMap(([, r]) => r); seen[k] = list.map((x) => x.id);
  if (!me.is_admin) for (const x of list) { const to = (x.to || []).find(([v]) => al.includes(v)); if ((x.to || []).length && !to) noWay.push(k + ": " + x.id); if (to && !steps(x, to, nav, me) && !["myfeedback"].includes(x.id)) noWay.push(k + " no clicks: " + x.id); }
}
const has = (k, ...ids) => ids.every((i) => seen[k].includes(i)), not = (k, ...ids) => ids.every((i) => !seen[k].includes(i));
ok("a biller: own claims, no team lead work", has("biller", "nextclaim", "saag", "myscore", "bell") && not("biller", "allocate", "daytarget", "addclient", "roster", "postingdesk", "evprod"), seen.biller);
ok("an AR team lead: giving out claims, audit, targets, clients; nothing of the desks or the admin", has("lead", "allocate", "auditclaims", "daytarget", "addclient", "returnbiller") && not("lead", "postingdesk", "deskaudit", "roster", "health", "nextclaim", "evprod"), seen.lead);
ok("a posting team lead: the desk, its audit, targets; no AR inventory", has("post", "postingdesk", "ledgerwork", "deskaudit", "daytarget", "peoplefb") && not("post", "allocate", "upload", "auditclaims", "limits"), seen.post);
ok("a submission person: the desk only", has("sub", "submissiondesk", "ledger", "deskbulk") && not("sub", "ledgerwork", "deskassign", "daytarget", "allocate"), seen.sub);
ok("an EV team lead: EV and the team, not AR's inventory or returns", has("evlead", "evprod", "evquality", "daytarget") && not("evlead", "allocate", "auto5pm", "returnbiller", "auditclaims"), seen.evlead);
ok("a verifier: the EV screens, no claims work", has("ev", "evprod", "evissues") && not("ev", "nextclaim", "daytarget", "mywork", "files"), seen.ev);
ok("the admin sees all 100", seen.admin.length === 100, seen.admin.length);
ok("a feature with a page opens it, with the clicks", !noWay.length, noWay);
S("Sarthi finds the new features by words");
[["how do I audit a claim", "l", "auditclaims"], ["rebuttal", "l", "rebuttals"], ["return a claim to biller", "l", "returnbiller"], ["data health", "l", "health"], ["workflow test", "l", "wftest"], ["heads up", "l", "headsup"], ["third eye", "l", "thirdeye"]].forEach(([q, g, id]) => ok(`"${q}" -> ${id}`, search(q, g).slice(0, 3).some((t) => t.id === id), search(q, g).slice(0, 4).map((t) => t.id)));
S("Only in Sarthi");
ok("no Guide tab on the right edge", !/gd-tab|GuidePanel/.test(src) && !/gd-tab/.test(css));
ok("Sarthi has the two buttons", src.includes('[[false, "Ask"], [true, "Everything you can do"]]'));
const bad = results.filter((x) => !x).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
