/* Suite 251 (owner, 30 Dec 2026; server 2.272.0 / page 2.318.0): NAEC's claims take the insurance the PMS has (the file's PlanName) when the file's
   CarrierName is another one or empty; claims loaded before are put right from Upload inventory. Made-up people and claims only. */
import { S, ok, done, setup, SUN_B } from "./qa_common.mjs";
const T = await setup();
const { app, q, q1, sql, TI, LE, sun, wipe, setTeam, TOK, as } = T;
const TODAY = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const HEAD = ["ClaimNo", "PatientName", "DOS", "PlanName", "CarrierName", "Balance", "Status"], NOPLAN = HEAD.filter((h) => h !== "PlanName");
const bytesOf = (rows) => { const b = new TextEncoder().encode(rows.map((r) => r.join(",")).join("\r\n")); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const up = async (rows, head = HEAD, cid = sun.id) => { const t = app.tableFromSheet(app.readWorkbook(bytesOf([head, ...rows]), "f.csv")[0].rows), mapping = app.autoMap(t.headers), b = app.buildClaims({ rows: t.rows, mapping, kind: "mixed", today: TODAY });
  app.setToken(TOK["Tina Lead"]); await app.uploadClaims({ client_id: cid, location_id: null, kind: "mixed", file_name: "naec.csv", claims: b.claims, summary: b.summary, rows_read: t.rows.length }); return mapping; };
const row = (i, plan, carrier) => [String(880000 + i), "Testpatient P" + i, "11/0" + i + "/2026", plan, carrier, 100, "Submitted"];
const claim = (i) => q1("SELECT * FROM claims WHERE client_id = ? AND claim_no = ?", sun.id, String(880000 + i));
const BC = "Blue Cross Blue Shield of New York Central";
const FILE = [row(1, BC, "Versant Health"), row(2, "Eyemed Manual Plan", "#N/A"), row(3, "Davis Vision - Manual Plan", ""), row(4, "Fidelis", "Davis Vision - Man"), row(5, "Blue Cross Blue Shield of New York Empire", "BCBS"),
  row(6, "UMR", "UHC"), row(7, "Medicare Advantage", "Medicare"), row(8, "", "Aetna"), row(9, "Emblem Health", "Aetna")];
await sql("DELETE FROM batches"); await wipe(sun.id); await setTeam(sun, SUN_B);

S("1. Another client: nothing changes");
{
  await up(FILE); const c = await claim(1); ok("the CarrierName is the payer, as before", c.payer === "Versant Health" && c.plan === BC, c);
  ok("no list for another client", (await TI("inventory.pmsPayer", { client_id: sun.id })).count === 0);
}
await sql("UPDATE clients SET name = 'NAEC' WHERE id = ?", sun.id);
S("2. Claims loaded before");
{
  await sql("UPDATE claims SET state = 'closed' WHERE client_id = ? AND claim_no = '880009'", sun.id);
  const d = await TI("inventory.pmsPayer", { client_id: sun.id }), nos = d.rows.map((r) => r.claim_no).sort().join();
  ok("the list has the wrong and the empty ones only, no closed one", nos === "880001,880002,880003,880005", d.rows);
  ok("the list shows the old and the PMS name", (d.rows.find((r) => r.claim_no === "880001") || {}).to === BC);
  let no = null; try { await as(TOK[SUN_B[0]])("inventory.pmsPayer", { client_id: sun.id, fix: true, ids: d.ids }); } catch (e) { no = e; } ok("a biller cannot change them", !!no);
  no = null; try { await LE("inventory.pmsPayer", { client_id: sun.id, fix: true, ids: d.ids }); } catch (e) { no = e; } ok("nor another client's lead", !!no);
  ok("still as they were", (await claim(1)).payer === "Versant Health");
  const all = await q("SELECT id FROM claims WHERE client_id = ?", sun.id), r = await TI("inventory.pmsPayer", { client_id: sun.id, fix: true, ids: all.map((x) => x.id) });
  ok("only the wrong ones change", r.fixed === 4 && r.skipped === all.length - 4, r);
  const c = await claim(1); ok("the PMS name is the payer, the old one stays as carrier", c.payer === BC && c.carrier === "Versant Health", c);
  ok("an empty one is filled", (await claim(3)).payer === "Davis Vision - Manual Plan");
  ok("the claim's history says it", (await q("SELECT * FROM claim_events WHERE claim_id = ? AND kind = 'insurance'", c.id)).length === 1);
  ok("nothing left", (await TI("inventory.pmsPayer", { client_id: sun.id })).count === 0);
}
S("3. A new upload");
{
  await wipe(sun.id); await up(FILE);
  const p = {}; for (let i = 1; i <= 9; i++) p[i] = (await claim(i)).payer;
  ok("another insurance: the PMS one", p[1] === BC && p[9] === "Emblem Health", p);
  ok("#N/A or empty: the PMS one", p[2] === "Eyemed Manual Plan" && p[3] === "Davis Vision - Manual Plan", p);
  ok("a known pair keeps the carrier", p[4] === "Davis Vision - Man" && p[6] === "UHC" && p[7] === "Medicare", p);
  ok("BCBS is written in full; no plan: as in the file", p[5] === "Blue Cross Blue Shield of New York Empire" && p[8] === "Aetna", p);
  ok("the old name is kept as carrier", (await claim(1)).carrier === "Versant Health");
  await up(FILE); ok("the same file again: same claims, same names", (await claim(1)).payer === BC && (await q("SELECT id FROM claims WHERE client_id = ?", sun.id)).length === 9);
  const cut = FILE.slice(0, 1).map((r) => r.filter((_, i) => i !== 3)); await up(cut, NOPLAN);
  ok("a later file with no PlanName does not bring the old name back", (await claim(1)).payer === BC, await claim(1));
  await up([[...cut[0].slice(0, 3), "Cigna", ...cut[0].slice(4)]], NOPLAN); ok("a new name in it counts", (await claim(1)).payer === "Cigna", await claim(1));
}
S("4. Rows with no claim number");
{
  await wipe(sun.id); const r = ["", ...row(1, BC, "Versant Health").slice(1)]; await up([r]); await up([r]);
  const c = await q("SELECT payer FROM claims WHERE client_id = ?", sun.id); ok("loaded twice, one claim", c.length === 1 && c[0].payer === BC, c);
}
S("5. The submission file and the Master Conso say the Carrier");
{
  await wipe(sun.id); const now = Date.now();
  for (const [c, p] of [["DAVIS VISION", "FIDELIS"], ["COMMERCIAL", "GENERAL VISION SERVICES"], ["EMBLEM HEALTH", "EMBLEM HEALTH"]]) await sql("INSERT INTO subled_names (client_id, carrier, plan, at) VALUES (?,?,?,?)", sun.id, c, p, now);
  const con = (i, payer, day = "2026-11-20") => sql("INSERT INTO subled_master (client_id, uid, ckey, payer, day, at) VALUES (?,?,?,?,?,?)", sun.id, (880000 + i) + "-" + payer + "-NAEC", "claim:" + (880000 + i), payer, day, now);
  const EMP = "BLUE CROSS BLUE SHIELD OF NEW YORK EMPIRE";
  await con(1, "SUPERIOR VISION SERVICES"); await con(2, EMP); await con(5, "MEDICARE OF NEW YORK"); await con(6, EMP); await con(6, "MVP HEALTHCARE", "2026-12-01");
  await sql("INSERT INTO subled_claims (client_id, ckey, at, raw_json) VALUES (?,?,?,?)", sun.id, "claim:880007|ins:x", now, JSON.stringify({ Carrier: EMP, Plan: "HEALTHPLUS" }));
  const F2 = [row(1, BC, "Versant Health"), row(2, "HealthPlus", "HealthPlus"), row(3, "Fidelis", "Fidelis"), row(4, "General Vision Services", "General Vision Ser"), row(5, "Emblem Health", "Emblem Health"), row(6, "Oxnard Plan", "Oxnard Plan"), row(7, "HealthPlus", "HealthPlus")];
  const look = async () => { const p = {}; for (let i = 1; i <= 7; i++) p[i] = (await claim(i)).payer; return p; };
  const right = (p) => ({ old: p[1] === BC, plan: p[2] === EMP && p[7] === EMP, fid: p[3] === "DAVIS VISION", gvs: p[4] === "General Vision Services", second: p[5] === "Emblem Health", two: p[6] === "Oxnard Plan" });
  await up(F2); let r = right(await look());
  ok("an old filing does not win over the PMS's insurance", r.old); ok("a plan's name (HealthPlus) becomes its Carrier, from the conso or the submission file", r.plan, await look());
  ok("Fidelis is Davis Vision's plan", r.fid); ok("COMMERCIAL is no name, and a cut name is written in full", r.gvs); ok("an earlier claim to Medicare does not change a real insurance", r.second); ok("filed to two insurances: left as it is", r.two);
  ok("nothing to put right after it", (await TI("inventory.pmsPayer", { client_id: sun.id })).count === 0);
  await sql("UPDATE claims SET payer = carrier WHERE client_id = ?", sun.id);
  const d = await TI("inventory.pmsPayer", { client_id: sun.id }); await TI("inventory.pmsPayer", { client_id: sun.id, fix: true, ids: d.ids }); r = right(await look());
  ok("the button gives the same names", d.count === 5 && Object.values(r).every(Boolean), [d.rows, r]);
  ok("and nothing is left", (await TI("inventory.pmsPayer", { client_id: sun.id })).count === 0);
}
S("5b. Carrier and Plan stay two names");
{
  const r = (await TI("claims.list", { client_id: sun.id, state: "open", page_size: 50 })).rows.find((x) => x.claim_no === "880002");
  ok("the Claims list has both", r && /^BLUE CROSS/.test(r.payer) && r.plan === "HealthPlus", r);
  const c = await claim(2); ok("so does the claim, with the file's own name", c.plan === "HealthPlus" && c.carrier === "HealthPlus" && /^BLUE CROSS/.test(c.payer), c);
}
S("5c. The current inventory is put right by itself");
{
  const cron = async () => { const w = []; await T.rig.worker.default.scheduled({ cron: "* * * * *" }, { ...T.rig.backend.env, ...T.rig.liveEnv, DEMO: false, DB: T.DB }, { waitUntil: (p) => w.push(p) }); await Promise.all(w); };
  const back = () => sql("UPDATE claims SET payer = carrier WHERE client_id = ?", sun.id), n = async () => (await TI("inventory.pmsPayer", { client_id: sun.id })).count;
  await sql("INSERT INTO payer_limits (client_id, payer_key, payer, tfl_days, updated_at) VALUES (?, 'generalvisionser', 'General Vision Ser', 120, 1)", sun.id);
  await back(); await sql("UPDATE claims SET state = 'closed' WHERE client_id = ? AND claim_no = '880003'", sun.id);
  const had = await n(); await cron(); ok("the every-minute run puts them right", had === 4 && (await n()) === 0, [had, await n()]);
  ok("a closed claim is left", (await claim(3)).payer === "Fidelis");
  ok("the TFL days saved for the short name count for the full one", ((await q1("SELECT tfl_days FROM payer_limits WHERE client_id = ? AND payer_key = 'generalvisionservices'", sun.id)) || {}).tfl_days === 120);
  const e = await q("SELECT user_name FROM claim_events WHERE claim_id = ? AND kind = 'insurance' ORDER BY at DESC", (await claim(1)).id); ok("its history names Brahmastra", e[0] && e[0].user_name === "Brahmastra", e);
  await back(); await cron(); ok("only once", (await n()) === 4);
  await sql("INSERT INTO subled_masters (client_id, file_name, rows_n, at) VALUES (?, 'conso.xlsx', 1, ?)", sun.id, Date.now()); await cron(); ok("again after a new Master Conso", (await n()) === 0);
}
S("5d. The dashboard: the plans under each carrier");
{
  const d = await TI("claims.stats", { client_id: sun.id }), r = d.payers.find((x) => /EMPIRE/.test(x.payer)); ok("HealthPlus stands under Blue Cross", r && r.n === 2 && r.plans.length === 1 && r.plans[0].plan === "HealthPlus" && r.plans[0].n === 2, d.payers);
}
S("6. A file with the PMS's own Carrier and Plan columns");
{
  const m = await up([row(8, "HEALTHPLUS", "BLUE CROSS BLUE SHIELD OF NEW YORK EMPIRE")], HEAD.map((h) => ({ PlanName: "Plan", CarrierName: "Carrier" }[h] || h)));
  const c = await claim(8); ok("the Carrier is the payer, never the Plan", m.payer === "Carrier" && c.payer === "BLUE CROSS BLUE SHIELD OF NEW YORK EMPIRE", c);
  ok("not on the list", (await TI("inventory.pmsPayer", { client_id: sun.id })).count === 0);
}
done();
