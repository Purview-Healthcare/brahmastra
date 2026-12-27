/* Suite 225 (server 2.241.0 / page 2.280.0; owner, 27 Dec 2026: 32 app improvements, "add whatever you can"): a save sent twice counts
   once, too many requests are refused, an outside server that does not answer is left alone, the server's log carries no details, the
   speed of each action for the admin, fewer database reads, and the page's waits. Made-up people only. */
import fs from "fs"; import vm from "vm";
import { makeRig, REPO } from "./rig.mjs";
const results = []; const S = (n) => console.log("\n## " + n);
const ok = (name, cond, info) => { results.push(!!cond); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 600))); };
let calls = 0;
const rig = await makeRig({ fetchMock: async () => { calls++; throw new TypeError("fetch failed"); } });
const { as, sha, app, backend } = rig, DB = backend.env.DB, all = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
await app.seedDemo(() => {});
const token = (await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token, A = as(token);
const post = async (body, tok = token) => { const r = await backend.fetch("https://x/api", { method: "POST", headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) }, body: JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
const W = fs.readFileSync(REPO + "/worker.js", "utf8"), P = fs.readFileSync(REPO + "/app/app.jsx", "utf8");

S("A save sent twice counts once");
{
  const n = async () => (await all("SELECT COUNT(*) AS n FROM user_todos"))[0].n, n0 = await n(), b = { op: "bell.add", payload: { text: "Call the payer" }, idem: "key-000001" };
  const r1 = await post(b), r2 = await post(b);
  ok("the same key: saved once, the same answer twice", r1.status === 200 && r2.status === 200 && JSON.stringify(r1.body) === JSON.stringify(r2.body) && (await n()) === n0 + 1, [r1, r2]);
  await post({ ...b, idem: "key-000002" }); ok("another key: a new save", (await n()) === n0 + 2);
  await post({ op: b.op, payload: b.payload }); ok("no key (an older page): saved as before", (await n()) === n0 + 3);
  const f = await post({ ...b, payload: { text: "" }, idem: "key-000003" }), g = await post({ ...b, idem: "key-000003" });
  ok("a save that was refused frees its key", f.status === 400 && g.status === 200 && (await n()) === n0 + 4, [f, g]);
  await DB.prepare("UPDATE once_keys SET done = 0, res = '' WHERE k LIKE '%key-000002'").run();
  const h = await post({ ...b, idem: "key-000002" }); ok("the first try is still being saved: said so, not saved again", h.status === 409 && h.body.once === "busy" && (await n()) === n0 + 4, h);
  const list = (src) => src.match(/const ONCE_OPS = new Set\(\[([^\]]+)\]/)[1].replace(/\s+/g, "");
  ok("the page and the server have the same list", list(W) === list(P));
  const ops = [...W.matchAll(/^  "([a-zA-Z]+\.[a-zA-Z]+)": async/gm)].map((m) => m[1]), bad = JSON.parse("[" + list(W) + "]").filter((o) => !ops.includes(o));
  ok("every one of them is an action", !bad.length, bad);
  const reads = ops.filter((o) => vm.runInContext("READ_OPS", app).test(o) && /save|add|send|delete|remove|close|assign|set|apply/i.test(o.split(".")[1]));
  ok("no save is taken for a read", !reads.length, reads);
}
S("The page sends a save again with the same key");
{
  const run = (js) => vm.runInContext(js, app);
  const sent = []; let mode = "drop-once";
  app.__send = async (u, init) => { const b = JSON.parse(init.body); sent.push(b); if (mode === "drop" || (mode === "drop-once" && sent.length === 1)) throw new TypeError("Failed to fetch"); return new Response(JSON.stringify({ ok: true, n: sent.length }), { status: 200 }); };
  const src = P.slice(P.indexOf("const ONCE_KEYS = new Map();"), P.indexOf("/* Patient names, account and member numbers this page has been sent"));
  run(`globalThis.__live = (() => { const DEMO = false, API_BASE = "https://api", TOKEN = "t", fetch = (u, i) => __send(u, i); ${P.match(/const ONCE_OPS = new Set\(\[[^\]]+\]\);/)[0]} ${src} return rpc; })()`);
  const rpc = app.__live;
  const r = await rpc("bell.add", { text: "x" }); ok("the connection dropped: sent again by itself with the same key", r.n === 2 && sent[0].idem && sent[0].idem === sent[1].idem, sent);
  await rpc("bell.add", { text: "x" }); ok("the same words saved later are a new save", sent[2].idem !== sent[0].idem);
  sent.length = 0; await Promise.all([rpc("bell.add", { text: "z" }), rpc("bell.add", { text: "z" })]); ok("two of the same at the same moment (two people, two uploads): two saves, no error", sent[0].idem !== sent[1].idem, sent);
  sent.length = 0; mode = "drop"; let e1 = ""; try { await rpc("bell.add", { text: "y" }); } catch (e) { e1 = e.message; }
  mode = "ok"; await rpc("bell.add", { text: "y" }); ok("no answer at all, then pressed again: the same key", /Could not reach/.test(e1) && sent.length === 3 && new Set(sent.map((x) => x.idem)).size === 1, [e1, sent]);
  sent.length = 0; mode = "drop"; try { await rpc("clients.save", {}); } catch (e) { /* expected */ } ok("any other save is never sent again by itself", sent.length === 1 && !sent[0].idem);
  sent.length = 0; try { await rpc("claims.list", {}); } catch (e) { /* expected */ } ok("a read is asked once more", sent.length === 2);
}
S("Too many requests");
{
  const seen = []; let open = true; const lim = (n) => ({ limit: async ({ key }) => { seen.push(n + " " + key.slice(0, 2)); return { success: open }; } });
  const env = { ...backend.env, DEMO: true, API_LIMIT: lim("person"), SIGNIN_LIMIT: lim("address") }, ask = (tok) => rig.worker.default.fetch(new Request("https://x/api", { method: "POST", headers: tok ? { Authorization: "Bearer " + tok } : {}, body: JSON.stringify({ op: "meta.info", payload: {} }) }), env);
  ok("under the limit it answers", (await ask(token)).status === 200 && (await ask("")).status === 200 && seen.join() === "person u:,address a:", seen);
  open = false; const r = await ask(token); ok("over it: 429 and plain words", r.status === 429 && /Too many requests/.test((await r.json()).error));
  env.API_LIMIT = { limit: async () => { throw new Error("down"); } }; ok("the counter is down: work goes on", (await ask(token)).status === 200);
}
S("Speed and the server's log");
{
  const waits = [], ctx = { waitUntil: (p) => waits.push(p) }, env = { ...backend.env, DEMO: false }, lines = [], log = console.log;
  for (let i = 0; i < 60; i++) await rig.worker.default.fetch(new Request("https://x/api", { method: "POST", headers: { Authorization: "Bearer " + token }, body: JSON.stringify({ op: i % 2 ? "tasks.count" : "handoffs.count", payload: {} }) }), env, ctx);
  await Promise.all(waits); const day = (await all("SELECT day FROM op_speed LIMIT 1"))[0].day;
  ok("counted in one write after 50 requests", (await all("SELECT SUM(n) AS n FROM op_speed"))[0].n === 50, await all("SELECT * FROM op_speed"));
  await DB.prepare("DELETE FROM op_speed").run();
  for (const [op, b, n] of [["claims.list", 1, 90], ["claims.list", 9, 10], ["notes.add", 0, 100], ["notes.add", -1, 2]]) await DB.prepare("INSERT INTO op_speed (day, op, b, n) VALUES (?,?,?,?)").bind(day, op, b, n).run();
  const d = await A("health.speed", { days: 1 }), c = d.rows[0];
  ok("the slowest action first: half within 0.1 s, 95 of 100 within 3 s, red", c.op === "claims.list" && c.half === 100 && c.p95 === 3000 && c.slow && d.slow === 1, d);
  ok("all together: 200 answers, 2 server errors", d.total.n === 200 && d.total.errors === 2 && d.total.p95 === 100, d.total);
  const biller = (await all("SELECT email FROM users WHERE role = 'user' AND email LIKE 'aisha%'"))[0]; const B = as((await as(null)("auth.login", { email: biller.email, passHash: await sha("brahmastra-demo") })).token);
  let no = ""; try { await B("health.speed"); } catch (e) { no = e.status; } ok("the admin only", no === 403, no);
  console.log = (...a) => lines.push(a.join(" ")); const errs = console.error; console.error = console.log;
  await rig.worker.default.fetch(new Request("https://x/api", { method: "POST", headers: { Authorization: "Bearer " + token }, body: JSON.stringify({ op: "claims.list", payload: {} }) }), { ...env, DB: { prepare: (q) => { if (/FROM claims/.test(q)) throw new Error('bad value "Jane Sample" 123456789 a@b.com'); return DB.prepare(q); }, batch: (x) => DB.batch(x) } }, ctx);
  console.log = log; console.error = errs; const all1 = lines.join("\n");
  ok("a failed action is in the log with its name, without quoted text, numbers or emails", /"op":"claims\.list"/.test(all1) && !/Jane|123456789|a@b/.test(all1), lines);
}
S("An outside server that does not answer");
{
  const src = W.slice(W.indexOf("const FETCH_TIMEOUT_MS"), W.indexOf("function splitFrom")); let now = 1e12, n = 0, up = false;
  const fetchT = new Function("fetch", "Date", src + "; return fetchT;")(async () => { n++; if (!up) throw new TypeError("no connection"); return new Response("x", { status: 503 }); }, { now: () => now });
  const go = async () => { try { return (await fetchT("https://graph.example/x")).status; } catch (e) { return e.message; } };
  for (let i = 0; i < 5; i++) await go(); const r = await go(); ok("after 5 in a row it is left alone for 30 seconds", n === 5 && /not answering/.test(r), [n, r]);
  now += 31000; await go(); ok("then one call tries it, and it rests again", n === 6 && /not answering/.test(await go()) && n === 6, n);
  now += 31000; up = true; ok("it answers (an error answer too): back to normal", (await go()) === 503 && (await go()) === 503 && n === 8, n);
  ok("every outside call goes through it", !/[^a-zA-Z.`]fetch\((?!url, \{ \.\.\.init|request, env)/.test(W.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")), W.match(/.{30}[^a-zA-Z.`]fetch\((?!url|request).{30}/));
}
S("Fewer database reads, and the page");
{
  ok("no payer limits read client by client", !/for \(const cid of new Set\([a-z]+\.map\(\(r\) => r\.client_id\)\)\)[^\n]*payer_limits/.test(W));
  ok("the claim look-up waits for the typing to stop", P.includes("const qs1 = useSettled(qs.trim());"));
  ok("a tab in the background asks less often", (P.match(/everyWhenSeen\(refresh/g) || []).length === 3);
  ok("pages load with grey lines, off for less motion", (P.match(/<Loading/g) || []).length > 100 && /\.skel-l\{animation:none\}/.test(fs.readFileSync(REPO + "/index.html", "utf8")));
  const T = fs.readFileSync(REPO + "/wrangler.toml", "utf8"); ok("the limits and the log are switched on; no addresses kept", /name = "API_LIMIT"/.test(T) && /name = "SIGNIN_LIMIT"/.test(T) && /invocation_logs = false/.test(T));
}
const bad = results.filter((x) => !x).length; console.log(`\n==== ${results.length - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
