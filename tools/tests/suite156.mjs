/* Suite 156 (owner, 16 Dec 2026, 2.161.0): every QA audit with an error needs rework (no checkbox). The claim goes back to the
   biller, first on their list (a closed one opens again), with a Needs fixing list on the claim and the timeline, until the
   biller saves an entry. No error: no rework. A team lead's Return to biller says Error (a QA audit on the biller's latest
   entry, category Supervisor return: the score goes down) or No error (a new update came: no score change). Made-up people
   and claims only. */
import fs from "fs"; import path from "path";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 700))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", email: "" }, o);
const SUN = "Sunrise Eye Care";
const feed = [
  P({ emp_id: "M1", name: "Mona Manager", position: "Manager", project: SUN, email: "mona@purview-healthcare.com" }),
  P({ emp_id: "T1", name: "Tina Lead", position: "Team Lead", project: SUN, reports_to: "Mona Manager", email: "tina@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", project: SUN, reports_to: "Tina Lead", email: "arun@purview-healthcare.com" }),
  P({ emp_id: "A2", name: "Bela Agent", project: SUN, reports_to: "Tina Lead", email: "bela@purview-healthcare.com" }),
  P({ emp_id: "Q1", name: "Quinn Quality", position: "Agent", department: "AR", project: "Other Practice", email: "quinn@purview-healthcare.com", doj: "2021-05-01" }),
  P({ emp_id: "D1", name: "Pia Poster", department: "Posting", project: SUN, reports_to: "Mona Manager", email: "pia@purview-healthcare.com" }),
];
const J = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json" } });
const fetchMock = async (url) => { if (url.includes("brahmastra_roster")) return J({ ok: true, rows: feed }); return J({ ok: false, error: "not here" }, 404); };
const _log = console.log; console.log = (...a) => { if (/^(Snapshot|Folders|Shastra|TAT|Escalation|Digest)/.test(String(a[0]))) return; _log(...a); };
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48) }, fetchMock });
const { as, tryOp, sha, app } = rig;
const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
const rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
const row1 = async (q, ...a) => (await rows(q, ...a))[0];
await app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const adminTok = (await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token, A = as(adminTok);
await A("roster.syncShastra");
const users = (await A("users.list")).users; const U = (n) => { const u = users.find((x) => x.name === n); if (!u) throw new Error("no user " + n); return u; };
const firstIn = async (name) => { const u = U(name); await as(null)("auth.firstPassword", { user_id: u.id, passHash: await sha("pw-" + u.email) }); return as((await login(u.email, "pw-" + u.email)).token); };
const sun = (await A("clients.list")).clients.find((c) => c.name === SUN);
await A("clients.saveResponsibility", { client_id: sun.id, dept: "posting", mode: "person", lead: U("Pia Poster").id, backup: null });
const QU = await firstIn("Quinn Quality"), AR = await firstIn("Arun Agent"), BE = await firstIn("Bela Agent"), TI = await firstIn("Tina Lead"), MO = await firstIn("Mona Manager"), PI = await firstIn("Pia Poster");
const claim = (id) => row1("SELECT * FROM claims WHERE id = ?", id);
const todayIso = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const give = async (name, n) => { const pool = (await A("claims.list", { client_id: sun.id, state: "open", page_size: 300 })).rows.filter((c) => !c.assigned_to).slice(0, n);
  await A("alloc.apply", { client_id: sun.id, assignments: pool.map((c) => ({ id: c.id, user_id: U(name).id })) }); return pool.map((c) => c.id); };
const err = async (p) => { try { await p; return ""; } catch (e) { return e.message || String(e); } };
const SAAG_CLOSE = { status: "Claim Paid", sub_status: "Paid to Provider", action: "No action needed", bucket: "Closed", effective: "Payment-Cash In Bank" };
const SAAG_FU = { status: "Claim In Process", sub_status: "In Process", action: "Need to allow some time", bucket: "Payer", effective: "Payer-In Process" };
const note = { source: "Portal", findings: "Made-up note: portal shows the claim" };

const ids = await give("Arun Agent", 5);
await TI("clients.saveQa", { client_id: sun.id, people: [U("Quinn Quality").id] });
const workNote = async (id) => (await row1("SELECT id FROM notes WHERE claim_id = ? AND kind = 'work' ORDER BY created_at DESC LIMIT 1", id)).id;
const ERRS = [{ key: "insurance_billing", note: "Billed the old insurance ID again" }];
const ERRS2 = [{ key: "patient_billing", note: "Patient was billed the payer's part" }];

S("An audit with an error always needs rework, and a closed claim comes back");
{
  const id = ids[0];
  await AR("queue.open", { id }); await AR("queue.complete", { id, saag: SAAG_CLOSE, note });
  ok("Arun closed it", (await claim(id)).state === "closed");
  const nid = await workNote(id);
  await QU("qaa.save", { note_id: nid, errors: ERRS, qa_note: "Wrong insurance ID on the claim", suggestion: "Match the ID with the portal, then resubmit", rework: false, submit: true });
  const a = await row1("SELECT * FROM qa_audits WHERE note_id = ?", nid), c = await claim(id);
  ok("rework is on even though the box was not ticked", a.rework === 1, a.rework);
  ok("the closed claim opened again, first on Arun's list, due today", c.state === "assigned" && c.assigned_to === U("Arun Agent").id && c.first_up === 1 && c.follow_up_on === todayIso, [c.state, c.first_up, c.follow_up_on]);
  const g = await AR("claims.get", { id });
  const r = g.claim.qa_rework;
  ok("Arun sees the Needs fixing list on the claim", r && r.errors.length === 1 && /old insurance ID/.test(r.errors[0].note) && /Wrong insurance ID/.test(r.qa_note) && /Match the ID/.test(r.suggestion) && r.by === "Quinn Quality", r);
  const ql = (await AR("queue.list", { today: todayIso })).rows.find((x) => x.id === id);
  ok("My day marks it QA rework", ql && ql.qa_rework === 1, ql && ql.qa_rework);
  const ev = (await AR("claims.timeline", { id })).items.find((x) => x.kind === "qa_rework");
  ok("the timeline has the fix list", ev && ev.data.errors.length === 1 && ev.data.reopened === true && /Match the ID/.test(ev.data.suggestion), ev && ev.data);
  ok("the team lead's Rework list has it open", (await TI("qaa.rework")).rows.some((x) => x.note_id === nid && !x.done_at));
  // Arun fixes it and saves an entry: the rework is done
  await AR("queue.open", { id }); await AR("queue.complete", { id, saag: SAAG_FU, note, rework: true });
  ok("after Arun's entry the list leaves the claim", !(await AR("claims.get", { id })).claim.qa_rework);
  ok("and the Rework list shows it done", (await TI("qaa.rework")).rows.some((x) => x.note_id === nid && x.done_at));
}

S("No error: no rework; a claim Posting closed stays read only");
{
  const id = ids[1];
  await AR("queue.open", { id }); await AR("queue.complete", { id, saag: SAAG_CLOSE, note });
  const nid = await workNote(id);
  await QU("qaa.save", { note_id: nid, errors: [], rework: true, submit: true });
  ok("no error: no rework, the claim stays closed", (await row1("SELECT rework FROM qa_audits WHERE note_id = ?", nid)).rework === 0 && (await claim(id)).state === "closed");
  const id2 = ids[2];
  await AR("queue.open", { id: id2 }); await AR("queue.complete", { id: id2, saag: SAAG_CLOSE, note });
  await sql("UPDATE claims SET handoff_status = 'posted' WHERE id = ?", id2);
  const nid2 = await workNote(id2);
  await QU("qaa.save", { note_id: nid2, errors: ERRS, qa_note: "Wrong insurance ID on the claim", submit: true });
  const c2 = await claim(id2);
  ok("posted-closed claim: rework is recorded but the claim stays closed", c2.state === "closed" && (await row1("SELECT rework FROM qa_audits WHERE note_id = ?", nid2)).rework === 1, c2.state);
  ok("its timeline says rework was asked", (await rows("SELECT text FROM claim_events WHERE claim_id = ? AND kind = 'qa_rework'", id2)).some((x) => /Rework asked of Arun Agent/.test(x.text)));
}

S("Team lead Return to biller: Error or No error");
{
  const id = ids[3];
  await AR("queue.open", { id }); await AR("queue.complete", { id, saag: SAAG_CLOSE, note });
  const nid = await workNote(id);
  const base = { id, user_id: U("Arun Agent").id, reason: "Closed as paid but 92250 is still open", todo: "Call the payer for 92250 and save a new entry", today: todayIso };
  ok("error or no error must be picked", /error or no error/.test(await err(TI("attention.returnToBiller", base))));
  ok("an error needs at least one error from the list", /Pick the error/.test(await err(TI("attention.returnToBiller", { ...base, kind: "error", errors: [] }))));
  ok("each error needs its note", /note on/.test(await err(TI("attention.returnToBiller", { ...base, kind: "error", errors: [{ key: "insurance_billing", note: "" }] }))));
  const r = await TI("attention.returnToBiller", { ...base, kind: "error", errors: ERRS });
  const a = await row1("SELECT * FROM qa_audits WHERE note_id = ?", nid);
  ok("Error: a submitted QA audit on Arun's entry, Supervisor return, by Tina, rework", a && a.state === "submitted" && a.category === "Supervisor return" && a.auditor_name === "Tina Lead" && a.rework === 1 && a.score < 1, a && [a.state, a.category, a.score]);
  ok("the score in the answer matches", r.kind === "error" && r.score === a.score, r);
  ok("it counts in Arun's QA (My quality)", (await AR("qaa.mine")).rows.some((x) => x.note_id === nid && x.score === a.score));
  const g = (await AR("claims.get", { id })).claim;
  ok("the note on the claim says Error with the fix list (and no second QA rework box)", g.returned && g.returned.kind === "error" && g.returned.errors.length === 1 && !g.qa_rework, [g.returned, g.qa_rework]);
  // any number of times: a second error on the same (already audited) entry is a second audit row
  const r1b = await TI("attention.returnToBiller", { ...base, kind: "error", errors: [{ key: "insurance_billing", note: "Still the old insurance ID on the claim" }, ERRS2[0]] });
  const auds = await rows("SELECT * FROM qa_audits WHERE claim_id = ? AND category = 'Supervisor return' ORDER BY submitted_at", id);
  ok("a second error return adds a second audit (score dips again)", r1b.kind === "error" && auds.length === 2 && auds[1].note_id.startsWith("ret:") && JSON.parse(auds[1].errors_json).length === 2, auds.map((x) => x.note_id));
  ok("Arun's My quality lists both", (await AR("qaa.mine")).rows.filter((x) => x.claim_id === id).length === 2);
  const en = await TI("qaa.entry", { note_id: auds[1].note_id });
  ok("the second audit opens in the audit window", en.audit && en.audit.errors.length === 2 && en.entry.claim_id === id, en.audit && en.audit.errors.length);
  // No error: a new update
  const before = (await rows("SELECT COUNT(*) AS n FROM qa_audits")).at(0).n;
  const r2 = await TI("attention.returnToBiller", { ...base, kind: "update", reason: "The client sent a new EOB today", todo: "Post-check the new EOB and save a new entry" });
  ok("No error: returned (3rd return), no new audit, no score change", r2.kind === "update" && r2.n === 3 && (await rows("SELECT COUNT(*) AS n FROM qa_audits")).at(0).n === before, r2);
  const ev = (await AR("claims.timeline", { id })).items.filter((x) => x.kind === "returned_to_biller");
  ok("the timeline shows the returns with their kind", ev.length === 3 && ev.some((x) => x.data.kind === "error") && ev.some((x) => x.data.kind === "update"));
  ok("the claim shows the return count", (await AR("claims.get", { id })).claim.returns_count === 3);
}

S("Return to biller in bulk");
{
  const two = await give("Bela Agent", 2);
  for (const id of two) { await BE("queue.open", { id }); await BE("queue.complete", { id, saag: SAAG_CLOSE, note }); }
  const posted = ids[2]; // Posting closed above: cannot be returned
  const r = await TI("attention.returnToBillerBulk", { ids: [...two, posted], kind: "error", errors: ERRS, reason: "Closed as paid but the payer shows open lines", todo: "Recheck the portal and save a new entry", today: todayIso });
  ok("2 returned, the Posting closed one is listed with why", r.returned === 2 && r.failed.length === 1 && r.failed[0].id === posted && /read only/.test(r.failed[0].why), r);
  const cs = await Promise.all(two.map(claim));
  ok("each went back to its own biller (Bela), first on the list", cs.every((c) => c.assigned_to === U("Bela Agent").id && c.state === "assigned" && c.first_up === 1));
  ok("each got its own error audit", (await rows("SELECT claim_id FROM qa_audits WHERE category = 'Supervisor return' AND biller_id = ?", U("Bela Agent").id)).length === 2);
  const r2 = await TI("attention.returnToBillerBulk", { ids: two, kind: "update", reason: "The client sent new EOBs today", todo: "Check the new EOBs and save a new entry" });
  ok("bulk No error: returned, no new audits", r2.returned === 2 && (await rows("SELECT claim_id FROM qa_audits WHERE category = 'Supervisor return' AND biller_id = ?", U("Bela Agent").id)).length === 2, r2);
  ok("bulk needs the choice and the notes", /error or no error/.test(await err(TI("attention.returnToBillerBulk", { ids: two, reason: "x long enough reason", todo: "y long enough todo" }))));
  ok("a biller cannot use it", !!(await err(AR("attention.returnToBillerBulk", { ids: two, kind: "update", reason: "Some long enough reason", todo: "Some long enough todo" }))));
}

S("Biller: Rebut or Accept; the rebuttal goes to the auditor");
{
  const mine = await BE("qaa.mine"), errs = mine.rows.filter((x) => x.category === "Supervisor return" && x.errors.length);
  ok("Bela has 2 error audits from the bulk return, rework to do", errs.length === 2 && mine.rework_open >= 2, { n: errs.length, open: mine.rework_open });
  ok("each can be rebutted", errs.every((x) => x.can_rebut));
  const [a1, a2] = errs;
  const rb = await BE("qaa.rebut", { id: a1.id, keys: [a1.errors[0].key], reason: "The portal showed this on the day I worked it." });
  ok("the rebuttal goes straight to the auditor (Tina), no team lead step", rb.to === "Tina Lead" && (await row1("SELECT rb_state FROM qa_audits WHERE id = ?", a1.id)).rb_state === "reviewed", rb);
  ok("while it waits it is not rework to do", (await BE("qaa.mine")).rework_open === mine.rework_open - 1);
  const me = await TI("qaa.me");
  ok("Tina sees it in her Rebuttals count", me.counts.rebuttals >= 1);
  ok("and in the verdict list", (await TI("qaa.rebuttals")).qa.some((x) => x.id === a1.id));
  ok("another biller cannot give the verdict", !!(await err(AR("qaa.verdict", { id: a1.id, verdict: "agree", note: "Looks right to me" }))));
  const before = (await row1("SELECT score FROM qa_audits WHERE id = ?", a1.id)).score;
  const v = await TI("qaa.verdict", { id: a1.id, verdict: "agree", note: "Agree, the portal matched on that day." });
  const after = await row1("SELECT * FROM qa_audits WHERE id = ?", a1.id);
  ok("Agree: the error comes off and the score is revised", v.score > before && JSON.parse(after.errors_json).length === a1.errors.length - 1, { before, after: v.score });
  await BE("qaa.rebut", { id: a2.id, keys: [a2.errors[0].key], reason: "I followed the SOP for this payer." });
  await TI("qaa.verdict", { id: a2.id, verdict: "disagree", note: "The SOP says to call the payer first." });
  const b2 = await row1("SELECT * FROM qa_audits WHERE id = ?", a2.id);
  ok("Disagree: score stays, rework stays", b2.score === a2.score && b2.rework === 1 && b2.rb_state === "disagreed");
  ok("the biller has it as rework to do again", (await BE("qaa.mine")).rows.find((x) => x.id === a2.id).rework_open === true);
  const tl = (await BE("claims.timeline", { id: a2.claim_id })).items;
  ok("the timeline has the rebuttal and the verdict", tl.some((x) => x.kind === "qa_rebut" && /Rebuttal sent to Tina Lead/.test(x.text)) && tl.some((x) => x.kind === "qa_verdict" && /not agreed: rework stays/.test(x.text)));
  // Accept and do the rework
  const ar = (await AR("qaa.mine")).rows.find((x) => x.errors.length && !x.rb_state && !x.accepted_at);
  await AR("qaa.accept", { id: ar.id });
  const ac = await row1("SELECT * FROM qa_audits WHERE id = ?", ar.id);
  ok("Accept: kept as is, rework still to do, no rebuttal after", !!ac.accepted_at && ac.rework === 1 && !!(await err(AR("qaa.rebut", { id: ar.id, keys: [ar.errors[0].key], reason: "Changed my mind about this one." }))));
  const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
  ok("My quality shows Rebut and Accept and do the rework", /Accept and do the rework/.test(src) && /Send your reasons to the auditor/.test(src));
  ok("the claim history has Operations and Audit tabs", /HIST_AUDIT_KINDS/.test(src) && /\["ops", "Operations", nOps\], \["audit", "Audit", nAudit\]/.test(src));
}

S("No Return to biller for auditors; rules");
{
  ok("the auditor has no qaa.returnToBiller", !!(await err(QU("qaa.returnToBiller", { id: ids[0], reason: "Wrong SAAG on the claim", todo: "Recheck the denial today" }))));
  ok("nor attention.returnToBiller", !!(await err(QU("attention.returnToBiller", { id: ids[0], reason: "Wrong SAAG on the claim", todo: "Recheck the denial today" }))));
  const rules = fs.readdirSync(path.join(REPO, "docs/rules")).map((f) => fs.readFileSync(path.join(REPO, "docs/rules", f), "utf8")).join("\n");
  ok("the rules say it", /every audit with an error needs rework/.test(rules) && /Needs fixing/.test(rules));
}

const fails = results.filter((r) => !r.pass);
console.log(`\n==== ${results.length - fails.length} passed, ${fails.length} failed of ${results.length}`);
if (fails.length) { console.log("FAILED:"); fails.forEach((f) => console.log(" - [" + f.section + "] " + f.name)); process.exit(1); }
