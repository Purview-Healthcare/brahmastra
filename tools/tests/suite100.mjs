/* Suite 100 (QA 2.134.3): the four server actions no test called before. Day summary "send a copy to me", Eligibility
   Verification's Quality rows and removing an uploaded file's rows, and the day's-team "who has not set today's team" list.
   Made-up people and made-up EV rows only. */
import { makeRig } from "./rig.mjs";
const results = []; let section = "";
const S = (n) => { section = n; console.log("\n## " + n); };
const ok = (name, cond, info) => { results.push({ section, name, pass: !!cond }); console.log((cond ? "  PASS " : "  FAIL ") + name + (cond || info === undefined ? "" : "  -> " + JSON.stringify(info).slice(0, 300))); };
const mails = [];
const rig = await makeRig({ envExtra: { EMAIL_PROVIDER: "webhook", EMAIL_WEBHOOK_URL: "https://mail-hook.test/send", EMAIL_API_KEY: "x".repeat(40) },
  fetchMock: async (url, init) => { if (url.includes("mail-hook.test")) { mails.push(JSON.parse(init.body)); return new Response("ok"); } return new Response("{}", { status: 404 }); } });
const { as, tryOp, sha, app } = rig; const DB = rig.backend.env.DB; const sql = (q, ...a) => DB.prepare(q).bind(...a).run();
await app.seedDemo(() => {});
const A = as((await as(null)("auth.login", { email: "supervisor@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
const B = as((await as(null)("auth.login", { email: "aisha@purview-healthcare.com", passHash: await sha("brahmastra-demo") })).token);
const cl = (await A("clients.list")).clients.filter((c) => c.active)[0];

S("Day summary: send a copy to me");
{
  const r = await tryOp(() => A("daysum.sendMe", { client_id: cl.id }));
  ok("sent to the person asking only, marked Test", r.ok && mails.length === 1 && /^Test · /.test(mails[0].subject) && !mails[0].cc, r.ok ? mails.map((m) => [m.to, m.cc, m.subject]) : r);
  const x = await tryOp(() => A("daysum.sendMe", { client_id: "no-such-client" }));
  ok("a client that is not theirs is refused", !x.ok, x);
}
S("Eligibility Verification: Quality rows and removing a file");
{
  const mk = (t, i, extra) => sql(`INSERT INTO ${t} (id, client_id, month, day, verifier, patient, file, sheet, at${extra ? ", issue" : ""}) VALUES (?,?,?,?,?,?,?,?,?${extra ? ",?" : ""})`,
    t + i, cl.id, "2026-12", "2026-12-0" + (i + 1), "Made Up Verifier", "Test Patient " + i, "made-up.xlsx", "Sheet1", Date.now(), ...(extra ? [i === 0 ? "Missing date" : ""] : []));
  for (let i = 0; i < 3; i++) { await mk("dentalev_qa", i, true); await mk("dentalev_rows", i, false); }
  const all = await A("dentalev.qaRows", { client_id: cl.id, month: "2026-12" });
  const iss = await A("dentalev.qaRows", { client_id: cl.id, month: "2026-12", only: "issues" });
  ok("Quality rows for the month, and only the ones with an issue", all.rows.length === 3 && iss.rows.length === 1, [all.rows.length, iss.rows.length]);
  const bad = await tryOp(() => B("dentalev.removeFile", { client_id: cl.id, file: "made-up.xlsx", sheet: "Sheet1" }));
  ok("a biller cannot remove a file's rows", !bad.ok, bad);
  const rm = await A("dentalev.removeFile", { client_id: cl.id, file: "made-up.xlsx", sheet: "Sheet1" });
  const left = (await DB.prepare("SELECT COUNT(*) n FROM dentalev_rows WHERE client_id = ?").bind(cl.id).all()).results[0].n;
  ok("a team lead removes the file's production rows (the Quality rows stay)", rm.ok && rm.removed === 3 && left === 0 && (await A("dentalev.qaRows", { client_id: cl.id, month: "2026-12" })).rows.length === 3, [rm, left]);
  const rq = await A("dentalev.removeFile", { client_id: cl.id, file: "made-up.xlsx", sheet: "Sheet1", kind: "qa" });
  ok("and the Quality rows with kind qa", rq.removed === 3);
  const nf = await tryOp(() => A("dentalev.removeFile", { client_id: cl.id }));
  ok("no file named: refused", !nf.ok && /Which file/.test(nf.e || ""), nf);
}
S("Day's team: clients with no team set today");
{
  const r = await A("team.pending", {});
  ok("answers with a list (empty for someone who is not a roster team lead)", Array.isArray(r.clients), r);
  const b = await tryOp(() => B("team.pending", {}));
  ok("a biller is refused, or gets an empty list", (!b.ok && b.status === 403) || (b.ok && b.r.clients.length === 0), b);
}
const failed = results.filter((x) => !x.pass);
console.log(`\n==== ${results.length - failed.length} passed, ${failed.length} failed of ${results.length}`);
process.exit(failed.length ? 1 : 0);
