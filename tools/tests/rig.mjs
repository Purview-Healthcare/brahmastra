// Runs Brahmastra's own page code (the built app/app.js) in Node against the real worker.js and a fresh sql.js database,
// so the checks call the server exactly the way the page does.
import fs from "fs"; import vm from "vm"; import path from "path"; import { createRequire } from "module"; import { webcrypto } from "crypto"; import { fileURLToPath } from "url";
const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO = path.resolve(HERE, "..", "..");
// clockAt (ms): the clock starts at that moment and runs on from there, for the server and the page alike, so a check gives
// the same answer at any real time of day or month (the hourly job runs the 5 PM allocation after 17:00 India time).
export function startClockAt(at, appCtx) {
  const real = Date.__realNow || Date.now; const off = at - real();
  Date.__realNow = real; Date.now = () => real() + off;
  if (appCtx) { appCtx.__clockNow = () => Date.now(); vm.runInContext("Date.now = () => __clockNow();", appCtx); }
}
export async function makeRig({ envExtra = {}, fetchMock = null, clockAt = null, withSaag = false } = {}) {
  if (clockAt != null && !Date.__realNow) startClockAt(clockAt);
  const initSqlJs = require("sql.js");
  globalThis.window = globalThis.window || {}; const _w = console.warn; console.warn = (...a) => { if (!/demo db not saved/.test(String(a[0]))) _w(...a); };
  window.initSqlJs = (o) => initSqlJs({ locateFile: (f) => require.resolve("sql.js/dist/" + f) });
  const lib = await import(REPO + "/lib/local-backend.js?" + Math.random());
  // worker.js is an ES module; a .mjs copy lets Node load it as one.
  // one copy per process, removed when the process ends, so two checks can run in the same folder at once
  const wcopy = path.join(HERE, ".worker-" + process.pid + "-" + Math.random().toString(36).slice(2) + ".mjs");
  fs.copyFileSync(REPO + "/worker.js", wcopy);
  process.on("exit", () => { try { fs.unlinkSync(wcopy); } catch (e) {} });
  const worker = await import(wcopy + "?" + Math.random());
  const realFetch = globalThis.fetch;
  if (fetchMock) globalThis.fetch = (u, i) => fetchMock(String(u), i, realFetch);
  // liveEnv is read on every request, so a test can change it later (for example switch DEMO off after seeding).
  const liveEnv = { DEMO: true, ADMIN_EMAILS: "supervisor@purview-healthcare.com", BOOTSTRAP_EMAIL: "supervisor@purview-healthcare.com", BOOTSTRAP_PASSWORD: "brahmastra-demo", ALLOWED_DOMAINS: "*purview*",
    // the tests move the clock by days: sessions as long as before (25 hours without use, no cap); suite98 checks the real defaults
    // the second sign-in check (2.271.0) has its own suite252; the others sign in with the password alone
    SECOND_CHECK: "off", WORKFLOW_TEST: "off", SESSION_IDLE_MIN: 25 * 60, SESSION_MAX_HOURS: 24 * 3650, ...envExtra };
  const backend = await lib.createLocalBackend({ worker: worker.default, env: liveEnv, dbKey: "t" + Math.random() });
  // the page's code, as built by tools/build.mjs
  const code = fs.readFileSync(REPO + "/app/app.js", "utf8");
  const store = new Map();
  const ls = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  const el = () => ({ style: {}, appendChild() {}, setAttribute() {}, removeAttribute() {}, getAttribute() { return null; }, addEventListener() {}, classList: { add() {}, remove() {} } });
  const React = { createElement: () => null, Fragment: "f", useState: (v) => [typeof v === "function" ? v() : v, () => {}], useEffect() {}, useMemo: (f) => f(), useCallback: (f) => f, useRef: () => ({ current: null }), memo: (f) => f };
  const ctx = { console, setTimeout, clearTimeout, setInterval, clearInterval, crypto: webcrypto, TextEncoder, TextDecoder, URL, URLSearchParams, Request, Response, Headers, Blob, atob, btoa,
    fetch: globalThis.fetch, React, ReactDOM: { createRoot: () => ({ render() {} }) }, XLSX: require("xlsx"), localStorage: ls, sessionStorage: ls,
    document: { baseURI: "http://localhost/", documentElement: el(), head: el(), body: el(), createElement: el, getElementById: () => el(), querySelector: () => null, addEventListener() {} },
    location: { hash: "", href: "http://localhost/", origin: "http://localhost", search: "" }, history: { replaceState() {} }, navigator: { userAgent: "node" },
    matchMedia: () => ({ matches: false, addEventListener() {} }), CustomEvent: class { constructor(t, o) { this.type = t; Object.assign(this, o); } }, addEventListener() {}, dispatchEvent() {},
    BRAHMASTRA_CONFIG: { API_BASE: "", ALLOWED_DOMAINS: ["*purview*"], THIRD_EYE_URL: "", DRISHTI_URL: "" } };
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  if (clockAt != null) { ctx.__clockNow = () => Date.now(); vm.runInContext("Date.now = () => __clockNow();", ctx); }
  // the page's SAAG matrix (index.html loads lib/saag.js before app.js), for suites that test SAAG on the page
  if (withSaag) vm.runInContext(fs.readFileSync(REPO + "/lib/saag.js", "utf8"), ctx, { filename: "saag.js" });
  vm.runInContext(code, ctx, { filename: "app.js" });
  ctx.getLocalBackend = async () => backend;
  const app = ctx;
  // rpc as a given token
  // The owner's posting rule (Dec 2026): a payment posted with a balance left needs a reason and a next action. The older checks post
  // part payments to close the claim, as they did before the rule; they keep that meaning with the one answer that closes it: "Claim
  // already posted", no action needed, confirmed. (A payload with post_reason, or rule: true, is sent as it is: suite79 checks the rule.)
  const withPostDefault = (op, payload) => {
    if (op !== "handoffs.close" || !payload || payload.rule === true || (payload.outcome !== "complete" && payload.outcome !== undefined)) return payload;
    const pr = payload.proof && typeof payload.proof === "object" && !Array.isArray(payload.proof) ? payload.proof : null;
    if (!pr || pr.post_reason !== undefined || pr.credit !== undefined) return payload;
    return { ...payload, proof: { ...pr, post_reason: "Claim already posted", post_action: "none", confirm_posted: true } };
  };
  /* The older checks post made-up EOB amounts on whichever claim they were given, so the amounts can be more than that claim's
     balance; since 2.123.0 that is a credit to review. To keep their meaning (the posting closes the claim), the made-up claim's
     balance is raised to what the EOB pays first. A check of the rule itself sends rule: true and is left alone. */
  const fitBalance = async (op, payload) => {
    if (op !== "handoffs.close" || !payload || payload.rule === true || (payload.outcome !== "complete" && payload.outcome !== undefined)) return;
    const pr = payload.proof; if (!pr || typeof pr !== "object" || pr.credit !== undefined || pr.post_reason !== undefined) return;
    const n = (v) => { const x = Number(String(v == null ? "" : v).replace(/[$,\s]/g, "")); return isFinite(x) && x > 0 ? x : 0; };
    const need = Math.round((n(pr.paid) + n(pr.adjustment) + n(pr.writeoff)) * 100) / 100; if (!need) return;
    try { await backend.env.DB.prepare("UPDATE claims SET balance = ? WHERE id = (SELECT claim_id FROM handoffs WHERE id = ? AND dept = 'posting') AND COALESCE(balance, 0) < ?").bind(need, String(payload.id || ""), need).run(); } catch (e) {}
  };
  /* The owner's Claim Paid rule (15 Dec 2026, 2.160.0): every Claim Paid entry says With EOB or Without EOB. The older checks save
     Claim Paid entries from before the rule; they keep their meaning with the answer a biller would give: With EOB where the old rule
     already wanted the EOB attached (they attach it), else Without EOB with one made-up paid line. A payload whose note has remit, or
     rule: true, is sent as it is: suite155 checks the rule. */
  const withRemitDefault = (op, payload) => {
    if ((op !== "queue.complete" && op !== "notes.update") || !payload || payload.rule === true || !payload.saag || payload.saag.status !== "Claim Paid") return payload;
    const note = payload.note && typeof payload.note === "object" ? payload.note : {};
    if (note.remit !== undefined) return payload;
    const eob = /^(EOB Available|Claim Applied Towards Offset ?\(EOB Available\)|POTF available)$/i.test(payload.saag.sub_status || "") || /^(Need to Post\/Posting Correction)$/i.test(payload.saag.action || "");
    const remit = eob ? { mode: "eob" } : { mode: "no_eob", why: "Client update", pay_type: "EFT", pay_no: "EFT-TEST-1", pay_date: "2020-01-02", check_kind: "single", lines: [{ dos: "2026-11-02", cpt: "99213", units: "1", billed: 100, allowed: 80, paid: 80, adj: 20 }] };
    return { ...payload, note: { ...note, remit } };
  };
  const as = (token) => async (op, payload) => { await fitBalance(op, payload); app.setToken(token); return app.rpc(op, withRemitDefault(op, withPostDefault(op, payload))); };
  const tryOp = async (fn) => { try { return { ok: true, r: await fn() }; } catch (e) { return { ok: false, e: e.message, status: e.status }; } };
  return { app, backend, worker, as, tryOp, liveEnv, sha: (p) => app.sha256Hex(p) };
}
/* Made-up hand-offs put straight into the database (with no AR entry) stand for claims AR sent the usual way: since 2.149.0 a
   Submission hand-off with no AR notes, and a Payment posting one with no AR notes or no EOB, go back to AR every hour (owner,
   15 Dec 2026: "No notes, no desk"). This gives each open one an AR note just before it, and a posting one a made-up EOB file,
   so a check about something else keeps its hand-offs at the desk. Made-up text only. */
export async function giveArNotes(DB) {
  const hs = (await DB.prepare("SELECT id, claim_id, dept, created_at, created_by FROM handoffs WHERE dept IN ('submission','posting') AND status IN ('pending','assigned')").all()).results;
  for (const h of hs) {
    await DB.prepare("INSERT OR IGNORE INTO notes (id, claim_id, user_id, user_name, kind, comment, created_at, fields_json) VALUES (?,?,?,?,'work',?,?,?)")
      .bind("arnote-" + h.id, h.claim_id, h.created_by || "u-test", "Made-up biller", "RCA/FINDINGS: made-up AR finding for the desk", (h.created_at || 0) - 1000, JSON.stringify({ findings: "made-up AR finding for the desk" })).run();
    if (h.dept === "posting") await DB.prepare("INSERT OR IGNORE INTO attachments (id, claim_id, user_id, user_name, name, type, size, parts, created_at) VALUES (?,?,?,?,?,?,?,?,?)")
      .bind("areob-" + h.id, h.claim_id, h.created_by || "u-test", "Made-up biller", "made-up EOB.pdf", "application/pdf", 10, 1, (h.created_at || 0) - 1000).run();
  }
  return hs.length;
}
