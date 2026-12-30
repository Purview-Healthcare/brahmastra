/* Suite 271 (page 2.339.0; owner, 30 Dec 2026): more filters on Needs attention, and headings that sort A to Z. The filter logic is run as it is in app.jsx. */
import fs from "fs"; import path from "path";
import { REPO } from "./rig.mjs";
const results = [];
const ok = (name, cond, info) => { results.push({ name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info))); };
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found: " + a); return src.slice(i, j); };
const { attnKeep, attnChoices } = new Function("fmtInt", cut("const SORT_WORDS", "function useTableSort") + cut("const ATTN_PAYER", "const ATTN_RANGE") + "return { attnKeep, attnChoices };")(String);
const P = [{ k: "payer", get: (r) => r.payer }, { k: "biller", get: (r) => r.biller || "Not on a desk" }];
const rows = [{ claim_no: "T-10", patient: "Test One", payer: "Payer B", biller: "Demo A", balance: 100, dos: "2026-11-02" }, { claim_no: "T-9", patient: "Test Two", payer: "payer a", biller: "", balance: 0, dos: "2026-12-05", note: "EOB missing" },
  { claim_no: "T-2", patient: "Test Three", payer: "Payer B", biller: "", balance: null, dos: "" }];
const n = (f) => rows.filter((r) => attnKeep(r, f, P)).map((r) => r.claim_no).join();
ok("no filter: every row", n({}) === "T-10,T-9,T-2");
ok("search: claim #, patient, note, small letters too", n({ q: "t-9" }) === "T-9" && n({ q: "test three" }) === "T-2" && n({ q: " eob " }) === "T-9");
ok("payer and biller together, and the claims with no biller", n({ payer: "Payer B" }) === "T-10,T-2" && n({ payer: "Payer B", biller: "Not on a desk" }) === "T-2");
ok("DOS, both ends in; a claim with no DOS is not in any dates", n({ dos_a: "2026-11-02", dos_b: "2026-12-05" }) === "T-10,T-9" && n({ dos_a: "2026-11-03" }) === "T-9");
ok("balance: 0 counts as 0, no balance is not in any range", n({ bal_a: "0" }) === "T-10,T-9" && n({ bal_b: "50" }) === "T-9");
const c = attnChoices(rows, { biller: "Not on a desk", payer: "" }, P[0], P);
ok("choices A to Z, with the rows left by the other filters", c.map((x) => x.label + x.sub).join() === "payer a1,Payer B1", c);
ok("the picked choice stays in the list with 0 left", attnChoices(rows, { payer: "payer a", q: "T-10" }, P[0], P).some((x) => x.id === "payer a" && x.sub === "0"));
const lists = { FromDesksView: "BACK_PICKS", ClientRequestsView: "ASK_PICKS", EscalationsView: "FLAG_PICKS", TflNamedView: "NAMED_PICKS", RepeatDenialsView: "REPEAT_PICKS", LedgerReviewsView: "LEDGER_BACK_PICKS" };
for (const [fn, picks] of Object.entries(lists)) { const t = cut("function " + fn + "(", "\nfunction "); ok(fn + ": filters, and rows sorted by the headings", t.includes("useAttnFilter(") && t.includes(picks) && /flt\.keep\(/.test(t) && /sort\.sortRows\(|ts\.sortRows\(/.test(t)); }
const bad = results.filter((r) => !r.pass); console.log(`\n==== ${results.length - bad.length} passed, ${bad.length} failed`); process.exit(bad.length ? 1 : 0);
