/* Suite 269 (server 2.285.0 / page 2.334.0; owner, 30 Dec 2026, on Report columns and Workflow: "this is not availble for exsting clients").
   Both on the client card and as their own steps of Edit profile. Sample clients only. */
import fs from "node:fs";
import { makeRig } from "./rig.mjs";
let n = 0, bad = 0; const ok = (name, c, info) => { n++; if (!c) bad++; console.log((c ? "  PASS " : "  FAIL ") + name + (c || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 300))); };
const src = fs.readFileSync(new URL("../../app/app.jsx", import.meta.url), "utf8");
const rig = await makeRig({ fetchMock: async () => new Response("nope", { status: 500 }) }); await rig.app.seedDemo(() => {});
const A = rig.as((await rig.as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await rig.sha("brahmastra-demo") })).token);
const DB = rig.backend.env.DB, scope = (id, s) => DB.prepare("UPDATE clients SET scope_json = ? WHERE id = ?").bind(JSON.stringify(s), id).run();
const list = async () => (await A("clients.list")).clients, cl = (await list())[0]; await scope(cl.id, ["ar", "posting"]); const one = async (id = cl.id) => (await list()).find((c) => c.id === id);
const save = async (file, hide, add) => { const f = (await A("columns.get", { client_id: cl.id })).files.find((x) => x.file === file); return A("columns.save", { client_id: cl.id, file, hide, add, seen: f.seen }); };

console.log("\n## The card knows which reports are changed");
ok("a client nobody changed: standard", (await list()).every((c) => Array.isArray(c.cols_changed) && !c.cols_changed.length));
await save("ar", ["CPT"], [{ h: "Referring doctor", k: "text" }]);
ok("one report changed, by its name", (await one()).cols_changed.join() === "AR Production file", (await one()).cols_changed);
ok("the other clients stay standard", (await list()).filter((c) => c.id !== cl.id).every((c) => !c.cols_changed.length));
await save("ar", [], []); ok("the standard columns back: standard again", !(await one()).cols_changed.length);
await save("ar", ["CPT"], []); await scope(cl.id, ["posting"]);
ok("a scope that is no longer done does not count", !(await one()).cols_changed.length);

console.log("\n## The page");
ok("the card: Report columns, then Workflow, for everyone who sees the card's settings", /\{!ro && <ClientColumnsLine c=\{c\} onSaved=\{[^\n]*\} \/>\}\n\s*\{!ro && <ClientWorkflowLine c=\{c\}/.test(src));
ok("the hidden buttons in Files and in the ⋯ menu are gone (one place, in plain view)", !/setColsFor/.test(src) && !/id="pstep-cols"><summary>/.test(src));
const more = src.slice(src.indexOf("function ProfileMore("), src.indexOf("const CLIENT_ACTION"));
ok("Edit profile: 6 Report columns, 7 Workflow, then Quality & Audit", /<Step n="cols" no=\{no\("cols"\)\} title="Report columns"[\s\S]*<Step n="wf" no=\{no\("wf"\)\} title="Workflow"[\s\S]*<Step n="6" no=\{no\("6"\)\} title="Quality & Audit"/.test(more));
ok("the list on the left has the same order", /PROFILE_REST = \(c, me\) => \[\["cols", "Report columns"\], \["wf", "Workflow"\], \.\.\.PROFILE_MORE\(c, me\)\]/.test(src) && /\.\.\.PROFILE_REST\(c, me\)\.map/.test(src));
ok("on a client that is there they are not a must", !/PROFILE_MUST = \[[^\]]*(cols|wf)/.test(src));
console.log(`\n${n - bad} of ${n} passed`); process.exit(bad ? 1 : 0);
