# handoff.md: Purview Brahmastra (session handoff, 30 Nov 2026)

## 01 The goal
Brahmastra is the AR medical-billing app (server `worker.js` on Cloudflare Workers + D1, page `app/app.jsx` built to `app/app.js` with `node tools/build.mjs`, repo Purview-Healthcare/brahmastra). `main` is production: merging to main deploys (Cloudflare Workers Builds + GitHub Pages).
Right now: get the finished "round 3" work onto GitHub as a pull request, then live after the owner's OK.

## 02 Current state
- Update 7 Dec 2026: live is server 2.123.2 / page 2.137.1 (main ad2bbd0). In work: 2.124.0 / page 2.138.0, Files (Client > Month > Inventory and Production, rows kept in the new prod_rows table, Source Brahmastra or Manual) and Type a claim (desk.typeClaim) on the Payment posting and Submission desks; checks in tools/tests/suite81.mjs. Parked: uploading the Posting / Submission ledgers to match the inventory.
- Update 9 Dec 2026: Dental Eligibility Verification built on branch `claude/dental-ev-brahmastra`, server 2.126.0 / page 2.141.0, not pushed. Stage 1 (worker): the roster lets EV in (only PCC, Credentialing and Reporting stay out), an EV-only person is allowed `dentalev.*`, auth, feedback, meta.info and settings.get and nothing else, new tables `dentalev_rows`, `dentalev_qa`, `dentalev_targets`, `dentalev_target_log`, ops `dentalev.meta/upload/qaUpload/removeFile/summary/rows/qaRows/setTarget/targetLog`, a target change needs a reason and is logged, EV added to SERVICES and the clients' responsible people. Stage 2 (page): `EvView` with Dashboard, Production, Quality, Targets and Files, the nav item under Work (an EV-only person gets it as their whole bar), the day bars CSS in `index.html`, column matching and the sheet reader in the browser (`devRead`), uploads in 2000-row chunks. Checks in `tools/tests/suite84.mjs` (34), suite1 rule updated, README section "Eligibility Verification (the dental EV team)". Stage 3 (9 Dec, server 2.127.0 / page 2.142.0): the owner asked for the Excel internal dashboard's own shape. One page with filters (client, location, team, verifier, month) and a form-type button that filters everything; the employee ID on the sheet is the key and Shastra gives the name, status, team and the floor time (tof, break, idle, days present from floor_days); Verifier performance first, then Form types by verifier (user, location counts, a column per form type, present days, total and average incl. and excl. Recently verified, urgent for information), then insights, bars, insurance mix, weekly and statuses; Quality with the error-by-verifier grid, auditors and the sampling plan; Daily & conso; Data issues, where every row that could not be read is kept (no date, no employee ID, not in Shastra, the same work twice). Next: fetching the appointment and quality sheets from OneDrive by themselves, and a three-month view like the owner's Excel.
- Update 9 Dec 2026 (later): server 2.131.0 / page 2.146.0, EV clients. Adding an EV-only client no longer crashes (the form had no `resp.ev`). EV-only: no follow-up, no AR target, a daily EV target (25), no location needed, Supervisor 2 needed (`ev_backup`), Supervisor 3 optional. Monthly OneDrive folders per client (and optional per location) in new tables `ev_folders`, `ev_folder_files`, `ev_reminders`; ops `evfolders.list/save/remove/read`; the hourly cron (`evFolderCron`) reads changed sheets (Graph usedRange, CSV content), finds the new month's folder by its sibling name (`evNextFolderName`), reads last month until the 5th, and from 9 AM IST reminds the EV supervisors once a day (bell + email) until this month's appointment sheets folder is set. Client card box `ClientEvFolders`; EV-only clients skip the AR QA tracker and ledgers. Rules in docs/rules/11; checks in tools/tests/suite89.mjs.
- Update 9 Dec 2026: server 2.132.0 / page 2.147.0, Day summary. One email a client each working day by 11 PM US Eastern (`daySendRun` in the every-minute cron from NY 22:00, 3 clients a minute, once a NY day in `day_mails`; hourly `dayCron` takes 3 first counts a run), To the team lead + backups, Cc managers/VP above and RACI A/C/I. Start of day = counts saved with the last summary (`day_counts`). Per-biller targets `biller_targets` (+ `biller_target_log`), QA 98% default, change with a reason, never one's own. Ops `daysum.*`. Screens: Needs attention > Day summary, EV Day summary tab, client card `ClientDaySummary`. Rules: docs/rules/05. Test: suite90. Ships with 2.131.
- Update 9 Dec 2026 (latest): server 2.133.0 / page 2.148.0, Ledger page and AR. Owner rule: posting never closes an AR claim. Posted - closed sets the claim "Posted: AR to review and close" (open, `ledger_reviews` row kind posted); denial / balance / credit / ar rows get a review tag too. The biller closes (`ledger.reviewClose`) or keeps open with a reason + follow-up (`ledger.reviewKeep`) on the claim page card (`LedgerReviewCard`, CPT lines vs ledger rows). Team leads: Needs attention > From ledger (`ledger.reviewCounts`). Ledger board: filters + More filters, chips, In AR inventory column (`ledgerArView`), rows given to someone (`ledger_assign`, `ledger.assign/mine/assignDone`, `ledgerAssignCron` after the minute syncs: back if still a problem after a fresh read, late told once). Rules: docs/rules/04. Test: suite91; suite83 updated to the new rule.
- Update 9 Dec 2026: 2.133.1 / page 2.148.1: saving an EV client or folder no longer reads the sheets in the request (Costa: 32 daily sheets, page stuck on Saving… for 3 minutes). `evReadLater` reads them with ctx.waitUntil; the hourly job finishes the rest. Test: suite89.
- Update 9 Dec 2026: 2.133.2: EV sheets: first names matched to Emp ID in the EV lead's Reports-to span (`evSpanPeople`, `evSpanMatch`, single match only), empty rows skipped. Change button on EV folders (2.133.1). Test: suite89.
- Update 10 Dec 2026: 2.133.3 / page 2.148.2: a biller who is AR lead / backup / backup 2 on a client (ar_mode person) is a team lead in the session (`actingLead` in userFromToken: role supervisor, acting_lead, lead_clients); users table unchanged; page adds My day / My work under Work. Rules: docs/rules/01. Test: suite92.
- Older notes below (30 Nov) are history.
- Live: `main` = commit `adc95e3` (server 2.119.0, page 2.133.0). Nothing from round 3 is live.
- Round 3 is finished and fully checked, and saved on GitHub: branch `claude/nifty-ramanujan-8pd33h`, with a pull request to main waiting for the owner.
- The whole work is in the backup file `brahmastra-round3-all.patch` (made with `git format-patch --stdout adc95e3..HEAD`, about 7 MB). After `git am`, HEAD's title is "suite72: the em dash check written as an escape", `VERSION = "2.120.0"`, `APP_VERSION = "2.134.0"`.
- Checks on that version: build ok, lint 0 errors, `node tests/run.mjs` "All 105 passed", crawl "ISSUES: 0", shell 10/10, workflows 205/205.
- Branch `claude/nifty-ramanujan-8pd33h` on GitHub holds only an old unfinished WIP commit (`eeb611b`): ignore it.

## 03 Active files
- `worker.js`, `app/app.jsx` (+ built `app/app.js`, `index.html` version stamp), `wrangler.toml` (new 5 PM cron), `README.md` (the rulebook), `docs/round3-fixes.md`.
- Tests: `tools/tests/suite70.mjs` to `suite73.mjs` (new), `tools/tests/run.mjs` (the list), `tools/browser/workflows.cjs`, `crawl.cjs`, `shell.cjs`.

## 04 Changes made (round 3, all in the patch)
- Security: wrong-password lock and wrong-code limits hold against simultaneous tries; upload links https only; digest list scoped to the team lead; malformed requests give 400.
- Speed: Allocate with big teams (billerPre), hand-off indexes, Dashboard / Inventory status / Live status read less, taking many billers off a client.
- Screens: Dashboard > Inventory status "Open" buttons no longer crash the app (this crash IS in the live app); Back to the start page works; clearer form messages; follow-up hint wording.
- New feature: automatic allocation every working day at 5 PM India time (crons 17:00, 17:10, 17:20 IST): top-up only to target + 10 (or the lead's own number), never before a claim's follow-up date, urgent claims untouched, people out today and leavers skipped. Allocate's planner moved to the server (one implementation: `alloc.plan`, `alloc.auto`, the 5 PM run).

## 05 What failed + why
- Pushes from the old chat: 403. Claude's GitHub connection has no write access to the Purview-Healthcare org (Claude lists zero repos). WRONG ASSUMPTION ruled out: reconnecting the account alone does not fix it; the Claude GitHub App must be installed/approved on the org by an owner.
- The first 5 PM build was lost in a machine reset because it was never pushed. Rule now: push after every step; if pushing fails, send the owner a patch file.
- Tester reports are claims, not facts: every bug was reproduced before fixing.
- Test timing traps: runs crossing midnight India time; two bell lines in the same millisecond (order by rowid).

## 06 Next step
1. Read this file. Check the repo: `origin/main` must be `adc95e3`.
2. `git am < brahmastra-round3-all.patch` on a branch from main; run `npm ci`, `node build.mjs --check`, `npm run lint`, `node tests/run.mjs` from `tools/` (expect All 105 passed).
3. Push the branch, open a pull request to main. Do NOT merge or deploy without the owner's OK.
4. After the owner's OK: merge, confirm "Workers Builds" and "deploy" checks succeed, tell everyone to press F5 (App 2.134.0).

## Owner decisions still open (recommendations in brackets)
- 5 PM "short" figure uses the lead's own number when set (yes). Leavers past their exit date left out of all allocation (yes).
- Sign-in hardening: per-address limits, do not reveal which emails exist, stronger password hashing (yes). CORS only the app's address (yes). Test email admins only (yes). Retry failed OneDrive rows (yes).
- Confirm on Cloudflare: secrets set, DEMO off, first-run account password changed.
- Dashboard figure links exist in code but are never shown: bring back or remove (bring back).
- Earlier round: night-shift date worked uses the shift's day (yes); moved urgent claim stays urgent (yes); tell the lead when a leaver's urgent claims return to the pool (yes); Undo restores balances (yes); no claims before the joining date (yes); leavers stay in the month's reports (yes); switched-off client blocks uploads and allocation (yes); Friday-night hand-off TAT starts Monday (keep).
- Later: Cloudflare Workers Paid plan, 500-user load test, pace by each client's AR target.

## Do not bring back old bugs (most important rule)
- Every bug fixed so far has its own automatic check in `tools/tests/` (105 files) and `tools/browser/`. These checks are the memory of the project, not the chat.
- Before ANY change goes live, all of these must pass on the exact commit being released: `node build.mjs --check`, `npm run lint` (0 errors), `node tests/run.mjs` (every file), `node browser/crawl.cjs` (ISSUES: 0), `node browser/shell.cjs`, `node browser/workflows.cjs` (0 failed).
- Never delete, skip or weaken an existing check to make a change pass. If a check fails, the change is wrong unless the owner changed the rule; then update the check AND the README together and tell the owner which check changed and why.
- Every new fix gets a check that fails before the fix and passes after.
- `README.md` and `docs/rules/` (one file a topic, listed in README) hold the owner's decided rules. Read the section for an area before changing it. Key rules that were bugs before: billers are only added automatically and only a lead removes them; target + 10 a day enforced on the server; night shifts count for the day the shift began; follow-up is the date worked + 15 on a working day and a claim is never given before it; urgent claims sit on top and are not counted in the day; India's date (not UTC) everywhere; emails and bell lines carry no patient data; nobody sees another client's claims.

## Standing rules
Very simple English for the owner. Pictures before files. Features go live only after the owner's OK. Testers on Sonnet (medium), fixes on Opus (high), at most 3 helpers. Made-up data only, no real patient data, no secrets in repo or chat, no em dashes. Emails carry claim numbers only.
