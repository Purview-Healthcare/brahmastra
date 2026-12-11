/* Suite 96 (QA, needs approval): security headers on every answer of the server. Made-up data only. */
import { makeRig } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 400))); };
const rig = await makeRig({});
const env = { ...rig.backend.env, ...rig.liveEnv, APP_URL: "https://example.test/app/" };
const call = (path, init) => rig.worker.default.fetch(new Request("https://api.example.test" + path, init), env, { waitUntil() {} });
S("Security headers");
for (const [label, path, init] of [["health", "/health", {}], ["an API call without sign-in", "/api", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "claims.list", payload: {} }) }], ["the browser's pre-check", "/api", { method: "OPTIONS" }]]) {
  const r = await call(path, init), h = (k) => r.headers.get(k) || "";
  ok(`${label}: nosniff, no framing, no referrer, HTTPS only`, h("X-Content-Type-Options") === "nosniff" && h("X-Frame-Options") === "DENY" && h("Referrer-Policy") === "no-referrer" && /max-age=\d+/.test(h("Strict-Transport-Security")) && /frame-ancestors 'none'/.test(h("Content-Security-Policy")), [...r.headers.entries()]);
  ok(`${label}: CORS still only for the app's own address`, h("Access-Control-Allow-Origin") === "https://example.test", h("Access-Control-Allow-Origin"));
}
const failed = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
