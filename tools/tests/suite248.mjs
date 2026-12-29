/* Suite 248 (owner, 29 Dec 2026: "just not the amount, I want all the data"; server 2.267.0 / page 2.312.0): every column of an uploaded file is
   kept as it is, for every client. Made-up people and claims only. */
import { createRequire } from "module";
import { S, ok, done, setup, SUN_B } from "./qa_common.mjs";
const XLSX = createRequire(import.meta.url)("xlsx");
const T = await setup();
const { app, q, q1, sql, A, TI, sun, wipe, setTeam, TOK } = T;
const TODAY = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const HEAD = ["Claim ID", "Patient Name", "DOS", "Payer", "Balance", "CPT", "Status"];
const build = (t) => { const mapping = app.autoMap(t.headers); return { t, mapping, ...app.buildClaims({ rows: t.rows, mapping, kind: "mixed", today: TODAY }) }; };
const fromCsv = (rows) => { const b = new TextEncoder().encode(rows.map((r) => r.join(",")).join("\r\n")); return build(app.tableFromSheet(app.readWorkbook(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), "f.csv")[0].rows)); };
const fromXlsx = (ws) => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Data"); return app.readWorkbook(XLSX.write(wb, { type: "array", bookType: "xlsx" }), "f.xlsx"); };
const up = async (b) => { app.setToken(TOK["Tina Lead"]); await app.uploadClaims({ client_id: sun.id, location_id: null, kind: "mixed", file_name: "all.csv", claims: b.claims, summary: b.summary, rows_read: b.t.rows.length }); };
const claim = (no) => q1("SELECT * FROM claims WHERE client_id = ? AND claim_no = ?", sun.id, no), rawOf = async (no) => JSON.parse((await claim(no)).raw_json);
const row = (no, o = {}) => [no, "Testpatient " + no, "11/03/2026", "VSP", o.bal ?? "50", o.cpt ?? "92014", "Submitted"];
await sql("DELETE FROM batches"); await wipe(sun.id); await setTeam(sun, SUN_B);

S("1. Many columns, long text");
{
  const more = Array.from({ length: 90 }, (_, i) => "Extra " + (i + 1)), long = "Long comment ".repeat(150).trim();
  await up(fromCsv([[...HEAD, ...more], [...row("A800001"), ...more.map((_, i) => (i === 80 ? long : "v" + (i + 1)))]]));
  const raw = await rawOf("A800001");
  ok("all 97 columns are kept", Object.keys(raw).length === 97 && raw["Extra 90"] === "v90", Object.keys(raw).length);
  ok("a long comment is not cut", raw["Extra 81"] === long, (raw["Extra 81"] || "").length);
}
S("2. A row bigger than the store keeps every column");
{
  const big = Array.from({ length: 60 }, (_, i) => "Big " + (i + 1));
  await up(fromCsv([[...HEAD, ...big], [...row("A800002"), ...big.map(() => "x".repeat(7000))]]));
  const raw = await rawOf("A800002"); ok("every column is there, only the longest text is shortened", Object.keys(raw).length === 67 && raw["Claim ID"] === "A800002" && raw["Big 60"].length > 1000, Object.keys(raw).length);
}
S("3. Several rows of one claim");
{
  await up(fromCsv([[...HEAD, "Modifier", "Remark"], [...row("A800003", { bal: "30" }), "25", "first"], [...row("A800003", { bal: "20", cpt: "92015" }), "59", "second"]]));
  const c = await claim("A800003"), l = JSON.parse(c.lines_json);
  ok("the first row is the claim's, the second keeps what differs", c.balance === 50 && (await rawOf("A800003")).Remark === "first" && l.length === 2 && !l[0].other && l[1].other.Modifier === "59" && l[1].other.Remark === "second" && Object.keys(l[1].other).length === 2, l);
}
S("4. Excel dates in columns Brahmastra has no field for");
{
  const ws = XLSX.utils.aoa_to_sheet([["Report"], [], [...HEAD, "Sent on", "Printed", "Visits"], [...row("A800004"), 46345, 46345.5, 46345]]);
  ws.H4.z = "mm/dd/yyyy"; ws.I4.z = "mm/dd/yyyy hh:mm";
  const sheets = fromXlsx(ws), b = build(app.tableFromSheet(sheets[0].rows)); await up(b); const raw = await rawOf("A800004");
  ok("a date is the date, with its time; a number stays a number", raw["Sent on"] === "11/19/2026" && raw.Printed === "11/19/2026 12:00" && raw.Visits === "46345", raw);
}
S("5. Loaded again: what was added by hand stays");
{
  const c = await claim("A800001"), raw = JSON.parse(c.raw_json); await sql("UPDATE claims SET raw_json = ? WHERE id = ?", JSON.stringify({ ...raw, "Details · Guarantor": "Test Guarantor" }), c.id);
  const c4 = await claim("A800004"); await sql("UPDATE claims SET raw_json = ? WHERE id = ?", JSON.stringify({ Source: "Fax entry ledger", Ledger: "Jan 2027", "Auth#": "AU9", Payer: "Old" }), c4.id);
  await up(fromCsv([[...HEAD, "New column"], [...row("A800001"), "n1"], [...row("A800004"), "n4"]]));
  const r1 = await rawOf("A800001"), r4 = await rawOf("A800004");
  ok("the patient detail stays, the file's columns are the new file's", r1["Details · Guarantor"] === "Test Guarantor" && r1["New column"] === "n1" && !("Extra 1" in r1), Object.keys(r1));
  ok("data entry's columns stay, the file's own win", r4["Auth#"] === "AU9" && r4.Source === "Fax entry ledger" && r4.Payer === "VSP" && r4["New column"] === "n4", r4);
}
S("6. Every client, every upload");
{
  const more = Array.from({ length: 70 }, (_, i) => "Client col " + (i + 1)), cls = (await A("clients.list")).clients.filter((c) => c.active !== 0 && c.active !== false), full = Object.fromEntries(more.map((h, i) => [h, "w" + i]));
  const bad = [], said = [];
  for (const [i, c] of cls.entries()) {
    const no = "A81000" + i, b = fromCsv([[...HEAD, ...more], [...row(no), ...more.map((_, j) => "w" + j)]]);
    const up1 = await A("inventory.upload", { client_id: c.id, location_id: null, kind: "mixed", file_name: "c.csv", rows_read: 1, claims: b.claims, summary: b.summary, final: true }).then(() => "", (e) => e.message);
    const r = await q1("SELECT raw_json, balance FROM claims WHERE client_id = ? AND claim_no = ?", c.id, no), raw = JSON.parse((r || {}).raw_json || "{}");
    said.push(c.name + ": " + Object.keys(raw).length); if (up1 || Object.keys(raw).length !== 77 || raw["Client col 70"] !== "w69" || r.balance !== 50) bad.push([c.name, up1, Object.keys(raw).length]);
    // claims for the team lead by a review file
    const rv = await A("claims.reviewFile", { client_id: c.id, apply: true, reason: "Made-up review, a few words", rows: [{ row: 2, do: "add", claim_no: "A82000" + i, patient: "Testpatient Review" + i, dos: "2026-11-04", payer: "VSP", balance: "20", raw: full }] }).then(() => "", (e) => e.message);
    const x = await q1("SELECT raw_json FROM claims WHERE client_id = ? AND claim_no = ?", c.id, "A82000" + i), xr = JSON.parse((x || {}).raw_json || "{}"); if (rv || xr["Client col 70"] !== "w69") bad.push([c.name, "review", rv, Object.keys(xr).length]);
  }
  ok(`${cls.length} clients: all 77 columns kept in each`, cls.length >= 2 && !bad.length, [bad, said]);
}
S("7. An EV sheet picked by hand");
{
  const ws = XLSX.utils.aoa_to_sheet([["DATE", "Full Name", "Verifier's EMP ID", "DOW", "Status", "Birth Date", "NOTES"], [46345, "Testpatient EV", "EV1", 46345, "Eligible", 17566, "Plan ended"]]); for (const c of ["A2", "D2", "F2"]) ws[c].z = "mm/dd/yyyy";
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "S"); const r = app.devRead ? app.devRead(XLSX.write(wb, { type: "array", bookType: "xlsx" }), "ev.xlsx", "prod") : null;
  if (r) ok("the other columns go up too, the birth date as a date", r.rows[0].extra.cols["Birth Date"] === "02/03/1948" && r.rows[0].extra.cols.NOTES === "Plan ended", r.rows[0]); else console.log("  (devRead is not open to the tests)");
}
done();
