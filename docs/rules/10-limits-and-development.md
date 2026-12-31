## Limits and notes

- Demo mode is for trying the app; it is one browser, one tab, no sharing.
- Sign-in has its own limits (docs/rules/06). Put the Worker behind Cloudflare Access if you want SSO.
- Uploads go to the server in chunks of 250 claims; very large files just take
  a little longer.
- Typed text is never cut without a word. Each box takes up to a set length (an escalation's description, comment,
  root cause and actions 2,000 characters; a claim note or feedback 4,000; a desk comment 2,000; a Team status
  comment 500; names 120 to 160; a work entry's Denial 200, REF and CLM# 80, a typed Source 40 and the pre call
  check's own words 300; a desk's check / EFT number or batch ID and Inventory Status 80, Bucket, Claim Type, Type and
  Adjustment reason 60, Payment type 40; a first or last name 60; a team task's name 160; a client's short code 12). The longer boxes count the characters as the text nears the limit, and text over
  it is refused with a message naming the box, so nothing is saved until it is shortened. A file name over its limit
  (200 characters) is shortened before its ending, so a .pdf stays a .pdf.
- Timely filing is modelled with the common 90-day window; the appeal filing
  limit prompt starts at 360 days. Both live in `index.html` (`urgencyOf`).
- Not carried over from the previous Brahmastra: the departmental TAT boards,
  OneDrive / Microsoft sign-in, and the feedback widget.

## Speed and safety behind the screens (owner, 27 Dec 2026, server 2.242.0 / page 2.281.0)

The owner sent a list of 32 app improvements: "Add whatever you can add, and if anything you are not adding let me know why".

- **A save sent twice counts once.** The saves in ONCE_OPS (notes, desk steps, files, escalations, tasks, doubts, feedback, uploads) go
  with their own key. When the connection drops after a save, the page sends it once more by itself, or the person presses again, with the
  same key, and the server gives the first answer (table once_keys, kept two hours). Any other save is never sent again by itself.
- **Too many requests:** 600 a minute for one person, 1,500 a minute for one network address before the sign-in; more gets "Too many
  requests in one minute". Counted by Cloudflare ([[ratelimits]] in wrangler.toml).
- **Waits have an end:** the page waits one minute for a read and three for a save, then says so. A read is asked once more when the
  connection drops. An outside server (OneDrive, Shastra, Drishti, email) that does not answer five times in a row is left alone for 30
  seconds, so nobody waits 20 seconds for each call.
- **Speed**, at the end of Manage > Data health (admin only): for each action, how many answers, half within, 95 of 100 within (red over
  2 seconds) and server errors, today or the last 7 days. Counts only (table op_speed, kept 30 days; a copy of the server that Cloudflare
  stops can lose its last minute).
- **The server's log** is kept by Cloudflare for up to 7 days (Workers > brahmastra-api > Logs): slow, refused and failed actions and the
  scheduled jobs. No request details, no network addresses; quoted text, emails and long numbers are taken out of error words (errText).
  Tracing stays off: it would keep the full address of every OneDrive call, with client and file names.
- **Loading** shows grey lines where the rows will be; another page opens with a short fade (neither moves for people whose computer asks
  for less motion). A tab in the background asks for its counts every fourth time only.
- **Live check** (.github/workflows/live-check.yml): after every push to main it waits until the live server and page are that release and
  answer; red means they are not. Going back is by hand: Cloudflare > Deployments > Rollback, or Revert on the pull request.
- **Not added, on purpose:** Redis, load balancing and a job queue (Cloudflare and the scheduled jobs do this), Argon2id (not in
  Cloudflare's crypto; PASSWORD_PBKDF2 is the strong way here), cookies (the sign-in lives in one tab, the owner's rule), WebP (hardly any
  pictures; Outlook may not show it), showing a save before the server has it (claims and money: two people can act on one claim).
  (Check: suite226.)

## Every workflow change is tried live (owner, 30 Dec 2026, server 2.294.0 / page 2.344.0)

The owner: "if any workflow is added, that should be implemented on real claim and real time telling". Tests on demo data went page by
page and missed what breaks between two roles.

- **The rule:** a workflow added or changed is added to the workflow test in the same change (`WFT_WALK`, `WFT_CLAIMS` in
  worker.js; suite272 runs all of it on a pretend OneDrive). After the merge the live site runs the test by itself. The owner is told "it's
  live" only when that live run says **All right**. When it says something is wrong: fix, merge, and the whole test runs again.
- **A step can be cut off** (2.299.0): the server may stop in the middle of a step. The step is then done again at the next minute, with the answers
  it already got (`X.as` keeps them), and a note says so. Suite272 4c cuts off every step once: a new step must pass that too, so write to the
  database only through `X.as`, or in a way that can be done twice.
- **Its made-up people stay out of real lists** (2.303.0): a new list of people that a real person picks from, or that goes into a real Excel,
  goes through `noTest(rows, id)` (id = the client's or the reader's). Suite272 4d checks it.
- **One at a time** (2.317.0): the every-minute job can start again while the one before is still on. Whatever writes or cleans test data holds
  `wftLock`, and calls `hold()` before it writes. Suite272 4e checks it.
- **What it does:** three test clients (REC way: two sheets; NAEC way: upload and assign; all others: one sheet), made-up people and
  made-up patients called "Testpatient". Real Excel files in OneDrive, the real 5 minute read, and each step done as that person: submitter,
  Submission team lead, AR, Posting, audit. After each step: is the claim with the right person, does everyone see the same count, does a
  person without access see nothing.
- **Real claims are never touched.** Every write is on a row whose id starts with `wft-` or belongs to a test client. At the end all of it
  goes away, the Excel files too; only the audit log lines stay. No email is sent to a test person.
- **When:** by itself within a minute of a new server release, or Manage > Workflow test > Run it now (admin only). About 70 minutes. A
  wrong result rings the bell of the admins, and turns the Live check on GitHub red (it reads `workflow_test` on `/health`: only the release,
  the state and which step is wrong; never a reason, a client or a person). `WORKFLOW_TEST=off` in the Worker's variables stops it.
- **Real clients** at the end of the page, and by itself once a day: open claims with nobody, with someone who left, or with someone not on
  the client card; people on the card who cannot open the client; rework that is in the pool or with someone else; closed or waiting claims
  open for allocation; notes that end where an old limit was; a status or a column change saved over an hour ago that is still not in the
  Excel, and ledgers the last read of which failed. Only read. A bell line to the admins when it is worse than the day before.
- **A bug test finds and fixes** (owner, 30 Dec 2026). It always compares the same count on both people's pages, long texts to the last
  letter, and what an upload does to closed and waiting claims.
- **What it cannot see:** how a screen looks. A changed screen is still opened once in the browser.
  (Check: suite272.)
- **Saved is not done** (owner, 30 Dec 2026: the action was done in the app, the Excel never changed). A change that must reach a file is
  read back from the real file: every sheet, this month's and next month's (`WFT_COLS`, `WFT_COLS_BACK`, `WFT_COLS_TWO`).

## Development on this PC

`dev/serve.ps1` serves the folder on http://localhost:8787 and
`.claude/launch.json` lets Claude Code start it. The Worker runs in the page in
demo mode, so changes to `worker.js` are tested the same way; the production
Worker is the same file.

The app's code is `app/app.jsx`. After changing it, build once (Node 20+):

```
cd tools
npm install          # once
node build.mjs       # writes app/app.js and stamps index.html with its version
npm run check        # build current, lint, API checks, every page for every role
```

Commit `app/app.jsx`, `app/app.js` and `index.html` together. GitHub runs the
same checks on every push (Actions › Checks); a red check means something would
break for people. The browser pass needs Chromium: `npx playwright install
chromium` once (or set `CHROME_PATH` to an installed Chrome).

#### No text runs over the next column (owner, 15 Dec 2026)
- On every page, for every kind of user, no text spills out of its table cell, card, box, badge or button onto the next one. Long text wraps or is cut with "…". The browser crawl checks every page it opens and fails on "text spills out". (Check: crawl.cjs.)
