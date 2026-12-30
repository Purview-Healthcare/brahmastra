/* Suite 268 (server 2.284.0 / page 2.333.0; owner, 30 Dec 2026: "give option respond to feedback & feedback response should be sent back"). Made-up people only. */
import { makeRig } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 300))); };
const P = (o) => Object.assign({ emp_id: "", name: "", position: "Agent", function: "Operations", department: "AR", also_in_departments: "", status: "Working", project: "Sunrise Eye Care", also_on_projects: "", reports_to: "", shift: "", location: "Pune", doj: "2026-01-05", exit_date: null, email: "" }, o);
const feed = [
  P({ emp_id: "M3", name: "Sweety Tirpude", position: "Manager", project: "", email: "sweety@purview-healthcare.com" }),
  P({ emp_id: "T9", name: "Shreya Kashikar", position: "Team Lead", reports_to: "Sweety Tirpude", email: "shreya@purview-healthcare.com" }),
  P({ emp_id: "A9", name: "Tara Testperson", reports_to: "Shreya Kashikar", email: "tara@purview-healthcare.com" }),
  P({ emp_id: "A1", name: "Arun Agent", reports_to: "Shreya Kashikar", email: "arun@purview-healthcare.com" })];
const mails = []; let down = false;
const fetchMock = async (url, init) => {
  if (url.includes("brahmastra_roster")) return new Response(JSON.stringify({ ok: true, rows: feed }), { headers: { "Content-Type": "application/json" } });
  if (url.includes("mail.example")) { mails.push(JSON.parse(init.body)); return new Response("{}", { status: down ? 500 : 200 }); }
  return new Response("nope", { status: 500 });
};
const rig = await makeRig({ envExtra: { SHASTRA_FEED_KEY: "k".repeat(48), EMAIL_PROVIDER: "webhook", EMAIL_WEBHOOK_URL: "https://mail.example/hook" }, fetchMock });
const { as, tryOp, sha } = rig; const T = (fn) => tryOp(fn);
await rig.app.seedDemo(() => {});
const login = async (email, pw) => as(null)("auth.login", { email, passHash: await sha(pw) });
const A = as((await login("supervisor@purview-healthcare.com", "brahmastra-demo")).token);
await A("roster.syncShastra");
const users = (await A("users.list")).users; const U = (n) => users.find((u) => u.name === n);
const firstIn = async (name, email) => { await as(null)("auth.firstPassword", { user_id: U(name).id, passHash: await sha("pw-" + email) }); return as((await login(email, "pw-" + email)).token); };
const AR = await firstIn("Arun Agent", "arun@purview-healthcare.com"), SH = await firstIn("Shreya Kashikar", "shreya@purview-healthcare.com"), SW = await firstIn("Sweety Tirpude", "sweety@purview-healthcare.com");

const TA = await firstIn("Tara Testperson", "tara@purview-healthcare.com");
const DB = rig.backend.env.DB, rows = async (q, ...a) => (await DB.prepare(q).bind(...a).all()).results;
const bell = async (who) => (await who("notify.list", {})).items.filter((x) => /responded to your feedback/.test(x.text));

S("Respond: it goes back to the person");
await AR("feedback.send", { kind: "bug", message: "The bucket shows Closed <b>too early</b> when a claim goes to posting" });
await TA("feedback.send", { kind: "idea", message: "Please add a filter for the plan" });
const item = async (re, show = "all") => (await SW("feedback.list", { show })).rows.find((x) => re.test(x.message));
const bug = await item(/bucket shows/), idea = await item(/filter for the plan/);
ok("nothing answered yet", bug.replies.length === 0 && (await AR("feedback.mine")).rows[0].replies.length === 0);
mails.length = 0;
let r = await T(async () => SW("feedback.respond", { id: bug.id, text: "Thank you. It stays <Purview> until posted.", done: false }));
ok("Sweety responds", r.ok && r.r.to === "Arun Agent" && r.r.emailed === true, r);
ok("one email, to Arun only", mails.length === 1 && mails[0].to === "arun@purview-healthcare.com", mails.map((m) => m.to));
ok("it has the response and what Arun wrote, escaped", /stays &lt;Purview&gt; until posted/.test(mails[0].html) && /You wrote/.test(mails[0].html) && !/<b>too early/.test(mails[0].html) && /until posted/.test(mails[0].text), mails[0].html);
let b = await bell(AR); ok("Arun's To do says so and opens What I reported", b.length === 1 && /^Sweety Tirpude responded to your feedback: The bucket/.test(b[0].text) && b[0].view === "myfeedback" && b[0].params.tab === "sent", b);
ok("nobody else is told", !(await bell(TA)).length && !(await bell(SH)).length);
let mine = (await AR("feedback.mine")).rows; ok("Arun reads it under his feedback", mine.length === 1 && mine[0].status === "new" && mine[0].replies.length === 1 && mine[0].replies[0].by_name === "Sweety Tirpude" && !("email_error" in mine[0].replies[0]), mine);
ok("Send alone keeps it new", !!(await item(/bucket shows/, "new")));

S("Send and mark done");
r = await T(async () => SH("feedback.respond", { id: bug.id, text: "This is live now.", done: true }));
const after = await item(/bucket shows/, "done"); ok("a second response, and done by Shreya", r.ok && after && after.done_by_name === "Shreya Kashikar" && after.replies.map((x) => x.by_name).join() === "Sweety Tirpude,Shreya Kashikar" && after.replies.every((x) => x.emailed), after);
ok("Arun sees it done with both", (await AR("feedback.mine")).rows[0].status === "done" && (await AR("feedback.mine")).rows[0].replies.length === 2);
r = await T(async () => SW("feedback.respond", { id: bug.id, text: "One more thing on this." })); ok("a done one can be answered, and stays done", r.ok && (await item(/bucket shows/, "done")).replies.length === 3);

S("Who can, and what is refused");
r = await T(async () => AR("feedback.respond", { id: idea.id, text: "Not mine to answer" })); ok("a biller cannot respond", !r.ok && r.status === 403, r);
ok("each person sees only their own", (await TA("feedback.mine")).rows.every((x) => /filter for the plan/.test(x.message)) && (await TA("feedback.mine")).rows.length === 1);
r = await T(async () => SW("feedback.respond", { id: idea.id, text: "  " })); ok("empty is refused", !r.ok, r);
r = await T(async () => SW("feedback.respond", { id: idea.id, text: "x".repeat(2001) })); ok("over 2,000 characters is refused, never cut", !r.ok && /too long/.test(r.e), r);
r = await T(async () => SW("feedback.respond", { id: "nope", text: "Hello there" })); ok("an unknown feedback is refused", !r.ok, r);

S("Email down, and a person who left");
down = true; r = await T(async () => SW("feedback.respond", { id: idea.id, text: "Good idea, it is on the list." })); down = false;
ok("the response is kept and says the email did not go", r.ok && r.r.emailed === false && (await bell(TA)).length === 1, r);
ok("the inbox says so too", (await item(/filter for the plan/)).replies[0].email_error !== "" && !(await item(/filter for the plan/)).replies[0].emailed);
await DB.prepare("UPDATE users SET active = 0 WHERE name = 'Tara Testperson'").run();
r = await T(async () => SW("feedback.respond", { id: idea.id, text: "Are you there?" })); ok("a person who left: said plainly, nothing saved", !r.ok && /not in Brahmastra now/.test(r.e) && (await item(/filter for the plan/)).replies.length === 1, r);

S("A workflow change is the same item on the client card");
const c = (await A("clients.list")).clients[0]; const ask = await A("clients.wfAsk", { client_id: c.id, text: "Send faxes before noon for this client" });
const wf = await item(/faxes before noon/); r = await T(async () => SW("feedback.respond", { id: wf.id, text: "Done, the team knows.", done: true }));
ok("answered and done in both places", r.ok && (await rows("SELECT status FROM client_wf_asks WHERE id = ?", ask.id))[0].status === "done", r);

const bad = results.filter((x) => !x.pass).length; console.log(`\n==== ${results.length - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
