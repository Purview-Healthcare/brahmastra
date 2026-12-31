/* Suite 286 (owner, 31 Dec 2026; page 2.351.0): the Master Conso's 2,523 rows were left out. Its titles Service Date, Allocation Date and DOW are in
   cells with a date format, and the Excel reader gave "Invalid Date" for them. Made-up claims only. */
import XLSX from "xlsx"; import { S, ok, done, setup } from "./qa_common.mjs";
const { app } = await setup();
const D = "m/d/yy", dated = (v) => (typeof v === "number" ? { t: "n", v, z: D } : { t: "s", v, z: D });
/* an Excel file: the columns named in dates have a date format in every cell, the title too */
const book = (rows, dates) => { const ws = XLSX.utils.aoa_to_sheet(rows); rows[0].forEach((h, c) => { if (dates.includes(h)) rows.forEach((r, i) => { ws[XLSX.utils.encode_cell({ r: i, c })] = dated(r[c]); }); });
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Sheet1"); const b = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

S("1. Titles and typed dates in cells with a date format");
const HEAD = ["UID", "Claim No", "Service Date", "Patient Name", "Insurance", "InsReceivable", "Location", "Type", "Allocation Date", "DOW", "Worked by", "Inventory Status", "Comment"];
const rows = [HEAD, ["990001-EYEMED-NAEC", 990001, "12/19/2026", "Testpatient One", "EYEMED", 120, "NAEC", "Vision", 46384, 46384, "Uma", "Submitted", "sent"], ["990002-VSP-NAEC", 990002, 46360, "Testpatient Two", "VSP", 80, "NAEC", "Vision", 46340, 46340, "Uma", "Need AR assistance", "asked"]];
const sheets = app.readWorkbook(book(rows, ["Service Date", "Allocation Date", "DOW"]), "conso.xlsx");
ok("the titles stay as they are", JSON.stringify(sheets[0].rows[0]) === JSON.stringify(HEAD), sheets[0].rows[0]);
ok("a date typed as text stays; a real date stays Excel's number", sheets[0].rows[1][2] === "12/19/2026" && sheets[0].rows[2][2] === 46360, sheets[0].rows.map((r) => r[2]));

S("2. The Master Conso");
const got = app.subMasterRead(sheets, { name: "NAEC" });
ok("every row has its DOW and DOS", got.lines.length === 2 && got.lines.every((l) => l.day && l.dos && l.claim_no && l.patient), got.lines);
ok("Jan-Nov and Dec by DOW", got.lines[0].day === "2026-11-14" && got.lines[1].day === "2026-12-28" && got.lines[1].dos === "2026-12-19", got.lines.map((l) => [l.day, l.dos]));
ok("the claim keeps its last DOW", got.claims.every((c) => c.day), got.claims);

S("3. An inventory file");
const inv = app.tableFromSheet(app.readWorkbook(book([["ClaimNo", "PatientName", "DOS", "CarrierName", "Balance"], [990003, "Testpatient Three", 46360, "VSP", 50], [990004, "Testpatient Four", "12/01/2026", "VSP", 60]], ["DOS"]), "inv.xlsx")[0].rows), map = app.autoMap(inv.headers);
const b = app.buildClaims({ rows: inv.rows, mapping: map, kind: "mixed", today: "2026-12-31" });
ok("the DOS column is found and read", inv.headers.includes("DOS") && b.claims.length === 2 && b.claims.map((c) => c.dos).sort().join() === "2026-12-01,2026-12-04", [inv.headers, b.claims.map((c) => c.dos)]);
done();
