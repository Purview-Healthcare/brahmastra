/* Suite 93 (2.133.4 / page 2.148.3): the posting amounts check (owner, 11 Dec 2026). Allowed = Paid + Patient responsibility
   (deductible + co-insurance + co-pay). The adjustment is not part of it. Made-up amounts only. */
import fs from "fs"; import path from "path"; import vm from "vm";
import { makeRig, REPO } from "./rig.mjs";
import { readmeAll } from "./readme.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 600))); };
const rig = await makeRig({});
const chk = vm.runInContext("typeof postingCheck === \"function\" ? postingCheck : null", rig.app);

S("The page's check (the same as the server's)");
ok("the page has the check", typeof chk === "function");
const P = (o) => ({ allowed: "", paid: "", adjustment: "", deductible: "", coinsurance: "", copay: "", writeoff: "", ...o });
ok("allowed 100 = paid 80 + co-insurance 20 passes", chk(P({ allowed: "100", paid: "80", coinsurance: "20" })).ok);
ok("an adjustment does not change it (adjustment 50 too, still passes)", chk(P({ allowed: "100", paid: "80", coinsurance: "20", adjustment: "50" })).ok);
ok("allowed 100 = paid 80 + adjustment 20 does not pass any more", !chk(P({ allowed: "100", paid: "80", adjustment: "20" })).ok);
ok("deductible + co-insurance + co-pay all count: 150 = 100 + 20 + 10 + 20", chk(P({ allowed: "150", paid: "100", deductible: "20", coinsurance: "10", copay: "20" })).ok);
ok("paid in full with no patient part: allowed 80 = paid 80", chk(P({ allowed: "80", paid: "80", adjustment: "20" })).ok);
ok("a cent off is refused", !chk(P({ allowed: "100.01", paid: "80", coinsurance: "20" })).ok);
ok("nothing typed: nothing to check", chk(P({})).ok && !chk(P({})).used);

S("Source and docs");
{
  const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8"), readme = readmeAll();
  ok("the server adds paid + deductible + co-insurance + co-pay, no adjustment", /const total = Math\.round\(\(proof\.paid \+ \(proof\.deductible \|\| 0\) \+ \(proof\.coinsurance \|\| 0\) \+ \(proof\.copay \|\| 0\)\) \* 100\) \/ 100;/.test(W));
  ok("the server's message says paid + patient responsibility", /but paid \+ patient responsibility = /.test(W) && !/co-pay \+ adjustment = /.test(W));
  ok("the page's message says paid + patient responsibility", /but paid \+ patient responsibility is <b>/.test(src) && !/co-pay \+ adjustment is/.test(src));
  ok("docs: the rule", /Allowed = Paid \+ Patient responsibility/.test(readme));
  ok("versions", (/const VERSION = "2\.[2-9]\d\d\.\d+"/.test(W) || /const VERSION = "2\.1(?:3[3-9]|[4-9]\d)\.\d+"/.test(W)) && !/const VERSION = "2\.133\.[0-3]"/.test(W));
}

const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
