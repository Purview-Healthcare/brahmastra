/* Suite 162 (owner, 16 Dec 2026, server 2.172.0 / page 2.185.0): Inventory & allocation is one page in plain words. No cards
   on top: "No need to map your inventory", 1 Upload your claims (Fresh box, Worked box, or Upload everything: two sheets or one
   mixed sheet), 2 Allocate (ready today, waiting for follow-up, next back), and an amber box for the patient details report.
   Checks: a two-sheet file is read as one (both sheets, the columns of both), a file with one inventory sheet is read as before;
   a worked claim waits until its Date worked + 15 days and claims.stats says how many wait and when the next come back. */
import fs from "fs"; import vm from "vm";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 600))); };
const rig = await makeRig({});
const { app, as, sha } = rig;
const src = fs.readFileSync(REPO + "/app/app.jsx", "utf8"), css = fs.readFileSync(REPO + "/index.html", "utf8");
const V = (n) => vm.runInContext(n, app);

S("The page, top to bottom");
const iv = src.slice(src.indexOf("function InventoryView("), src.indexOf("/* The three upload boxes."));
ok("no cards on top any more (INV_TABS gone)", !/INV_TABS/.test(src) && !/tabcard inv-card/.test(src));
ok("the banner says there is no need to map the inventory", iv.includes("<b>No need to map your inventory anymore.</b>"));
ok("1 Upload your claims, 2 Allocate, then the amber patient details box, in that order", iv.indexOf('title="Upload your claims"') < iv.indexOf('title="Allocate"') && iv.indexOf('title="Allocate"') < iv.indexOf('title="Patient details missing in the file?"') && /\.inv-extra\{[^}]*border-left:5px solid var\(--amber\)/.test(css));
ok("past uploads and Undo stay one click away", iv.includes('"Past uploads / undo a file"') && iv.includes("<BatchesTable"));
const B = V("UP_BOXES");
ok("three boxes: fresh, worked, everything", B.map((x) => x.k).join() === "fresh,worked,all" && B[0].t === "Upload fresh inventory here" && B[1].t === "Upload worked claims here" && B[2].t === "Upload everything here");
ok("Upload everything explains its two shapes", B[2].opts.map((o) => o[0]).join() === "Two sheets,One sheet, mixed");
ok("the worked box says the follow-up comes from the DOW", src.includes("<b>Follow-up = DOW + 15 days</b>"));
ok("no emojis on the page", !/[\u{1F300}-\u{1FAFF}]/u.test(iv));

S("Two sheets in one file");
const sheet = (rows) => ({ rows });
const fresh = sheet([["Claim #", "Patient Name", "DOS", "Payer", "Balance"], ["F1", "Doe, Jane", "11/02/2026", "Aetna", 120], ["F2", "Roe, Sam", "11/05/2026", "Cigna", 80]]);
const worked = sheet([["Claim #", "Patient Name", "DOS", "Payer", "Balance", "Date Worked", "Comments"], ["W1", "Poe, Ann", "10/01/2026", "VSP", 60, "12/10/2026", "called payer"]]);
const notes = sheet([["Read me"], ["This file has two sheets"]]);
const inv = V("inventorySheets"), merge = V("tableFromSheets");
ok("the inventory sheets are found, a notes sheet is left out", inv([notes, fresh, worked]).length === 2);
const t = merge([fresh, notes, worked]);
ok("both sheets become one table with the columns of both", t.rows.length === 3 && t.headers.includes("Date Worked") && t.headers.includes("Balance") && t.rows[2]["Claim #"] === "W1" && t.rows[0]["Date Worked"] === "");
const built = V("buildClaims")({ rows: t.rows, mapping: V("autoMap")(t.headers), kind: "mixed", today: "2026-12-16", saagMap: [] });
const byNo = Object.fromEntries(built.claims.map((c) => [c.claim_no, c]));
ok("the fresh sheet's claims are fresh, the worked sheet's claim is worked", built.claims.length === 3 && !byNo.F1.worked_before && byNo.W1.worked_before === 1 && byNo.W1.last_worked_on === "2026-12-10", built.claims.map((c) => [c.claim_no, c.worked_before, c.last_worked_on]));
ok("Upload everything reads every inventory sheet; the other boxes the best sheet, as before", src.includes('boxRef.current === "all" && inventorySheets(sheets).length > 1 ? ALL_SHEETS : bestInventorySheet(sheets)'));

S("Worked claims wait for DOW + 15 days; Allocate says how many and when");
const A = as((await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
await rig.app.seedDemo(() => {});
const cl = (await A("clients.list")).clients.find((c) => /Sunrise/.test(c.name));
const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const addD = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const dow = addD(today, -5), old = addD(today, -40);
const us = (d) => d.slice(5, 7) + "/" + d.slice(8, 10) + "/" + d.slice(0, 4);
const fileRows = [
  { "Claim #": "S162-1", "Patient Name": "Wait, One", "DOS": us(addD(today, -60)), "Payer": "Aetna", "Balance": 50, "Date Worked": us(dow), "Comments": "called payer" },
  { "Claim #": "S162-2", "Patient Name": "Wait, Two", "DOS": us(addD(today, -60)), "Payer": "Aetna", "Balance": 70, "Date Worked": us(dow), "Comments": "in process" },
  { "Claim #": "S162-3", "Patient Name": "Due, Now", "DOS": us(addD(today, -90)), "Payer": "Cigna", "Balance": 90, "Date Worked": us(old), "Comments": "resubmitted" },
  { "Claim #": "S162-4", "Patient Name": "Fresh, New", "DOS": us(addD(today, -20)), "Payer": "VSP", "Balance": 30, "Date Worked": "", "Comments": "" },
];
const before = (await A("claims.stats", { client_id: cl.id })).waiting;
const tb = V("tableFromObjects")(fileRows), mp = V("autoMap")(tb.headers), bc = V("buildClaims")({ rows: tb.rows, mapping: mp, kind: "mixed", today, saagMap: [] });
await A("clients.list", {});
await app.uploadClaims({ client_id: cl.id, location_id: null, kind: "mixed", file_name: "s162.xlsx", claims: bc.claims, summary: { ...bc.summary, mapping: mp }, rows_read: tb.rows.length });
const rowsNow = (await A("claims.list", { client_id: cl.id, q: "S162", page_size: 10 })).rows;
const c1 = rowsNow.find((r) => r.claim_no === "S162-1"), c3 = rowsNow.find((r) => r.claim_no === "S162-3");
ok("a claim worked 5 days ago waits until DOW + 15 days", c1 && c1.state === "completed" && c1.follow_up_on === addD(dow, 15), c1 && [c1.state, c1.follow_up_on]);
ok("a claim worked 40 days ago is due now (in the pool)", c3 && c3.state === "open", c3 && c3.state);
const w = (await A("claims.stats", { client_id: cl.id })).waiting;
ok("claims.stats counts the waiting claims and the next day some come back", w && w.n === before.n + 2 && (w.next <= addD(dow, 15)) && w.next_n >= 1, { before, w });
const pageA = src.slice(src.indexOf("function AllocateView("), src.indexOf("function AllocateView(") + 12000);
ok("Allocate shows Ready today, Waiting for follow-up and Next back", pageA.includes("<span>Ready today</span>") && pageA.includes("<span>Waiting for follow-up</span>") && pageA.includes("<span>Next back</span>"));

const fails = results.filter((x) => !x.pass);
console.log(`\n${results.length - fails.length} of ${results.length} passed.`);
if (fails.length) { console.log("FAILED: " + fails.map((f) => f.name).join("; ")); process.exit(1); }
process.exit(0);
