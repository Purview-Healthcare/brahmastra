/* Suite 247 (owner, 29 Dec 2026; server 2.265.0 / page 2.310.0): REC's claims showed a $0.00 balance though the charge was in the file. With no
   balance in the file the charge is the balance; claims loaded before are put right from Upload inventory. Made-up people and claims only. */
import { S, ok, done, setup, SUN_B } from "./qa_common.mjs";
const T = await setup();
const { app, q1, sql, TI, sun, wipe, setTeam, TOK, as } = T;
const TODAY = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const HEAD = ["Claim ID", "Patient Name", "DOS", "Payer", "Charge Amount", "Status"], WITH = [...HEAD, "Balance"];
const bytesOf = (rows) => { const b = new TextEncoder().encode(rows.map((r) => r.join(",")).join("\r\n")); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const row = (i, charge, o = {}) => ["R" + (700000 + i), "Testpatient U" + i, "11/0" + (1 + i) + "/2026", "VSP", charge, o.status ?? "Submitted", ...("bal" in o ? [o.bal] : [])];
const build = (head, rows) => { const t = app.tableFromSheet(app.readWorkbook(bytesOf([head, ...rows]), "f.csv")[0].rows), mapping = app.autoMap(t.headers); return { t, mapping, ...app.buildClaims({ rows: t.rows, mapping, kind: "mixed", today: TODAY }) }; };
const up = async (head, rows, strip) => { const b = build(head, rows); app.setToken(TOK["Tina Lead"]);
  const claims = strip ? b.claims.map(({ balance_from, ...c }) => ({ ...c, balance: 0 })) : b.claims;   // strip: as the page sent it before 2.310.0
  await app.uploadClaims({ client_id: sun.id, location_id: null, kind: "mixed", file_name: "rec.csv", claims, summary: b.summary, rows_read: b.t.rows.length }); return b; };
const claim = (i) => q1("SELECT * FROM claims WHERE client_id = ? AND claim_no = ?", sun.id, "R" + (700000 + i));
await sql("DELETE FROM batches"); await wipe(sun.id); await setTeam(sun, SUN_B);

S("1. A file with a charge and no balance");
{
  const b = await up(HEAD, [row(1, 245.5), row(2, 80), row(3, 60, { status: "Paid" }), row(4, ""), row(5, 40), row(5, 35)]);
  ok("the charge column is read, no balance column", b.mapping.billed === "Charge Amount" && !b.mapping.balance && b.summary.fromCharge === true, b.mapping);
  let c = await claim(1); ok("the balance is the charge", c.balance === 245.5 && c.billed === 245.5, c);
  ok("two lines of one claim add up", (await claim(5)).balance === 75);
  c = await claim(3); ok("a paid claim is closed at $0", c.state === "closed" && c.balance === 0, c);
  c = await claim(4); ok("no charge: $0, still to work", c.balance === 0 && c.state === "open", c);
}
S("2. The charge is updated and the file loaded again");
{
  await sql("UPDATE claims SET balance = 30 WHERE client_id = ? AND claim_no = 'R700002'", sun.id);
  await sql("UPDATE claims SET state = 'closed', handoff_status = 'posted', state_reason = 'Payment posted', balance = 0 WHERE client_id = ? AND claim_no = 'R700005'", sun.id);
  await up(HEAD, [row(1, 300), row(2, 90), row(4, 120), row(5, 75)]);
  ok("the balance follows the new charge", (await claim(1)).balance === 300);
  ok("a charge added later gives the balance", (await claim(4)).balance === 120);
  const c = await claim(2); ok("a claim part paid keeps its own balance", c.balance === 30 && c.billed === 90, c);
  const p = await claim(5); ok("a posted claim stays closed at $0", p.state === "closed" && p.balance === 0, p);
}
S("3. A file that says its balance is read as before");
{
  let b = build(WITH, [row(6, 100, { bal: 40 }), row(7, 100, { bal: 0 }), row(8, 100, { bal: "" })]);
  const by = (i) => b.claims.find((c) => c.claim_no === "R" + (700000 + i));
  ok("the balance column wins over the charge", by(6).balance === 40 && !by(6).balance_from && b.summary.fromCharge === false, by(6));
  ok("$0 in the file stays $0, not to work", by(7).balance === 0 && by(7).exclude_reason === "zero balance", by(7));
  b = build(WITH, [row(6, 100, { bal: "" }), row(7, 70, { bal: "" })]);
  ok("a balance column with nothing in it: the charge", b.claims.map((c) => c.balance).sort().join() === "100,70" && b.claims.every((c) => !c.exclude_reason), b.claims);
}
S("3b. Amounts are read as they are written");
{
  const b = build(WITH, [row(1, "245/-", { bal: "245/-" }), row(2, "$80.10", { bal: "(12.50)" }), row(3, "USD 60", { bal: "" }), row(4, "50", { bal: "ask" }), row(5, "50", { bal: "-" })]), by = (i) => b.claims.find((c) => c.claim_no === "R" + (700000 + i));
  ok("245/- is 245, brackets are a credit, a currency word is no problem", by(1).balance === 245 && by(1).billed === 245 && by(2).billed === 80.1 && by(2).balance === -12.5 && by(3).billed === 60, b.claims);
  ok("text in place of an amount is counted, a dash is not", b.summary.amountsUnread === 1, b.summary.amountsUnread);
  ok("an empty Balance beside a charge is counted", b.summary.balanceEmpty === 1, b.summary.balanceEmpty);
}
S("4. Claims loaded before at $0.00 are put right");
{
  await sql("DELETE FROM batches"); await wipe(sun.id);
  await up(HEAD, [row(1, 500), row(2, 80), row(3, 60)], true);
  await up(WITH, [row(6, 100, { bal: 0 })]);
  await sql("UPDATE claims SET state = 'open' WHERE client_id = ? AND claim_no = 'R700006'", sun.id);
  ok("they stand at $0 (as REC's did)", (await claim(1)).balance === 0 && (await claim(1)).billed === 500);
  await sql("UPDATE claims SET handoff_status = 'posted' WHERE client_id = ? AND claim_no = 'R700003'", sun.id);
  const d = await TI("inventory.zeroBalance", { client_id: sun.id });
  ok("the team lead sees the two, not the posted one nor the one the file had at $0", d.count === 2 && d.amount === 580, d);
  const biller = as(TOK[SUN_B[0]]); let no = null; try { await biller("inventory.zeroBalance", { client_id: sun.id, fix: true, ids: d.ids }); } catch (e) { no = e; }
  ok("a biller cannot change them", !!no && (await claim(1)).balance === 0, no && no.message);
  const r = await TI("inventory.zeroBalance", { client_id: sun.id, fix: true, ids: d.ids }), c = await claim(1);
  ok("the charge is the balance", r.fixed === 2 && c.balance === 500 && (await claim(2)).balance === 80, r);
  ok("the value tier and the score follow", c.tier === "High" && c.priority > 0 && (await claim(2)).tier === "Low", c);
  ok("the history says so", !!(await q1("SELECT 1 AS x FROM claim_events WHERE claim_id = ? AND text = 'Balance set to the charge: $500.00'", c.id)));
  ok("nothing left to put right", (await TI("inventory.zeroBalance", { client_id: sun.id })).count === 0);
}
done();
