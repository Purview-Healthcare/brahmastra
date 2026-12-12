/* Suite 99 (QA, needs approval): no default first password. On an empty database the first team lead is made only when the
   BOOTSTRAP_PASSWORD secret is set; the admins named in ADMIN_EMAILS are still made (they sign in with a code). */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 300))); };
S("Without the secret");
{
  const rig = await makeRig({ envExtra: { BOOTSTRAP_PASSWORD: "" } });
  const h = await rig.sha("brahmastra-setup"); const r = await rig.tryOp(() => rig.as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: h }));
  const us = (await rig.backend.env.DB.prepare("SELECT email, role, pass_hash FROM users").all()).results;
  ok("the old default password does not sign anyone in", !r.ok, r);
  ok("no team lead with a password is made", !us.some((u) => u.role === "supervisor" && u.pass_hash), us.map((u) => u.role));
  ok("the ADMIN_EMAILS admin is still made", us.some((u) => u.role === "admin"), us.map((u) => u.role));
}
S("With the secret");
{
  const rig = await makeRig({});
  const h = await rig.sha("brahmastra-demo"); const r = await rig.tryOp(() => rig.as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: h }));
  ok("the first team lead signs in with the secret's password", r.ok, r);
}
const W = fs.readFileSync(path.join(REPO, "worker.js"), "utf8"), RD = fs.readFileSync(path.join(REPO, "README.md"), "utf8");
ok("no default password left in the code or the README", !/brahmastra-setup/.test(W) && !/brahmastra-setup/.test(RD));
const failed = results.filter((x) => !x.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
