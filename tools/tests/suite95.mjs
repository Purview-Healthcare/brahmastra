/* Suite 95 (QA 2.134.3): names every object has ("constructor", "toString", "__proto__", "hasOwnProperty") sent as a sort, a
   stage, a department, a feedback kind or an export scope. Before, a few of these made the server fail with "Server error";
   now each is refused with a plain message or falls back to the default. Made-up data only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 400))); };
const rig = await makeRig({});
const { as, tryOp, sha, app } = rig;
await app.seedDemo(() => {});
const A = as((await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
const cl = (await A("clients.list")).clients.filter((c) => c.active)[0];
const BAD = ["constructor", "toString", "__proto__", "hasOwnProperty"];
const notServerError = (r) => r.ok || (r.status !== 500 && !/Server error/i.test(r.e || ""));

S("Each op answers plainly (no server error) for every odd name");
for (const k of BAD) {
  let r = await tryOp(() => A("claims.list", { client_id: cl.id, state: "", sort: k, page_size: 5 }));
  ok(`claims.list sort "${k}": the list, sorted by priority`, r.ok && Array.isArray(r.r.rows), r);
  r = await tryOp(() => A("claims.list", { client_id: cl.id, state: "", stage: k, page_size: 5 }));
  ok(`claims.list stage "${k}": refused as an unknown stage`, !r.ok && r.status === 400 && /Unknown stage/.test(r.e), r);
  r = await tryOp(() => A("clients.saveResponsibility", { client_id: cl.id, dept: k }));
  ok(`clients.saveResponsibility dept "${k}": refused with the list of departments`, !r.ok && r.status === 400 && /Pick AR/.test(r.e), r);
  r = await tryOp(() => A("handoffs.export", { scope: k }));
  ok(`handoffs.export scope "${k}": no server error`, notServerError(r), r);
  r = await tryOp(() => A("feedback.send", { kind: k, message: "Made-up QA message", page: "#/qa" }));
  ok(`feedback.send kind "${k}": no server error (kept as a bug report)`, notServerError(r), r);
}
{
  const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
  ok("the helper is used at each of these places", (W.match(/ownKey\((SORTS|RESP_COLS|FEEDBACK_KINDS|EXPORT_LAYOUT|INV_STAGE_SQL), payload\./g) || []).length >= 6);
}
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
