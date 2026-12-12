/* Suite 102 (owner, 12 Dec 2026, 2.135.2): every password box has an eye button to show or hide what was typed. */
import fs from "fs"; import path from "path";
import { REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 300))); };
const src = fs.readFileSync(path.join(REPO, "app/app.jsx"), "utf8"), html = fs.readFileSync(path.join(REPO, "index.html"), "utf8");
S("Show or hide the password");
ok("no password box is left without the eye button", !/<input [^>]*type="password"/.test(src));
ok("sign-in, new password, sign-up and change password all use it (9 boxes)", (src.match(/<PwInput /g) || []).length === 9, (src.match(/<PwInput /g) || []).length);
ok("the button shows and hides (password or text), and says so to screen readers", /type=\{show \? "text" : "password"\}/.test(src) && /aria-label=\{show \? "Hide password" : "Show password"\}/.test(src) && /type="button" className="pw-eye"/.test(src));
ok("the eye sits inside the box", /\.pw-wrap\{position:relative\}/.test(html) && /\.pw-eye\{position:absolute/.test(html));
const failed = results.filter((x) => !x.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
