/* Suite 232 (page 2.294.0; owner, 29 Dec 2026): the Received date filter on Needs attention. The date logic is run as it is in app.jsx. */
import fs from "fs"; import path from "path";
import { REPO } from "./rig.mjs";
const results = [];
const ok = (name, cond, info) => { results.push({ name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info))); };
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8");
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found: " + a); return src.slice(i, j); };
// today is Tue 29 Dec 2026 in India
const make = new Function("todayISO", "addDaysISO", "istISOOf", cut("const RANGE_PRESETS", "/* DOW (date of work) filter") + cut("function recvSpan", "function RecvFilter") + "return recvOn;");
const recvOn = make(() => "2026-12-29", (iso, n) => new Date(Date.parse(iso + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10), (ms) => new Date(Number(ms) + 330 * 60000).toISOString().slice(0, 10));
const at = (s) => Date.parse(s + "+05:30"), R = (k, a = "", b = "") => ({ k, a, b });
ok("no pick: everything, also a claim with no date", recvOn(at("2026-12-01T10:00"), R("")) && recvOn(null, R("")));
ok("a claim with no date is not in any dates", !recvOn(null, R("today")));
ok("the day is India's, from midnight to midnight", recvOn(at("2026-12-29T00:01"), R("today")) && !recvOn(at("2026-12-28T23:59"), R("today")) && recvOn(at("2026-12-28T23:59"), R("yday")));
ok("this week from Monday, last week before it", recvOn(at("2026-12-28T09:00"), R("week")) && !recvOn(at("2026-12-27T09:00"), R("week")) && recvOn(at("2026-12-27T09:00"), R("lastweek")) && !recvOn(at("2026-12-20T09:00"), R("lastweek")));
ok("custom dates, both ends in", recvOn(at("2026-12-22T11:09"), R("custom", "2026-12-22", "2026-12-23")) && recvOn(at("2026-12-23T23:30"), R("custom", "2026-12-22", "2026-12-23")) && !recvOn(at("2026-12-24T00:10"), R("custom", "2026-12-22", "2026-12-23")));
ok("typed the wrong way round works too", recvOn(at("2026-12-22T11:09"), R("custom", "2026-12-23", "2026-12-22")));
ok("one box empty is open on that side; both empty is any date", recvOn(at("2026-11-02T11:00"), R("custom", "", "2026-12-22")) && !recvOn(at("2026-12-23T11:00"), R("custom", "", "2026-12-22")) && recvOn(at("2026-12-23T11:00"), R("custom", "2026-12-23", "")) && recvOn(null, R("custom")));
ok("on all three lists, by the date each row shows", ["recvOn(r.done_at, recv)", "recvOn(r.asked_at, recv)", "recvOn(r.escalated_at, recv)"].every((x) => src.includes(x)) && src.split("<RecvFilter recv={recv} setRecv={setRecv} />").length === 4);
const bad = results.filter((r) => !r.pass); console.log(`\n==== ${results.length - bad.length} passed, ${bad.length} failed`); process.exit(bad.length ? 1 : 0);
