/* Runs every API check (suite1..13: roles, hand-offs, spans, RACI, feedback...) and the sweep that calls every
   server operation with good and bad input looking for crashes. Exits non-zero if anything fails. */
import { spawnSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const here = path.dirname(fileURLToPath(import.meta.url));
const runs = ["suite1.mjs", "suite2.mjs", "suite3.mjs", "suite4.mjs", "suite5.mjs", "suite6.mjs", "suite7.mjs", "suite8.mjs", "suite9.mjs", "suite10.mjs", "suite11.mjs", "suite12.mjs", "suite13.mjs", "suite14.mjs", "suite15.mjs", "suite16.mjs", "suite17.mjs", "suite18.mjs", "suite19.mjs", "suite20.mjs", "suite21.mjs", "suite22.mjs", "suite23.mjs", "suite24.mjs", "suite25.mjs", "suite26.mjs", "suite27.mjs", "suite28.mjs", "suite29.mjs", "suite30.mjs", "suite31.mjs", "suite32.mjs", "suite33.mjs", "suite34.mjs", "suite35.mjs", "suite36.mjs", "suite37.mjs", "suite38.mjs", "suite39.mjs", "suite40.mjs", "suite41.mjs", "suite192.mjs", "suite193.mjs", "suite194.mjs", "suite195.mjs", "suite196.mjs", "suite197.mjs", "suite198.mjs", "suite199.mjs", "suite200.mjs", "suite201.mjs", "suite202.mjs", "suite203.mjs", "suite204.mjs", "suite205.mjs", "suite206.mjs", "suite207.mjs", "suite41n.mjs", "suite42.mjs", "suite43.mjs", "suite44.mjs", "suite45.mjs", "suite46.mjs", "suite47.mjs", "suite48.mjs", "suite49.mjs", "suite50.mjs", "suite51.mjs", "suite52.mjs", "suite53.mjs", "suite54.mjs", "suite55.mjs", "suite56.mjs", "suite57.mjs", "suite58.mjs", "suite59.mjs", "suite60.mjs", "suite61.mjs", "suite62.mjs", "suite63.mjs", "suite64.mjs", "suite65.mjs", "suite66.mjs", "suite67.mjs", "suite68.mjs", "suite70.mjs", "suite71.mjs", "suite72.mjs", "suite73.mjs", "suite74.mjs", "suite75.mjs", "suite76.mjs", "suite77.mjs", "suite78.mjs", "suite79.mjs", "suite80.mjs", "suite81.mjs", "suite82.mjs", "suite83.mjs", "suite84.mjs", "suite85.mjs", "suite86.mjs", "suite87.mjs", "suite88.mjs", "suite89.mjs", "suite90.mjs", "suite91.mjs", "suite92.mjs", "suite93.mjs", "suite94.mjs", "suite99.mjs", "suite98.mjs", "suite97.mjs", "suite96.mjs", "suite95.mjs", "suite100.mjs", "suite101.mjs", "suite102.mjs", "suite103.mjs", "suite104.mjs", "suite105.mjs", "suite106.mjs", "suite107.mjs", "suite108.mjs", "suite109.mjs", "suite110.mjs", "suite111.mjs", "suite112.mjs", "suite113.mjs", "suite114.mjs", "suite115.mjs", "suite116.mjs", "suite117.mjs", "suite118.mjs", "suite119.mjs", "suite120.mjs", "suite150.mjs", "suite151.mjs", "suite152.mjs", "suite153.mjs", "suite154.mjs", "suite155.mjs", "suite156.mjs", "suite157.mjs", "suite158.mjs", "suite159.mjs", "suite160.mjs", "suite161.mjs", "suite162.mjs", "suite163.mjs", "suite164.mjs", "suite165.mjs", "suite166.mjs", "suite167.mjs", "suite168.mjs", "suite169.mjs", "suite170.mjs", "suite171.mjs", "suite172.mjs", "suite173.mjs", "suite174.mjs", "suite175.mjs", "suite176.mjs", "suite177.mjs", "suite180.mjs", "suite190.mjs", "suite191.mjs", "qa_alloc_1.mjs", "qa_alloc_2.mjs", "qa_alloc_3.mjs", "qa_upload_1.mjs", "qa_upload_2.mjs", "qa_upload_3.mjs", "qa_people_1.mjs", "qa_people_2.mjs", "qa_people_3.mjs", "qa_people_4.mjs", "qa_people_5.mjs", "qa_people_6.mjs", "qa_people_7.mjs", "qa_people_8.mjs", "qa_work_1.mjs", "qa_desk_1.mjs", "qa_desk_2.mjs", "qa_desk_3.mjs", "qa_attention_1.mjs", "qa_attention_2.mjs", "qa_esc_1.mjs", "qa_live_1.mjs", "qa_numbers_1.mjs", "qa_numbers_2.mjs", "qa_numbers_3.mjs", "qa_closed_1.mjs", "qa_closed_2.mjs", "qa_open_1.mjs", "qa_sibling_1.mjs", "qa_bell_1.mjs", "qa_fuzz_1.mjs", "sweep.mjs"];
let failed = 0;
// a check file that is not on the list is never run, and nothing says so: that is a failure of its own
const unlisted = fs.readdirSync(here).filter((f) => /^(suite\w+|qa_[a-z]+_\d+|sweep)\.mjs$/.test(f) && !runs.includes(f));
if (unlisted.length) { failed++; console.log("FAIL not on the list in run.mjs (never run): " + unlisted.join(", ")); }
for (const f of runs) {
  const r = spawnSync(process.execPath, [path.join(here, f)], { cwd: here, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const out = (r.stdout || "") + (r.stderr || "");
  const sum = (out.match(/^==== .*$/m) || out.match(/^ops swept:.*$/m) || ["(no summary)"])[0];
  // a suite fails on a non-zero exit, and also whenever its summary counts a failure
  let bad = r.status !== 0 || /\b[1-9]\d* failed\b/.test(sum);
  if (f === "sweep.mjs") { const m = out.match(/crashes: (\d+)/); bad = !m || Number(m[1]) > 0; }
  console.log((bad ? "FAIL " : "ok   ") + f.padEnd(12) + sum);
  if (bad) { failed++; console.log(out.split("\n").filter((l) => /FAIL|Error|crash|\{"op"/.test(l)).slice(0, 40).join("\n")); }
}
console.log(failed ? `\n${failed} of ${runs.length} failed.` : `\nAll ${runs.length} passed.`);
process.exit(failed ? 1 : 0);
