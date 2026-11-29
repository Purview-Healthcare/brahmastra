# Round 3 fixes (server 2.119.1, page 2.133.1)

Items found by testers against the live code (QA9, QA7). Each one was reproduced first in a check that fails on the code
before this round (2.119.0 / 2.133.0) and passes after it. The checks are in `tools/tests/suite70.mjs` (security, input,
first speed items, work form) and `tools/tests/suite71.mjs` (the other speed items), both in `tools/tests/run.mjs`, and
one browser check in `tools/browser/workflows.cjs`. Made-up people, clients and claims only.

## The items

### QA9-01 (critical): wrong passwords and wrong codes sent at the same moment

- **Confirmed.** 40 wrong passwords sent at once left the account at 1 wrong password and never locked it (each request read
  the count, then wrote it back plus one). 60 wrong codes sent at once from one address were all weighed (60 counted for that
  address, 10 tries taken from the code), so the address limit of five did not hold, and the person's own code then failed too.
- **Fix.** Each try is counted before it is checked, in one statement each. A password try is taken only while the account is
  open and has fewer than five counted (`UPDATE ... WHERE failed_logins < 5 RETURNING`); the fifth wrong one locks it; the right
  password gives its try back and starts the count again (and is refused if wrong passwords locked the account meanwhile).
  A code try is written only while the address has fewer than five in the hour (`INSERT ... SELECT ... WHERE (count) < 5`), and a
  try is taken from every live code in the same statement that reads them; the right code gives the address's try back.
- **Check.** suite70, "Wrong passwords sent at the same moment" and "Wrong codes typed at the same moment": 40 at once lock the
  account, at most five are counted, the lock holds against the right password, one wrong password still says "4 tries left", a
  double click of the right password signs in; 60 codes from one address: five weighed, 55 or more told to wait an hour, the
  person's code still works from their own network; 60 codes from 60 addresses: the code ends after ten.
- **What users notice.** Nothing, unless someone hammers an account: then it locks after five wrong passwords however fast they come.

### QA9-02 (major): a `javascript:` link in an upload

- **Confirmed.** `inventory.upload` kept any text as the file's link (`javascript:...`, `data:...`), and Upload history drew it as a
  clickable link.
- **Fix.** The server keeps only an https link (else none), when saving and again when sending the list (for a link saved
  before). The page draws a link only for an https link (`safeHref`) in Upload history and the Extra production file views.
- **Check.** suite70, "An upload's file link is an https link or none".
- **What users notice.** Nothing: OneDrive links are https links and still open; anything else shows as plain text.

### QA9-03: the Monday digest list shows a team lead other teams' clients

- **Confirmed.** `digest.spans` listed every client of the manager's span and everyone who gets it, while the preview and the copy
  hold only the team lead's own clients (spanFor).
- **Fix.** The list uses spanFor too: a team lead sees their own clients of the span and, of who gets it, the people on those
  clients, the span's manager and themselves; failed sends only of those people. The manager, the VP and the admins see it whole.
- **Check.** suite70, "The Monday digest list".
- **What users notice.** A team lead's SLA › Monday digest card lists only their own clients and people, as their email does.

### QA9-04 and QA9-05: malformed requests gave a 500

- **Confirmed.** `{"op":{"toString":1}}` signed out gave "Server error." (500); an op sent as an object or a number gave a 404
  naming "[object Object]"; a `null` (or a number, text or a list) in an uploaded claims list gave a 500.
- **Fix.** `op` must be text, else a plain 400 ("Send a JSON body like {op, payload}."); an uploaded row that is not an object is
  skipped and counted as skipped, like a blank row.
- **Check.** suite70, "Malformed requests are a plain 400": each shape answers 400, the good row of the list loads, the four bad
  ones are skipped, and no server error reaches the audit trail.
- **What users notice.** Nothing (the page never sends these).

### QA9-06 (speed): Allocate's team and the allocation, three queries a biller

- **Confirmed.** `team.today`, `alloc.apply` and `alloc.urgent` called billerFor for each biller without its preloaded data:
  146 statements for a team of 46 against 26 for 6; the per-person reads grew from 20 to 140.
- **Fix.** `billerPre` reads the clients, the shares and these people's rows once and hands them to billerFor.
- **Check.** suite70, "Allocate's team and the allocation read the people once": the per-person reads are the same for 46 billers
  as for 6, and a team lead or another client's biller is still refused.
- **What users notice.** Allocate opens and saves faster on a big team.

### QA9-08 (speed): no index on hand-offs by lead, backup or assignee

- **Confirmed.** The bell's hand-off count, the list of desks a person handles and a biller's search read every hand-off (or every
  open one, by the status index).
- **Fix.** `CREATE INDEX IF NOT EXISTS` on hand-offs by `lead_id`, `backup_id` and `assigned_to` (each with `status`), in the schema
  list the way the other indexes are made, so the live database gets them on the next start without any other change. The three
  queries that ask for "open and this person's" mark the status with `+status` so the database uses the person's indexes, not the
  status one (handoffs.count, releaseLostClaims, rerouteHandoffs).
- **Check.** suite70, "A person's hand-offs are found by an index" (the indexes exist and the plans use them), and suite71, "A
  person's open hand-offs are found by their own indexes" (the plan of every statement the bell actually runs).
- **What users notice.** The bell and the page header answer faster on a big floor.

### QA9-07, 09, 11, 12, 13, 14, 15 (speed)

- **QA9-07, Production export without `page`: fixed.** Confirmed: a call without a page read every page of 500 in one request
  (up to 2,000 pages). Now it gives one page a call, the first when none is asked for, with the total, as claims.list does; the
  page already reads each page in turn. The last-worker lookup is one query a page instead of one per 80 claims. Check: suite71
  "The Production export gives one page a call" and suite35 A-16 (changed: without a page, the first 500 and the total). Users
  notice nothing: Download CSV still has every row, Sr. No 1 to the end.
- **QA9-09, Dashboard and Inventory status: fixed.** Confirmed: for a team lead of one client, `portfolio.overview`,
  `inventory.status`, the bell's missed tasks, the client report and the digest read every client's claims and hand-offs, then
  kept their own. Each of those reads now asks only for the person's clients. Confirmed too: the hourly readings
  (snapshotClients, every workable claim) were taken inside a person's request whenever the last one was an hour old, so each time
  the hourly job started a little late. Now a request takes them only when the job has missed a run (two hours with none); the
  demo, which has no hourly job, still takes them after an hour. Checks: suite70 "A team lead's Dashboard and Inventory status
  read only their own clients" (no statement behind them returns another client's row; the admin's numbers are unchanged) and
  suite71 "A person's request takes the hourly readings only when the hourly job missed a run". Users notice nothing but speed.
- **QA9-12, Live status: fixed; claims.stats: left.** Confirmed: `team.huddle` read every claim on everyone's list and every entry
  and close of the last 26 hours, then counted them in a loop per person. It now asks the database for each person's counts
  (on the list, left over, high priority, untouched, worked, skipped, closed, first and last entry, each in their own working
  day and shift, passed in as one list), plus the claim each has open. The answers were compared with the old code on a made-up
  floor of 14 billers with day, night and no shifts, at three times of day and on a weekend, for a team lead, a manager and the
  admin, with and without a client picked: identical. Check: suite71 "Live status counts each person's numbers in the database"
  (no claims or entries query returns more than a row a person; a biller's numbers as expected). Users notice nothing but speed.
  claims.stats (11 grouped reads of the same claims) is left: see the suggestions.
- **QA9-14, taking 59 billers off a client: fixed.** Confirmed: each person taken off read their row, every client and the shares,
  and wrote one history line a claim (about 5,300 statements for 59 billers with 80 claims each). Now the people, the clients and
  the shares are read once for all of them, each person's history lines are one statement, and the bell lines go in batches.
  Check: suite71 "Taking many billers off a client at once" (every claim back in the pool with its history line, one history
  statement a person, the shares and people read once, each person told). Users notice nothing but speed.
- **QA9-11, the bell (41 statements, users and clients read 3 to 5 times): left.** Each count is its own helper that reads what
  it needs; sharing those reads needs a request-wide cache. See the suggestions.
- **QA9-13, every non-admin request reads the whole clients table: left.** Who sees which client is worked out from the clients
  table on each request; keeping it needs a cache that knows when a client changed. See the suggestions.
- **QA9-15, digest.dashboard, team.shareOut, stack.lock over 40 statements: left.** Confirmed in part (39 statements for the
  dashboard on a two-client span; the others are of the same order). They are opened rarely (from the Monday email, a reallocation,
  once a month) and stay well under the database's limit for a request on the paid plan; batching them means reworking shared
  helpers for little gain. See the suggestions.

### QA7-01: the work form says "(moved off the weekend)" for a holiday

- **Confirmed.** The hint said "moved off the weekend" whenever the due date moved, holiday or not.
- **Fix.** The hint names what it skipped: the weekend, a holiday, or a holiday and the weekend (`movedOffWhy`).
- **Check.** suite70, "The work form's follow-up".
- **What users notice.** A follow-up moved off a holiday says "(moved off a holiday)".

### Q7-03: the work form refused a follow-up typed in the past

- **Confirmed.** The form listed "a follow-up date from today to a year ahead" as still needed for a past date, while the rule
  (README, Follow-up) and the server replace a past date with the usual 15 days.
- **Fix.** The form does the same as the server: a past date is replaced by the usual date, and the hint says so in amber ("... is
  in the past, so the usual date is used."); only a date over a year ahead holds the save back.
- **Check.** suite70 (`followUpToSave`) and the browser check "The work form: a follow-up typed in the past is replaced by the usual
  date".
- **What users notice.** A past follow-up date no longer blocks the save; the form shows the date that will be saved.

## NEEDS OWNER

Not changed: each is a decision for the owner.

1. **A stranger can lock a named account; wrong passwords are counted per account, not per address.** Anyone who knows an email
   can lock it with five wrong passwords (the person then resets with a code). Recommendation: keep the per-account lock (it is
   what stops guessing) and add a per-address count in front of it, so one address cannot lock many accounts; or unlock by itself
   after an hour instead of needing a reset.
2. **auth.lookup is open and unlimited to the signed-out, and messages show which accounts exist.** Recommendation: limit it per
   address (as the codes are) and give one message for "no such account" and "wrong password".
3. **email.test sends from the company mailbox to any address, without a limit.** Recommendation: admins only, to their own
   address or the company's domains, a few a day.
4. **Passwords are one SHA-256 round, the default pepper is in the source, session tokens are stored in plain text.**
   Recommendation: PBKDF2 (Web Crypto, about 100,000 rounds) rehashed at the next sign-in, the pepper only as a secret (refuse to
   start without it), and store a hash of each session token.
5. **CORS allows any website.** Recommendation: allow only the app's own address (APP_URL).
6. **The three cdnjs scripts have no integrity hash.** Recommendation: add `integrity` and `crossorigin` to each script tag, or
   serve the files from the app itself.
7. **meta.info shows the allowed domains and the sender mailbox to the signed-out.** Recommendation: send them only after sign-in
   (the sign-in page needs only whether codes are on).
8. **claims.eligible stops silently at 20,000 open claims.** Recommendation: say so on Allocate when the cut-off is reached, or
   read in pages.
9. **Rows that fail to write to OneDrive are never retried.** Recommendation: keep the failed rows and retry them in the hourly job,
   with the count on the client's OneDrive status.
10. **Confirm on the live server** that PEPPER, BOOTSTRAP_PASSWORD and SHASTRA_FEED_KEY are set as secrets (not plain variables),
    DEMO is off, and the first-run account no longer has the default password written in worker.js.
11. **Push access.** This round's commits could not be pushed from the fixer's machine (GitHub answered 403 to the push); they are
    on the local branch fx-round3 and need pushing to `claude/nifty-ramanujan-8pd33h` by someone with access.
12. **The Workers plan.** On the free plan a request may run only 50 database statements; the bell (about 40) and a few rare
    actions are near that. On the paid plan the limit is 1,000. Worth confirming which plan the live server is on.

## Suggestions (not done)

- **The bell (QA9-11).** One request-wide cache of the people and clients rows (a map on the request, filled by the first helper
  that reads them, read by the others), then fold the small counts into two or three grouped statements.
- **Every request reads the clients table (QA9-13).** Keep each session's scope with a stamp of the last change to clients, teams,
  shares or the roster (a settings row bumped by every save that changes them); a request whose stamp matches skips the read.
- **claims.stats (QA9-12).** One pass over the claims with conditional sums for the states, follow-ups due, overdue and
  escalated, and the grouped lists (tier, age, class, payer, kind, location) as one `GROUPING SETS`-like union, or a small rollup
  table per client kept up to date by uploads and saves.
- **digest.dashboard, team.shareOut, stack.lock (QA9-15).** Read each span's clients' cards and escalation summaries in one
  statement each instead of a few per client; shareEqually's per-person reads through billerPre, as Allocate now does.

## Results

Build done; lint 0 errors (app and worker; the same warnings as before). `node tests/run.mjs`: all 103 passed (suite70 53 of
53, suite71 17 of 17). Browser: workflows 198 passed, 0 failed; crawl ISSUES 0 (its first run stopped when the browser closed
under it while another check ran on the same machine; run again, it passed).
