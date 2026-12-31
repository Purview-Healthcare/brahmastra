/* Suite 285 (owner, 30 Dec 2026, Hagion: "for the same pt same dos same claim ... it shows as many rows as no of cpt's"; server 2.302.0 / page
   2.350.0): a file with one row per CPT is joined into one claim. Made-up people and claims only. */
import { createRequire } from "module";
import fs from "fs";
import { S, ok, done, setup, SUN_B } from "./qa_common.mjs";
const XLSX = createRequire(import.meta.url)("xlsx");
const T = await setup();
const { app, q, q1, sql, A, TI, LE, as, sun, wipe, setTeam, TOK } = T;
const TODAY = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const HEAD = ["Invoice", "Patient Name", "Allowed", "Balance", "Charge", "DOS From", "HCPCS", "Payer Name", "Qty", "Status", "Comment"];
const NUM = { by: "number", money: "auto" }, VISIT = { by: "visit", money: "auto" };
const build = (rows, join) => { const text = [HEAD, ...rows].map((r) => r.map((c) => `"${c}"`).join(",")).join("\r\n"), b = new TextEncoder().encode(text);
  const t = app.tableFromSheet(app.readWorkbook(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), "f.csv")[0].rows), mapping = app.autoMap(t.headers); return { t, mapping, ...app.buildClaims({ rows: t.rows, mapping, kind: "mixed", today: TODAY, join }) }; };
const R = (no, pt, cpt, amt, o = {}) => [no, pt && "Testpatient " + pt, amt, amt, o.charge ?? amt, o.dos ?? "11/03/2026", cpt, o.payer ?? "Test Health Plan", o.qty ?? "1", o.status ?? "Untouch", ""];
const up = async (b) => { app.setToken(TOK["Tina Lead"]); return app.uploadClaims({ client_id: sun.id, location_id: null, kind: "mixed", file_name: "raw.csv", claims: b.claims, summary: b.summary, rows_read: b.t.rows.length }); };
const live = () => q("SELECT * FROM claims WHERE client_id = ? ORDER BY claim_no", sun.id);
await sql("DELETE FROM batches"); await wipe(sun.id); await setTeam(sun, SUN_B);

S("1. Same claim number on every CPT row");
{
  const rows = [R("IN-a1", "One", "E0143", "100"), R("IN-a1", "One", "E0156", "20.50", { qty: "2" }), R("IN-a1", "One", "E0159", "9.50"), R("IN-a2", "One", "B4150", "60"), R("IN-a3", "Two", "E0100", "10"), R("IN-a3", "Two", "E0100", "11")];
  const b = build(rows, NUM), c = b.claims.find((x) => x.claim_no === "IN-a1"), j = b.summary.join;
  ok("the file's columns are found by name", b.mapping.claim_no === "Invoice" && b.mapping.cpt === "HCPCS" && b.mapping.dos === "DOS From", b.mapping);
  ok("6 rows are 3 claims", b.claims.length === 3, b.claims.length);
  ok("every CPT is on the claim, the amounts added", c.cpt === "E0143, E0156, E0159" && c.balance === 130 && c.billed === 130 && c.lines === 3, c);
  ok("each CPT keeps its own amount and what differs", c.lines_json[1].cpt === "E0156" && c.lines_json[1].balance === 20.5 && c.lines_json[1].other.Qty === "2", c.lines_json);
  ok("two claim numbers of one visit stay two claims, and it is said", j.apart === 1 && j.mixed === 0 && b.claims.find((x) => x.claim_no === "IN-a2").balance === 60, j);
  ok("the page is told what it joined", j.claims === 2 && j.rows === 5 && j.sample.length === 2 && j.sample[0].claim_no === "IN-a1" && !j.once.balance, j);
  await up(b); await up(build(rows, NUM));
  const l = await live(); ok("loaded once, also when the file is loaded again", l.length === 3 && l[0].cpt === "E0143, E0156, E0159" && l[0].balance === 130 && JSON.parse(l[0].lines_json).length === 3, l.length);
}
S("2. Number, patient or DOS only on the claim's first row");
{
  const e = { dos: "", payer: "", status: "" };
  const b = build([R("IN-b1", "Three", "E0143", "100"), R("", "", "E0156", "20", e), R("", "Three", "E0159", "5", { ...e, dos: "11/03/2026" }), R("IN-b2", "Four", "B4150", "60"), R("", "", "A4322", "7", e), ["", "", "", "192", "192", "", "", "", "", "", ""], ["Total", "", "", "192", "192", "", "", "", "", "", ""]], NUM);
  ok("rows under their claim join it", b.claims.length === 2 && b.claims.find((c) => c.claim_no === "IN-b1").balance === 125 && b.claims.find((c) => c.claim_no === "IN-b2").cpt === "B4150, A4322", b.claims.map((c) => [c.claim_no, c.balance, c.cpt]));
  ok("a line of sums and the total row are no CPT", b.summary.blank === 1 && b.summary.footer === 1, b.summary);
  const x = build([R("IN-b5", "Five", "E0143", "100"), R("IN-b6", "Six", "E0143", "50"), R("", "Five", "E0156", "20"), R("", "Seven", "E0100", "8")], NUM);
  ok("a row with no number further down finds the claim of its patient and DOS; another patient does not", x.claims.find((c) => c.claim_no === "IN-b5").balance === 120 && x.claims.length === 3, x.claims.map((c) => [c.claim_no, c.balance]));
}
S("3. The claim's total repeated on every row");
{
  const rows = []; for (let i = 1; i <= 4; i++) for (const c of ["E0143", "E0156", "E0159"]) rows.push(R("IN-c" + i, "C" + i, c, String(100 * i)));
  const a = build(rows, NUM), add = build(rows, { by: "number", money: "add" });
  ok("found by itself: counted once", a.summary.join.once.balance && a.claims.every((c) => c.balance === 100 * Number(c.claim_no.slice(-1)) && c.billed === c.balance), a.claims.map((c) => c.balance));
  ok("the lines add up to the claim", a.claims.every((c) => c.lines_json.reduce((t, l) => t + (l.balance || 0), 0) === c.balance));
  ok("the team lead can still add them", add.claims.find((c) => c.claim_no === "IN-c1").balance === 300);
  const two = build(rows.slice(0, 6), NUM); ok("two claims are too few to tell: added", two.claims.find((c) => c.claim_no === "IN-c1").balance === 300);
  const mix = build([...rows, R("IN-c9", "C9", "E0143", "30"), R("IN-c9", "C9", "E0156", "40")], { by: "number", money: "once" });
  ok("counted once: a claim whose rows differ is still added", mix.claims.find((c) => c.claim_no === "IN-c9").balance === 70 && mix.claims.find((c) => c.claim_no === "IN-c2").balance === 200);
}
S("4. Each CPT with its own number");
{
  await wipe(sun.id);
  const rows = [R("IN-d1", "Eight", "E0143", "100"), R("IN-d2", "Eight", "E0156", "20"), R("IN-d3", "Eight", "E0156", "20", { dos: "11/04/2026" }), R("IN-d4", "Eight", "E0100", "5", { payer: "Other Plan" })];
  const b = build(rows, VISIT), c = b.claims.find((x) => x.claim_no === "IN-d1");
  ok("same patient, DOS and payer: one claim; another DOS or payer: its own", b.claims.length === 3 && c.balance === 120 && c.cpt === "E0143, E0156", b.claims.map((x) => [x.claim_no, x.balance]));
  ok("the other number stays on its line, and the page warns", c.lines_json[1].other.Invoice === "IN-d2" && b.summary.join.mixed === 1, c.lines_json);
  await up(b); await up(build([rows[1], rows[0], rows[2], rows[3]], VISIT));
  ok("the rows in another order are the same claims", (await live()).length === 3, (await live()).map((x) => x.claim_no));
}
S("4b. An Excel file whose column names sit in cells with a date format (Hagion's own file)");
{
  const ws = XLSX.utils.aoa_to_sheet([HEAD, ["IN-f1", "Testpatient Ten", 5, 5, 5, 46338, "E0143", "Test Health Plan", 1, "Untouch", ""], ["IN-f1", "Testpatient Ten", 7, 7, 7, 46338, "E0156", "Test Health Plan", 1, "Untouch", ""]]);
  for (const k of ["F1", "A1", "F2", "F3"]) ws[k].z = "m/d/yy";
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
  const t = app.tableFromSheet(app.readWorkbook(XLSX.write(wb, { type: "array", bookType: "xlsx" }), "f.xlsx")[0].rows), mapping = app.autoMap(t.headers), b = app.buildClaims({ rows: t.rows, mapping, kind: "mixed", today: TODAY, join: NUM });
  ok("the names are read as words, the DOS is found", mapping.dos === "DOS From" && mapping.claim_no === "Invoice" && b.claims.length === 1 && b.claims[0].dos === "2026-11-12" && b.claims[0].balance === 12, [t.headers, b.claims]);
  const m = app.autoMap(["Invoice", "Patient Name", "DOS From", "Balance", "DOW", "Work date"]); ok("Work date is the date worked before DOW", m.date_worked === "Work date", m);
  const H = ["Invoice", "Patient Name", "DOS From", "Balance", "Status", "Comment", "DOW", "Work date"], L = (no, dow, wd, st = "Denied") => Object.fromEntries(H.map((h, i) => [h, [no, "Testpatient " + no, "11/03/2026", "10", st, st === "Denied" ? "called" : "Untouch", dow, wd][i]]));
  const w = app.buildClaims({ rows: [L("IN-h1", "12/01/2026", "12/20/2026"), L("IN-h2", "12/02/2026", ""), L("IN-h3", "11/03/2026", "#N/A"), L("IN-h4", "12/02/2026", "Untouch ", "Untouch")], mapping: app.autoMap(H), kind: "mixed", today: TODAY, join: NUM }).claims, on = (no) => w.find((c) => c.claim_no === no).last_worked_on;
  ok("both are read: Work date first, DOW where Work date is empty", on("IN-h1") === "2026-12-20" && on("IN-h2") === "2026-12-02", w.map((c) => [c.claim_no, c.last_worked_on]));
  ok("a DOW that only repeats the DOS, or an untouched claim, is no work", on("IN-h3") === "" && on("IN-h4") === "" && w.find((c) => c.claim_no === "IN-h4").worked_before === 0, w.map((c) => [c.claim_no, c.last_worked_on, c.worked_before]));
}
S("5. Off: read as before");
{
  const b = build([R("IN-e1", "Nine", "E0143", "100"), R("IN-e1", "Nine", "E0156", "100"), R("", "", "E0159", "5", { dos: "" })], null);
  ok("same number joins as always, a row with only a CPT is skipped", b.claims.length === 1 && b.claims[0].balance === 200 && b.summary.blank === 1 && !b.summary.join, b.summary);
}
S("5a. One claim number, two insurances or two DOS (owner, 31 Dec: \"we don't want one claim for two separate insurances of one patient\")");
{
  await wipe(sun.id);
  const M = { dos: "01/02/2027", payer: "Medicaid" }, N = { dos: "01/02/2027", payer: "Molina" };
  const rows = [R("IN-k1", "Kay", "E0143", "100", M), R("IN-k1", "Kay", "E0156", "20", M), R("IN-k1", "Kay", "E0143", "100", N), R("IN-k1", "Kay", "E0156", "20", N)];
  const b = build(rows, NUM), say = (x) => x.claims.map((c) => [c.claim_no, c.payer, c.dos, c.balance, c.cpt]);
  ok("4 rows, 2 insurances, 2 CPTs: 2 claims, nothing added twice", b.claims.length === 2 && ["Medicaid", "Molina"].every((p) => b.claims.some((c) => c.payer === p && c.claim_no === "IN-k1" && c.dos === "2027-01-02" && c.balance === 120 && c.cpt === "E0143, E0156")), say(b));
  ok("the page is told", b.summary.join.split === 1 && b.summary.join.sample.length === 2 && b.summary.join.sample.some((x) => x.payer === "Molina"), b.summary.join);
  { const j = build([...rows, R("IN-k9", "Lee", "E0143", "5"), ["", "", "", "245", "245", "", "", "", "", "", ""]], NUM).summary; ok("the counts told after the load add up", j.join.patients === 2 && j.join.joined_patients === 1 && j.claims === 3 && j.join.claims === 2 && j.join.rows === 4 && j.rowsRead - j.blank - j.footer === j.join.rows + (j.claims - j.join.claims), [j.join, j.claims, j.rowsRead]); }
  const three = build([...rows, R("IN-k1", "Kay", "E0143", "7", { ...M, payer: "Superior" }), R("IN-k1", "Kay", "E0143", "9", { ...M, dos: "01/03/2027" })], NUM);
  ok("a third insurance and another DOS are claims of their own", three.claims.length === 4, say(three));
  const own = build(rows.map((r, i) => [i < 2 ? "IN-k1" : "IN-k2", ...r.slice(1)]), NUM); ok("the same with a number for each insurance", own.claims.length === 2, say(own));
  const none = build(rows.map((r) => ["", ...r.slice(1)]), NUM); ok("the same with no number", none.claims.length === 2, say(none));
  const gap = build([rows[0], R("IN-k1", "Kay", "E0156", "20", { dos: "", payer: "" }), rows[2], R("IN-k1", "", "E0156", "20", { dos: "", payer: "" })], NUM);
  ok("a row that does not say its insurance goes with the one above it", gap.claims.length === 2 && gap.claims.every((c) => c.balance === 120), say(gap));
  const see = async () => (await live()).map((c) => [c.payer, c.dos, c.balance].join("|")).sort();
  let r = await up(b); ok("both are loaded, none skipped", r.inserted === 2 && r.skipped === 0 && (await live()).length === 2, r);
  const ids = (await live()).map((c) => c.id + c.payer).sort().join();
  r = await up(build([rows[3], rows[2], rows[1], rows[0]], NUM)); ok("loaded again in another order: the same two claims", r.inserted === 0 && r.updated === 2 && (await live()).map((c) => c.id + c.payer).sort().join() === ids, r);
  r = await up(build([R("IN-k1", "Kay", "E0143", "60", N)], NUM)); ok("a later file with only the second insurance changes only that claim", r.updated === 1 && (await see()).join() === "Medicaid|2027-01-02|120,Molina|2027-01-02|60", await see());
  r = await up(build([R("IN-k1", "Kay", "E0143", "8", { ...M, payer: "Superior" })], NUM)); ok("a later file with a third insurance adds a claim", r.inserted === 1 && (await live()).length === 3, r);
  const d = await TI("inventory.dedupe", { client_id: sun.id }); ok("Merge duplicates leaves them apart", d.duplicates === 0 && (await live()).length === 3, d);
  const kr = (await live()).find((c) => c.payer === "Molina");
  const src = fs.readFileSync(new URL("../../worker.js", import.meta.url), "utf8"), cut = (n) => src.slice(src.indexOf("function " + n + "("), src.indexOf("\n}", src.indexOf("function " + n + "(")) + 2);
  const find = new Function("normText", "altKeyOf", "fpKeyOf", "nameKey", "ledgerNameOff", "ledgerOtherNo", "ledgerClash", cut("ledgerFind") + "; return ledgerFind;")((x) => String(x || "").toLowerCase().replace(/[^a-z0-9]/g, ""), () => "", () => "", () => "", () => false, () => false, () => 0);
  const ix = { own: true, no: new Map([["ink1", await live()]]), alt: new Map(), acct: new Map(), fp: new Map(), nm: new Map() };
  ok("a ledger row finds its own insurance's claim; one that does not say it is told several match", find(ix, { claim_no: "IN-k1", payer: "MOLINA", dos: "2027-01-02" }).claim?.id === kr.id && find(ix, { claim_no: "IN-k1", payer: "", dos: "2027-01-02" }).many === 3);
  await A("desk.toAR", { client_id: sun.id, dept: "submission", today: TODAY, claims: [{ claim_no: "IN-k1", patient: "Testpatient Kay", dos: "2027-01-02", payer: "Molina", reason: "Need AR assistance", note: "please call the payer about it" }] });
  ok("sent back by a desk: the claim of that insurance", (await q("SELECT payer, last_note, state_reason FROM claims WHERE client_id = ? AND (last_note LIKE '%call the payer%' OR state_reason LIKE '%call the payer%')", sun.id)).map((c) => c.payer).join() === "Molina" && (await live()).length === 3, (await live()).map((c) => [c.payer, c.last_note, c.state_reason]));
  await wipe(sun.id);
  await up(build([R("IN-k5", "Kay", "E0143", "50", { ...M, payer: "Superior Health" })], NUM));
  r = await up(build([R("IN-k5", "Kay", "E0143", "50", N), R("IN-k5", "Kay", "E0143", "50", { ...M, payer: "Superior Health Plan" })], NUM));
  ok("one claim there, two insurances now: its own is refreshed, the other added", r.updated === 1 && r.inserted === 1 && (await see()).join() === "Molina|2027-01-02|50,Superior Health Plan|2027-01-02|50", await see());
  r = await up(build([R("IN-k6", "Kay", "E0143", "50", M)], NUM)); r = await up(build([R("IN-k6", "Kay", "E0143", "40", { ...M, payer: "TX Medicaid" })], NUM)); ok("the only claim of its number is refreshed as always", r.inserted === 0 && r.updated === 1, r);
  await wipe(sun.id); await up(b);
  const al = (await A("clients.list")).clients.find((c) => c.id === sun.id); app.setToken(TOK["Tina Lead"]); await app.autoAllocate({ ctx: { users: (await A("users.list")).users, clients: [al] }, client: al, loc: null });
  ok("both are assigned", (await live()).every((c) => c.state === "assigned"), await see());
}
S("5b. The joined claims are assigned (owner: \"converting it to a single row claim and then assigning\")");
{
  await wipe(sun.id);
  const rows = []; for (let i = 1; i <= 6; i++) for (const [c, a] of [["E0143", "100"], ["E0156", "20"], ["E0159", "5"]]) rows.push(R("IN-g" + i, "G" + i, c, a));
  const b = build(rows, NUM); await up(b);
  const cl = (await A("clients.list")).clients.find((c) => c.id === sun.id); app.setToken(TOK["Tina Lead"]); await app.autoAllocate({ ctx: { users: (await A("users.list")).users, clients: [cl] }, client: cl, loc: null });
  const l = await live(), given = l.filter((c) => c.assigned_to);
  ok("18 rows are 6 claims, each with one biller", l.length === 6 && given.length === 6 && given.every((c) => c.state === "assigned" && c.balance === 125 && c.cpt === "E0143, E0156, E0159"), l.map((c) => [c.claim_no, c.state, c.balance]));
}
S("6. The option is the client's own");
{
  const of = async (api, id) => (await api("clients.list")).clients.find((c) => c.id === id).inv_join;
  ok("off for a client nobody set", (await of(TI, sun.id)).on === false);
  const name = (await q1("SELECT name FROM clients WHERE id = ?", sun.id)).name;
  await sql("UPDATE clients SET name = 'Hagion_DME' WHERE id = ?", sun.id); const h = await of(A, sun.id);
  await sql("UPDATE clients SET name = 'Hagionics' WHERE id = ?", sun.id); const h2 = await of(A, sun.id); await sql("UPDATE clients SET name = ? WHERE id = ?", name, sun.id);
  ok("on for Hagion from the start, only for it", h.on === true && h.by === "number" && h.money === "auto" && h2.on === false, [h, h2]);
  await TI("inventory.joinCpt", { client_id: sun.id, on: true, by: "visit", money: "once" });
  ok("kept for the client", JSON.stringify(await of(A, sun.id)) === JSON.stringify({ on: true, by: "visit", money: "once" }));
  ok("in the audit trail", ((await q1("SELECT detail FROM audit_log WHERE action = 'inventory.joinCpt' ORDER BY at DESC LIMIT 1")) || {}).detail?.startsWith("on: same patient"));
  const no = async (f) => { try { await f(); return false; } catch (e) { return true; } };
  ok("a biller, and another client's team lead, cannot change it", await no(() => as(TOK[SUN_B[0]])("inventory.joinCpt", { client_id: sun.id, on: false })) && await no(() => LE("inventory.joinCpt", { client_id: sun.id, on: false })));
  ok("on or off must be said", await no(() => TI("inventory.joinCpt", { client_id: sun.id })));
  await TI("inventory.joinCpt", { client_id: sun.id, on: false }); ok("off again", (await of(TI, sun.id)).on === false);
}
done();
