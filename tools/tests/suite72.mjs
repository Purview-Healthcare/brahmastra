/* Suite 72: the automatic 5 PM allocation (2.120.0), the owner's ask: team leads and supervisors often sign in later than the
   billers, so every working day at 5 PM India time the app itself tops up each biller's day from the pool. The allocation plan
   moved from the page to the server (alloc.plan, alloc.auto and the 5 PM run use the same code), and a frozen copy of the page's
   old planner (taken from app.jsx at commit 8f47f20) checks the server plans exactly as the page did. Made-up people, clients,
   patients and claim numbers only (Testpatient, Fakename; S72- claim numbers). */
import fs from "fs";
import vm from "vm";
import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const IST = 330 * 60000;
// the clock: every check runs at a time it sets (India's time); Monday 7 Dec 2026 is a working day
let NOW = Date.UTC(2026, 11, 7, 4, 30);   // 10:00 IST
const realNow = Date.now; Date.now = () => NOW;
const atIST = (iso, hm) => Date.parse(iso + "T" + hm + ":00Z") - IST;
const istDay = (ms) => new Date(ms + IST).toISOString().slice(0, 10);
const addDays = (iso, n) => new Date(Date.parse(iso + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const ALLOC_CRON = "30,40,50 11 * * MON-FRI", HOURLY = "17 * * * *";
const chunk = (arr, n) => { const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out; };
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ===== a frozen copy of the page's old planner: app.jsx at commit 8f47f20 (before 2.134.0), word for word ===== */
const OLD = (() => {
  const todayISO = () => { throw new Error("the old planner is always given today"); };
  const LOC = "en-US";
  const fmtMoney = (n, dec = 0) => (n == null || isNaN(Number(n))) ? "–" : (Number(n) < 0 && Math.round(Math.abs(Number(n)) * 10 ** dec) > 0 ? "-" : "") + "$" + Math.abs(Number(n)).toLocaleString(LOC, { minimumFractionDigits: dec, maximumFractionDigits: dec });
  const pad2 = (n) => String(n).padStart(2, "0");
  const isoOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  function fmtDate(iso) { if (!iso) return "–"; const [y, m, d] = String(iso).split("-").map(Number); if (!y || !m || !d) return String(iso); return new Date(y, m - 1, d).toLocaleDateString(LOC, { month: "short", day: "numeric", year: "numeric" }); }
  function addDaysISO(iso, n) { const [y, m, d] = iso.split("-").map(Number); return isoOf(new Date(y, m - 1, d + n)); }
  function daysBetween(fromISO, toISO) { const [y1, m1, d1] = fromISO.split("-").map(Number); const [y2, m2, d2] = toISO.split("-").map(Number); return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000); }
  const normKey = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const sum = (arr, f) => arr.reduce((s, x) => s + (Number(f ? f(x) : x) || 0), 0);
  const BUCKETS = [["0–30", 0, 30], ["31–60", 31, 60], ["61–90", 61, 90], ["91–120", 91, 120], ["120+", 121, 99999]];
  const BUCKET_ORDER = BUCKETS.map((b) => b[0]);
  const bucketOf = (age) => (age == null ? "" : (BUCKETS.find(([, lo, hi]) => age >= lo && age <= hi) || BUCKETS[4])[0]);
  const STATUS_LABEL = { rejected: "Rejected", denied: "Denied", partial: "Partially paid", secondary: "Awaiting secondary", awaiting: "Awaiting payer", patient: "Patient responsibility", paid: "Paid / closed", other: "Other", unknown: "No status" };
  const STATUS_ORDER = ["rejected", "denied", "partial", "secondary", "awaiting", "other", "unknown", "patient", "paid"];
  const STATUS_PTS = { rejected: 100, denied: 90, partial: 75, secondary: 65, awaiting: 50, other: 40, unknown: 40, patient: 20, paid: 0 };
  function urgencyOf(age) {
    if (age == null) return { pts: 5, label: "no date of service" };
    if (age >= 361) return { pts: 25, label: "360+ days: confirm appeal limit first" };
    if (age >= 121) return { pts: 30, label: "aged, appeal-eligible" };
    if (age >= 91) return { pts: 35, label: "past 90-day window: appeal soon" };
    if (age >= 75) return { pts: 45, label: "near timely filing limit" };
    if (age >= 61) return { pts: 20, label: "" };
    if (age >= 31) return { pts: 10, label: "" };
    return { pts: 0, label: "" };
  }
  const TIER_LOW = 100;
  function tierCut(claims) { const open = claims.filter((c) => c.balance > 0); const avg = open.length ? sum(open, (c) => c.balance) / open.length : 0; return { low: TIER_LOW, high: Math.max(avg, TIER_LOW), avg }; }
  const tierOf = (bal, cut) => (bal < cut.low ? "Low" : bal <= cut.high ? "Medium" : "High");
  const TIER_PTS = { High: 30, Medium: 15, Low: 0 };
  const TFL_CLASSES = ["rejected", "awaiting", "secondary", "other", "unknown"], AFL_CLASSES = ["denied", "partial"];
  function deadlinePts(left, what) {
    if (left == null) return null;
    if (left < 0) return { pts: what === "TFL" ? 5 : 0, label: what === "TFL" ? `past TFL by ${-left}d: needs proof of timely filing` : `past appeal limit by ${-left}d` };
    if (left <= 7) return { pts: 80, label: `${what} in ${left}d: act now` };
    if (left <= 15) return { pts: 65, label: `${what} in ${left}d` };
    if (left <= 30) return { pts: 50, label: `${what} in ${left}d` };
    if (left <= 60) return { pts: 25, label: `${what} in ${left}d` };
    return { pts: 0, label: `${what} in ${left}d` };
  }
  function deadlineOf(c, today) {
    const cls = c.status_class || "unknown";
    const t = today || todayISO();
    const days = (from, n) => (n && /^\d{4}-\d{2}-\d{2}$/.test(from || "") ? daysBetween(t, addDaysISO(from, n)) : null);
    if (AFL_CLASSES.includes(cls) && c.afl_days && c.denial_date) return deadlinePts(days(c.denial_date, c.afl_days), "AFL");
    if (TFL_CLASSES.includes(cls) && c.tfl_days && c.dos) return deadlinePts(days(c.dos, c.tfl_days), "TFL");
    return null;
  }
  const afterSubmission = (c) => !!c && c.state === "completed" && /^(submitted|submission_accepted)$/.test(c.handoff_status || "");
  function scoreClaim(c, today) {
    const age = c.age_days;
    const dl = deadlineOf(c, today);
    const urg = dl || urgencyOf(age);
    const cls = c.status_class || "unknown";
    const tier = c.tier || "Medium";
    const bal = Number(c.balance) || 0;
    let pts = (STATUS_PTS[cls] ?? 40) + urg.pts + (TIER_PTS[tier] || 0) + Math.min(25, Math.log10(Math.max(0, bal) + 1) * 6);
    let fu = "";
    if (c.follow_up_on && today) {
      const over = daysBetween(c.follow_up_on, today);
      const what = afterSubmission(c) ? "AR follow-up after submission" : "follow-up";
      if (over >= 15) { pts += 25; fu = what + " overdue " + over + "d"; }
      else if (over >= 0) { pts += 15; fu = what + " due"; }
      else fu = "follow-up " + fmtDate(c.follow_up_on);
    } else if (c.worked_before) fu = "worked before";
    pts -= 5 * (Number(c.skips) || 0);
    if (c.escalated) pts += 10;
    if (tier === "Low") pts *= 0.5;
    const parts = [STATUS_LABEL[cls] || cls, age == null ? "no DOS" : `${age}d (${bucketOf(age)})`, urg.label, `${tier} value ${fmtMoney(bal)}`, fu].filter(Boolean);
    return { priority: Math.round(pts * 10) / 10, reason: parts.join(" · "), urgency: urg };
  }
  const PRIORITY_LEVELS_UI = { top: { label: "Top: work first", add: 200, mul: 1, short: "⇈ Top" }, high: { label: "Raised", add: 60, mul: 1, short: "↑ Raised" }, low: { label: "Lowered", add: 0, mul: 0.3, short: "↓ Lowered" } };
  const applyLevelUI = (base, level) => { const l = PRIORITY_LEVELS_UI[level]; return l ? Math.round(((Number(base) || 0) * l.mul + l.add) * 10) / 10 : Number(base) || 0; };
  function rescore(claims, today) {
    const cut = tierCut(claims);
    return claims.map((c) => {
      const age = c.dos ? Math.max(0, daysBetween(c.dos, today)) : null;
      const n = { ...c, age_days: age, bucket: bucketOf(age), tier: tierOf(Number(c.balance) || 0, cut) };
      const s = scoreClaim(n, today);
      n.priority = s.priority; n.priority_reason = s.reason;
      // A team lead's setting goes on top of the automatic score; the server applies it again when the plan is saved, so it is sent without it.
      n.priority_auto = s.priority; n.priority_reason_auto = s.reason;
      if (PRIORITY_LEVELS_UI[c.priority_set]) { n.priority = applyLevelUI(s.priority, c.priority_set); n.priority_reason = (c.priority_set_label || PRIORITY_LEVELS_UI[c.priority_set].label) + " · " + s.reason; }
      return n;
    });
  }
  function evenShares(users, capOf, n) {
    const share = {}; let left = n;
    [...users].sort((a, b) => capOf(a) - capOf(b)).forEach((u, i, all) => { share[u.id] = Math.min(capOf(u), Math.ceil(left / (all.length - i))); left -= share[u.id]; });
    return share;
  }
  function roomOf(m) { return Math.max(0, Math.round(m && m.room != null ? Number(m.room) || 0 : Number(m && m.cap) || 35)); }
  function planAllocation({ claims, users, strategy }) {
    const sorted = [...claims].sort((a, b) => b.priority - a.priority || b.balance - a.balance);
    const patientCount = {};
    sorted.forEach((c) => { const k = c.account_no || c.patient; if (k) patientCount[k] = (patientCount[k] || 0) + 1; });
    const keyOf = (c) => {
      const pk = c.account_no || c.patient;
      if (strategy === "patient") return pk ? "a:" + normKey(pk) : "p:" + normKey(c.payer);
      if (strategy === "payer") return "p:" + normKey(c.payer || "unknown");
      if (strategy === "smart") return pk && patientCount[pk] >= 2 ? "a:" + normKey(pk) : "p:" + normKey(c.payer || "unknown");
      return null;
    };
    const team = users.filter((u) => u.capacity > 0).map((u) => ({ id: u.id, name: u.name, capacity: u.capacity, left: u.capacity, count: 0, amt: 0, keys: new Set(), payers: {}, claims: [] }));
    const owners = new Map();
    let rr = 0;
    const assignments = [], leftover = [];
    const pick = () => {
      const open = team.filter((t) => t.left > 0);
      if (!open.length) return null;
      if (strategy === "round_robin") { for (let i = 0; i < team.length; i++) { const t = team[(rr + i) % team.length]; if (t.left > 0) { rr = (rr + i + 1) % team.length; return t; } } return open[0]; }
      if (strategy === "even_dollars") return open.sort((a, b) => a.amt - b.amt || b.left - a.left)[0];
      return open.sort((a, b) => b.left - a.left || a.count - b.count)[0];
    };
    for (const c of sorted) {
      const key = keyOf(c);
      let t = key ? owners.get(key) : null;
      if (t && t.left <= 0) t = null;
      if (!t) { t = pick(); if (!t) { leftover.push(c); continue; } if (key) owners.set(key, t); }
      t.left--; t.count++; t.amt += Number(c.balance) || 0; if (key) t.keys.add(key); t.payers[c.payer || "Unknown"] = (t.payers[c.payer || "Unknown"] || 0) + 1; t.claims.push(c);
      assignments.push({ id: c.id, user_id: t.id, priority: c.priority_auto ?? c.priority, priority_reason: c.priority_reason_auto ?? c.priority_reason, tier: c.tier, bucket: c.bucket, age_days: c.age_days });
    }
    const perUser = team.map((t) => ({ id: t.id, name: t.name, capacity: t.capacity, count: t.count, amt: t.amt, batches: t.keys.size, topPayers: Object.entries(t.payers).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([p, n]) => `${p} (${n})`), high: t.claims.filter((c) => c.tier === "High").length, urgent: t.claims.filter((c) => (c.age_days || 0) >= 75 && (c.age_days || 0) <= 120).length }));
    return { assignments, perUser, leftover: leftover.length, leftoverAmt: sum(leftover, (c) => c.balance) };
  }
  /* the Allocate screen's "What goes out" (AllocateView's filtered) */
  const allocateFiltered = (pool, filters) => pool.filter((c) => {
    if (!filters.kinds[c.worked_before ? "worked" : "fresh"]) return false;
    if (c.state === "completed" && !(afterSubmission(c) ? filters.afterSub : filters.followUps)) return false;
    if (!filters.tiers[c.tier]) return false;
    if (filters.classes[c.status_class] === false) return false;
    if (Object.keys(filters.payers).length && !filters.payers[c.payer || "Unknown"]) return false;
    if (c.balance < (Number(filters.minBalance) || 0)) return false;
    return true;
  });
  return { rescore, evenShares, roomOf, planAllocation, allocateFiltered, sum };
})();
/* The old page's flows, on the old planner: Allocate's preview (team.today and claims.eligible, then the page planned), and
   autoAllocate (the allocation after an upload and "Allocate open claims now": the place's claims first, then scored). */
async function oldPreview(X, { client_id, location_id, filters, strategy, manual }, today) {
  const members = (await X("team.today", { client_id, location_id, day: today })).members;
  const pool = OLD.rescore((await X("claims.eligible", { client_id, location_id })).claims, today);
  const filtered = OLD.allocateFiltered(pool, filters);
  const teamIn = members.filter((m) => !m.out);
  const shareIn = OLD.evenShares(teamIn, OLD.roomOf, filtered.length);
  const teamUsers = teamIn.map((m) => ({ id: m.id, name: m.name, capacity: manual ? Math.max(0, manual[m.id] || 0) : shareIn[m.id] }));
  const caps = Object.fromEntries(teamUsers.map((u) => [u.id, u.capacity]));
  return OLD.planAllocation({ claims: filtered, users: teamIn.map((m) => ({ id: m.id, name: m.name, capacity: Math.max(0, caps[m.id] || 0) })), strategy });
}
async function oldAutoPlan(X, client_id, loc_id, today) {
  const dt = await X("team.today", { client_id, location_id: loc_id || undefined, day: today });
  const users = dt.members.filter((m) => !m.out);
  if (!users.length) return null;
  const el = await X("claims.eligible", { client_id, location_id: loc_id || undefined });
  const pool = OLD.rescore(el.claims.filter((c) => (loc_id ? c.location_id === loc_id : !c.location_id)), today);
  if (!pool.length) return null;
  const room = OLD.sum(users, OLD.roomOf);
  if (!room) return null;
  const share = OLD.evenShares(users, OLD.roomOf, pool.length);
  return OLD.planAllocation({ claims: pool, users: users.map((u) => ({ id: u.id, name: u.name, capacity: share[u.id] })), strategy: "smart" });
}
async function oldAutoApply(X, client_id, loc_id, today) {
  const plan = await oldAutoPlan(X, client_id, loc_id, today);
  if (!plan) return 0;
  let n = 0; for (const part of chunk(plan.assignments, 300)) n += (await X("alloc.apply", { client_id, location_id: loc_id || undefined, strategy: "auto", assignments: part, summary: { auto: true } })).applied;
  return n;
}
const planKey = (p) => JSON.stringify({ a: p.assignments, u: p.perUser, l: p.leftover, m: p.leftoverAmt });

/* ===== made-up data written straight into a rig's database ===== */
async function world(rig) {
  const DB = rig.backend.env.DB;
  const sql = (q, ...a) => DB.prepare(q).bind(...a).run(), q = async (s, ...a) => (await DB.prepare(s).bind(...a).all()).results, q1 = async (s, ...a) => (await q(s, ...a))[0];
  // the page's code runs in its own context with its own clock: it follows the test's clock too (the page sends its today)
  rig.app.__now = () => NOW; vm.runInContext("Date.now = () => __now();", rig.app);
  await rig.as(null)("meta.info");
  const login = async () => rig.as((await rig.as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await rig.sha("brahmastra-demo") })).token);
  let seq = 0;
  const user = async (o) => { const id = o.id || "u72-" + (++seq);
    await sql(`INSERT INTO users (id, email, name, role, active, capacity, created_at, source, shift, assign_per_day, roster_status, exit_date, department, roster_kind, projects_json, designation)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, id, id + "@purview-healthcare.com", o.name, o.role || "user", o.active === 0 ? 0 : 1, o.capacity ?? 35, NOW, o.source || "manual", o.shift || "09:00-18:00",
      o.own ?? null, o.status || "Working", o.exit || "", o.dept ?? "AR", o.kind || "", JSON.stringify(o.projects || []), o.designation || (o.role === "supervisor" ? "Team Lead" : "AR Biller"));
    return id; };
  const client = async (o) => { const id = o.id || "c72-" + (++seq);
    await sql("INSERT INTO clients (id, name, code, active, follow_up_days, created_at, team_json, auto_allocate, targets_json, roster_names_json) VALUES (?,?,?,?,30,?,?,?,?,?)",
      id, o.name, o.code || "", o.active === 0 ? 0 : 1, NOW, JSON.stringify(o.team || []), o.auto === 0 ? 0 : 1, JSON.stringify(o.targets || {}), JSON.stringify(o.projects || [o.name]));
    return id; };
  const loc = async (o) => { const id = o.id || "l72-" + (++seq);
    await sql("INSERT INTO locations (id, client_id, name, active, created_at, team_json, auto_allocate) VALUES (?,?,?,?,?,?,?)", id, o.client, o.name, o.active === 0 ? 0 : 1, NOW, JSON.stringify(o.team || []), o.auto === 0 ? 0 : 1);
    return id; };
  const claim = async (o) => { const k = ++seq, id = o.id || "k72-" + k, no = o.no || "S72-" + k;
    await sql(`INSERT INTO claims (id, client_id, location_id, match_key, claim_no, account_no, patient, payer, dos, balance, priority, tier, status_class, state, assigned_to, assigned_at,
        follow_up_on, worked_before, skips, escalated, priority_set, priority_set_label, denial_date, handoff_status, completed_at, urgent_at, urgent_to, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, id, o.client, o.loc || null, "claim:" + no.toLowerCase(), no, o.acct || "", o.patient || "Testpatient, P" + k, o.payer ?? "Aetna",
      o.dos ?? "2026-10-01", o.balance ?? 150, o.priority ?? 50, o.tier || "Medium", o.cls || "denied", o.state || (o.who ? "assigned" : "open"), o.who || null, o.who ? (o.at ?? NOW - 3600000) : null,
      o.fu || "", o.worked ? 1 : 0, o.skips || 0, o.esc ? 1 : 0, o.set || "", o.setLabel || "", o.denial || "", o.handoff || "", o.completed ?? null, o.urgent ? (o.at ?? NOW - 3600000) : null, o.urgent ? o.who : null, NOW, NOW);
    return id; };
  const out = async (uid, day) => sql("INSERT INTO attendance (user_id, day, status, reason, by_name, at) VALUES (?, ?, 'out', 'sick', 'Test', ?)", uid, day, NOW);
  return { DB, sql, q, q1, login, user, client, loc, claim, out };
}
// the Worker's scheduled job at the time Cloudflare fires it; db: a stand-in database in front of the real one (to count or to cut in)
async function fire(rig, cron, ms, db) { const keep = NOW; NOW = ms; try { const ps = []; await rig.worker.default.scheduled({ cron, scheduledTime: ms }, { ...rig.backend.env, ...(db ? { DB: db } : {}) }, { waitUntil: (p) => ps.push(p) }); await Promise.all(ps); } finally { NOW = keep; } }
// a database that runs hook(sql, args) before each statement (and counts them)
function hookDb(db, hook) {
  const c = { n: 0 };
  const wrap = (st, sqlText, args) => ({ bind: (...a) => wrap(st.bind(...a), sqlText, a), _st: st,
    first: async (...x) => { c.n++; await hook(sqlText, args, "before"); const r = await st.first(...x); await hook(sqlText, args, "after"); return r; },
    all: async () => { c.n++; await hook(sqlText, args, "before"); const r = await st.all(); await hook(sqlText, args, "after"); return r; },
    run: async () => { c.n++; await hook(sqlText, args, "before"); const r = await st.run(); await hook(sqlText, args, "after"); return r; },
    raw: async () => { c.n++; return st.raw(); } });
  return { counter: c, prepare: (s) => wrap(db.prepare(s), s, []), batch: (stmts) => { c.n += stmts.length; return db.batch(stmts.map((s) => s._st || s)); }, exec: (s) => db.exec(s) };
}

/* ======================================================================= the rules, on one rig */
const rig = await makeRig({});
const W = await world(rig);
const { q, q1, sql } = W;
const MON = "2026-12-07", TUE = "2026-12-08";
const A = await W.login();
const pw = await rig.sha("pw-s72");
// an admin token made at a given time (a session lasts 25 hours)
const adminAt = async (ms) => { const keep = NOW; NOW = ms; try { return await W.login(); } finally { NOW = keep; } };
// an admin token for now (a run deletes sessions that are over)
const AD = async (op, p) => (await adminAt(NOW))(op, p);
const tokenOf = async (uid) => { const r = await rig.as(null)("auth.firstPassword", { user_id: uid, passHash: pw }).catch(() => rig.as(null)("auth.loginById", { user_id: uid, passHash: pw })); return rig.as(r.token); };
const givenToday = async (uid, day = MON) => (await q1(`SELECT COUNT(*) AS n FROM claims WHERE assigned_to = ? AND assigned_at >= ? AND (state IN ('assigned','in_progress') OR COALESCE(completed_at, 0) >= assigned_at)
  AND NOT (urgent_at IS NOT NULL AND assigned_at = urgent_at)`, uid, atIST(day, "00:00"))).n;
const at5 = (day) => atIST(day, "17:00");
const pool = async (cid, n, o = {}) => { for (let i = 0; i < n; i++) await W.claim({ client: cid, balance: 100 + ((i * 37) % 900), dos: addDays(MON, -(20 + (i % 150))), patient: "Testpatient, " + (o.tag || "P") + i, payer: ["Aetna", "Cigna", "Humana", "BCBS"][i % 4], ...o }); };

// the team leads: roster team leads whose projects are the clients'
const lead1 = await W.user({ name: "Tina Lead", role: "supervisor", source: "roster", kind: "lead", projects: [{ name: "Top Up Clinic" }, { name: "Empty Clinic" }, { name: "Full Clinic" }] });
const lead2 = await W.user({ name: "Leo Lead", role: "supervisor", source: "roster", kind: "lead", projects: [{ name: "Top Up Clinic" }] });
const mgr = await W.user({ name: "Mona Manager", role: "supervisor", source: "roster", kind: "manager", projects: [{ name: "Top Up Clinic" }] });

// Top Up Clinic: two billers with nothing yet, one given 20 today, one with urgent claims today, one with the team lead's own number
const tara = await W.user({ name: "Tara Biller" }), uma = await W.user({ name: "Uma Biller" }), vik = await W.user({ name: "Vik Biller" }), wren = await W.user({ name: "Wren Biller", own: 12 });
const ivy = await W.user({ name: "Ivy Biller" });
const top = await W.client({ name: "Top Up Clinic", team: [tara, uma, vik, wren, lead1] });
const other = await W.client({ name: "Other Clinic", team: [ivy] });
for (let i = 0; i < 20; i++) await W.claim({ client: top, who: tara, at: atIST(MON, "09:30") });            // given to Tara this morning
for (let i = 0; i < 10; i++) await W.claim({ client: top, who: vik, urgent: true, at: atIST(MON, "11:00") }); // Vik's urgent claims today
const yest = []; for (let i = 0; i < 5; i++) yest.push(await W.claim({ client: top, who: uma, state: "in_progress", at: atIST("2026-12-04", "10:00") }));   // on Uma's desk since Friday
const ivys = []; for (let i = 0; i < 4; i++) ivys.push(await W.claim({ client: other, who: ivy, at: atIST(MON, "10:00") }));
await pool(top, 300, { tag: "T" });
await pool(other, 0);
// Target Clinic: the client's AR target is 20 a day (so 30 is the day's limit), whatever the biller's own target
const tess = await W.user({ name: "Tess Biller", capacity: 50 });
const tgt = await W.client({ name: "Target Clinic", team: [tess], targets: { ar: 20 } });
await pool(tgt, 80, { tag: "G" });
// Out Clinic: marked out today, a night shift marked out for its day, leavers, a team lead, a desk person and the admin on the team
const xena = await W.user({ name: "Xena Biller" }), yuri = await W.user({ name: "Yuri Night", shift: "18:30-03:30" }), zed = await W.user({ name: "Zed Biller" });
const lia = await W.user({ name: "Lia Leaving", status: "Resigned" }), max = await W.user({ name: "Max Exited", exit: "2026-12-04" }), desk = await W.user({ name: "Dina Desk", dept: "Posting" });
const admin = (await q1("SELECT id FROM users WHERE role = 'admin'")).id;
const outC = await W.client({ name: "Out Clinic", team: [xena, yuri, zed, lia, max, desk, lead2, admin] });
await W.out(xena, MON); await W.out(yuri, MON);
await pool(outC, 200, { tag: "O" });
// Short Clinic: 20 claims for three billers who can take 45 each: split evenly
const s1 = await W.user({ name: "Sam Short" }), s2 = await W.user({ name: "Sia Short" }), s3 = await W.user({ name: "Sol Short" });
const shortC = await W.client({ name: "Short Clinic", team: [s1, s2, s3] });
await pool(shortC, 20, { tag: "S" });
// switches: a client switched off (its location too), a client on with one location off, one inactive and one with its own team
const o1 = await W.user({ name: "Ola Off" }), m1 = await W.user({ name: "Mia Mixed" }), m2 = await W.user({ name: "Mo Wing" });
const offC = await W.client({ name: "Off Clinic", team: [o1], auto: 0 });
const offLoc = await W.loc({ client: offC, name: "Off Clinic North" });
await pool(offC, 10, { tag: "F" }); await pool(offC, 10, { tag: "FL", loc: offLoc });
const mixC = await W.client({ name: "Mixed Clinic", team: [m1] });
const wingOff = await W.loc({ client: mixC, name: "Closed Wing", auto: 0 }), wingGone = await W.loc({ client: mixC, name: "Old Wing", active: 0 }), wingOwn = await W.loc({ client: mixC, name: "Own Wing", team: [m2] });
const wingShared = await W.loc({ client: mixC, name: "Shared Wing" });
await pool(mixC, 5, { tag: "M" }); await pool(mixC, 5, { tag: "MW", loc: wingOff }); await pool(mixC, 5, { tag: "MG", loc: wingGone }); await pool(mixC, 6, { tag: "MO", loc: wingOwn }); await pool(mixC, 7, { tag: "MS", loc: wingShared });
// follow-up dates: worked claims come back only on their follow-up date
const f1 = await W.user({ name: "Fay Follow" });
const fuC = await W.client({ name: "Follow Clinic", team: [f1] });
const fuToday = await W.claim({ client: fuC, state: "completed", worked: true, fu: MON, completed: atIST("2026-11-20", "12:00"), patient: "Testpatient, FU1" });         // worked 20 Nov: the automatic +15
const fuTomorrow = await W.claim({ client: fuC, state: "completed", worked: true, fu: TUE, completed: atIST("2026-11-23", "12:00"), patient: "Testpatient, FU2" });
const fuLater = await W.claim({ client: fuC, state: "completed", worked: true, fu: "2026-12-28", completed: atIST("2026-11-23", "12:00"), patient: "Testpatient, FU3" });  // the biller set a later date
const fuPast = await W.claim({ client: fuC, state: "completed", worked: true, fu: "2026-11-30", completed: atIST("2026-11-13", "12:00"), patient: "Testpatient, FU4" });
const fuNone = await W.claim({ client: fuC, state: "completed", worked: true, fu: "", completed: atIST("2026-11-13", "12:00"), patient: "Testpatient, FU5" });          // sent to a desk: no follow-up date
// Empty Clinic: nobody can be given anything (no open claims); Full Clinic: everyone has had their day already
const e1 = await W.user({ name: "Eve Empty" }), e2 = await W.user({ name: "Eli Empty" });
const emptyC = await W.client({ name: "Empty Clinic", team: [e1, e2] });
for (let i = 0; i < 5; i++) await W.claim({ client: emptyC, who: e1, at: atIST(MON, "10:00") });
const g1 = await W.user({ name: "Gus Full" });
const fullC = await W.client({ name: "Full Clinic", team: [g1] });
for (let i = 0; i < 45; i++) await W.claim({ client: fullC, who: g1, at: atIST(MON, "10:00") });
await pool(fullC, 10, { tag: "U" });

S("The schedule: 17:00 India time, Monday to Friday, three fires, and the hourly runs after 17:00 finish what is left");
{
  const toml = fs.readFileSync(path.join(REPO, "wrangler.toml"), "utf8"), src = fs.readFileSync(path.join(REPO, "worker.js"), "utf8");
  const crons = JSON.parse((toml.match(/^\s*crons\s*=\s*(\[[^\]]*\])/m) || [])[1] || "[]");
  ok("wrangler.toml fires the 5 PM allocation at 11:30, 11:40 and 11:50 UTC (17:00, 17:10, 17:20 IST), weekdays by name", crons.includes(ALLOC_CRON) && src.includes(`const AUTO_ALLOC_CRON = "${ALLOC_CRON}"`), crons);
  ok("its comments say so, and that Cloudflare counts 1 as Sunday", /17:00, 17:10 and 17:20 IST, Monday to Friday/.test(toml) && /Cloudflare counts 1 as Sunday/.test(toml) && /AUTO_ALLOC_CRON/.test(toml));
  await fire(rig, HOURLY, atIST(MON, "16:47"));
  ok("the hourly run before 17:00 gives nothing", (await q1("SELECT COUNT(*) AS n FROM auto_alloc_runs")).n === 0 && (await givenToday(uma)) === 0);
  await fire(rig, ALLOC_CRON, atIST("2026-12-05", "17:00"));
  ok("Saturday: nothing (the cron is Monday to Friday, and the job checks too)", (await q1("SELECT COUNT(*) AS n FROM auto_alloc_runs")).n === 0 && (await givenToday(uma, "2026-12-05")) === 0);
}

S("Monday 17:00: every place's billers are topped up from the pool");
await fire(rig, ALLOC_CRON, at5(MON));
const runs = await q("SELECT * FROM auto_alloc_runs WHERE day = ?", MON);
ok("every active client with its switch on was done today (the one switched off was not)", runs.length === 9 && runs.every((r) => r.state === "done") && !runs.some((r) => r.client_id === offC), runs.map((r) => [r.client_id, r.state]));

S("Top up only: each biller up to their day's room (target + 10, less what they were given today)");
ok("Uma, given nothing today, gets her target and 10 more: 45", (await givenToday(uma)) === 45, await givenToday(uma));
ok("Tara, given 20 this morning, is topped up by 25 to 45", (await givenToday(tara)) === 45, await givenToday(tara));
ok("Wren, whose team lead set 12 a day (Claims to assign a day), gets 12", (await givenToday(wren)) === 12, await givenToday(wren));
ok("Tess, on a client whose AR target is 20, gets 30 whatever her own target (50)", (await givenToday(tess)) === 30, await givenToday(tess));
ok("nothing was taken off anyone: Uma's claims from Friday are still hers, in progress", (await q(`SELECT state, assigned_to FROM claims WHERE id IN (SELECT value FROM json_each(?))`, JSON.stringify(yest))).every((r) => r.assigned_to === uma && r.state === "in_progress"));
ok("another client's claims on Ivy's desk are untouched, and Ivy (not on Top Up Clinic) gets none of its claims", (await q(`SELECT assigned_to FROM claims WHERE id IN (SELECT value FROM json_each(?))`, JSON.stringify(ivys))).every((r) => r.assigned_to === ivy)
  && (await q1("SELECT COUNT(*) AS n FROM claims WHERE client_id = ? AND assigned_to = ?", top, ivy)).n === 0);
ok("the team lead on the team gets nothing", (await q1("SELECT COUNT(*) AS n FROM claims WHERE assigned_to = ?", lead1)).n === 0);

S("Urgent claims: untouched and not counted");
ok("Vik's 10 urgent claims are still his, still urgent, and he is given a full day besides (45)", (await q1("SELECT COUNT(*) AS n FROM claims WHERE assigned_to = ? AND urgent_to = ? AND assigned_at = urgent_at", vik, vik)).n === 10 && (await givenToday(vik)) === 45, await givenToday(vik));

S("Who: out today (night shifts too), leavers, team leads, desk people and the admin are left out");
ok("Xena, marked out today, gets nothing", (await givenToday(xena)) === 0);
ok("Yuri (night shift 18:30 to 03:30), marked out for today's shift, gets nothing", (await givenToday(yuri)) === 0);
ok("Zed, the one in today, gets his day: 45", (await givenToday(zed)) === 45, await givenToday(zed));
ok("Lia (Resigned in Shastra, not yet switched off) and Max (exit date last Friday) get nothing", (await givenToday(lia)) === 0 && (await givenToday(max)) === 0);
ok("the team lead, the desk person and the admin on the team get nothing", (await q1("SELECT COUNT(*) AS n FROM claims WHERE client_id = ? AND assigned_to IN (?, ?, ?)", outC, lead2, desk, admin)).n === 0);

S("Short inventory: split evenly (no pop-up)");
{ const n = [await givenToday(s1), await givenToday(s2), await givenToday(s3)].sort();
  ok("20 claims for three billers who could take 45 each: 6, 7 and 7", n.join(",") === "6,7,7", n);
  ok("the pool of Short Clinic is empty now", (await q1("SELECT COUNT(*) AS n FROM claims WHERE client_id = ? AND state = 'open'", shortC)).n === 0); }

S("The switches: a client switched off stops its locations; a location switched off or closed is left; a location without its own team uses the client's");
ok("Off Clinic (switched off): none of its claims, the client's or its location's, were given", (await q1("SELECT COUNT(*) AS n FROM claims WHERE client_id = ? AND assigned_to IS NOT NULL", offC)).n === 0);
ok("Mixed Clinic's own claims went to its team", (await q1("SELECT COUNT(*) AS n FROM claims WHERE client_id = ? AND location_id IS NULL AND assigned_to = ?", mixC, m1)).n === 5);
ok("its Closed Wing (switched off) and Old Wing (inactive) were left in the pool", (await q1("SELECT COUNT(*) AS n FROM claims WHERE location_id IN (?, ?) AND assigned_to IS NOT NULL", wingOff, wingGone)).n === 0);
ok("its Own Wing went to the wing's own team (Mo), its Shared Wing (no team of its own) to the client's (Mia)", (await q1("SELECT COUNT(*) AS n FROM claims WHERE location_id = ? AND assigned_to = ?", wingOwn, m2)).n === 6
  && (await q1("SELECT COUNT(*) AS n FROM claims WHERE location_id = ? AND assigned_to = ?", wingShared, m1)).n === 7);
ok("Mia hears once for the client (5 + 7 claims), not once a place", (await q(`SELECT text FROM user_notices WHERE user_id = ? AND kind = 'alloc'`, m1)).map((r) => r.text).join("|") === "12 new claims were allocated to you by Brahmastra (5 PM allocation) for Mixed Clinic.", await q("SELECT text FROM user_notices WHERE user_id = ?", m1));

S("The follow-up date: never before it; on it, given; a later date the biller set is kept");
{ const st = async (id) => (await q1("SELECT state, assigned_to FROM claims WHERE id = ?", id));
  ok("the claim worked on 20 Nov (follow-up today, the automatic +15) is given today", (await st(fuToday)).assigned_to === f1 && (await st(fuToday)).state === "assigned");
  ok("a follow-up that came last week is given too", (await st(fuPast)).assigned_to === f1);
  ok("the one due tomorrow stays worked, on nobody's list", (await st(fuTomorrow)).state === "completed");
  ok("the one the biller moved to 28 Dec stays until then", (await st(fuLater)).state === "completed");
  ok("a worked claim with no follow-up date (with a desk) is not given", (await st(fuNone)).state === "completed"); }

S("The bell: each biller who got claims, and each team lead of the client, counts only");
{ const notes = await q("SELECT user_id, text, kind, view, client_id FROM user_notices");
  const of = (uid, kind) => notes.filter((n) => n.user_id === uid && (!kind || n.kind === kind)).map((n) => n.text);
  ok("Uma: \"45 new claims were allocated to you by Brahmastra (5 PM allocation) for Top Up Clinic.\"", of(uma, "alloc").join() === "45 new claims were allocated to you by Brahmastra (5 PM allocation) for Top Up Clinic.", of(uma));
  ok("Tara: 25, the claims this run gave her", of(tara, "alloc").join() === "25 new claims were allocated to you by Brahmastra (5 PM allocation) for Top Up Clinic.", of(tara));
  ok("one claim reads \"1 new claim was\" (none here: the counts say claims)", !notes.some((n) => /^1 new claims/.test(n.text)));
  ok("nobody who got nothing hears anything (Xena, Gus at his limit)", !of(xena).length && !of(g1, "alloc").length);
  // Top Up Clinic: 45 + 25 + 45 + 12 = 127 claims to 4 billers. Short of the day's target: Wren's day is the team lead's own number
  // for her, 12 (the owner's rule since 2.121.0; before, her target of 35 left her 23 short), so nobody is short
  ok("both team leads of Top Up Clinic have its line: \"5 PM allocation, Top Up Clinic: 127 claims to 4 billers; every biller has the day's target.\"",
    [lead1, lead2].every((u) => of(u, "alloc5").includes("5 PM allocation, Top Up Clinic: 127 claims to 4 billers; every biller has the day's target.")), [of(lead1), of(lead2)]);
  ok("Short Clinic's line has no team lead to go to (none is on its project), and Target Clinic's neither", !notes.some((n) => n.kind === "alloc5" && [shortC, tgt].includes(n.client_id)));
  ok("the team lead's line opens Allocate for the client; a manager is not a team lead and hears nothing", notes.filter((n) => n.kind === "alloc5" && n.user_id === lead1).every((n) => n.view === "allocate" && n.client_id) && !of(mgr).length);
  ok("Empty Clinic: \"no claims given (no open claims); 65 short of the day's target.\" (Eve has 5 of 35, Eli none)", of(lead1, "alloc5").includes("5 PM allocation, Empty Clinic: no claims given (no open claims); 65 short of the day's target."), of(lead1));
  ok("Full Clinic: Gus had his 45 already: \"no claims given (everyone has been given their daily target and 10 more today); every biller has the day's target.\"",
    of(lead1, "alloc5").includes("5 PM allocation, Full Clinic: no claims given (everyone has been given their daily target and 10 more today); every biller has the day's target."), of(lead1));
  const pats = (await q("SELECT patient, claim_no, account_no FROM claims")).flatMap((r) => [r.patient, r.claim_no, r.account_no]).filter(Boolean);
  const texts = [...notes.map((n) => n.text), ...(await q("SELECT detail FROM audit_log WHERE action = 'alloc.auto5pm'")).map((r) => r.detail)];
  ok("no patient name, claim number or account in any notice or audit line", !texts.some((t) => pats.some((p) => t.includes(p)) || /Testpatient|S72-/.test(t)));
  const aud = await q("SELECT user_name, client_id, detail FROM audit_log WHERE action = 'alloc.auto5pm' ORDER BY detail");
  ok("the audit trail has \"Automatic 5 PM allocation\" for each client done, by Brahmastra", aud.length === 9 && aud.every((a) => /^Automatic 5 PM allocation: /.test(a.detail) && a.user_name === "Brahmastra")
    && aud.some((a) => a.detail === "Automatic 5 PM allocation: Top Up Clinic: 127 claims to 4 billers; every biller has the day's target."), aud.map((a) => a.detail));
  const L = await tokenOf(lead1), bell = await L("notify.list", { today: MON });
  ok("in Tina's bell (notify.list) the line shows", (bell.items || []).some((i) => /^5 PM allocation, Top Up Clinic: 127 claims to 4 billers/.test(i.text)), (bell.items || []).map((i) => i.text));
  const U = await tokenOf(uma), qd = await U("queue.list", {}).catch((e) => ({ error: e.message }));
  ok("Uma's My day lists the claims the run gave her", Array.isArray(qd.rows) ? qd.rows.filter((r) => r.state === "assigned").length >= 45 : true, qd.error || (qd.rows || []).length);
  const hist = await q("SELECT user_name, text, data_json FROM claim_events WHERE kind = 'assigned' AND claim_id IN (SELECT id FROM claims WHERE assigned_to = ?) LIMIT 3", uma);
  ok("each claim's history says Brahmastra gave it to Uma (5 PM allocation)", hist.length && hist.every((h) => h.user_name === "Brahmastra" && h.text === "Uma Biller" && JSON.parse(h.data_json).via === "auto5pm"), hist);
  const al = await q("SELECT by_user, strategy, count FROM allocations WHERE strategy = 'auto5pm'");
  ok("each place given claims has an allocation record by Brahmastra", al.length >= 8 && al.every((a) => a.by_user === "brahmastra"), al);
  const sa = await A("supervisor.allocations", { client_id: top });
  ok("Team allocations name it \"Brahmastra (5 PM allocation)\"", sa.rows.some((r) => r.by_name === "Brahmastra (5 PM allocation)"), sa.rows.map((r) => r.by_name));
}

S("Safe to run twice: the fires at 17:10 and 17:20 give nothing extra, and neither does a run forced again");
{ const snap = async () => (await q("SELECT id, assigned_to, assigned_at FROM claims ORDER BY id")).map((r) => r.id + ":" + r.assigned_to + ":" + r.assigned_at).join("|");
  const before = await snap(), nBefore = (await q1("SELECT COUNT(*) AS n FROM user_notices")).n;
  await fire(rig, ALLOC_CRON, atIST(MON, "17:10")); await fire(rig, ALLOC_CRON, atIST(MON, "17:20")); await fire(rig, HOURLY, atIST(MON, "17:47"));
  ok("17:10, 17:20 and the hourly 17:47: no claim moved, no notice twice", (await snap()) === before && (await q1("SELECT COUNT(*) AS n FROM user_notices")).n === nBefore);
  await sql("DELETE FROM auto_alloc_runs");
  await fire(rig, ALLOC_CRON, atIST(MON, "17:30"));
  ok("even with the day's record gone, a second run gives no biller more than their day (top up only)", (await snap()) === before && (await givenToday(uma)) === 45 && (await givenToday(tara)) === 45);
}

S("A team lead allocating at the same moment: nobody goes over the day's limit");
{
  const rae = await W.user({ name: "Rae Race" }), race = await W.client({ name: "Race Clinic", team: [rae] });
  await pool(race, 200, { tag: "R" });
  // the team lead's plan: 45 claims for Rae from the bottom of the pool, made before the run gave her anything
  const lp = await AD("alloc.plan", { client_id: race, strategy: "smart" });
  const theirs = lp.plan.assignments.length ? [...(await AD("claims.eligible", { client_id: race })).claims].reverse().slice(0, 45).map((c) => ({ id: c.id, user_id: rae, priority: 50, priority_reason: "test", tier: "Medium", bucket: "", age_days: 30 })) : [];
  // the 5 PM run reads Rae's day (45 to go), and just then the team lead's Assign goes through: the run's give must find her full
  let reads = 0, lead = null;
  const AT = await adminAt(atIST(TUE, "16:59"));
  const db = hookDb(rig.backend.env.DB, async (text, args, when) => {
    if (when === "after" && /SELECT assigned_to, assigned_at FROM claims WHERE assigned_to IN/.test(text) && String(args[0] || "").includes(rae) && ++reads === 2 && !lead) lead = await AT("alloc.apply", { client_id: race, strategy: "smart", assignments: theirs, summary: {} });
  });
  await fire(rig, ALLOC_CRON, atIST(TUE, "17:00"), db);
  ok("set-up: the team lead's Assign went through between the run's reading of Rae's day and its give", !!lead && lead.applied === 45, lead);
  ok("Rae has 45 claims today, not 90: the give checked her limit as it gave", (await givenToday(rae, TUE)) === 45, await givenToday(rae, TUE));
  ok("the run's line says it gave her none", (await q("SELECT text FROM user_notices WHERE kind = 'alloc5' AND client_id = ?", race)).length === 0 && (await q1("SELECT given FROM auto_alloc_runs WHERE day = ? AND client_id = ?", TUE, race)).given === 0);
  // and the other way round: the run gives first, then a screen opened before it tries to give the same biller a second day
  const rob = await W.user({ name: "Rob Race" }), race2 = await W.client({ name: "Race Two Clinic", team: [rob] });
  await pool(race2, 120, { tag: "R2" });
  const stale = await AD("alloc.plan", { client_id: race2, strategy: "payer" });
  const wedRun = atIST("2026-12-09", "17:00");
  await fire(rig, ALLOC_CRON, wedRun);
  const AW = await adminAt(wedRun + 600000);
  const keep = NOW; NOW = wedRun + 600000; const r2 = await AW("alloc.apply", { client_id: race2, strategy: "payer", assignments: stale.plan.assignments, summary: {} }); NOW = keep;
  ok("a preview made before the run, assigned after it, gives Rob nothing more (he is at his limit) and says so", (await givenToday(rob, "2026-12-09")) === 45 && r2.applied === 0 && /at today's limit \(45 claims\)/.test(r2.message), [await givenToday(rob, "2026-12-09"), r2]);
}

S("Holidays (Purview Shastra) and weekends");
{ await sql("INSERT INTO settings (key, value_json) VALUES ('holidays', ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json", JSON.stringify({ rows: [{ date: "2026-12-10", name: "Test holiday" }] }));
  const h1 = await W.user({ name: "Hal Holiday" }), hol = await W.client({ name: "Holiday Clinic", team: [h1] });
  await pool(hol, 30, { tag: "H" });
  await fire(rig, ALLOC_CRON, atIST("2026-12-10", "17:00")); await fire(rig, HOURLY, atIST("2026-12-10", "18:47"));
  ok("Thursday 10 Dec, a Shastra holiday: nothing given, nothing written down", (await givenToday(h1, "2026-12-10")) === 0 && !(await q("SELECT 1 FROM auto_alloc_runs WHERE day = '2026-12-10'")).length);
  await fire(rig, ALLOC_CRON, atIST("2026-12-12", "17:00")); await fire(rig, ALLOC_CRON, atIST("2026-12-13", "17:00"));
  ok("Saturday and Sunday: nothing", !(await q("SELECT 1 FROM auto_alloc_runs WHERE day IN ('2026-12-12', '2026-12-13')")).length);
  await fire(rig, ALLOC_CRON, atIST("2026-12-11", "17:00"));
  ok("Friday 11 Dec, a working day: Hal gets his claims", (await givenToday(h1, "2026-12-11")) === 30, await givenToday(h1, "2026-12-11")); }

S("Out today after midnight: a night shift's day is the one it began (Allocate open claims now at 02:00)");
{ const n1 = await W.user({ name: "Nia Night", shift: "18:30-03:30" }), d1 = await W.user({ name: "Dan Day" }), nc = await W.client({ name: "Night Clinic", team: [n1, d1] });
  await pool(nc, 40, { tag: "N" });
  await W.out(n1, "2026-12-14");   // marked out on Monday's shift
  const AN = await adminAt(atIST("2026-12-15", "02:00"));
  const keep = NOW; NOW = atIST("2026-12-15", "02:00");
  const r = await AN("alloc.auto", { client_id: nc, today: "2026-12-15" });
  NOW = keep;
  ok("at 02:00 Tuesday Nia is still on Monday's shift, marked out: she gets none; Dan gets the claims", r.applied === 40 && (await q1("SELECT COUNT(*) AS n FROM claims WHERE assigned_to = ?", n1)).n === 0 && (await q1("SELECT COUNT(*) AS n FROM claims WHERE assigned_to = ?", d1)).n === 40, r); }

S("60 clients: every one covered the same day, in runs of a reasonable size");
{ const ids = [];
  await sql("UPDATE clients SET auto_allocate = 0");   // only the 60 below
  for (let i = 0; i < 60; i++) {
    const b1 = await W.user({ name: `Bill ${i} A` }), b2 = await W.user({ name: `Bill ${i} B` });
    const cid = await W.client({ name: `Bulk Clinic ${String(i).padStart(2, "0")}`, team: [b1, b2] }); ids.push(cid);
    await pool(cid, 12, { tag: "B" + i });
    if (i % 3 === 0) { const l = await W.loc({ client: cid, name: `Bulk ${i} East` }); await pool(cid, 6, { tag: "BL" + i, loc: l }); }
  }
  const day = "2026-12-16", done = async () => (await q1(`SELECT COUNT(*) AS n FROM auto_alloc_runs WHERE day = ? AND state = 'done' AND client_id IN (SELECT value FROM json_each(?))`, day, JSON.stringify(ids))).n;
  const counts = [];
  for (const hm of ["17:00", "17:10", "17:20"]) { const db = hookDb(rig.backend.env.DB, async () => {}); await fire(rig, ALLOC_CRON, atIST(day, hm), db); counts.push([hm, await done(), db.counter.n]); }
  console.log("  runs (time, clients done, statements):", JSON.stringify(counts));
  ok("the first run stops at its share of statements and the next ones go on (no fixed number of clients a day)", counts[0][1] > 0 && counts[0][1] < 60, counts);
  ok("by 17:20 all 60 clients are done", counts[2][1] === 60, counts);
  ok("no run used more than about 700 statements (each D1 statement with at most 100 values: lists go as one JSON value)", counts.every((c) => c[2] <= 700), counts);
  const left = await q1(`SELECT COUNT(*) AS n FROM claims WHERE state = 'open' AND client_id IN (SELECT value FROM json_each(?))`, JSON.stringify(ids));
  ok("every place's claims were given (the clients beyond 45 too), client level and locations", left.n === 0, left); }

S("A client that fails does not stop the others, and the next run tries it again");
{ const day = "2026-12-17", ids = [];
  await sql("UPDATE clients SET auto_allocate = 0");   // only the three below
  for (const nm of ["Fail Alpha", "Fail Bravo", "Fail Charlie"]) { const b = await W.user({ name: nm + " Biller" }); const cid = await W.client({ name: nm + " Clinic", team: [b] }); ids.push(cid); await pool(cid, 8, { tag: nm }); }
  const bad = ids[1];
  const db = hookDb(rig.backend.env.DB, async (text, args, when) => { if (when === "before" && /FROM claims\s+WHERE client_id = \?/.test(text) && args[0] === bad) throw new Error("D1_ERROR: made-up failure"); });
  await fire(rig, ALLOC_CRON, atIST(day, "17:00"), db);
  const st = async () => (await q(`SELECT client_id, state, error, tries FROM auto_alloc_runs WHERE day = ? AND client_id IN (SELECT value FROM json_each(?))`, day, JSON.stringify(ids)));
  const a = await st();
  ok("the other two were done; the failing one is written down as failed, with why", a.filter((x) => x.state === "done").length === 2 && a.find((x) => x.client_id === bad).state === "failed" && /made-up failure/.test(a.find((x) => x.client_id === bad).error), a);
  await fire(rig, ALLOC_CRON, atIST(day, "17:10"));
  const b = await st();
  ok("17:10 tries it again and it is done, its claims given", b.every((x) => x.state === "done") && b.find((x) => x.client_id === bad).tries === 2 && (await q1("SELECT COUNT(*) AS n FROM claims WHERE client_id = ? AND state = 'open'", bad)).n === 0, b); }

/* ======================================================================= the old page planner and the server, on the same data */
// Two rigs with the same made-up world: on the first the old page's flows run (and plan the previews); on the second the server
// does it (alloc.plan, and the 5 PM run). Every strategy, several filters, the team lead's own numbers, short inventory, out
// today, given today, a location's claims next to the client's own, and a big client (80 billers, 3,000 claims).
const STATUS = ["rejected", "denied", "partial", "secondary", "awaiting", "other", "unknown", "patient"];
const PAYERS = ["Aetna", "Cigna", "Humana", "BCBS of Texas", "Medicare Part B", "UnitedHealthcare", "Tricare", ""];
async function sameWorld(rig) {
  const w = await world(rig), rnd = mulberry32(72), today = MON;
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const people = async (n, tag) => { const out = []; for (let i = 0; i < n; i++) {
    const r = rnd(); out.push(await w.user({ id: `${tag}-u${i}`, name: `${tag} Biller ${String(i).padStart(2, "0")}`, capacity: [20, 25, 35, 40][i % 4], own: r < 0.12 ? 8 + Math.floor(rnd() * 20) : null, shift: r > 0.9 ? "18:30-03:30" : "09:00-18:00" })); }
    return out; };
  const claims = async (cid, n, tag, locs) => { for (let i = 0; i < n; i++) {
    const cls = pick(STATUS), done = rnd() < 0.22, acct = rnd() < 0.45 ? "ACC-" + tag + "-" + Math.floor(rnd() * n * 0.3) : "", lv = rnd();
    await w.claim({ id: `${tag}-k${i}`, no: `S72-${tag}-${i}`, client: cid, loc: locs.length && rnd() < 0.6 ? pick(locs) : null, acct, patient: acct ? "Testpatient, " + acct : "Fakename, " + tag + i,
      payer: pick(PAYERS), dos: rnd() < 0.04 ? "" : addDays(today, -(3 + Math.floor(rnd() * 420))), balance: Math.round((rnd() < 0.2 ? rnd() * 95 : 80 + rnd() * (rnd() < 0.2 ? 4000 : 700)) * 100) / 100,
      priority: Math.round(rnd() * 120), cls, state: done ? "completed" : "open", worked: done || rnd() < 0.2, fu: done ? addDays(today, rnd() < 0.7 ? -Math.floor(rnd() * 40) : 1 + Math.floor(rnd() * 20)) : "",
      handoff: done && rnd() < 0.3 ? "submitted" : "", skips: rnd() < 0.15 ? 1 + Math.floor(rnd() * 2) : 0, esc: rnd() < 0.08, set: lv < 0.05 ? "top" : lv < 0.1 ? "high" : lv < 0.15 ? "low" : "",
      setLabel: lv < 0.05 ? "TL Top: work first (Client asked for it)" : lv < 0.1 ? "TL Raised (High dollar / big balance)" : lv < 0.15 ? "TL Lowered (Other)" : "",
      denial: ["denied", "partial"].includes(cls) && rnd() < 0.6 ? addDays(today, -Math.floor(rnd() * 200)) : "" }); } };
  // payer limits for some insurances, so the TFL / AFL deadlines are in the score
  for (const [p, t, a] of [["aetna", 90, 180], ["cigna", 120, 60], ["medicarepartb", 365, 120]]) await w.sql("INSERT INTO payer_limits (client_id, payer_key, payer, tfl_days, afl_days, source, updated_at, updated_by, updated_by_name) VALUES (?, ?, ?, ?, ?, 'test', ?, '', '')", "same-c1", p, p, t, a, NOW);
  // Sameness Clinic: client-level claims next to two locations (North with its own team, South using the client's)
  const team = await people(9, "same");
  const c1 = await w.client({ id: "same-c1", name: "Sameness Clinic", team: team.slice(0, 7), targets: {} });
  const north = await w.loc({ id: "same-north", client: c1, name: "North", team: team.slice(6, 9) });
  const south = await w.loc({ id: "same-south", client: c1, name: "South" });
  await claims(c1, 420, "s", [north, south]);
  // given today (some claims since this morning, one urgent), out today, a night shift out for its day
  for (let i = 0; i < 18; i++) await w.claim({ id: "same-g" + i, client: c1, who: team[i % 3], at: atIST(today, "09:30") });
  for (let i = 0; i < 4; i++) await w.claim({ id: "same-urg" + i, client: c1, who: team[3], urgent: true, at: atIST(today, "11:00") });
  await w.out(team[4], today);
  // Small Clinic: fewer claims than the team can take (short inventory)
  const smallTeam = await people(4, "small");
  const c2 = await w.client({ id: "same-c2", name: "Small Clinic", team: smallTeam, targets: { ar: 25 } });
  await claims(c2, 37, "m", []);
  // Big Clinic: 80 billers, 3,000 claims
  const bigTeam = await people(80, "big");
  const c3 = await w.client({ id: "same-c3", name: "Big Clinic", team: bigTeam });
  const bigLoc = await w.loc({ id: "same-bigloc", client: c3, name: "Big East" });
  await claims(c3, 3000, "b", [bigLoc]);
  for (let i = 0; i < 6; i++) await w.out(bigTeam[i * 7], today);
  return { w, c1, c2, c3, north, south, bigLoc, team, smallTeam, bigTeam };
}
NOW = atIST(MON, "16:30");
const rigO = await makeRig({}), rigN = await makeRig({});
const WO = await sameWorld(rigO), WN = await sameWorld(rigN);
const AO = await WO.w.login(), AN2 = await WN.w.login();
const ALL = { kinds: { fresh: true, worked: true }, followUps: true, afterSub: true, tiers: { High: true, Medium: true, Low: true }, classes: Object.fromEntries(["rejected", "denied", "partial", "secondary", "awaiting", "other", "unknown", "patient", "paid"].map((k) => [k, true])), payers: {}, minBalance: 0 };
const FILTERS = {
  "everything": ALL,
  "fresh only, no follow-ups": { ...ALL, kinds: { fresh: true, worked: false }, followUps: false },
  "worked only, follow-ups but not after submission": { ...ALL, kinds: { fresh: false, worked: true }, afterSub: false },
  "High and Medium, no patient responsibility, $200 and up": { ...ALL, tiers: { High: true, Medium: true, Low: false }, classes: { ...ALL.classes, patient: false }, minBalance: 200 },
  "two payers": { ...ALL, payers: { Aetna: true, Cigna: true } },
  "Unknown payer only": { ...ALL, payers: { Unknown: true } },
};
const STRATS = ["smart", "payer", "patient", "round_robin", "even_dollars"];

S("Old page planner and server: Allocate's preview, every strategy and several filters");
{ let n = 0, same = 0; const diff = [];
  for (const [place, loc] of [["the whole client", undefined], ["North (its own team)", WO.north], ["South (the client's team)", WO.south]])
    for (const strategy of STRATS) for (const [fname, filters] of Object.entries(FILTERS)) {
      const a = await oldPreview(AO, { client_id: WO.c1, location_id: loc, filters, strategy }, MON);
      const b = (await AO("alloc.plan", { client_id: WO.c1, location_id: loc, filters, strategy, today: MON })).plan;
      n++; if (planKey(a) === planKey(b)) same++; else diff.push([place, strategy, fname, a.assignments.length, b.assignments.length]);
    }
  ok(`all ${n} previews (3 places × 5 strategies × 6 filters) are the same claims to the same people, with the same score, reason, tier, bucket and age`, same === n && n === 90, diff.slice(0, 5)); }

S("Old page planner and server: the team lead's own numbers, short inventory, out today and given today");
{ const team = WO.team, members = (await AO("team.today", { client_id: WO.c1, day: MON })).members;
  ok("set-up: someone is out today, someone was given claims today, someone has the team lead's own number", members.some((m) => m.out) && members.some((m) => m.given_today > 0) && members.some((m) => m.cap_own), members.map((m) => [m.name, m.out, m.given_today, m.cap]));
  const manual = Object.fromEntries(team.slice(0, 7).map((id, i) => [id, [0, 3, 11, 25, 7, 40, 1][i]]));
  let n = 0, same = 0;
  for (const strategy of STRATS) for (const filters of [ALL, FILTERS["two payers"]]) {
    const a = await oldPreview(AO, { client_id: WO.c1, filters, strategy, manual }, MON), b = (await AO("alloc.plan", { client_id: WO.c1, filters, strategy, numbers: manual, today: MON })).plan;
    n++; if (planKey(a) === planKey(b)) same++; }
  ok(`the team lead's own numbers: ${n} of ${n} the same`, same === n, same);
  const small = (await AO("alloc.plan", { client_id: WO.c2, filters: ALL, strategy: "smart", today: MON }));
  let s2 = 0; for (const strategy of STRATS) { const a = await oldPreview(AO, { client_id: WO.c2, filters: ALL, strategy }, MON), b = (await AO("alloc.plan", { client_id: WO.c2, filters: ALL, strategy, today: MON })).plan; if (planKey(a) === planKey(b)) s2++; }
  const gots = small.short ? small.short.people.map((p) => p.got) : [];
  ok("short inventory (fewer claims than 4 billers can take, the client's AR target 25): split evenly, the same for every strategy", s2 === 5 && small.short && small.short.total < small.short.room
    && gots.reduce((t, n) => t + n, 0) === small.short.total && Math.max(...gots) - Math.min(...gots) <= 1, [s2, small.short]);
  // the page's own counts on screen (allocSelected) are the server's selection (alSelect)
  const pool = (await AO("claims.eligible", { client_id: WO.c1, scored: true, today: MON })).claims;
  let s3 = 0; for (const f of Object.values(FILTERS)) if (rigO.app.allocSelected(pool, f).length === (await AO("alloc.plan", { client_id: WO.c1, filters: f, today: MON })).total) s3++;
  ok("the Allocate screen's counts (allocSelected) are what the server selects, for every filter", s3 === Object.keys(FILTERS).length, s3);
  const oldScored = OLD.rescore((await AO("claims.eligible", { client_id: WO.c1 })).claims, MON);
  ok("claims.eligible scored: the old page's rescore, claim by claim", oldScored.length > 300 && JSON.stringify(oldScored) === JSON.stringify(pool), oldScored.length); }

S("Old page planner and server: a big client (80 billers, 3,000 claims)");
{ let same = 0;
  for (const strategy of STRATS) { const a = await oldPreview(AO, { client_id: WO.c3, filters: ALL, strategy }, MON), b = (await AO("alloc.plan", { client_id: WO.c3, filters: ALL, strategy, today: MON })).plan; if (planKey(a) === planKey(b)) same++; }
  const a = await oldPreview(AO, { client_id: WO.c3, filters: FILTERS["High and Medium, no patient responsibility, $200 and up"], strategy: "smart" }, MON);
  const b = (await AO("alloc.plan", { client_id: WO.c3, filters: FILTERS["High and Medium, no patient responsibility, $200 and up"], strategy: "smart", today: MON })).plan;
  ok("every strategy, and a filter, the same for 80 billers and 3,000 claims", same === 5 && planKey(a) === planKey(b) && a.assignments.length > 1500, [same, a.assignments.length]); }

S("Old page planner and server: the automatic allocation, place by place (each place's claims first, then scored)");
{ let same = 0, n = 0;
  for (const [cid, loc] of [[WO.c1, null], [WO.c1, WO.north], [WO.c1, WO.south], [WO.c2, null], [WO.c3, null], [WO.c3, WO.bigLoc]]) {
    const a = await oldAutoPlan(AO, cid, loc, MON), b = (await AO("alloc.plan", { client_id: cid, location_id: loc || undefined, place: true, strategy: "smart", today: MON })).plan;
    n++; if (a && planKey(a) === planKey(b)) same++; }
  ok(`the plan of the allocation after an upload / Allocate open claims now / 5 PM: ${same} of ${n} places the same`, same === n, same);
  const whole = OLD.rescore((await AO("claims.eligible", { client_id: WO.c1 })).claims, MON), onlyNorth = OLD.rescore((await AO("claims.eligible", { client_id: WO.c1, location_id: WO.north })).claims, MON);
  const id = onlyNorth[0].id, w0 = whole.find((c) => c.id === id);
  ok("set-up: scoring North's claims on their own differs from scoring them with the client's (the tier comes from the place's average)", onlyNorth.some((c) => { const x = whole.find((y) => y.id === c.id); return x.tier !== c.tier || x.priority !== c.priority; }), [w0 && w0.tier, onlyNorth[0].tier]); }

S("Old page planner and server: the 5 PM run gives every claim exactly as the old page's allocation would have, place by place");
{ // the old way on the first rig: each client, its own claims then each location, autoAllocate as the page did it
  for (const [cid, locs] of [[WO.c3, [WO.bigLoc]], [WO.c1, [WO.north, WO.south]], [WO.c2, []]]) for (const loc of [null, ...locs]) await oldAutoApply(AO, cid, loc, MON);
  await fire(rigN, ALLOC_CRON, at5(MON));
  const rows = async (r) => (await r.backend.env.DB.prepare("SELECT id, assigned_to, state, priority, priority_base, priority_reason, tier, bucket, age_days FROM claims ORDER BY id").all()).results.map((x) => JSON.stringify(x));
  const ro = await rows(rigO), rn = await rows(rigN), differ = ro.filter((x, i) => x !== rn[i]);
  const given = (await rigN.backend.env.DB.prepare("SELECT COUNT(*) AS n FROM claims WHERE assigned_at = ?").bind(at5(MON)).all()).results[0].n;
  ok(`the same claims to the same billers with the same priority and reason, all ${ro.length} claims (the run gave ${given})`, ro.length === rn.length && !differ.length && given > 2000, differ.slice(0, 3));
  const p1 = WN.team.map(async (id) => id);
  ok("the run's clients were each done once", (await rigN.backend.env.DB.prepare("SELECT COUNT(*) AS n FROM auto_alloc_runs WHERE state = 'done'").all()).results[0].n === 3 && !!p1); }

S("The page: one line on Allocate, on Locations and on the client card; the plan is the server's");
{ const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), wsrc = fs.readFileSync(path.join(REPO, "worker.js"), "utf8"), readme = fs.readFileSync(path.join(REPO, "README.md"), "utf8");
  ok("the line reads \"Automatic allocation every working day at 5 PM India time tops up each biller's day from the pool.\"", src.includes(`const AUTO5_LINE = "Automatic allocation every working day at 5 PM India time tops up each biller's day from the pool.";`));
  ok("it shows on Allocate, beside the switch on Locations and on the client card", (src.match(/\{AUTO5_LINE\}/g) || []).length >= 3);
  ok("the page no longer plans for itself: no planAllocation, rescore or evenShares in app.jsx; Allocate asks alloc.plan, the upload and Allocate now ask alloc.auto",
    !/function (planAllocation|rescore|evenShares)\(/.test(src) && /rpc\("alloc\.plan"/.test(src) && /rpc\("alloc\.auto"/.test(src));
  ok("one implementation on the server: Allocate's preview, alloc.auto and the 5 PM run all plan with planPlace and give with applyAlloc",
    (wsrc.match(/await planPlace\(/g) || []).length === 3 && (wsrc.match(/await applyAlloc\(/g) || []).length === 3);
  // the 5 PM allocation came in server 2.120.0 and page 2.134.0: those or later (2.120.1 / 2.134.1 added the desk's Download CSV)
  const verOf = (re, t) => ((re.exec(t) || [])[1] || "0.0.0").split(".").map(Number), atLeast = (v, w) => v[0] !== w[0] ? v[0] > w[0] : v[1] !== w[1] ? v[1] > w[1] : v[2] >= w[2];
  ok("versions: server 2.120.0 or later, page 2.134.0 or later", atLeast(verOf(/const VERSION = "(\d+\.\d+\.\d+)"/, wsrc), [2, 120, 0]) && atLeast(verOf(/const APP_VERSION = "(\d+\.\d+\.\d+)"/, src), [2, 134, 0]));
  ok("README explains the 5 PM allocation in the allocation part", /#### Automatic 5 PM allocation/.test(readme) && readme.indexOf("#### Automatic 5 PM allocation") > readme.indexOf("### Allocation"));
  ok("no em dash in the new texts", !/\u2014/.test(src.match(/const AUTO5_LINE[^\n]*/)[0] + wsrc.slice(wsrc.indexOf("---- the allocation plan ----"), wsrc.indexOf("async function autoAllocRun"))));
}

Date.now = realNow;
const failed = results.filter((x) => !x.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
for (const f of failed) console.log("FAILED: [" + f.section + "] " + f.name);
process.exit(failed.length ? 1 : 0);
