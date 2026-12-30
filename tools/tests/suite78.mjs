/* Suite 78: the help bot (Ask Brahmastra). The round button opens a panel that searches a fixed help index in the page.
   Checks the index: at least 40 topics, each with a title, who it is for, keywords and 2 to 6 steps; every "Take me there"
   page is a real page of the app; the usual questions find the right topic first; simple text with no em dash; and the
   button is left out of the feedback screenshot and of printing. */
import fs from "fs"; import vm from "vm";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 600))); };
const rig = await makeRig({});
const { app } = rig;
const T = vm.runInContext("HELP_TOPICS", app);
const POP = vm.runInContext("HELP_POPULAR", app);
const search = vm.runInContext("helpSearch", app);
const src = fs.readFileSync(REPO + "/app/app.jsx", "utf8");
const css = fs.readFileSync(REPO + "/index.html", "utf8");

S("The help index");
ok("at least 40 topics", T.length >= 40, T.length);
ok("ids are unique", new Set(T.map((t) => t.id)).size === T.length);
const bad = T.filter((t) => !t.t || !t.who || !t.k || !Array.isArray(t.s) || t.s.length < 2 || t.s.length > 6 || t.s.some((x) => !x || typeof x !== "string") || !t.f || !t.f.split(" ").every((g) => ["b", "l", "d", "dl"].includes(g)));
ok("every topic has a title, who, keywords, 2 to 6 steps and the users it is for", !bad.length, bad.map((t) => t.id));
ok("the popular lists name real topics, for each kind of user", ["b", "l", "d", "dl"].every((g) => POP[g] && POP[g].length >= 5 && POP[g].every((id) => T.some((t) => t.id === id))), POP);

S("Santa Sarthi (owner, 22 Dec 2026, page 2.227.0)");
const santa = vm.runInContext("santaSeason", app), BS = vm.runInContext("BOT_SANTA_SVG", app);
ok("Santa shows 1 Dec to 6 Jan only", santa(new Date(2026, 11, 1)) && santa(new Date(2026, 11, 31)) && santa(new Date(2027, 0, 6)) && !santa(new Date(2027, 0, 7)) && !santa(new Date(2026, 10, 30)));
ok("Santa has the hat, beard, bell, sack and snow, and no bow", ["snHat", "snBeard", "snBell", "snSack", "snFlake"].every((c) => BS.includes('class="' + c + '"')) && !BS.includes("sbBow"));
ok("the floating bot uses Santa in season", src.includes("santaSeason() ? BOT_SANTA_SVG : BOT_FACE_SVG") && /@keyframes snRing/.test(css));

S("New Year look, 26 Dec to 1 Jan India time (owner, 26 Dec 2026, page 2.277.0)");
const ny = vm.runInContext("newYearSeason", app), PS = vm.runInContext("BOT_PARTY_SVG", app), nyl = fs.readFileSync(REPO + "/lib/newyear.js", "utf8");
ok("from 26 Dec 00:00 to the end of 1 Jan, in India", !ny(new Date("2026-12-25T18:29:59Z")) && ny(new Date("2026-12-25T18:30:00Z")) && ny(new Date("2027-01-01T18:29:59Z")) && !ny(new Date("2027-01-01T18:30:00Z")));
ok("Sarthi has the party hat and holds a Happy New Year flier with lights in both hands (2.288.0), and no bow", ["nyHat", "nyFlier"].every((c) => PS.split('class="' + c + '"').length === 2) && PS.includes(">Happy New Year</text>") && PS.split("nyBulb nyB").length > 20 && !PS.includes("nyArm") && !PS.includes("sbBow") && /\.nyBot \.sbArmL,\.nyBot \.sbArmR\{animation:none/.test(css) && /@keyframes nyBulb/.test(css) && PS.indexOf("nyHat") < PS.indexOf("sb-vclip)") && src.includes("__html: newYearSeason() ? BOT_PARTY_SVG : santaSeason()"));
const nw = {}; vm.runInNewContext(nyl, { window: nw, Date, Math });
ok("the countdown ends at midnight in India", ["2026-12-28T00:00:00Z", "2026-12-31T18:29:59Z", "2027-01-01T10:00:00Z"].every((d) => { const x = nw.BrahmaNewYear.target(Date.parse(d)); return x.year === 2027 && x.at === Date.parse("2026-12-31T18:30:00Z"); }));
const pr = (d) => nw.BrahmaNewYear.progress(Date.parse(d), Date.parse("2026-12-31T18:30:00Z"));
ok("2026 is half burnt when 26 Dec starts in India, three quarters after 3 days, all of it at midnight of the 31st", pr("2026-12-25T18:30:00Z") === .5 && pr("2026-12-28T18:30:00Z") === .75 && pr("2026-12-31T18:30:00Z") === 1 && pr("2026-12-31T18:29:00Z") < 1 && pr("2026-12-20T00:00:00Z") === .5 && pr("2027-01-01T10:00:00Z") === 1);
ok("the countdown numbers roll like an odometer, and are just written with reduce motion", nyl.includes("v.forEach((n, i) => roll(nums[i], n))") && nyl.includes("if (still || old.length !== n.length)") && css.includes("@keyframes nyRoll{from{transform:translateY(0)}to{transform:translateY(-50%)}}") && css.includes(".ny-d{display:inline-block;height:1.15em;overflow:hidden"));
ok("four firecrackers under the box with a Light it button; none with reduce motion; hidden when there is no room (owner, 28 Dec 2026)", ["chakri", "anar", "ladi", "rocket"].every((k) => nyl.includes('k: "' + k + '"')) && nyl.includes('class="ny-light">Light it</button>') && nyl.includes("on = room && !still && !wishing()") && nyl.includes("room = limit - b.bottom >= ROOM") && nyl.includes("lit4.stop();") && css.includes(".ny-lit .ny-light{"));
ok("the firecrackers are big, their light is in front of the box and lets clicks through; the button lights all four (owner, 30 Dec 2026)", nyl.includes("Math.min(1.9, (y0 - top + 8) / 116") && nyl.includes("for (const c of all) if (c.at === null && !c.due) c.due =") && /\.ny-lit>\.ny-front\{[^}]*z-index:2;pointer-events:none\}/.test(css) && nyl.includes("if (!still) bar.prepend(over)"));
ok("the day of the year in India: 364/365 on 30 Dec, 365/365 on 31 Dec, 1/365 from midnight, 366 in a leap year (owner, 30 Dec 2026)", [["2026-12-30T12:00:00Z", "364/365/2026"], ["2026-12-31T18:29:59Z", "365/365/2026"], ["2026-12-31T18:30:00Z", "1/365/2027"], ["2028-12-31T12:00:00Z", "366/366/2028"]].every(([d, w]) => { const q = nw.BrahmaNewYear.dayOf(Date.parse(d)); return [q.day, q.of, q.year].join("/") === w; }) && nyl.includes('q.day === 1 ? "1st day of "') && nyl.includes('`Day ${q.day} of ${q.of}`'));
const FT = nw.BrahmaNewYear.FORTUNES;
ok("1 Jan: a lit cracker gives one good fortune for the year, kept in this browser; nothing on other days (owner, 28 Dec 2026)", FT.length === 40 && new Set(FT).size === 40 && FT.every((f) => f.length <= 80 && !/—|salary|promotion|money|health/i.test(f)) && nyl.includes("if (!day || !spot || slip.firstChild) return;") && nyl.includes("lit4.setDay(over !== null, slipAt)") && nyl.includes("v.y === year && FORTUNES[v.n]") && css.includes("@keyframes nyFloat"));
ok("when the new year is there: 2027 moves up, Happy New Year under it; no line under 2027 at any time (owner, 28 Dec 2026)", nyl.includes('scene.style.setProperty("--ny-up"') && css.includes(".ny-new .ny-rise{transform:translateY(var(--ny-up,0))}") && !css.includes("ny-pc") && !nyl.includes("ny-pc") && !nyl.includes("Every end is a new start"));
ok("the new year shines: a band of light over the gold number and over Happy New Year", nyl.includes("if (over !== null && laid >= grains.length) {") && css.includes("@keyframes nyShine{from{background-position:130% 0}to{background-position:-30% 0}}") && css.includes("background-clip:text"));
ok("after sign in: only the days to go with the fireworks; on New Year the owner's words", nyl.includes('left === 1 ? "1 day to go" : left + " days to go"') && nyl.includes('"Here is " + year') && nyl.includes('"Cheers to the possibilities"') && !nyl.includes("% ready"));
ok("fireworks and the days to go in place of the snow, 8 seconds, and it removes itself", src.includes("window.BrahmaNewYear.fireworks(); return; }") && src.includes('loginSnow(u && (u.first_name || String(u.name || "").split(" ")[0]))') && /SHOW = \{ secs: 8,/.test(nyl) && nyl.includes("if (t >= SHOW.secs) { cv.remove(); return; }"));
ok("still with reduce motion, stops at sign in, nothing is loaded from outside", nyl.includes("prefers-reduced-motion: reduce") && css.includes(".ny-still *{animation:none!important}") && nyl.includes("cancelAnimationFrame(raf)") && !/https?:\/\/(?!www\.w3\.org)/.test(nyl));

S("Snow after sign in (owner, 22 Dec 2026, page 2.228.0)");
const snow = vm.runInContext("LOGIN_SNOW", app), snowSrc = src.slice(src.indexOf("function loginSnow(name)"), src.indexOf("// never in the way of signing in"));
ok("8 seconds, with a soft fade inside them", snow.secs === 8 && snow.fade > 0 && snow.fade < snow.secs, snow);
ok("starts at sign in only, once in the page", src.split("loginSnow(").length === 3 && src.includes("setMe(u); loginSnow(u &&"));
ok("same dates as Santa, not with reduce motion, and it removes itself", snowSrc.includes("!santaSeason()") && snowSrc.includes("prefers-reduced-motion: reduce") && snowSrc.includes("if (t >= secs) { cv.remove(); return; }"));
ok("clicks pass through, and it is not printed", /#login-snow\{[^}]*pointer-events:none/.test(css) && css.includes("@media print{#login-snow{display:none}}"));

S("Christmas sign-in page (owner, 22 Dec 2026, page 2.229.0)");
const xm = fs.readFileSync(REPO + "/lib/christmas.js", "utf8"), hook = src.slice(src.indexOf("function useChristmasLogin()"), src.indexOf("function LoginScreen("));
ok("loaded on the sign-in page only, and only in season", hook.includes("if (!santaSeason()) return undefined;") && hook.includes('"lib/christmas.js?v=") + APP_VERSION') && src.split("useChristmasLogin()").length === 3 && !css.includes('src="lib/christmas.js'));
ok("signing in stops it", hook.includes("if (stop) stop();") && /cancelAnimationFrame\(raf\)/.test(xm) && /removeEventListener\("resize"/.test(xm));
ok("clicks pass through, and the box is in front", /\.xm-scene,\.xm-scene \*,\.xm-top,\.xm-top \*\{pointer-events:none\}/.test(css) && css.includes(".login .box{position:relative;z-index:1}"));
ok("still with reduce motion, and nothing is loaded from outside", xm.includes("prefers-reduced-motion: reduce") && css.includes(".xm-still .xm-hop") && !/https?:\/\/(?!www\.w3\.org)/.test(xm));

ok("Santa keeps crossing on 6 paths, back after about 1 second; not with reduce motion, and it stops when the page closes (2.239.0)", xm.includes("if (still || !cv.animate || !alive) return;") && ["over", "dive", "far", "climb", "loop", "back"].every((n) => xm.includes("    " + n + ": () =>")) && xm.includes("el.remove(); if (alive) flyer = setTimeout(fly, 400)") && xm.includes("clearTimeout(flyer)") && /\.xm-fly\{position:absolute/.test(css) && css.includes("@keyframes slBob"));

ok("the sign-in page snow never stops while the page is open (owner, 2.237.0)", xm.includes("s.born += ROUND; s.y = -20;") && xm.includes("return !still;") && !xm.includes("s.dead"));
ok("snow falls slowly (owner, 2.234.0)", snowSrc.includes("v: 0.085 + z * 0.075") && xm.includes("const v = .1 + z * .065"));

S("Sarthi bow (owner, 17 Dec 2026, page 2.196.0)");
ok("a small pink bow on the right of the head", src.includes('<g class=\\"sbBow\\" transform=\\"translate(160 30) rotate(24)\\">'));

S("Sarthi size (Settings, 2.193.0)");
const hs = vm.runInContext("helpSize", app);
ok("size is 140 when not set or out of range, else the number", hs({}) === 140 && hs({ bot: "79" }) === 140 && hs({ bot: "151" }) === 140 && hs({ bot: "x" }) === 140 && hs({ bot: "80" }) === 80 && hs({ bot: "150" }) === 150 && hs({ bot: "112" }) === 112);
ok("Settings › Appearance has a Sarthi size slider and number box, 80 to 150", src.includes('aria-label="Sarthi size in pixels"') && src.includes('aria-label="Sarthi size, pixels"') && src.includes("Sarthi size</div>"));
ok("saving the setting tells the bot at once", src.includes('window.dispatchEvent(new Event("brahmastra:prefs"))') && src.includes('window.addEventListener("brahmastra:prefs"'));

S("Take me there opens real pages");
// the pages the app renders (the view switch in App), and the old names it still opens
const body = src.slice(src.indexOf("const body = !ctx.loaded"), src.indexOf(": <QueueView {...props} />;"));
const views = new Set([...body.matchAll(/view === "([a-z0-9]+)"/g)].map((m) => m[1]).concat(["queue"]));
const alias = Object.keys(vm.runInContext("NAV_ALIAS", app));
alias.forEach((a) => views.add(a));
// Workflow is a side tab: go("workflow") opens its panel over the page (owner, 23 Dec 2026)
if (/if \(view === "workflow"\) \{ setWfOpen\(true\); return; \}/.test(src) && /<WorkflowPanel /.test(src)) views.add("workflow");
ok("the page list was read", views.size > 20 && views.has("allocate") && views.has("handoffs"), [...views]);
const wrong = T.flatMap((t) => (t.to || []).filter(([v]) => !views.has(v)).map(([v]) => t.id + " -> " + v));
ok("every Take me there page exists", !wrong.length, wrong);
ok("most topics have a page to go to", T.filter((t) => (t.to || []).length).length >= 35);

S("Search finds the right topic first");
const first = (q) => (search(q)[0] || {}).id;
ok("assign claims -> Allocate", first("assign claims") === "allocate", search("assign claims").slice(0, 3).map((t) => t.id));
ok("allocate / give claims also find Allocate", first("allocate") === "allocate" && first("give claims") === "allocate", [first("allocate"), first("give claims")]);
// 2.177.0 (owner, 16 Dec 2026): how to send a ledger claim to AR or the client
["send claims from posting ledger to ar", "how to send claim to client from ledger", "ledger no select option", "posting ledger send to ar"].forEach((q) =>
  ok(q + " -> Send claims from the ledger", first(q) === "ledgersend", search(q).slice(0, 3).map((t) => t.id)));
ok("the Ledger board says why there are no tick boxes", src.includes("No tick boxes here: they show only on Supervisor review, Kept open, To check and On hold rows."));
ok("add client -> Add a new client", first("add client") === "addclient", search("add client").slice(0, 3).map((t) => t.id));
ok("add location -> Add a location", first("add location") === "addlocation", search("add location").slice(0, 3).map((t) => t.id));
ok("upload inventory -> Upload an inventory file", first("upload inventory") === "upload", search("upload inventory").slice(0, 3).map((t) => t.id));
ok("posting -> Payment posting desk", first("posting") === "postingdesk", search("posting").slice(0, 3).map((t) => t.id));
ok("How do I skip a claim? (question words ignored, any case)", first("How do I SKIP a claim?") === "skip");
ok("a light typo still finds it (asign claims, escalte)", first("asign claims") === "allocate" && first("escalte") === "escalate", [first("asign claims"), first("escalte")]);
ok("the start of a word is enough (alloc)", first("alloc") === "allocate", first("alloc"));
ok("dark mode -> theme", first("dark mode") === "theme");
ok("nonsense finds nothing (the panel offers feedback)", search("zzqx wobble").length === 0 && search("").length === 0 && search("how do I").length === 0);
ok("the panel says no match and opens the Feedback form", src.includes("No match. Try other words, or send us feedback.") && /onFeedback\(\)/.test(src) && src.includes("onFeedback={() => setFbOpen(true)}"));

S("Simple text, and the button stays out of the way");
const block = src.slice(src.indexOf("/* ---------- Help bot (Ask Brahmastra) ----------"), src.indexOf("/* ---------- end of Help bot (Ask Brahmastra) ---------- */"));
ok("the help code is one block", block.length > 5000);
ok("no em dash in the topics or the panel", !/—/.test(JSON.stringify(T)) && !/—/.test(block));
ok("the feedback screenshot leaves the help bot out", /ignoreElements[^\n]*help-bot/.test(src));
ok("hidden when printing", /@media print\{\.help-bot\{display:none/.test(css));
ok("2.189.0 (owner): a floating egg bot: dark visor, round dome eyes, jets under the legs, hands that move with the face; glow colors follow the theme; still with reduce motion", /sbFloat/.test(src.match(/const BOT_FACE_SVG = .*/)[0]) && /sbArmL/.test(src.match(/const BOT_FACE_SVG = .*/)[0]) && /sbFlame/.test(src.match(/const BOT_FACE_SVG = .*/)[0]) && /--bot-g1:#22CAE4/.test(css) && /\[data-theme="navy"\]\{--bot-g1:#2FD9B3/.test(css) && /\[data-theme="gold"\]\{--bot-g1:#D4AF37/.test(css) && /@keyframes sx_armR\{/.test(css) && ["sxKiss","sxStar","sxOEye","sxHeartEye","sxYawn","sxThinkM","sxPalms","sxConfW"].every((c) => src.match(/const BOT_FACE_SVG = .*/)[0].includes(c)) && !/bfEyes/.test(css) && /prefers-reduced-motion: reduce\)\{\.help-fab,\.sbFloat[^}]*\.sxKH2\{animation:none/.test(css));
// owner, 17 Dec 2026 (2.189.0): the square head became a floating egg bot; 2.190.0: bigger, 76px; 2.193.0: 140px
ok("floating bot 140px to start, 80 to 150 from Settings (2.193.0), dragged with pointer events, spot kept in this browser", /\.help-fab\{[^}]*width:140px;height:140px;/.test(css) && /const HELP_SIZE_DEF = 140, HELP_SIZE_MIN = 80, HELP_SIZE_MAX = 150;/.test(src) && block.includes("useState(() => helpSize(readPrefs()))") && block.includes("width: HELP_SIZE, height: HELP_SIZE") && /\.help-fab \.bf-face svg\{width:100%;height:100%\}/.test(css) && block.includes("onPointerDown") && block.includes("localStorage.setItem(HELP_POS_KEY") && block.includes('aria-label="Ask Sarthi for help"'));
ok("2.179: a bot face in the circle and an 'Ask Sarthi' label beside it", block.includes('className={"help-bot help-lbl"') && block.includes("<b>Ask Sarthi</b>") && block.includes("your charioteer through Brahmastra") && block.includes('className="bf-face"') && /\.bf-face\{/.test(css));
ok("2.129: the label hides while the panel is open, is not a second tab stop, and opens the panel", block.includes("{!open && <button") && block.includes('tabIndex={-1} aria-hidden="true" onClick={() => setOpen(true)}'));
ok("2.129: the label sits on the side with more room, short on a phone", block.includes("const lblRight =") && block.includes('(phone ? " short" : "")') && /\.help-lbl\{position:fixed/.test(css) && /\.help-lbl\.short/.test(css));
ok("2.129: the SLA how-tos (Drishti's Guide) are in the bot", ["slaupload","slaformula","slainv","slamiss"].every((id) => T.some((t) => t.id === id)) && first("upload sla report") === "slaupload");
ok("2.179: panel is titled 'Sarthi' with its tagline", block.includes('<h2 id="help-bot-h">Sarthi<span className="help-tag">your charioteer through Brahmastra</span></h2>'));
ok("a dialog with a label, Esc closes it", block.includes('role="dialog"') && block.includes('aria-labelledby="help-bot-h"') && block.includes('e.key === "Escape"'));
const fails = results.filter((x) => !x.pass);
console.log(`\n${results.length - fails.length} of ${results.length} passed.`);
if (fails.length) { console.log("FAILED: " + fails.map((f) => f.name).join("; ")); process.exit(1); }
process.exit(0);
