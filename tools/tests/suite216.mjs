/* Suite 216 (page 2.265.0; owner, 24 Dec 2026: "Costa & Alpha don't have AR, still coming in claim tab"): the client box on Claims and
   Entries lists only clients with AR; a desk or EV lead's Claims page leaves out the EV-only clients. Made-up clients only. */
import vm from "vm"; import fs from "fs";
import { makeRig, REPO } from "./rig.mjs";
const results = []; const S = (n) => console.log("\n## " + n);
const ok = (name, cond, info) => { results.push(!!cond); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 600))); };
const { app } = await makeRig({});
app.React.createElement = (type, props, ...children) => ({ type, props: { ...props, children } });   // the rig's own draws nothing
const X = (n) => vm.runInContext(n, app);
const src = fs.readFileSync(REPO + "/app/app.jsx", "utf8");
const hasAr = X("hasArScope"), evOnly = X("evOnlyScope"), Picker = X("ClientPicker");
const C = (id, scope, active = true) => ({ id, name: id, active, scope_of_work: scope, locations: [] });
const clients = [C("ar", ["ar"]), C("arev", ["ar", "ev"]), C("old", []), C("none", undefined), C("ev", ["ev"]), C("post", ["posting"]), C("gone", ["ar"], false)];

S("Who has AR");
ok("AR in the scope, or no scope saved", clients.filter(hasAr).map((c) => c.id).join() === "ar,arev,old,none,gone", clients.filter(hasAr).map((c) => c.id));

S("What the client box lists");
const flat = (el) => (!el || typeof el !== "object" ? [] : Array.isArray(el) ? el.flatMap(flat) : [el, ...flat(el.props && el.props.children)]);
const list = (props) => { const box = flat(Picker({ ctx: { clients }, clientId: "", setClientId() {}, allowAll: true, ...props })).find((e) => e.props && e.props.options); return box.props.options.map((o) => o.id || "all").join(); };
ok("AR's Claims: no EV-only, no posting-only client", list({ only: hasAr }) === "all,ar,arev,old,none", list({ only: hasAr }));
ok("a desk or EV lead's Claims: only the EV-only client is out", list({ only: (c) => !evOnly(c.scope_of_work) }) === "all,ar,arev,old,none,post", list({ only: (c) => !evOnly(c.scope_of_work) }));
ok("a client already picked stays listed", list({ only: hasAr, clientId: "ev" }) === "all,ar,arev,old,none,ev", list({ only: hasAr, clientId: "ev" }));
ok("other pages still list every active client", list({}) === "all,ar,arev,old,none,ev,post", list({}));

S("The pages use it");
const part = (from, to) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)));
ok("Claims", part("function ClaimsView(", "\nfunction ").includes('only={lk === "ar" ? hasArScope : (c) => !evOnlyScope(c.scope_of_work)}'));
ok("Entries", part("function ReportsView(", "\nfunction ").includes("only={hasArScope}"));
const bad = results.filter((x) => !x).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
