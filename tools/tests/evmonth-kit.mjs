/* Shared by suite197 and shot-evappts: a small fake OneDrive with real Excel cells (values written with null stay as they are, as in
   Microsoft Graph), and a made-up raw PMS "Appointment Status Report" in the PMS's own layout. Made-up people only. */
import { createRequire } from "module";
const XLSX = createRequire(import.meta.url)("xlsx");
const J = (o, status = 200) => ({ status, body: JSON.stringify(o) });
export function fakeOneDrive() {
  const OD = { items: new Map(), grids: new Map(), writes: [], fail: null, n: 0 };
  const item = (name, parent, extra) => { const id = "i" + (++OD.n), it = { id, name, parent, webUrl: "https://od.example/" + id, parentReference: { driveId: "d1", id: parent }, ...extra }; OD.items.set(id, it); return it; };
  const root = item("root", null, { folder: {} });
  const kids = (p) => [...OD.items.values()].filter((x) => x.parent === p), kid = (p, n) => kids(p).find((k) => k.name.toLowerCase() === String(n).toLowerCase());
  const colNo = (s) => [...s].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1, colNm = (i) => XLSX.utils.encode_col(i);
  OD.path = (...segs) => { let at = root; for (const s of segs) { at = at && kid(at.id, s); } return at || null; };
  OD.addFile = (parent, name, aoa) => { const it = item(name, parent, { file: {} }); OD.grids.set(it.id, { "EV Log": aoa.map((r) => [...r]) }); return it; };
  OD.addFolder = (parent, name) => item(name, parent, { folder: {} });
  OD.sheet = (id) => OD.grids.get(id)["EV Log"];
  OD.call = (url, method = "GET", body = null) => {
    const u = new URL(url), m = method.toUpperCase(), p = decodeURIComponent(u.pathname.replace(/^\/v1\.0/, "")); let r;
    if (OD.fail && OD.fail(m, p)) return J({ error: { code: "locked" } }, 423);
    const js = () => JSON.parse(body);
    if (/^\/users\/[^/]+\/drive\/root\/children$/.test(p) && m === "POST") { const b = js(); return kid(root.id, b.name) ? J({}, 409) : J(item(b.name, root.id, { folder: {} }), 201); }
    if ((r = p.match(/^\/users\/[^/]+\/drive\/root:\/(.+)$/))) { const k = kid(root.id, r[1]); return k ? J(k) : J({}, 404); }
    if ((r = p.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+?):\/content$/)) && m === "PUT") {
      if (kid(r[1], r[2])) return J({}, 409);
      const it = item(r[2], r[1], { file: {} }), wb = XLSX.read(body, { type: "array" });
      const g = {}; wb.SheetNames.forEach((n) => { g[n] = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: "" }); });
      OD.grids.set(it.id, g); return J(it, 201);
    }
    if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets$/))) return J({ value: Object.keys(OD.grids.get(r[1]) || {}).map((n) => ({ id: n, name: n, visibility: n === "Lists" ? "Hidden" : "Visible" })) });
    if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/usedRange/))) { const g = OD.grids.get(r[1])[r[2]]; const w = Math.max(...g.map((x) => x.length), 1);
      return J({ address: `'${r[2]}'!A1:${colNm(w - 1)}${g.length}`, values: g.map((x) => Array.from({ length: w }, (_, i) => (x[i] == null ? "" : x[i]))) }); }
    if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/workbook\/worksheets\/([^/]+)\/range\(address='([A-Z]+)(\d+):([A-Z]+)(\d+)'\)$/)) && m === "PATCH") {
      const g = OD.grids.get(r[1])[r[2]], c0 = colNo(r[3]), r0 = +r[4] - 1, b = js();
      if (b.values.length !== +r[6] - +r[4] + 1 || b.values.some((v) => v.length !== colNo(r[5]) - c0 + 1)) return J({ error: "shape" }, 400);
      OD.writes.push({ at: r[3] + r[4] + ":" + r[5] + r[6], values: b.values });
      b.values.forEach((v, i) => { while (g.length <= r0 + i) g.push([]); v.forEach((x, k) => { if (x !== null) { const row = g[r0 + i]; while (row.length < c0 + k) row.push(""); row[c0 + k] = x; } }); });
      return J({});
    }
    if ((r = p.match(/^\/drives\/d1\/items\/([^/:]+):\/(.+?):?$/))) { const k = kid(r[1], r[2]); return k ? J(k) : J({ error: { code: "itemNotFound" } }, 404); }
    if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/children$/))) { if (m === "POST") { const b = js(); return kid(r[1], b.name) ? J({}, 409) : J(item(b.name, r[1], { folder: {} }), 201); } return J({ value: kids(r[1]) }); }
    if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)\/createLink$/))) return J({ link: { webUrl: "https://od.example/share/" + r[1] } });
    if ((r = p.match(/^\/drives\/d1\/items\/([^/]+)$/))) return OD.items.has(r[1]) ? J(OD.items.get(r[1])) : J({}, 404);
    return J({ error: "not faked: " + m + " " + p }, 404);
  };
  return OD;
}
const serial = (iso) => Date.parse(iso + "T00:00:00Z") / 86400000 + 25569;
/* list: [iso day, "10:15" , "LAST, FIRST", "8/10/1984", service, status, insurance, note] */
export function rawReport(list, { from = "1/1/2027", to = "1/31/2027" } = {}) {
  const ws = {}; let r = 7, max = 0; const put = (col, row, v) => { ws[col + row] = typeof v === "number" ? { t: "n", v } : { t: "s", v }; max = Math.max(max, row); };
  put("N", 2, "Appointment Status Report"); put("B", 3, "Run Date:"); put("E", 3, serial("2026-12-22")); put("F", 3, 0.6104); put("O", 3, from); put("S", 3, " -"); put("T", 3, to);
  const heads = (row) => Object.entries({ B: "Date/Time", E: "Doctor", H: "Patient", K: "Birth Date", M: "Phone", Q: "Service Type", Z: "Status", AC: "Insurance", AG: "Vision Elig", AK: "Med Elig" }).forEach(([c, v]) => put(c, row, v));
  heads(5); put("B", 7, "Office: "); put("C", 7, "0000001 - SAMPLE OPTOMETRY PC");
  list.forEach(([day, time, name, dob, service, status, ins, note], i) => {
    if (i === 3) heads(++r);   // the next printed page
    put("B", ++r, serial(day)); r++;
    put("E", r, "Sample, Doctor"); put("H", r, name); if (dob) put("K", r, dob); if (dob) put("M", r, "914-555-01" + String(i).padStart(2, "0")); put("R", r, service); put("Y", r, status); if (ins) put("AD", r, ins); if (ins) put("AK", r, "No");
    const [h, m] = time.split(":").map(Number); put("B", r += 2, (h * 60 + m) / 1440);
    if (note) { put("E", r += 3, "Note:"); put("F", r, note); }
    r += 2;
  });
  ws["!ref"] = "B2:AN" + max;
  return XLSX.write({ SheetNames: ["Sheet1"], Sheets: { Sheet1: ws } }, { type: "array", bookType: "xlsx" });
}
