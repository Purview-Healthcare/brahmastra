/* Suite 87: the README split (2.129.0). README.md stays short and lists the topic files in docs/rules/; every file there is
   listed, every link opens, and the checks that look for a rule read README and those files together (readme.mjs). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readmeAll, ruleFiles } from "./readme.mjs";
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
let pass = 0, fail = 0;
const ok = (name, cond, info) => { if (cond) { pass++; console.log("  PASS " + name); } else { fail++; console.log("  FAIL " + name, info === undefined ? "" : JSON.stringify(info)); } };
const top = fs.readFileSync(path.join(REPO, "README.md"), "utf8");
const listed = ruleFiles(), onDisk = fs.readdirSync(path.join(REPO, "docs/rules")).filter((f) => f.endsWith(".md")).map((f) => "docs/rules/" + f).sort();
ok("README is short (under 200 lines) and keeps the start: Files, demo, Go live", top.split("\n").length < 200 && /## Files/.test(top) && /## Try it in two minutes/.test(top) && /## Go live/.test(top));
ok("README lists every file in docs/rules, in name order, and nothing else", JSON.stringify(listed) === JSON.stringify(onDisk), { listed, onDisk });
ok("every listed file opens and has a heading", listed.every((f) => fs.existsSync(path.join(REPO, f)) && /^#/m.test(fs.readFileSync(path.join(REPO, f), "utf8"))));
const all = readmeAll();
ok("the rules read together hold every part heading, in the old order", ["## How it works", "### Roles", "#### SLA", "#### RACI (the first tab)", "### Accounts and sign-in", "## The QA tracker and quality everywhere (2.128.0)", "### Allocation", "### Help bot (Ask Brahmastra)", "## Limits and notes", "## Development on this PC"]
  .reduce((at, h) => (at < 0 ? -1 : all.indexOf(h, at) >= at ? all.indexOf(h, at) : -1), 0) >= 0);
ok("CLAUDE.md and the handoff point at docs/rules", /docs\/rules\//.test(fs.readFileSync(path.join(REPO, "CLAUDE.md"), "utf8")) && /docs\/rules\//.test(fs.readFileSync(path.join(REPO, "docs/handoff.md"), "utf8")));
console.log(`\n==== ${pass} passed, ${fail} failed of ${pass + fail}`);
process.exit(fail ? 1 : 0);
