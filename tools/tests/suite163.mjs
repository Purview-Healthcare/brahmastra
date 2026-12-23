/* Suite 163 (owner, 16 Dec 2026, page 2.187.0): Sarthi answers plain questions, as a fresher asks them, and shows the way.
   Checks: plain and question-style words find the right topic first ("I am new", "what is TFL", "I am stuck", "galti"); each
   work word has a "What does ... mean?" topic in simple words; the how-to topics still win when no meaning is asked; the
   Where to click path is built from the person's own menu bar (a biller, a team lead, Settings from your name, a Reports sub
   tab), and the page buttons (`p`) of each topic are real button words in the app; Show me the way and Take me there light
   the buttons up in turn. */
import fs from "fs"; import vm from "vm";
import { makeRig, REPO } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 600))); };
const rig = await makeRig({});
const { app } = rig;
const T = vm.runInContext("HELP_TOPICS", app);
const search = vm.runInContext("helpSearch", app);
const steps = vm.runInContext("helpSteps", app), navSteps = vm.runInContext("helpNavSteps", app), navFor = vm.runInContext("navFor", app);
const POP = vm.runInContext("HELP_POPULAR", app), TRY = vm.runInContext("HELP_TRY", app);
const src = fs.readFileSync(REPO + "/app/app.jsx", "utf8");
const css = fs.readFileSync(REPO + "/index.html", "utf8");
const first = (q, g) => (search(q, g)[0] || {}).id;
const top3 = (q, g) => search(q, g).slice(0, 3).map((t) => t.id);

S("A fresher's plain questions");
[["I am new", "b", "newbiller"], ["i am new where do i start", "b", "newbiller"], ["first day what do i do", "b", "newbiller"], ["I am new", "l", "newlead"], ["I am new", "d", "newdesk"],
  ["I am stuck on a claim", "b", "stuck"], ["i dont know what to do", "b", "stuck"], ["my list is empty", "b", "emptylist"], ["no claims today", "b", "emptylist"],
  ["I made a mistake", "b", "mistake"], ["galti ho gayi", "b", "mistake"], ["who do i ask", "b", "whoask"], ["my boss", "b", "whoask"],
  ["where is my score", "b", "myscore"], ["how to logout", "b", "signout"], ["how many claims today", "b", "howmany"], ["someone is absent today", "l", "outtoday"],
].forEach(([q, g, id]) => ok(`"${q}" (${g}) -> ${id}`, first(q, g) === id, top3(q, g)));

S("What a word means");
[["what is TFL", "w-tfl"], ["TFL meaning", "w-tfl"], ["full form of RCA", "w-rca"], ["what is saag", "w-saag"], ["what does denial mean", "w-denial"],
  ["what is eob", "w-eob"], ["kya hai TAT", "w-tat"], ["what is a hand-off?", "w-hand-off"], ["insurance deadline", "w-tfl"], ["what is AFL", "w-afl"], ["what is aging", "w-aging"],
].forEach(([q, id]) => ok(`"${q}" -> ${id}`, first(q, "b") === id, top3(q, "b")));
const W = T.filter((t) => t.word);
ok("at least 35 work words explained", W.length >= 35, W.length);
ok("each is titled What does ... mean? and says what it is and where it shows", W.every((t) => /^What does .+ mean\?$/.test(t.t) && t.s.length >= 2 && t.s.length <= 6 && /^Where you see it: /.test(t.s[t.s.length - 1])), W.filter((t) => !/^What does/.test(t.t)).map((t) => t.id));
ok("ids are still unique", new Set(T.map((t) => t.id)).size === T.length);
ok("the meanings are short (a fresher reads them in seconds)", W.every((t) => t.s[0].length <= 230), W.filter((t) => t.s[0].length > 230).map((t) => t.id));

S("How-to topics still come first when no meaning is asked");
[["assign claims", "allocate"], ["posting", "postingdesk"], ["upload inventory", "upload"], ["give claims", "allocate"], ["escalte", "escalate"]].forEach(([q, id]) =>
  ok(`"${q}" -> ${id}`, first(q) === id, top3(q)));

ok("a biller typing saag gets how to fill it", first("saag", "b") === "saag", top3("saag", "b"));

S("Try asking and popular lists");
ok("every kind of user gets 3 or 4 plain questions to tap", ["b", "l", "d", "dl"].every((g) => TRY[g] && TRY[g].length >= 3 && TRY[g].length <= 4), TRY);
ok("each Try asking question finds a topic", Object.values(TRY).flat().every((q) => search(q).length > 0), Object.values(TRY).flat().filter((q) => !search(q).length));
ok("the first popular topic is the fresher's start", POP.b[0] === "newbiller" && POP.l[0] === "newlead" && POP.d[0] === "newdesk" && POP.dl[0] === "newdesk");

S("Where to click, from the person's own menu");
const biller = { role: "user", name: "Aisha Verma", department: "AR" }, lead = { role: "supervisor", name: "Tina Lead", department: "AR", is_admin: false };
const navB = navFor(biller, null, null, null, null), navL = navFor(lead, null, null, null, null);
const T_ = (id) => T.find((t) => t.id === id);
const path = (id, me, nav) => (steps(T_(id), T_(id).to[0], nav, me) || []).map((x) => x.k + ":" + x.l).join(" > ");
ok("biller: I am new -> My day, then Work the next claim", path("newbiller", biller, navB) === "top:My day > page:Work the next claim", path("newbiller", biller, navB));
ok("team lead: Allocate -> Work menu, Inventory & allocation (one page, Allocate is part 2)", path("allocate", lead, navL) === "group:Work > item:Inventory & allocation", path("allocate", lead, navL));
ok("team lead: undo an upload -> Work menu, Inventory & allocation, Past uploads / undo a file", path("undo", lead, navL) === "group:Work > item:Inventory & allocation > page:Past uploads / undo a file", path("undo", lead, navL));
ok("team lead: SLA is a tab of its own (owner, 23 Dec 2026); RACI is a Reports sub tab", JSON.stringify(navSteps("sla", navL, lead)) === JSON.stringify([{ l: "SLA", k: "top" }]) && JSON.stringify(navSteps("raci", navL, lead)) === JSON.stringify([{ l: "Reports", k: "top" }, { l: "RACI", k: "page" }]), navSteps("raci", navL, lead));
ok("Settings: your name at the top right, then Settings, then Appearance", path("theme", biller, navB) === "me:Aisha Verma > item:Settings > page:Appearance", path("theme", biller, navB));
ok("a page this person cannot open has no path (and no loop)", navSteps("live", navB, biller) === null && navSteps("portfolio", navB, biller) === null && navSteps("nope", navL, lead) === null);
const topics = T.filter((t) => t.p);
ok("at least 15 topics name the buttons to press on the page", topics.length >= 15, topics.length);
const missing = topics.flatMap((t) => t.p.filter((l) => !src.includes(">" + l + "<") && !src.includes('"' + l + '"') && !src.includes(">" + l + " ") && !src.includes(l + "</")).map((l) => t.id + ": " + l));
ok("every page button a topic names is a real label in the app", !missing.length, missing);

S("Show me the way");
const block = src.slice(src.indexOf("/* ---------- Help bot (Ask Brahmastra) ----------"), src.indexOf("/* ---------- end of Help bot (Ask Brahmastra) ---------- */"));
ok("Where to click, Show me the way and Take me there are on a topic", block.includes("Where to click") && block.includes(">Show me the way</button>") && block.includes(">Take me there</button>"));
ok("the guide rings the button, lets clicks through, and moves on when it is pressed", block.includes("function SarthiGuide") && block.includes('document.addEventListener("click", press, true)') && /\.sarthi-guide\{position:fixed;inset:0;z-index:95;pointer-events:none\}/.test(css) && /\.sg-tip\{[^}]*pointer-events:auto/.test(css));
ok("it says when it cannot find a button, and Esc or Stop ends it", block.includes("I cannot see <b>{st.l}</b> on this screen.") && block.includes('e.key === "Escape") onEnd()'));
ok("no pulsing with reduce motion, and not printed", /prefers-reduced-motion: reduce\)\{\.sg-ring\{animation:none/.test(css) && /@media print\{\.sarthi-guide\{display:none\}/.test(css));
ok("no em dash in the new words", !/—/.test(JSON.stringify(T)) && !/—/.test(block));
const fails = results.filter((x) => !x.pass);
console.log(`\n${results.length - fails.length} of ${results.length} passed.`);
if (fails.length) { console.log("FAILED: " + fails.map((f) => f.name).join("; ")); process.exit(1); }
process.exit(0);
