/* The owner's rules: README.md plus the files in docs/rules/ it links, in the README's order (split out in 2.129.0 so a
   change reads only its part). Checks that look for a rule read this, so a rule found before the split is found now. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export function ruleFiles() {
  const top = fs.readFileSync(path.join(REPO, "README.md"), "utf8");
  return [...top.matchAll(/\]\((docs\/rules\/[^)]+\.md)\)/g)].map((m) => m[1]);
}
export function readmeAll() {
  const top = fs.readFileSync(path.join(REPO, "README.md"), "utf8");
  return [top, ...ruleFiles().map((f) => fs.readFileSync(path.join(REPO, f), "utf8"))].join("\n");
}
