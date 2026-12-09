# Purview Brahmastra

Claim allocation and follow-up console for the AR team.

A **team lead** sets up clients and their locations, uploads inventory
(fresh, or previously worked), and hands claims out to billers using the
Revenue Doctor's prioritisation rules. A **biller** sees the day's
allocations in priority order, opens one claim at a time, records the SAAG
entry (Status › Sub-status › Action, with the bucket) and the standard note,
and moves on. Every entry is kept on the claim's profile, can be edited at any
time by its author or a team lead, and can be exported as one cell per note.

## Files

| File | What it is |
|---|---|
| `index.html` | The page: settings, styles, and the script tags. Host it anywhere static: GitHub Pages, Cloudflare Pages. |
| `app/app.jsx` | The app's code (React with JSX). **Edit this**, then run `node tools/build.mjs`. |
| `app/app.js` | Built from `app/app.jsx` by `tools/build.mjs`; what browsers load, so they no longer compile the app on every visit. Never edit it by hand. |
| `tools/` | The build and the checks (`npm run check` there): build up to date, lint, the API checks in `tools/tests`, and a browser pass over every page for every role in `tools/browser`. They run on GitHub for every push (`.github/workflows/checks.yml`). |
| `worker.js` | The API: a Cloudflare Worker on a D1 (SQLite) database. One file, no build step. |
| `lib/saag.js` | The SAAG matrix (8 statuses, 96 sub-statuses, 50 actions, their Effective Matrix), generated from the SAAG Claim Entry Tool workbook. |
| `lib/denial-library.js` | The denial library from Purview Gurukul (72 denial scenarios: meaning, questions for the payer, next steps). Drives the "Suggested next steps" panel. |
| `lib/local-backend.js` | Demo mode only: runs `worker.js` inside the browser on SQLite-in-WebAssembly so the app works with no server. It refuses what Cloudflare's D1 refuses, with D1's own messages, so the demo and the API checks fail where the live app would. |
| `lib/msal-browser.js`, `lib/msal-redirect-bridge.js` | Microsoft's MSAL 5.22 (as shipped in the previous Brahmastra) for the OneDrive picker. |
| `dev/build-saag.ps1` | Regenerates `lib/saag.js` from a new copy of the workbook. |
| `dev/build-denial-library.ps1` | Refreshes `lib/denial-library.js` from Gurukul's `index.html`. |
| `dev/serve.ps1` | A tiny local web server (PowerShell, no Node needed) for trying the app on a PC. |
| `wrangler.toml` | Tells Cloudflare how to deploy the Worker: its name, the D1 database binding and the plain variables. Used by Cloudflare Workers Builds on every push. |

Claim files are never committed (see `.gitignore`).

## Try it in two minutes (demo mode)

Demo mode is on whenever `API_BASE` in `index.html` is empty. The API runs
inside your browser and the data stays on that one device (IndexedDB). Use a
single browser tab for the demo.

1. Open the app through a web address (GitHub Pages, Cloudflare Pages, or
   locally: `powershell -ExecutionPolicy Bypass -File dev\serve.ps1` then
   http://localhost:8787/). Opening the file directly from disk does not work,
   because browsers block the module loads.
2. Sign in as `supervisor@purview-healthcare.com` / `brahmastra-demo`, or press
   **Load sample data** to get three billers (Aisha, Rohan, Priya, same
   password), two clients with locations, fresh and previously-worked
   inventory, and a first allocation.
3. Sign out and sign in as `aisha@purview-healthcare.com` / `brahmastra-demo`
   to see a biller's day.

**Reset demo data** on the sign-in screen wipes the demo database.

## Go live

### 1. The API (Cloudflare Worker `brahmastra-api`)

The Worker is deployed by **Cloudflare Workers Builds** straight from this
repository: the Worker's **Settings → Builds** is connected to
`Purview-Healthcare/brahmastra` (branch `main`, deploy command
`npx wrangler deploy`). Every push to `main` therefore updates both the site
(GitHub Pages) and the API (Cloudflare) within a couple of minutes; the build
log is under the Worker's **Deployments** tab.

`wrangler.toml` carries everything the build needs: the Worker name, the D1
database binding `DB` → `brahmastra` (its `database_id`), and the plain
variables `BOOTSTRAP_EMAIL` and `ALLOWED_DOMAINS` (`*purview*` = any email
domain that contains "purview"). Secrets are not in the repository; add them
once under **Worker → Settings → Variables and secrets** (they survive every
deploy):

- `PEPPER` (secret, **required** since 2.121.0): any long random text, mixed into every password hash and
  sign-in code. Accounts created before it was set keep working (their hash
  is upgraded at their next sign-in), but do not change it once set (passwords made with the old one no longer
  match: people then reset with Forgot it?). With `DEMO` off and no `PEPPER` (or the default one written in
  `worker.js`), every sign-in operation answers "Sign-in is off: the server's PEPPER secret is not set" until it is
  set; people already signed in keep working.
- `PASSWORD_PBKDF2` (plain variable, optional): `on` keeps passwords as PBKDF2 of 100,000 rounds (see Security below)
  from each person's next sign-in. Leave it off on the Workers **Free** plan: one PBKDF2 takes about 20 ms of
  processor time and the Free plan allows 10 ms a request. Turn it on once the Paid plan is confirmed.
- `BOOTSTRAP_PASSWORD` (secret, optional): the first team lead's first
  password. Without it the first team lead is
  `supervisor@purview-healthcare.com` / `brahmastra-setup` and must change the
  password at first sign-in.

`https://brahmastra-api.<your-account>.workers.dev/health` answers
`{"ok":true,...}` once the Worker is live. The tables are created on the first
request, and later versions add any new columns on their own.

To set it up again from nothing: **Workers & Pages → D1 → Create database**
(`brahmastra`, copy its id into `wrangler.toml`), **Create → Worker**
(`brahmastra-api`), then **Settings → Builds → Connect** to this repository.
Without Workers Builds you can also paste `worker.js` into the dashboard
editor and add the D1 binding by hand, or run `npx wrangler deploy` locally.

### 2. Point the app at it

In `index.html`, near the top:

```js
window.BRAHMASTRA_CONFIG = {
  API_BASE: "https://brahmastra-api.<your-account>.workers.dev",
  ALLOWED_DOMAINS: ["purview-healthcare.com", "purviewservices.com"],
};
```

Commit and push; GitHub Pages (or Cloudflare Pages) serves it. The site needs
`index.html` and the `lib/` folder.

### 3. First sign-in

Sign in as the admin (**Access Admin**, a code to the admin mailbox) or with the
bootstrap team lead, connect Purview Shastra (**Straight from Purview Shastra**
below) so everyone comes in from the roster, then add **Clients** and upload
**Inventory**. Nobody is added by hand on the Team screen: people find their name
on the sign-in screen and choose their own password the first time.

## How it works

### Roles

- **Team lead**: Live status, Dashboard, Inventory, Allocate, Claims, Team, Clients, SAAG,
  Reports, and a day list of their own.
- **Biller**: My day (the allocations, one claim at a time, and **My stack** once a month
  is locked) and My work (their history).
- **Admin** (`ADMIN_EMAILS` in `wrangler.toml`, signs in with an email code):
  everything a team lead has, plus the **Roster** screen.

### Roster (Purview Shastra)

The roster comes only from Purview Shastra (below); there is no file upload. People are
matched by Emp ID (then email, then name) and their department, projects, manager, status
and date of joining are kept. A name alone is used only for an account with no Emp ID and
no other email, and only when no one else in Shastra has that name, so a new joiner never
takes over the account of a namesake or of someone who left. People are changed in Shastra,
not in Brahmastra: a team lead can correct a team member's details on Team until the next
roster load, but only the admin can make someone a team lead or change an SME's designation.
Two Shastra rows with the same Emp ID (or the same email) are both skipped until Shastra is
fixed: neither takes an account, nobody they point to is switched off meanwhile, and the sync
result (and, the first time, the audit trail) names them.
Who someone reports to is Shastra's "reports to" name (an Emp ID or email there is used as it
is). A name that two people in Shastra have is never guessed: whoever reports to it keeps the
team lead or manager they had (someone new gets none), the sync's warnings name each of them,
and the Roster page (and, the first time, the audit trail) says two people share that name, so
it must be fixed in Shastra.

- Agents become billers; SMEs, Team Leads and Sr Team Leads become team leads
  for their own projects; Assistant Managers, Managers and Sr Managers become
  team leads for their projects and every project of the people below them;
  the Vice President sees every project (an Assistant Vice President too, under that
  title; RACI's fixed Informed place is the Vice President's). CEO, Director, HR, IT, Administration,
  QA, MIS and Tech Support get no access, and nor does anyone only on Eligibility
  Verification, PCC, Credentialing or Reporting (not worked in Brahmastra; they are
  switched off).
- The top bar stays one row: **RACI** first, then SLA (Drishti and the scorecard, one
  click away all day), Sasha's Third Eye, Live status, Dashboard and Claims sit
  in front, the rest is grouped under **Work** (Needs attention, Posting & submission,
  Inventory & allocation, Escalation tracker) and **Manage** (Team, Note templates, Clients &
  locations, SAAG reference, TFL / AFL, Roster for admins, Audit trail for admins and the VP). Client 360 is not on
  the menu: it opens from **Dashboard › Client 360 report › Open Client 360**, a client's name or link, or Ctrl+K. The Live
  status tab counts its two lists, the open escalations (Escalation tracker) plus the claims flagged by billers waiting for
  an answer, red once one of them is past its time; the attention and hand-off counts show on the group button while it is closed.
- The view follows the Shastra department and "also in" departments: anyone on AR
  gets the AR screens; Posting and / or Submission people (team leads too) get
  only their desk: dashboard, hand-offs, the claims sent to them, no SAAG,
  inventory or allocation. The server holds them to it whatever the screen: no AR
  Inventory report, claims pool, Needs attention, My day, Live status (nor its
  not-logged-in alert, Out today, Rebalance or Reallocate equally), Team status,
  coaching cards, AR entries or Client 360 report, and no excluding or
  reprioritising claims; Search, Claims
  and the claim profile give them the claims sent to their own desk (and every
  claim of a client they are set responsible for), the Past TAT list, its
  reminder emails and the bell's Past TAT lines their own desk's tasks only (never AR's Needs attention). Someone Shastra moves off AR gives
  their AR claims back to the pool, as when someone leaves; someone Shastra moves to another client (another
  project) gives back the claims of the client they no longer work. So does someone a team lead takes off a client's
  team, someone whose responsibility for a client goes to another person, and the people of a roster project that is
  matched to another client (a client left with no roster project loses the project's people from its team too),
  unless the client is still theirs another way.

#### Client 360

**Dashboard › Client 360 report › Open Client 360** (or **Open Client 360** on a client card, a client's name on the RACI page, or Ctrl+K) shows one
client on one page, for team leads, managers and the VP (and anyone a client is shared with, read-only):

- a health line (**On track / Needs attention / At risk**) with the plain reasons: over-90 above the 15% target, SLA
  below 90%, claims past or near timely filing, escalations over 24 hours, old requests waiting on the client,
  many missed tasks;
- AR balance (against a month ago), over 90 days (a share of the money owed, its dollars the same money: credit balances
  are left out, as on the Dashboard), the SLA score (the one the scorecard, the Portfolio and the digest show: Drishti's
  for a month Drishti has scored, the score typed at month-end for a month it has not), collected (from payment posting
  hand-offs, against the period before), dollars waiting on the client, dollars at timely-filing risk;
- AR and the over-90 share of the money owed by month (Brahmastra keeps one reading a day, so the trend fills in by itself);
- denial and rejection reasons from billers' entries, in dollars (each claim's balance once, however often it was worked);
- every request waiting on the client, how long (since it was sent to the client, else since it was paused), longest
  first, whether it was sent, and the client's average reply time; its "oldest" (and the health reason and the Monday
  digest's) is the longest any request has waited;
- escalations, missed tasks, entries made, RACI;
- the **month-end checklist** (inventory uploaded, internal reports reviewed, AR Inventory sent to the SLA
  scorecard, client pack built, SLA scored with its score, pack sent), each with a due working day of the next
  month, never later than the 5th (month end closes on the 5th); it opens on last month while any of last month's
  steps is not done, else on this month (a client added this month has no last month to close); inventory and the
  scorecard step tick by themselves; a score typed for a month Drishti has scored gives way to Drishti's, and the
  step says so;
- the **client call log**: calls, emails, meetings, notes and the next call with what to prepare (up to 2,000 characters
  an entry: the box counts them, and a longer entry is refused, never cut).

**Client call pack (PDF)** prints the page or saves it as a PDF for the meeting. Changes to the log and the
month-end checklist are kept in the audit trail.

#### Dashboard › Client 360 report (present it, edit it, send the PDF)

The client report is Brahmastra's own, built from Brahmastra's data: nothing is exported or uploaded. It follows
Sasha's Third Eye's client report (its `client.html`) page for page and rule for rule; Third Eye itself is not
changed and keeps working on its own address. Team leads and above, for their own clients.

**It starts with the data and the dates.** Opening the tab shows the start screen:
1. **Data.** EV production is the one thing to upload, because Brahmastra does not do eligibility checks: *Upload EV
   from OneDrive* reads the file in the browser, finds its columns by their usual names (date of the check, DOS,
   insurance, status or verification type, action, done by, account, comment) and shows what it found before
   *Save to the report*. The patient's name, birth date, member ID, phone and address are never read. Each date
   column is read in one order: once a date such as 13/10/2026 shows the column is day first, 05/10/2026 is 5 Oct. The rows are
   kept for the client (and location), so the whole team sees the same EV page; a new file for the same dates
   replaces the old rows (in each month it has checks in, from its first to its last check there), and *Remove* takes
   a file out. Below, everything Brahmastra fills by itself is listed with
   the figure each page will show (or "nothing in these dates; the page is left out").
2. **Dates.** Monthly, Weekly or Custom, whether to compare with the period before, and the location.

**Create dashboard** opens the report. *Made before* reopens a period the team already made in one click, and
*Change data or dates* on the dashboard goes back to the start.

**Pages** (1280 x 720, like slides), in this order everywhere (the pages list, Present and the PDF): Cover (with the
client's logo), Executive summary, EV, Submission, Rejections, Payment posting, Inventory analysis, Inventory
breakdown, AR production, Denials, Top denials: RCA and Client assistance. A page with nothing in the period shows
greyed out in the list and stays out of the PDF and Present (the period before alone, which the comparison reads,
does not count).

**Where the figures come from**

| Page | From |
|---|---|
| Inventory | the claims open in AR at the end of the period against the end of the period before (aging from the date of service: 0-30 ... 181-360 and 360 plus, Future DOS for a date of service typed in the future, and Unknown age for a claim with no date of service or age), and where the claims open at the period before went: AR close (closed by AR), AR close · sent to Posting (the entry's hand-off, whatever the milliseconds between it and the entry), Posting close (posted and closed), Pending Submission, Submission close · AR follow-up (a submitted claim comes back to AR for its follow-up), Excluded |
| AR production, Denials, RCA | billers' work entries in the period (SAAG status, sub-status, action and bucket); a claim with no entry is *Not worked yet*; a claim worked twice counts once, at its latest entry, in the KPIs, the charts and the filters (a filter picks claims by their latest entry, so a clicked bar matches the KPIs; the line under Claims worked gives the work entries); Denials and RCA count, of the same claims AR production shows with the same filters, those with a denied entry in the period, each by its latest denial (a denial reason picked on the page picks by that denial's reason), and the denial rate is of AR production's claims worked; rejections read from the AR entries count the same way |
| Submission, Rejections, Payment posting | the Submission, Rejections and Payment posting desks (posted amounts and check details from the posting proof); the rejection rate is of the claims submitted in the period (of the claims worked for a client with no Submission records), and a period with no submission has no rate |
| Client assistance | requests sent to the client, with their reason and whether they were answered; a request counts in every period it was waiting, however long ago it was sent |
| EV | the EV production file uploaded on the start screen (verifications, insurance wise, verification type or status) |
| Executive summary | the headline of each page and the six-month AR and collections trend; always the whole client (the page filters do not apply to it) |

**Inventory at a past date.** Brahmastra keeps a snapshot of every client's open inventory (every hour, by the hourly job, or by
the next page that needs one when the job has missed a run; and after each upload; month ends and Sundays are kept, other days for 45 days). Today's inventory is live.
For a date before the snapshots started, the inventory is rebuilt from the claims' history (claims loaded by then
that had not yet been closed, excluded or sent to a desk) and the page says so.

**Money owed, as on the Dashboard.** Over 90 days, older than 120 or 360 days and every share of money on the
inventory pages (age groups, payers, status, actions) are of the money owed: credit balances are left out (the page
says how much), a Future DOS claim is owed but never old, and a claim with no age is never counted as old.

**Third Eye's rules, kept as they are:** periods by month, week (Monday to Sunday) or custom dates, each compared
with the period of the same length before it; working days Monday to Friday (here with the Shastra holidays left out
too, as the TAT clock counts them); payer names merged across spellings;
the Pareto rule (the reasons that make 80% are highlighted, the long tail folds into *Other*); the movers insights
(a change counts at 3 claims or $500 and 5% of the total); the top denial set for the RCA (the 80% set when it has
3 to 6 reasons, else the top 3 or 5); closed, rejected, denied and paid read the same way as Third Eye reads them.

**Interactive, like Power BI.** Hover any bar for its figures; click a bar, a slice or a row to filter the page
(Shift+click adds to the filter), or use the filter buttons; **Same filters on every page** keeps them when you
change page. Each chart switches between claims (#) and dollars ($) and can show its table (amounts with their
cents, so its Total is the sum of the rows shown). **Claims behind this
view**, under the page, lists them with search and CSV; click one to open the claim.

**Editing (team leads and up).** Click any title or insight line to change it, remove a line or add your own; fill
the RCA and the plan per denial reason, the asks of the client and the focus for next period. Edits are kept in
Brahmastra for that client, period and location, so the whole team sees the same report, and each save is in the
audit trail. Nobody's change is lost to someone else's later save: when another team lead saved the same page after you
opened it, your change is not saved, the page says who changed it and when, and shows their version so you can make yours
again. Untick a page under **In PDF** to leave it out of the PDF and Present. **View as client** hides the editing.
**Add the client's logo** takes a PNG, JPG or WebP from the Purviewautomate OneDrive (shrunk to a small image).

**Present** shows the ticked pages full screen (arrow keys move, C clears the filters, Esc leaves).
**Download PDF** gives one file with one widescreen page per ticked page, in the order above, always the full picture (no filters); **PDF of this view**
appears when filters are set and prints the pages with them. The PDF is saved from the browser's print dialog
(Save as PDF), named after the client and the period.

#### Live status: what everyone is on now (team leads and up)

**Live status** is the floor right now, refreshed every 30 seconds while the tab is open. Filters: client (and
location) and **team lead** (assistant managers, managers and the VP; a team lead sees their own team). On top,
**Needs you** lists escalations, client requests to send and missed tasks; then in today, working now, idle now,
worked today against the target, closed today and **left over** (allocated before this shift and not worked) split
into **high priority** (the High tier) and other. Worked and closed today count the whole day from midnight IST,
entries before the shift time too, as Team status and My day do (a night shift's count to the day it began).
The floor's day is each person's own working day too: at 02:40 on a Saturday a Friday night shift still under way is
Friday, so the cards give its target and do not say weekend; on Monday at 01:00 a Sunday night shift has no target while the
day shift's Monday does. Left over counts an urgent claim whatever its follow-up date, as My day's ready to work does.
Closed (here, on Team status and in the claims activity) counts a claim on the day it was closed, as Inventory status
does, and a biller's closed only the claims their own entry closed, never one a team lead closed later; a claim Posting
closes after the biller's Need to Post entry is that biller's close, on the day of the entry.

- **Working now** (on the floor now): each biller with their **Shastra** status (below), their status in Brahmastra (working, **idle**
  after 30 minutes without an entry in their shift, not started, out today), the claim they have open with its client, payer and balance and how long they have
  been on it, or, with no claim open, the claim they last worked (in the last 7 days) with its client and how long ago (the claim
  number opens the claim; a claim of a client that is not yours shows only as another client's claim), pace today against their target, on desk, closed today and left
  over. Managers and above see the billers grouped by team lead: each group opens and closes (a closed group shows
  working, idle and on desks), **Expand all** / **Collapse all**, or **One list**. Click a biller's name to open
  **their claims**.
- **Open escalations**: the Escalation tracker's open escalations on your clients (and the client, location or team lead
  picked), the red ones first, then the oldest first: the client, the SR number (and the claim number when it has one), who logged it and how long ago, and
  the working hours it has been open. Red as in the tracker: open over 24 working hours with no reason given yet, or past
  the expected close date.
- **Flagged by billers**: the claims billers flagged for the team lead that still wait for an answer, as in Needs attention,
  the red ones first, then the oldest first: the claim number (it opens the claim), client, who flagged it and how long ago, and the working hours waiting; red past
  the 48 working hours, not while it is on hold. The **Live status** tab counts these two lists, red when one of them is red.
- Below the floor: unassigned claims, claims with Posting / Submission and follow-ups due today.
- Posting and Submission people are not on the floor: they have their own desks.
- **Shastra**: each person's attendance in Purview Shastra now, read every 2 minutes with Shastra's own rules
  (the day rolls at 05:00 IST, late is 10 minutes past the shift start, Saturday and Sunday are the week off unless
  Shastra says otherwise): **Present** or **Late** with the time in, **On break**, **Logged out**, **Not in yet**,
  **On leave** (or week off, holiday, comp off, also when marked on the person's own attendance), **Not joined yet** (marked
  so, or a date of joining still ahead) and **Not logged in** in red once someone has no punch in an hour after their
  shift began. On a working day someone Shastra has out (any of those days off, or marked absent) who has done nothing
  here today counts as out, as with Out today: not in today, not in the day's target, never behind, and **Rebalance**
  shares their claims. Needs `dev/shastra-live-feed.sql` run once in Shastra's Supabase (the same key as the roster feed).
- **Not logged in** alert: the person's team lead (and the team leads of their clients) get a pop-up on whatever page
  they have open, a red line on Live status, an entry in the bell and, once they allow it, a notification on their
  computer while Brahmastra is open. Managers, the VP and admins see the bell. The pop-up shows the claims on their
  desk not started (and how many are high priority) and exactly how they would be shared, with **Reallocate equally**,
  **Mark out only**, **Remind me in 30 min** and **They told me · dismiss** (for everyone, for the day).
- **Reallocate equally** shares the untouched claims (assigned, not started) of each client between the people on
  that client's team who are logged in to Shastra and not marked out: the same number each (the extra one to the
  lightest desk), highest priority first. Claims they already started stay with them. They are marked Out today
  (*In after all* gives the day back). **Rebalance**, for someone marked **Out today**, follows the same equal rule.
  A claim of a location with its own team (Locations) goes to the people of that team who are in, as the allocation
  does; to the client's team only when none of them is in.
  Each move is in the audit trail and on the claim's history.
- **New claims notice**: whenever claims are given to a biller (Allocate, reassigning, Rebalance, Reallocate), they
  see "N new claims were allocated to you" at the top of their screen with who gave them and why, in the bell and,
  once they allow it, on their computer. *Open my list* or *OK* closes it.
- **Out today** marks someone absent with a reason (**Half day** counts 4 hours of floor time on Team status). The mark,
  and a dismissed or snoozed not-logged-in alert, hold for the person's working day: a night shift's is the day it began,
  until it is over, so they are not lost at midnight and the alert does not come back at 05:00 for the same missed shift.
  The allocation reads the mark the same way: a night-shift biller marked out at 03:00 gets no claims.
- The **coaching card** (entries a day over 30 days against target, skips, carried over, escalations, hand-offs sent
  back, average note length, days out, the statuses they enter most, and **1:1 notes** that team leads and up see and
  the biller never does) opens from **Search** (Ctrl+K) on a biller's name. QA scores stay in Sasha's Third Eye.
- **Manage › Note templates**: text for RCA / findings, for every client or one, written by team leads and up.
  Billers pick one from **Insert a template** above the RCA box. Any team lead and up may edit or remove any template,
  and every change shows: each template says who changed it last and when, and opens its timeline (added, each edit with
  the old and the new title and text, removed, restored, with who and when); a removed template stays under **Removed**,
  with who removed it and when, and can be restored; every change is also in the audit trail.
- On **Work this claim**, a biller sees the three SAAG combinations the team used most in the last 90 days for
  that payer (or the client when the payer is new); one click fills status, sub-status, action and bucket.

#### Dashboard: Team status, Inventory status, Client 360 report

**Dashboard** has four parts: **Team status**, **Inventory status** (every client's account at a glance, below),
**Client 360 report** (pick the client, then its report pack: the *Dashboard › Client 360 report* section
above) and **Stack report** (each person's month in points and a Stack from 5 to 0, below). Team status and Inventory status share the filters client, **team lead** (managers and up) and the dates:
**Today, This week, This month, Custom**. Every page takes today, its weeks and months and the latest date it allows
from India's clock (IST), whatever the computer's own time zone, and shows times (notes, history, last entry, the
downloads) in India's time too. The server does the same when a request carries no day: it takes India's date, never the
UTC one (which is a day behind from 00:00 to 05:30 India time).

**Team status** is Sasha's Third Eye's Team Status, built from Brahmastra's own entries and the Purview Shastra
roster, grouped by team lead (no Emp ID):

- **Leavers (2.121.0)**: someone who left in the dates picked (This week, This month, or dates) stays on Team status for the days
  they worked, with "left <date>" under their date of joining (Shastra's exit date, else the day they were switched off): their
  target and days count up to that day only. Today shows only the people here today. The Stack report keeps them for the month
  the same way (their days in the month up to the day they left). Until 2.121.0 they dropped out of both.

- **Status** and date of joining from Purview Shastra: Production, Training, OJT, Serving notice, Sabbatical.
- **Ramp-up**: Training and OJT are due in production 6 weeks from their start (the start date kept on Team status,
  otherwise the date of joining), or on the date the lead agreed. People past it show in a red banner.
- **Attainment**: entries against the target (the daily target for each working day in the dates from the date of joining, in the team range figures too; a half day counts
  half, other days out count nothing; Purview Shastra's attendance decides half days, leave, week offs and a day worked
  on a Saturday, Sunday or holiday: marked Present or Overtime there, it gets the day's target and 8 hours of floor
  time like any working day; Brahmastra's Out today marks fill in the days Shastra has no record of). It counts the days already finished (up to yesterday), so a day still under
  way does not count against anyone; with only today picked, it is today's. **Today** is each person's own working day
  now: at 02:50 a night biller's Today is the shift that began the evening before (worked, closed and target), as My day and
  Live status show it; dates picked (or This week, This month) are calendar days. A night shift (one that crosses midnight)
  counts to the day it began, its hours and entries, until an hour and a half after it ends (05:00 IST at the earliest),
  so that day is not finished while the shift is still running. Production people under 90% are
  **below the mark**; Training and OJT are **in ramp-up** and not judged against it. Claims worked, **team task
  items** done (Needs attention › Team tasks, below) and **extra production** (work done outside Brahmastra, from a
  team lead's file in OneDrive: *Dashboard › Stack report*, below) all count toward it: the line under it says how
  many of each ("250 claims + 40 extra").
- **Tasks**: the team task items each person marked done in the dates (by the day of the update, the night shift's early
  hours counting to the day before, as for claims), with how many tasks they worked and completed. The CSV has
  **Task items**, **Extra production** and **Tasks completed**, and its count for the attainment is claims plus task
  items plus extra production.
- **Floor time needed**: 8 hours a working day, 4 for a half day. **On floor** comes from Purview Shastra (finished
  shifts with breaks taken out; a shift still open counts up to now) and shows **met** or **short** on the finished
  days. A day Shastra has not answered for (it was down) is not judged: it shows as **not known**, never as 0 hours,
  and is left out of the floor time needed; so is a finished day whose only figure Shastra sent while the shift was
  still open (the day's attendance still counts for the target). **Idle** is what Shastra Guard saw while the person was punched in, breaks left out: no movement plus screen
  locked (the split is in the tooltip and the CSV). **Breaks** is the break time Shastra recorded on the days with
  floor time, with the average a day and the days over the hour Shastra allows (the KPI and the CSV carry it
  too). People with no attendance in Shastra for the dates, or no Guard
  machine linked, are listed under roster checks. Until the feed is set up (below) they show –.
- **Left over** now, with how many are high priority, and a **note** per person: start, due in production (or plan
  end) and a comment, seen by every lead who sees that person and kept in the audit trail.
- **Suggestions** in plain pointers, from the same figures: **Do today** (past the ramp-up date; 3 or more high
  priority claims left over, or rebalance them when the person is out today, by Shastra's attendance for today or an
  Out today mark; attainment under 60% on the finished
  days; on the floor under 75% of the time needed), **This week** (attainment 60 to 89%; due in production within 7
  days; floor time short; idle 1 hour or more and at least 10% of their floor time; absent, sick or marked out 2 days
  or more; 1 or 2 high priority left over) and **Keep going** (100% or more with nothing flagged, and a teammate they could help). Each
  says what we see and what to do. **Copy for my 1:1s** copies them.
- At the bottom, **performance by status** and **roster checks** (no date of joining, no team lead, names that
  appear twice; fixed in Purview Shastra). **CSV for supervisors** downloads the table.

Click **allocations** under a person's name for what was allocated to them and what they worked in the dates
(the list My day & reports used to have), filtered to that person, with its CSV.

#### Dashboard › Inventory status

For team leads and above (a team lead sees their own clients, a manager their span), **Inventory status** shows all
of them, or one client: **where the inventory stands** (each open claim in one stage, and what was closed this
month), what is **pending with the desks and team leads**, the **age of the workable AR** against the over-90 target,
the **pace to clear** (**days to clear**: claims still to work divided by the team's entries a working day over the
last two weeks; a client nobody worked shows that instead of a made-up number), the **SLA checks** the inventory
answers today with Drishti's last scorecard (the average with the green, amber and red count, or the client's score),
and **to meet the SLA this month, do these first**. Then **by client, worst first**: health, team lead, where its
inventory stands, workable AR, over 90, overdue, waiting, days to clear, the **SLA score** from Drishti with
**scorecard ›**, and what to do first; click a client for its own stages and do-first list. A client's SLA score is
its last finished month in Drishti; for a client Drishti has only weeks for, it is the last week's score, and the page
says so ("week of 2 Nov 2026"). Below, the **claims in detail**
(by client and location, value tier, age, status, buckets after work, SAAG statuses, payers, time on calls; click a
bar to narrow the charts), then:

- **Managers side by side** (the VP, admins and managers): clients, people under them, entries and skips by their
  people, missed tasks, escalations over 24 hours and SLA average (Drishti's, as in the SLA score average above;
  the scores typed at month-end when none of the manager's clients is scored in Drishti), for the dates. The VP sees every manager, a
  manager their own line.
- **Data freshness**: inventory older than a week, last month's SLA not scored after its due day (until it is
  scored), a failed or late roster sync.
- **Audit trail** (admins and the VP): who shared a client or took it back, changed the RACI, who gets feedback, a
  client, a responsibility, settings, a team member's role, projects or access, Team status notes and month-end,
  with when and what. Also who gave a sign-in code or set a temporary password for someone else, changed an email
  address or an Emp ID, added or deleted an account, changed the extra sign-in emails, matched a roster project
  to a client, or counted, edited or removed an extra production file; and on the Stack report, each value typed, typed
  over or cleared (with the old and the new value, and who typed the old one), each lock and unlock. A code or a password is never written there:
  only who did it, for whom and when.

#### Dashboard › Stack report

The owner's monthly stack report, worked out by Brahmastra for the whole floor with her rules, exactly as her
April sheet works them out (they cannot be changed on the page). Each associate gets points on five groups, a total
of 40, a percentage and a **Stack** from 5 (best) to 0; each team lead gets a stack from their whole team. For team
leads and above (not SMEs); an associate sees only their own, on My day.

**Associate stack**: every active associate the viewer sees (team leads and above are on the team lead stack),
grouped by team lead as on Team status, ranked by percentage (a tie: the higher productivity first).

- **Productivity (10)**: Achieved / Expected, the same numbers Team status shows for the month (claims, team task
  items and extra production done, against the daily target on the days in; a half day counts half; no target before the date of
  joining). 110.51% and above: 10; 99.51%: 8; 95.51%: 6; 90.51%: 4; 84.51%: 2; less: 0. Someone Team status does not
  count (a desk role) has Achieved and Expected typed by the team lead. AVR Production and Avr Target are the two
  divided by the days present.
- **Quality (10)**: the month's quality %, typed by the team lead. 99% and above: 10; 94.51%: 8; 92.51%: 6;
  89.51%: 4; 84.51%: 2; less: 0.
- **Attendance (10)**: from Purview Shastra's attendance on the working days (Monday to Friday, Shastra holidays
  left out, from the date of joining). Approved leave and sick leave are **AL** (Shastra's maternity leave and
  sabbatical too; an approved half day is 0.5); leave without pay and absent are **LWP** (a half day without pay is
  0.5); week off, holiday and comp off are neither. LWP of half a day or more scores 0; otherwise by AL + LWP:
  6 days and above: 2; 5: 4; 4: 6; 3: 8; under 3: 10. Present days are the working days less AL and LWP, and
  shrinkage is 1 less present / working.
- **Others (5)**: **Late login** (the days Shastra marks the person late) and **Breaks over** (the days their breaks
  added up to more than 60 minutes, the owner's daily limit): none: 1; 1 or 2: 0.5; more: 0 each. **Team player**,
  typed Yes or No by the team lead with an optional reason (up to 200 characters: a longer one is refused, never cut; it starts as Yes): 1 or 0. **PKT score**, typed by the
  team lead: 99.51% and above: 2; 94.51%: 1; 89.51%: 0.5; less: 0. An empty PKT counts as 0 and is listed to enter.
- **Time on system (5)**: the average On floor time a day from Shastra, over the finished days that have some:
  7 h 59 min and above: 5; 7 h 30 min: 3; less: 0.
- **Stack**: the total out of 40 as a percentage: 92% and above: 5; 85%: 4; 72%: 3; 70%: 2; 65%: 1; less: 0.

**Team lead stack**: one row per team lead, from the whole team; the percentage is the total out of 50.

- **Productivity** and **Quality (10 each)**: the team's average productivity (99.51%: 10; 94.51%: 8; 89.51%: 6;
  less: 0) and the average quality of the members who have one (99%: 10; 96.51%: 8; 94.51%: 6; less: 0).
- **Shrinkage (10)**: the members' average shrinkage: 16% and above: 0; 13.49%: 2; 11.49%: 4; 9.49%: 6; 8%: 8;
  under 8%: 10.
- **Attrition (5)**: people of the team who left in the month, by Shastra's exit date or else the day the roster
  sync switched them off (kept since this report came in): none: 5; 1: 4; 2: 3; more: 0. A leaver stays in Brahmastra
  (switched off) for the report's 13 months, also one who never signed in, and so do values typed for someone and
  their extra production. Someone switched off with
  neither date who still worked in the month cannot be placed, so the manager types the count.
- **Adherence (5)**: the members' late logins and breaks over added up: more than 12: 0; 9 to 12: 3; 6 to 8: 4;
  less: 5.
- **Team handling** and **Client forefront (5 each)**: five Yes / No ticks each, by the manager, 1 a Yes (not ticked
  counts as No).
- **Addition point**: the average of the members' Stacks, added as it is. **Stack**: 96% and above: 5; 91%: 4;
  86%: 3; 81%: 2; 76%: 1; less: 0.

**Rounding.** A percentage is taken at two decimals, cut, never rounded up (99.509% is 99.5%, so it never reaches a line it
did not reach): the same in the score, on the page and in the Excel. A team's average is judged the same way (three members at
99% are 99%), and a typed PKT or quality keeps two decimals (98.999 is kept as 98.99).

**Who sees and types what.** A team lead sees their span (as everywhere: the people under them and on their
projects), draft and locked, and sees their own team lead row once the month is locked. A Payment posting or Submission
team lead (Rejections is Submission's) sees only their own desk's people, never the AR billers of the same project, as on
Team status. Only a person's own team lead,
and the managers above them, the VP and the admin, type that person's values (PKT, Team player and the fallbacks:
Achieved and Expected, Quality): another AR team lead of the same project sees those rows read
only, and the server refuses them with a plain message. Managers and above see the teams of their span on both stacks,
type the ticks (never their own) and the attrition Brahmastra cannot tell of the team leads below them, and lock the
month. The admin sees everything and alone can unlock. A value Brahmastra works out is never typed over. **Yellow dashed** cells are typed:
click one to type it; its title says who typed it and when.

**The page**: Month (the list marks a month *locked* when everyone the viewer sees on it is locked, *partly locked* when
some are), Team lead and Client; a chip with **Draft** and what is left to enter, or **Locked by** whom and
when; **How it is worked out** (every band above in plain words); **Download Excel**; **Lock**. Below, the people
listed, the floor average, how many are at each Stack and what is still to enter. Click a person (or a team lead) for
how it was worked out: each parameter, what Brahmastra found, the band that applied, the score and where it came
from (Brahmastra, Shastra, or typed by whom and when), with their last months. A month still under way counts its
finished days (up to yesterday), as Team status does.

**Lock the month** (managers and above, once the month is over: from 05:00 India time on the 1st, when its last working
day ends, or later when a night shift's day runs on past that, as Team status counts it): it lists what is still empty (PKT scores, ticks)
and asks first. Then each draft team of the manager's span is saved as it is (a snapshot a team), and from then on
the month shows those numbers and its typed cells are closed. Each person has one row a month: someone who moves to
another team lead after their team was locked stays in that snapshot (counted once, with that team), and someone who
moves into a team already locked is a draft until the next lock of their span saves them on their own. The admin can **unlock** it (written in the audit
trail, as the lock is); it is then a draft again. On **My day**, an associate's **My stack** shows their last locked
month (Stack, total, percentage), their earlier locked months as a small trend, and opens how it was worked out.

**Download Excel** (team leads and above, what they see): the owner's layout. **Stack Sheet** has the Team Member
Stack under her group headers (Month, Productivity 10, Quality 10, Attendance 10, Others 5, TOS 5, Total Score 40,
Attriation) in her column order, and the **TL STACK** under it; **Associate Stack** and **TL Stack** state the
bands; **Extra production** (when the month has some) lists who has extra production in Achieved, how much and from
which files. Values, not formulas: dates are dates, percentages percentages, and a name or typed text starting with
= + - @ stays text.

#### Dashboard › Stack report › Extra production

Some work a team is given is not done in Brahmastra (an eligibility check, a form, a payer portal job), so no claim
entry shows it. The team lead keeps it in a **production file in OneDrive**, one row a piece of work, and Brahmastra
counts it as the person's work done on that day, the same way a claim worked counts.

- **Upload.** On the Stack report, team leads and above (not SMEs, billers or desk people) have **Extra production**
  for the month on screen. It opens OneDrive (the same picker as the inventory upload): pick an Excel (.xlsx) or CSV
  file. Files come from OneDrive only, never from the computer; nothing is written back.
- **Reading.** Every sheet whose header row has a **DOW** column (or Date of Work, Work Date, Date Worked) and a
  **User Name** column (or Username, User, Worked By, Employee Name, Associate Name), any case and spacing; hidden
  sheets are left out. An **Emp ID** column (or Employee ID, ECN), when there is one, matches people first. Each row
  is one piece of work. DOW can be an Excel date, 11/13/2026 or 2026-11-13; text dates are read one way for the whole
  column, as Third Eye does: day first when more of them can only be day first (31/10/2026) than only month first
  (10/31/2026), else month first (05/06/2026 is May 6; 31/31/2026 is no date either way and says nothing). A row with
  no DOW, a DOW that is no date or no user name is left out and counted.
- **People.** Each name is matched to an active person the uploader sees (their span), and counted only for their
  own team: the people below them (a team lead's team, a manager's teams; everyone for the VP and the admin). A name of
  another team lead's team, even on the same project, is left out and named with that team lead: only their own team
  lead, or a manager above them, counts it. Matching takes the Emp ID first, then the name in any case, extra spaces ignored. A row whose Emp ID is
  someone else's (another team's person, or someone switched off) is never counted by its name: it is left out as not found.
  The name is used only for a row with no Emp ID, or one Brahmastra does not know (the line then shows the file's Emp ID
  beside the person's). Brahmastra never
  guesses between two people with the same name: those rows are left out, and an Emp ID column tells them apart. A
  name not found, and someone Team status does not count (a team lead, an SME, a desk person), are named with how many
  rows each, and not counted. When the same file was loaded before by someone with a wider span, a name it already
  counts for a person the uploader does not see is said to be so, with the rows counted there: they stay counted there
  and are never counted twice. Rows the file gained since for such a person are named apart: they are counted once
  their team lead or a manager loads the file again.
- **Before anything is saved**, the check shows the rows read and to count, each name of the file on a line (who it
  counts for, Emp ID, team lead, rows, days, from and to), the dates, the months, what is left out and why, the months
  already locked, and what the same file counted before. **Count** saves it. Hand edits made in the check are kept
  until then: Escape, a click outside it, Back or a reload asks first ("Discard your changes?"), as every pop-up does for
  typed text (and so do the manager's ticks and a Team player Yes or No not saved yet).
- **Edit.** Each line has **Edit**, in the check before saving and later on a file already counted (in the month's
  list, **Open** shows the file's people), so a mistake is corrected without loading the file again. Whoever may
  upload may edit, for the same people: their own team (another team's lines show read only).
  - **A day's count**: a whole number, 0 or more; 0 means that day is not counted. The file's own number stays
    beside an edited one ("5 (file: 3)").
  - **Who it counts for**: another person of the editor's own team whom Team status counts. The name written in the file
    stays visible ("in the file: Mina Agent"), and one click goes back to the file's own match.
  - **Pick the person**, for a name left out because nobody was found or because two people share it: once a person
    is picked, those rows count for them (and can be left out again).
  - **Not by hand:** rows left out for no DOW, a DOW that is no date or no user name stay out, and so does a name
    Team status does not count: the fix is in the file. A person or a day the file does not have cannot be added. To
    add work, add it to the file in OneDrive and load it again (the screen says so).
  - **Marked and audited.** An edited count and a picked person show in the yellow dashed look of a typed cell, with
    who changed it and when; the month's list marks the file ("1 count edited by hand", "15 (file: 13)"). The server
    checks every edit (the editor's span, the person picked, that Team status counts them, that the name and the day
    are in the file), and each one is in the audit trail with the old and the new value. The edited figures are what
    count everywhere: Team status, the Stack report, its Excel.
  - **Locked months** take no edits, and the screen says why; the admin can unlock a month.
- **Kept.** Each upload keeps the OneDrive file (its id, name and link), who uploaded it and when, and for each name
  of the file and each day: the file's own number, the number counted and who it counts for. The same OneDrive file
  uploaded again **replaces** what it counted before, never adds to it. Rows dated after today, or in a month that is
  locked for the person's team, are not counted, and a locked month keeps what it counted until the admin unlocks it.
  Uploads, removals and edits are in the audit trail.
- **The same file loaded again, after edits.** A picked person is remembered for that name in that file and applied
  again. An edited count is kept, with who edited it and when, while the file's own number for that name and day is
  the same. When the file's own number changed, the file's new number is used, and the check before saving lists each
  edit that could not be kept: the file's old number, the edit, and the file's new number (also an edit on a day the
  file no longer has, and a pick whose person can no longer be counted).
- **The month's files** are listed at the bottom of the Stack report, each with its link, who uploaded it, its rows in
  the month, its people and dates, the names still left out, **Open** (its people, with Edit) and **Remove** (it
  takes the file's counts off for the remover's own team, outside a locked month; another team's counts stay).
- **Where it counts.** On its DOW, as work done: on Team status (attainment, its line "250 claims + 40
  extra", the KPI, Performance by status and the CSV's **Extra production** column), and so in the Stack report's
  Productivity ("incl. 40 extra" under Achieved; a person's *how it was worked out* names the files and says when
  their counts were edited by hand; *How it is worked out* lists the month's files) and its Excel. The target does not change. The Monday digest counts each
  client's claim entries, and a file of extra production has no client, so it is not there (as team task items are
  not).
- **Size.** Up to 10 MB and 50,000 rows a file; split a bigger one, for example a file a month.

#### SLA

The SLA tab reads as one embedded app, like Sasha's Third Eye: Drishti opens inside it, signed in as you, in
Brahmastra's theme (Light, Navy or Gold, flat cards and all), with Drishti's own tabs (Overview, Clients,
Formulas) in Brahmastra's tab row (Drishti's own Feedback, Guide and Q&A tabs are not drawn since 2.129.0: Brahmastra's
Feedback tab and the Ask me anything bot do those jobs, and the bot has the SLA how-tos; Drishti on its own keeps them) and two tabs of Brahmastra's own beside them, **SLA
scorecard** and **Monday digest**. Drishti's pages are where the period's reports are uploaded or a value is typed;
the scorecard reads them a few minutes later. **Save AR Inventory to OneDrive** above the page writes today's AR
Inventory report to the client's SLA & KPI folder for Drishti to pick, as "AR Inventory report - <Client> - <date>.xlsx"
(one file a day; a client name too long for OneDrive's 80 characters is cut, never the date). Its Aging Bucket is each claim's age by its
date of service on the day the file is written, as Client 360 ages it (not the age it had when the inventory was
uploaded), so Drishti's AR Aging matches Client 360's over 90 days.

**SLA scorecard** is Drishti's scorecard for one client and period in Client 360's style, read by Brahmastra
(nothing in Drishti changes): the score dial with its band (green 90 and above, amber 80 to 89, red under 80), how
many KPIs are green, amber and red, the change from the period before, the month-end **SLA scored** step ticked by
itself from the score; a card per scope (AR, Submission, Payment Posting, EV, SLA tasks) with its share on target;
**what pulls it down** and **strengths**, each KPI with its value, standard and the comment; the **score by month**;
**where the figures come from** (the report each KPI is read from, the files uploaded for the period); and **every
KPI** with its value, standard, **formula** (Drishti's own wording, the same as its Formulas page), status, source
and comment, with a CSV. Periods: Latest, Monthly or Weekly, with ‹ › between the periods Drishti has. The scoring is
Drishti's clientScorecard copied line for line (the same thresholds, a client's own overrides, the locked Net
Collection Rate formula). Brahmastra matches its clients to Drishti's by name; a client not found says so and
lists Drishti's clients. Needs `DRISHTI_TOKEN_SECRET` (below); Drishti is asked once every ten minutes, and when it
did not answer, again a minute later (the scorecard says when it failed and from when Brahmastra asks again).

**Upload this period's reports** on the scorecard goes back to Drishti's own page. **Monday digest** is the
digest email's page (below).

The old `#/portfolio`, `#/teamtoday` and `#/dashboard` links still work: they open Inventory status, Live status
and Team status.

#### Client profile: scope of work, responsibility, change history

Every client has a profile: the **scope of work** Purview does (AR follow-up, Payment posting, Submission,
Rejections), its **locations**, a daily **target** for each part of the scope, the **production file** (Brahmastra
keeps it, or the client's own workbook), and the **responsible person** for each part, with an optional backup
(Submission also names who rechecks a submitted claim, and when: 48 working hours after submitting unless the client
needs it sooner; a supervisor sets 1 to 48 under Target and TAT, and anything above 48 is saved as 48).

- **A new client needs all of it.** Manage › Clients & locations › Add client opens the setup; it cannot be
  created until each part is filled in. Older clients show **Profile incomplete** with what is missing (and
  when a responsible person has left), the team lead's bell says so, and **Edit profile** completes it.
- **Add a location from the profile (2.120.1).** Edit profile's Locations part has a name box and **Add location** for
  anyone who may edit the client (as on the client card): the name is tidied, an empty or existing name is refused in plain
  words, and the new location is saved at once and shows as a chip without closing the form. Renaming or switching a
  location off stays on the client card. A new client's locations are listed in the setup and saved with the client.
- **Who is accountable, and two backups (2.126.0).** A team lead who adds a client is filled in as its AR follow-up person
  (accountable) to start with, and can pick someone else. Each part of the scope (AR follow-up, Payment posting, Submission,
  Rejections) can have up to two backups: any active person, an SME too. Backup 2 needs a backup 1. A backup gets the client and
  its claims as the person does; a hand-off goes to the person, else backup 1, else backup 2 (whoever is active first).
  Claims that come back to AR (Needs attention › Sent back: a desk sending claims to AR, a posting with a balance left, the
  admin sending a desk's claims back) ring the bell of the AR follow-up person and their backups too, not only the roster's
  team leads and the people the client is shared with.
- **The RACI starts from the profile (2.126.0).** Until a client's RACI row is saved: Accountable is the AR follow-up person
  and their backups, then the roster's team leads on the client; Responsible is its billers; Consulted is the managers over
  the project, else the AR follow-up person's own manager; Informed is the VP (fixed).
- **Needs attention by category (2.127.0).** Needs attention › Claims lists its categories on the left: Escalations, Client
  to send, Sent back split by who sent it (Posting, Submission (with the 48-hour check), Rejections, and the admin returning a
  whole desk, counted on its own), **Every desk together**, and **3+ follow-ups, still open**. That last list is the claims
  billers followed up on 3 times or more (3 work entries or more by billers) that are not paid (not closed) and not waiting on
  the client. It is a highlight for the team leads and the backups only: the claims stay in allocation as they are, nothing
  about them changes, and they do not add to the Needs attention number. It downloads as a CSV.
- **A part of the scope always has a responsible person.** On the client card a part that is in the scope of
  work can only be given to a person (the 48-hour recheck may also be the biller who sent it); to stop a part,
  take it out of the scope on the profile.
- **Responsible means access.** Whoever is set on a client as AR, posting, submission, follow-up or rejections
  person, or is on the client's team, gets that client straight away: its profile in **My clients** and its
  claims. Supervisors set there can change the profile; billers only see it. Posting and submission people get a
  **Claims** page with every claim of the clients they are responsible for (their work still happens in their
  desk tab).
- **They are told.** Whoever is made responsible (or put on the team) gets a line in their bell ("Sweety made you
  the Submission person for Dr Vontela...") for two weeks and an email; someone taken off is told too.
- **Change history.** Every change to a client (profile, responsible people with what they were before, teams,
  locations, shares, RACI, month-end) is kept with who and when; **Change history** on the client card shows it
  to the supervisors on the client (not billers; billers have no RACI either).
- SAAG: **Claim Not On File › Policy Active** is added in the app (with the same actions as the other Claim Not
  On File sub-statuses) until the SAAG workbook carries it; add it to the workbook too.

#### Search, the bell, phones, signing out

- **Search** (top right, or **Ctrl+K** / **Cmd+K** anywhere): type part of a page name, a client (opens its
  Client 360), a biller (opens their coaching card), or a claim number, account number or patient name. Arrow keys
  and Enter, Esc to close. Team leads find claims on the clients they lead; billers find only claims on their list
  or that they worked, and Payment posting and Submission people also the claims on their desk and of the clients
  they are responsible for.
- **The bell** lists what needs you now, each line opening the page that deals with it. Team leads: escalations
  (red after 24 hours), client requests to send, missed tasks, claims on the desks of people out today, last month's
  month-end steps past due (until they are done; the line opens Client 360 on that month), hand-offs on their desk.
  Billers: their list for today, escalations their team lead answered and hand-offs sent back to them in the last 3
  days. Feedback readers: new feedback. It refreshes every 2 minutes
  and on every page change; the number counts what is new since you last opened it.
- **Pop-ups**: Esc or a click on the shaded area closes only the top pop-up (Esc in an open dropdown closes just the
  dropdown). If something was typed in it, it first asks **Discard what you typed?** (Keep editing / Discard), so typed
  text is never lost by accident; the browser's Back and Forward ask the same (the page stays until Discard), and so
  does moving to another page inside Brahmastra (the menu, the bell, Ctrl+K, a link on the page); a reload or closing the
  tab gets the browser's own "Leave site?" question. Tab stays inside the open pop-up. My day's work form, on the page
  itself, is held the same way: with an entry typed in it, the menu, the bell, Ctrl+K, Back and Forward ask first and a
  reload gets "Leave site?". With nothing typed, or once the entry is saved, they just move on.
- **Phones**: every page fits a phone screen; the menu sits under the logo (on a tablet or a narrow window too, whenever
  it does not fit beside it) and wide tables scroll sideways.
- **Signing out when idle**: after 24 hours without a key, click, scroll or touch in any Brahmastra tab (working
  inside the embedded Sasha's Third Eye or SLA page counts: a key, click, mouse move or touch there; the page left
  open with nothing done does not), a 1-minute warning shows, then the person is signed out to keep patient data
  safe. Time spent in another program or browser tab (a payer portal,
  a phone call) does not count as activity in Brahmastra.

#### Monday digest email

Every Monday from about 8:30 AM IST the server sends the digest of each manager's span: Sweety's clients, Sandesh's
clients and Joseph's clients (the managers on the roster, assistant and senior managers too, and the clients their projects
map to, as in Dashboard › Portfolio › Managers side by side). **Each person gets one digest email**: a manager their own
span's; anyone else on the span's clients (team leads, SMEs, posting / submission leads) the span of the nearest manager
above them in the reporting line, with only their own clients of it; the VP and admins every span. So with an assistant
manager under a senior manager, the assistant manager's team leads get the assistant manager's span and not the senior
manager's as well. Nobody else gets two. View-only shares are left out. Active clients that are in no manager's span go in
one more email, "Clients without a manager", to the VP and admins. Someone whose managers above them hold none of their
clients gets the first span that does (by the manager's name, then "Clients without a manager").

It opens with a header (**Manager name**, **Designation**, **Period**: the week, and the clients) and an **SLA report
card**: each client's last finished month in Drishti, worst at the bottom, with the average score and how many are
green, amber and red; per client the score and band, KPIs and SLAs on target, the change against the month before,
its **team leads and SMEs**, a dot per scope and what pulls it down (value against standard; five lines for a red
client, three otherwise), and a button to the SLA scorecards. Clients Drishti has no month for are named below it.

It covers last week (Monday to Sunday): how many clients are at risk, on watch and on track; span totals for AR
(as it stood at the end of that Sunday, against a week before, whenever the digest is sent or opened), over 90 (against the 15% target), collected and entries; what needs attention, client by
client (the Client 360 health rules, on the same Sunday's over 90 as the totals; month-end steps past due, missed tasks;
each escalation open over 24 hours named once) with one piece of good news; a row
per client (health, AR and its change, over 90, collected, entries, SLA, month-end, escalations over 24 hours,
requests waiting on the client); who worked how much; and the denials worked. Clients, staff and figures only:
no patient names, claim or account numbers.

- **SLA › Monday digest** lists every span the person is on (the VP and admins all of them) with its clients and
  who gets it, when it last went, any that did not arrive and why, **Preview this week's** and **Email me a copy**
  (a team lead's preview and copy hold only their own clients, the same as their Monday email; their list too shows
  only their own clients of the span and, of who gets it, the people on those clients and the span's manager).
  Admins and the VP also get **Send this week's now** (only to people who have not had it this week; noted in the
  audit trail).
- **Settings › Email**: anyone can turn their digest off (or on again).
- How it is sent: the same Microsoft 365 mailbox as the sign-in codes and feedback (`EMAIL_PROVIDER`). A second
  schedule in `wrangler.toml` (`*/10 3-7 * * MON`, every 10 minutes from 08:30 to 13:20 IST on Mondays; weekdays are
  written by name because Cloudflare counts 1 as Sunday) sends a few
  spans per run (`DIGEST_BATCH`, default 3) until every span has gone, and never sends a span to the same person
  twice in a week. `APP_URL` puts an **Open Client 360** button in the email.

#### Feedback

Every page has a **Feedback** tab on the right edge. Anyone signed in (billers too) picks what it is
(something is wrong, an idea, this helped me), writes a few words, and adds up to 4 pictures or PDFs:
**Capture this screen** (the page as it is, the Sasha's Third Eye or SLA page in it included), a snippet
pasted with Ctrl+V (Win+Shift+S first), or files attached or dropped in. Big pictures are made smaller.
It is emailed, with the files attached, to **Shreya and Sweety** (the active people with those first names,
team leads and up first, at the email on their Brahmastra account), and kept in their **Feedback inbox**
(Manage › Feedback inbox, with a count of new ones), where they open the files and mark each one done.
If an email does not go out, the feedback is still in the inbox and says so. Only an admin changes who gets
it, from the inbox.

#### Crossover access (Shared with)

Everyone sees only the clients of their own span: a biller, SME or team lead their
own projects, a manager every project under them, the VP and admins everything.
An account added by hand follows its projects too; only one with no projects at
all (the bootstrap account) still sees everything. Settings has a **What you can
see** card that spells out exactly why an account sees what it sees. For crossovers,
a team lead, manager or the VP can share one client with one person, on the client
card (Clients & locations, "Shared with", also in the person's Team profile under
"Extra client access"):

- **View only**: the client, its claims, dashboards and reports become visible to
  them (search finds its claims too), nothing can be changed. The card shows "shared · view only". Its claims open read only, marked **View only**:
  the claim, its history, its notes and files, with no entry, note, file, assignment or other action, and the server
  refuses any change, whatever else the person once was on the claim. A view-only share never puts the client's claims on
  anyone's list (Can edit does), and it does not take Payment posting or Submission people past their desk.
- **Can edit**: they work it like their own client: upload, allocate, answer
  Needs attention, keep its RACI. A shared biller can be picked in allocation.

Shares are personal (one person, one client), show who shared and when, and can
be taken back any time. SMEs cannot share; a view-only share cannot be passed on. When a share is taken back or made
view only, the client's claims on that person's list go back to the pool, as when someone leaves (each claim's history
and their bell say so), and their open hand-offs of it (a Payment posting or Submission person's) go to the backup or back
on the desk, as when someone is switched off, unless the client is still theirs through their own projects. Someone who no longer works a
client cannot open or work its claims, whatever was left on their list.

A share is about the client, never about its people. Sign-in codes, password
resets, changes to a person's account, switching them off and 1:1 coaching notes
stay with the person's own team lead (the people who report up to them and the
people on their own projects), the managers above them and the admin. Holding a
share of a client, or putting someone on a client's team, does not make that
person yours: on the Team list they show as "on another team". A Payment posting or
Submission team lead's own people are those of their own desk: the AR billers on the same project are never theirs
(no sign-in code, password reset, edit or switching off, no team task given to them, and none of their entries on the
Team page's Productivity or on Time on calls). With a view-only
share the client's people are there to look at only: no Out today, Team status
note, rebalance or team task for them, and no team task on that client.

#### RACI (the first tab)

Everyone from SME up (never billers) gets the **RACI** page: one row per client
with who is **R**esponsible (does the work, the billers), **A**ccountable (owns
the outcome, the team lead), **C**onsulted (asked before decisions, the manager)
and **I**nformed. Until a row is saved it is filled from the roster. Team leads
and managers edit the rows of their own clients (SMEs read); Informed holds at
most two people and the VP is always the first, which cannot be removed.

Each row also counts **missed tasks**, with the claims (patient, who, due,
late by) one click away: **AR** = claims allocated before today and still not
worked by the biller; **Posting** and **Submission** (with rechecks and
rejections) = hand-offs past their 24-hour TAT, still open or finished late
in the last 30 days.

#### Payment Posting, Submission and Rejections

A biller's SAAG action sends a claim to the person set on the client (Clients &
locations): Need to Post / Posting Correction to Payment Posting; resubmissions and
paper claims to Submission; a **Claim Rejected** entry, or a rejected recheck, to the
client's **Rejections** person first (top of their list), else Submission. While it is
there the claim is **In process** for AR (own dashboard card, off the biller's list).
A team lead can close, exclude or reopen it once the desk finishes it or sends it back
to AR, not while the desk still has it; and a claim that is closed or excluded is never
opened again by a later desk step (a recheck marked Need assistance, for example).

**Purview's workflow in the SAAG entry.** These actions set the effective status and the bucket
themselves (the bucket is locked on the work form, with a "Workflow:" hint):

| Action | Effective | Bucket | What happens |
|---|---|---|---|
| Need to Post / Posting Correction | AR Closed-Pending Posting | Closed | AR's part is done: the claim goes to Posting with no follow-up date |
| Posting marks it Completed | Posting Closed | Closed | The claim closes; only QA is left (a separate workflow, not started yet) |
| Need to Resubmit, Need to Submit Paper Claim, Correction, Resubmission & Reprocessing | Pending-Submission | Purview | Not closed: it goes to Submission (or Rejections first for a rejected claim) |
| Submission marks it Completed | Pending-Collectible Insurance | Payer | Back with the biller: follow-up in 15 days, the 48-hour recheck, any rejection |

When the client has no active Posting person, a posting entry still closes the claim for AR (the form says
to ask the team lead to set one). When it has no active Submission person, the claim stays on the biller's
list with a 15-day follow-up. A claim taken back to a biller while a desk still had it keeps the biller's
own SAAG when the desk finishes.

**After Posting closes a claim, anyone can open it to read.** Search (Ctrl+K) finds it for everyone, marked
"posted · closed". Someone it is not with sees it read only: no entry, no note, no team lead actions, not the
patient's other claims. Its notes are **locked** for everyone, the biller who wrote them and team leads included, and no
new note can be added to it either (files still can).
A team lead cannot reopen, exclude or close it again (from the claim or the Claims list), and a Needs attention review
can only keep it closed. Only a later inventory file that lists the claim as open again (a payer take-back) reopens it
("Reopened by upload"), and the entries and files it had before stay locked.
A claim AR closed itself (not posted) stays with its own people.

**Past TAT, inside the tabs (no separate page).** Each tab shows its own reminders: **Posting & submission** has
cards for Open, Past TAT, On hold, Done, Within TAT and Waiting on client (a card filters the list; the client
filter and the dates narrow the cards too), and **Needs attention** has one client filter for all its lists, its tab
counts and its cards for Past 48 working hours, Due in the next 4 hours and On hold. Claims past their TAT are at the
top of each list; one on hold goes after the rest and is no longer counted or shown in red as past the TAT (the Needs attention list's own past-48-hours flag and count included). **Hide claims waiting on the client** takes those out of Open and of the Past
TAT count. A team lead with edit access to the client clicks **Can't close yet** on a row past its TAT (why, and the
expected close date, up to 30 days): no reminders for it until that date, then it is back, marked as past the
expected date; **Clear hold** undoes it. The bell, the red bar on other pages, the Dashboard's pending card and the
09:00 / 19:00 IST reminder emails open these tabs.

Each hand-off has 24 working hours (a TAT tag and bar; red once past). The department
has four choices: **Completed** (with proof), **Pending** (still theirs; the comment
shows on the row and the clock keeps running), **Need assistance from AR** (back on
the biller's list today with the reason; the third return escalates to their team
lead) or **Need assistance from client** (stays In process under Waiting on client;
the 24-hour clock keeps running, and **Client answered** puts it back in the open
list). Every choice takes a comment, required except on Completed and Client
answered. Posting complete closes the claim as Payment posted. Submission complete
sends it back to the biller with a 15-day follow-up and always opens a **recheck after the client's recheck time**
(48 working hours unless the client needs it sooner; never later than 48) for the follow-up person on the client, or
whoever submitted (the Completed box and its message give that client's number of hours):
**Accepted · final check done**, or **Rejected** (to Rejections, then Submission).

**Assigning within the desk.** The lead or backup of a hand-off can give it to a person of the same desk (Payment
posting; Submission for submissions, rejections and rechecks) who works that client. The list offers only those
people, and the server refuses anyone else, since the person given a hand-off can open its claim and close it. Two people
giving the same hand-off at once, or from a list read before someone else took it, are not both told yes: the second is told
who was just given it.

**Filters.** Every lead and team member on Payment posting and Submission can narrow the list to one **client**
and to the dates the claims were **sent to the desk** (All time, Today, This week, This month, Custom). The sent
date is the day the AR biller saved the entry that sent the claim, so the same filter answers "what AR sent on
Monday" and "what reached us on Monday". The counts at the top follow the filters. The list comes 500 rows a page, in
the desk's order; when there are more, **Prev** and **Next** under it reach the rest, and the counts on top always count
every one.

**Desks send claims to AR (2.123.0).** Payment posting and Submission people (and their supervisors) press **Send claims
to AR** on their page and send claims that need AR's help: one claim, or the desk's own Excel (the same reading as an
upload; a column such as "Help needed" or "Comment" is the note per row). Each claim needs what is needed from AR (the
reason) and a note of a few words. A claim not in Brahmastra yet is added as a fresh claim. A new claim, or one nobody has,
is held for the team lead: In process, "<desk> needs assistance from AR: waiting for the team lead", off the pool, so the
5 PM run does not hand it out. It shows in **Needs attention › Sent back by Posting / Submission** for the client's AR team
leads (admins when the client has none) and everyone the client is shared with; each of them gets one bell line with the
desk, the count and the claim numbers (never patient details). They give it to a biller with **Review**. A claim already
on a biller's list goes first on that list, and that biller gets the bell line. Skipped, with the row and why: no claim
number (or patient and date of service), no reason, a note too short, the same claim twice, a claim Posting closed, a claim
open with a desk, or a claim already waiting for the team lead. TAT for the team lead: 48 working hours.

**Posting a balance left (2.123.0).** When Payment posting completes a posting, Brahmastra works out the balance left at
once: balance minus paid, adjustment and write-off. Paid in full ($0 left): no reason or action. A balance left: the
**reason** is a must (Claim already posted, Claim denied, Partial payment received, Payment pending, Claim not processed by
insurance, Authorization issue, Eligibility issue, Incorrect billing/coding, Medical records required, Claim submitted to
incorrect payer, Duplicate claim, Contractual adjustment pending, Underpayment, Other) and so is the **next action** (Need
AR assistance, Need client assistance, both, Other, or No action needed). **No action needed** is only for **Claim already
posted**, with a tick that confirms it (the earlier check / EFT number is the reference); then the claim closes as posted.
Other (reason or action) needs a comment. Any other answer does not close the claim: it goes to the client's AR team lead
like a claim sent back (Needs attention › Sent back), In process, with the balance left, the reason, the action and the
comment, and the team lead and shared people get a bell line. More than the balance is refused unless ticked **This is a
credit / overpayment** with a comment; then it goes to the team lead for review. A negative payment or write-off is
refused (reversals are done in the practice system). If someone changed the balance after the form opened, it is refused
until opened again. The same claim posted again with the same check / EFT number is refused until **Post it again** is
ticked. The reason, action and balance after are kept with the posting (the claim's history).

**Send a desk back to AR, and give out for review in bulk (2.123.1).** The admin can send every claim still open with
Submission (and Rejections), or with Payment posting, back to AR in one step, for one client or all, with a note of a few
words (a dry run counts them first). Each open hand-off is closed as sent back ("Returned to AR by the admin" and the
note), and the claim is held for the team lead (In process, "<desk> needs assistance from AR: waiting for the team lead").
The client's team leads and shared people get one bell line with the count. In **Needs attention › Sent back by Posting /
Submission** the team lead filters by department, reason, who sent it back and biller, and by To review, Reviewed or All;
ticks claims (or all shown) and presses **Give for review**: one person and a note of a few words. Each claim goes first on
that person's list (an active AR person on the claim's client), counts as reviewed, and the person gets one bell line with
the claim numbers. Skipped, with why: someone not an AR person on the client, a claim Posting closed, a claim still open
with a desk. The desk rows now show AR's SAAG status and sub-status and the AR comment, or say "No SAAG from AR" / "No
comment from AR".

**Given to AR, hidden from the desks (2.123.2).** When a team lead gives a claim sent back by a desk to an AR person (Give for review, alone or in bulk), the claim is that AR person's. Payment posting and Submission people, their team leads too, no longer see it: it leaves their Assistance from AR tab, their Claims list, its counts and filter values, search, and they cannot open it. AR team leads and the AR person still see it. If the claim is sent to the desk again, the desk sees it again.

**Files, and Type a claim (2.124.0).** A new Files page shows, for each client, a folder per month with Inventory (every inventory file uploaded that month, with the date and who uploaded it) and Production (one file per team: AR, Posting, Submission, and Rejections). Brahmastra keeps every production row itself (the work done in Brahmastra, and the claims typed by hand), and each file downloads as Excel with the team's columns and a first column, Source: Brahmastra or Manual. Download the whole month gives one Excel with a tab per team. The OneDrive files stay as they are, their columns unchanged. Rows are kept from 2.124.0 on; earlier months are in OneDrive. Who sees what: the admin and team leads (and AR people) see every team's files of the clients they cover; a Payment posting or Submission person sees their own clients and only their own team's file. Type a claim (on the Payment posting and Submission desks): any Posting or Submission person types a claim they got from the client, for a client of theirs. Posting types the payment (paid, adjustment, check / EFT); a balance left needs the reason, from the same list as posting on the desk. The claim goes into this month's production file of their team as Manual, and to OneDrive as their other rows do. Not in the inventory: it is added; Posting with nothing left (paid in full, or "Claim already posted") adds it closed as posted, anything else (a balance left, or a Submission claim) goes to AR's open pool and the AR team leads get a bell line (claim number only). In the inventory: it goes to AR as Send claims to AR does, and the team lead confirms it or gives it to a biller ("Posted by Payment posting: confirm" when Posting left nothing). A claim already closed as posted stays so, with the note on it. A negative amount or a payment over the balance is refused.

**Inventory SAAG by the admin (2.124.1).** Only the admin can set the inventory SAAG (the file's Status, Sub status, Action and Bucket) on claims, for example "Client assistance needed" from a client's allocation email (`claims.setFileSaag`). It changes those four fields only: never the balance, state, assignment or priority. A closed claim (paid or posted) is skipped. A note is needed; each claim gets a line on its history (from and to) and the change is in the audit log. A dry run shows the counts first. The same goes for the carrier and the insurance plan from a newer client file (`claims.setInsurance`, admin only): an empty value leaves the field as it is, nothing else on the claim changes, each changed claim gets a history line and the change is audited.

**Ledgers (2.125.0).** Each client gets one Payment posting ledger and one Submission ledger a month, covering every location. Brahmastra makes them in OneDrive (Brahmastra Clients › client › Production › Payment posting / Submission) from the templates in `tools/ledger/ledger_template.py` (run it after changing a column; it writes the files and the layout into worker.js). The admin or the client's team lead makes the first month on the client's card (Ledgers: Open in OneDrive, Copy path, Sync now); each month after that is made on the 1st, in the same mode.
- The team types in the Ledger sheet. Dropdowns for Location, Payer, Payment type / Mode, Next step, Reason, Status, codes and Emp ID; dates and amounts are checked. People are named only by Emp ID: Brahmastra writes the name from Shastra. The hidden Lists sheet is refilled from Brahmastra (locations, payers, the desk's Emp IDs).
- Brahmastra reads each ledger every 2 minutes (the minute schedule, a few ledgers a run) and on Sync now (at most every 20 seconds). Last month's ledger is still read for the first 5 days of a month.
- The closing checks. Posting "Posted - closed": the claim found once; Check / EFT #, Check / EFT date and Posted date filled and not in the future; Paid 0 or more and not over Allowed; Billed - Paid - Adjustment - Write-off - Patient resp = $0.00; Patient resp = Deductible + Co-insurance + Co-pay (when given); no repeated Check / EFT # on the claim; Billed the same as Brahmastra's. Submission "Submitted - AR follow up": the claim found; Submission date filled, not in the future, not before the DOS; Type and Mode picked; Status Submitted or Accepted; Billed the same; not twice on one day. Every check passes: the claim closes (Payment posted) or is marked submitted with its follow-up (15 days, or the days given). A failed check keeps it open (Kept open) with the problem written in the row.
- Need AR / client assistance, Denial (code needed), Credit / overpayment, Posted - balance left (reason needed): the claim goes to the client's AR team lead (Needs attention › From desks), as Send claims to AR did. Poster / Submission to check, Rejected (code needed), On hold: the desk's To check list; nothing changes in AR. A paid row whose claim is not in Brahmastra is Recorded only.
- The supervisor decides kept-open, to-check and on-hold rows: in the sheet (Supervisor decision, comment, Supervisor Emp ID) or on the Ledger board (pick rows, Close with a comment / Send to AR / Send to client). Only the client's Posting / Submission supervisor or a team lead; a comment is always needed.
- Brahmastra never edits the team's columns. It writes only the purple ones (result, problem, names, the AR / team lead's answer, synced on, Row ID), which are locked. A row is known by its Row ID, so sorting the sheet is safe. Each version of a row is acted on once. One sync of a ledger runs at a time (2.125.1): a Sync now while another sync of that ledger runs is told it is busy, so no row is ever kept twice. The admin can read a Would do ledger again from the sheet (`ledger.reset`, with a note) when nothing on it was acted on. A deleted row undoes nothing; the team leads hear of it. Claims AR sends to a desk are added to that desk's ledger as new rows (From AR: to work).
- A new ledger is in Would do mode: every row shows what Brahmastra would do and nothing changes in AR until the admin turns it Live (with a note). Live acts on 150 rows a sync; the rest wait for the next. The admin can import a client's past ledgers into their own file (`ledger.import`, Would do mode, no Emp ID needed on past rows).
- The desk page has a Ledger board: every row with its result, filters (result, next step, location, person, search), rows picked at once, and on the left the row count and the claim count (and each result's rows and claims). Type a claim and Send claims to AR are gone from the page: the ledger does both.

**Download CSV (2.120.1).** The Payment posting, Submission and Rejections pages download the claims the list shows (the
same tab or card, client and sent dates, every page) in the saved layout of that desk's production file in OneDrive, with the same columns
in the same order: Payment posting's (client, UID, DOS, patient, invoice, insurance, location, CPT, billed, balance, the
check / EFT number and date, payment type, posted date, allowed, paid, adjustment and its reason, deductible, co-insurance,
co-pay, patient responsibility, write-off, balance after posting, allocation date, DOW, EMPID, posted by, status, comment),
Submission's Production Format Conso columns (its rechecks too), or the Rejections file's. After them come **Desk status**,
**Sent by (AR)**, **Sent at (IST)**, **TAT (working hours)**, **TAT due (IST)** and **Within TAT** (Rejections already has
the status, the sender and Within TAT, so only the time sent and the TAT are added). A claim still open has its posting
columns empty; a finished one has exactly the row saved in OneDrive, with dates written mm/dd/yyyy. A list holding both
Submission's and Rejections' work has a button for each layout. Each person downloads only the hand-offs the list shows
them: their own desk's and, for a team lead, their own clients'.

**Each client's TAT.** The person setting up the client sets the Payment posting TAT and the Submission TAT in
working hours (Saturday and Sunday not counted; 24 to start). Rejections and the recheck after a resubmission use the
Submission TAT. Only AR has a daily target; Payment posting, Submission and Rejections work to the TAT. The month's
**Submission TAT %** (SLA scorecard, Monday digest, the TAT report in OneDrive) counts every time a claim is sent to
Submission, a first submission or a resubmission, and the Rejections tasks; the recheck after submitting is not counted
(the biller checks the payer has the claim; it still has its own reminders).

**Desk choices.** Completed, In process (comment optional), Pending (with a comment), Need assistance from AR, Need
assistance from client, and Other (with a reason and a comment). In process, Pending and Other keep the claim open
on the desk; the TAT keeps running.

**Recheck by the biller.** After Submission or Rejections resubmits a claim, the biller who worked it sees it on My
day under **Resubmitted · recheck** with the time left on the TAT, and can mark it **Accepted** or **Rejected again**
once it opens (the client's recheck time after submitting; until then the row says when),
as can the recheck person, the Submission and Rejections people and the client's AR team leads. Rejected again goes
straight back to the Rejections person (or Submission) to fix and resubmit, within the client's TAT. With nobody set for
either, it goes back on the biller's list, unless the claim was already closed or excluded: then it stays so, and the
rejection is kept on the recheck and in the claim history. Either way the client's team lead(s) get a line in the bell
(the claim number only) saying nobody active is set for Rejections or Submission on the client's profile; it opens the
profile. A client with Submission in its scope cannot be saved without an active Submission person (new or edited, on the
profile or on the client card), so this happens when that person is later switched off or leaves, or when Submission
was taken out of the scope while a recheck was still open.

**Supervisor review in Needs attention.** Each escalation (and each claim a department sent back) has **Review**:
four notes (why it came, what was reviewed, the findings, the next action) go on the claim's timeline only (who escalated it and when, who reviewed it, where it went; the claim's notes and work stay as they were), and the claim
goes to the biller who sent it, another biller (first on their list, with a notice), or back to the department that
sent it (with the client's TAT). A claim still with a desk stays there: when Submission or Rejections finish it, it
goes on that biller's list, first (Payment posting closes it instead), and the desk's notices and the recheck go to
that biller.

**Sent back to AR.** Need assistance from AR goes straight to the biller, first on their list with a notice, and also lands in the client's AR team leads' (and managers') **Needs attention →
Sent back by Posting / Submission**: when, who sent it, the department, the reason and comment, the biller, and how many
times the claim has come back. It counts on the Needs attention badge, turns red after 48 working hours, and leaves the
list once a biller saves an entry on the claim. A claim coming back to AR (sent back, a rejected recheck with nobody set
for Rejections or Submission, a Needs attention answer that sends it back) whose biller is switched off or no longer works
the client goes to the pool instead, first in the next allocation, and the client's team lead(s) get a bell line with the
claim number saying why (one Submission completes stays Worked with its follow-up on nobody's list until allocation hands it out).

### Team tasks (Needs attention → Team tasks, and My tasks)

Work that is not a claim on someone's list: a list the client emailed, an ERA batch, an eligibility run. Team leads,
SMEs and above give it under **Needs attention → Team tasks → + Add task** (Payment posting and Submission team leads, who
have no Needs attention, under **Work → Team tasks**, next to the Escalation tracker):

- the **client** (or none, for an internal task), **received from** (Client, Manager or Internal), the **scope** (AR
  follow-up, Payment posting, Submission, Rejections, Eligibility (EV), Other), the **task** and a **description**;
- the **TAT**: 24 or 72 working hours, another number of working hours, or a date (the end of that day). Working
  hours are Monday to Friday with the Shastra holidays left out, the same clock as every other TAT;
- the **task count**, and **who does it**: one or more people on the team. The count is split evenly and each share
  can be changed (the shares must add up to the count);
- **files** (up to 6, 8 MB each): attach them, paste a screenshot with **Ctrl+V**, or **Add a screenshot** to capture
  the screen.

Each person gets their share with a notice on the bell (and on the computer, if they allowed it). It shows on **My day**
(*Tasks from your team lead*, above the claims) and on **My tasks**, with the TAT bar. **Update** saves how many are
done, the status (**In progress**, **Completed**, **Need help from team lead**: help needs a comment, and so does
Completed with some left), a comment and files. The team lead gets a notice for each update, for a call for help, and
when everyone has completed (the task then closes by itself, within the TAT or not).

The team lead's list has the cards **Open**, **Due in the next 4 hours**, **Past TAT** (at the top, red) and **Done ·
7 days** (how many within the TAT), and each task shows everyone's count. **Open** shows each person's share, their
updates and files in **What happened**, with **Remind** (one person or everyone), **Can't close yet** (a reason and an
expected date, up to 30 days: no past-TAT reminders until then), **Edit or reassign** (the name, the description, the
TAT, add people, change a share; never below what the person has done, and someone who has done some stays on it) and
**Close the task**. A team lead sees the tasks they gave and, with edit access to a client, the ones on that client;
admins and the VP see all. The person given a task sees only their own share and updates.

Past the TAT, the task is on the bell of everyone on it and of the team lead until it is updated, closed or put on
hold, and in the team lead's 19:00 email with the client, the scope, the count done and the due time only (never the
task's name or description). Task items done count on **Dashboard › Team status** (the *Tasks* column and the
attainment).

### Escalation tracker (Work → Escalation tracker)

Client escalations, one register per client. **SMEs and above** log and update them (billers cannot open it), in the
supervisors' format: Department, Client Name, Received date, Raised by, Reported to Purview, Responding person Purview,
Email Subject, Error description, Error (Y/N), Comment, Root Cause, Corrective Action, Preventive Action, Status
(Open / Closed) and Close date. The SR No is given by itself per client (SR1, SR2...). To close one: Error (Y/N), root
cause, corrective and preventive action, and a close date between the received date and today. Nothing is left blank:
to log one, every field is needed: the type, department, client, Location (or All locations), received date, raised
by, reported to, responding person, the Channels used (Email, Teams, Call), the email subject (or a short title when it
did not come by email), the description and a comment. To close it, also Error (Y/N) (who made it and the DOW when it
is our error), the Review date (between the received date and today), Rework completed (Yes / No), the root cause, the
corrective and preventive actions and the close date; Save stays off and the form says what is still needed. Reviewed by
is the Reported to / Responding person; the Review result is the Error (Y/N) answer (Error / No error); the Month comes
from the received date.

**A new escalation** (and one marked as our error later): the project's team leads get a bell notice and an email (the
admins when the client has no team lead), and whoever logged it gets a copy of the email. The client, SR, type,
department and dates only, never the description or the email subject.

**Open over 24 hours** (from when it was logged): the row turns red with *reason needed*, the bell asks the team lead,
and the hourly job sends the client's team leads one notice and email. The **team lead** (not the SME) gives the reason
and the expected close date; if that date passes with the escalation still open, it turns red again for a new date.

**OneDrive:** one workbook per client, `Brahmastra Clients › <Client> › Escalation Tracker - <Client>.xlsx`, rewritten
from the register on every change (so an update or a resolution changes the same row). The columns follow the
supervisors' format above (dates as mm/dd/yy), then hours to close, the 24-hour reason and expected date, who logged
it, the type, error by and DOW, and at the end Location, Month, Channels Used, Review Date, Review Result, Rework
Completed, Logged on and the last update (who and when). The CSV has the same columns. Drishti counts the rows by the Department column for the Escalations KPI. Needs `MS_CLIENT_SECRET` on the
server like the Production files; until then entries are kept in Brahmastra and the whole register goes to the file
with the first change after it is set.

**SLA (threshold 0).** Escalations count on the SLA tab: Drishti's Escalations KPI for AR, Submission, Payment Posting
and EV is green at 0 and red at 1 or more in the period. For it, each month's escalations also go to the client's
`Brahmastra Reports › <Team lead> › <Client> › SLA & KPI › Escalation Tracker - <Client> - Nov 2026.xlsx` (that month's
rows only, since Drishti counts every row of the file, by department). Picking a client on the tracker shows this
month's SLA line: the count against the target of 0, by department.

### Monday digest: a short email and a landscape dashboard

The email is short, in plain tables that hold up in Outlook and on a phone (at most 600 px wide): the header (manager,
designation, period, clients, Total team with Billable FTE and Assign FTE), four numbers (average SLA score, the month's
escalations against the target of 0, AR, over 90), one row per client worst first (TL and SMEs, SLA score and change,
escalations, Billable / Assign FTE, over 90), what needs attention and a button, **Open the full digest in Brahmastra**.

The button opens the **digest dashboard** (`#/digest?span=...&week=...`, also from SLA › Monday digest › Open the
dashboard): landscape, one card per client with its SLA score and band, **Billable FTE** and **Assign FTE**, AR, over 90,
collected, each area's score, the escalation line and what pulls it down, and what needs attention. Pick another span or
one of the 8 weeks before, and download it as a one-page landscape PDF (always printed in the Light colours, whatever
the theme). Supervisors see only the spans they are on.

### Resources from Shastra WFM (SLA scorecard and Monday digest)

Each client's people come from Purview Shastra's **Workforce Management**, worked out the way its Explore page does:
**Billable** (what the manager set for the project in WFM), **Assigned FTE** (working agents split evenly across their
projects, a fresher counting half), **Utilization** (Assigned ÷ Billable), the **team on the project** (everyone,
TLs, SMEs and QA included) and agents **in training / OJT**. Clients are matched to Shastra projects by their roster
project names. The **SLA scorecard** shows **Billable FTE** and **Assign FTE** with the client's **Escalations** for the period (target 0); the
**Monday digest** adds **Total team** to its header (Billable FTE and Assign FTE), each client's Billable FTE and Assign FTE beside its TL and SME names, and the
month's escalations so far (counts only, no descriptions).

To switch it on, run `dev/shastra-wfm-feed.sql` once in Shastra's Supabase (SQL Editor). It adds one read-only
function, `brahmastra_wfm`, that answers with the same `SHASTRA_FEED_KEY` as the roster (no new key) and sends project
names and counts only. Brahmastra reads it with the hourly roster sync; until it is run, the numbers do not show.

**Client requests.** Need assistance from client lands in the client's AR team lead's **Needs attention →
Client requests**: they send it to the client and mark it **Sent** (email, client portal, call, fax; optional
comment). Unsent requests count in the Needs attention badge and turn red after 48 working hours. The department
sees who sent it and when; if the client has not answered 3 working days after sending, the claim comes back to
their Open list as **Chase the client**.

**Warnings and reports.** Hand-offs with under 4 hours left are flagged at the top of the list and in an amber
bar on every screen. A claim returned to AR 3 times is escalated to the AR team lead and listed for the
department lead. Department dashboards show **Needs you now** (the first 60 by due time; when there are more it says
how many, and the rest are on the desk list), **why claims needed AR's help** (by reason and
biller) and, for Submission, **rejections by code** (by code, client and biller). Rejected rechecks and
resubmitted rejections carry a rejection code. Received, Submitted, Within TAT and the average count the desk's own
tasks; the recheck after a submission is the same claim again, so it is not a second claim received and submitted
(it still shows under Open now and Needs you now). Open now counts every open hand-off, rechecks included, alike in the card, By client and By person, so By person adds up to the card.
- Each roster project is matched to a client (same name or code automatically;
  otherwise a team lead is asked once; a project that is a new client opens the
  Add client setup with its name, so it gets its whole profile). Active AR agents
  on a project become that client's billers (and stay on it until a team lead takes them off, see below). A team lead matches their project
  only to a client of their own span: one they are responsible for on its
  profile, one they added, or one another of their projects is already matched
  to (or a new client). Matching it to any other client is the admin's call
  (Roster). Every match is in the audit trail.
- Who gets a client's claims is its people on the client card (AR billers on this client; a location's own team
  when it has one), minus anyone marked **Out today** on Live status. Each person can be given their daily target
  (the client's AR follow-up target on its profile, "25 a day", for each biller; for a client without one, the
  person's Claims per day on Team) and 10 more in a day, or exactly the number a team lead set for them on Team
  (Claims to assign a day; blank uses the rule before), less what they were given that day already (still on their list,
  or worked by them; one a later file closed or excluded before they touched it does not count), on any client: a daily
  target of 25 gets 35, and a second upload the same day tops people up to that instead of giving them a whole day's
  claims again (the day is the person's working day, as My day counts it). The claims are split evenly between them,
  never more than that (what one cannot take is shared by the others), so everyone gets the same number, one more for
  some when it does not divide; claims of one patient or payer are kept together inside each share. More claims than
  the team can take: each gets their limit and the rest stays in the pool. Automatic allocation after an upload and
  the Allocate screen both use that; there is no daily ticking. The server keeps to the limit as well: an Allocate screen
  opened before another team lead allocated (or two pressed at the same moment) gives each person only what they can still
  take, and says who is at today's limit and how many claims stay in the pool (the team lead's own numbers typed in the
  "Today's inventory is less" pop-up are given as typed; urgent allocation comes on top). Someone on a location's own team who no longer works
  the client (Shastra moved them to another client, or a share of it was taken back or made view only) is left out,
  so every claim goes to the people who do.
- **Follow-up: 15 days after the date worked.** Every claim's follow-up is due 15 days after the date it was worked
  (DOW + 15), for every client and every SAAG status, moved to the next working day when it falls on a weekend or
  holiday. The work form says so ("Due 09 Dec: date worked + 15 days", and whether it moved off the weekend or a
  holiday); a biller picks another date only when the payer gave one. A date typed in the past is replaced by the usual
  date, on the form as when saving. A worked file's claim with a date worked and no follow-up date gets the same. An edited entry's follow-up
  moves to a working day the same way, and a date over a year ahead is refused, as when saving. (Before, it was 30, 14 or 7
  days by status, or the client's own default; the client profile no longer has that setting.)
  **Night shifts (2.121.0):** the date worked is the person's own working day, as My day and Team status count it: an entry
  saved after midnight during a night shift (and up to an hour and a half after it ends, never before 05:00) is worked on the
  day the shift began, so its date worked is that day and its follow-up is that day + 15; the work form shows the same date.
  (Until 2.121.0 the calendar date was kept.)
- **Urgent allocation.** A team lead gives claims of one client as urgent, from Allocate (Urgent allocation) or the
  Claims page (tick claims, Urgent...). The box finds the claims three ways, often without a claim number:
  - **Search**: patient name, account #, claim # or payer, and the date of service; tick the claims and add them.
  - **Upload a file**: a CSV or Excel file in the inventory layout, read the way an inventory file is. Each claim in it is
    found by its claim number; without one (or one not on file), by its account number (with the same date of service
    when the file has one); else by the patient name and the date of service (the name's words in any order; a middle
    initial, or a word only one side has, is fine). A row can find two claims (the same patient seen twice that day).
    The rows it cannot find are listed, and nothing in the inventory changes.
  - **Paste claim numbers**, as before.
  Claims closed, excluded or with a desk are listed as not given. The urgent list shows every claim found, with an x to
  take one off. Then **who gets how many**: the team lead ticks billers and types each one's number (today's count and
  limit shown next to each name), or presses Split evenly. Allocate is on only when the numbers add up to the list; the
  claims are given down the list, the first biller's number first, and the list shows who gets each one beforehand. Each
  goes to the top of the biller's list with a red Urgent tag, whatever its follow-up date, Work the next claim opens it
  first, the Ready to work card says how many, and the biller gets a bell line (how many, no claim or patient details).
  Urgent claims come on top of the day's target + 10 (they are not counted in it); one given again to the same biller (a
  double click, a second team lead) keeps its first urgent time and is still not counted. Worked, a claim is no longer urgent;
  its history says it was given as urgent. **Moved to another biller, it stays urgent (2.121.0):** Assign (the Claims page, the
  claim, Overdue), sharing out someone's claims (Not logged in, Rebalance) and a Needs attention review that gives it to
  another biller keep its Urgent tag on the new biller's list, on top and not counted in their day. Someone who leaves or is
  switched off: their claims go back to the pool, and each client's team leads get a bell line with how many, and how many of
  them were urgent ("... 12 claims of Sunrise Eye Care went back to the pool; 3 of them were urgent, so allocate them again
  first."), counts only.
- **Claims page** opens with every state (Any state); a link from a dashboard figure still opens with its own filter.
  Its **Any posting / submission** filter (2.120.1) has every state a claim can be in with a desk, grouped by desk (Payment
  posting, Submission with its rechecks, Rejections), in the words the desk pages and the claim's tag use: the tag (In process
  with the desk), **on the desk (Open)**, **sent, not yet given to anyone**, **given to a person**, **past TAT**, **under 4 hours
  left on the TAT**, **on hold (can't close yet)**, **waiting on client (needs assistance from client)**, **waiting on client,
  time to chase**, Submission's **recheck due now**, **<desk> needs assistance from AR**, **completed in the last 30 days**, and
  the tags after it (Payment posted; Submitted, recheck to come; accepted; rejected). Then **Any desk: on the desk (Open)**,
  **past TAT**, **on hold**, **waiting on client** and **Any desk: needs assistance from AR**. A desk state lists the claims
  with a hand-off in that state by the desk page's own rule, so its count is that desk's card or tab for the same clients (one
  claim counted once); the Submission group leaves out the Rejections tab's. "Needs assistance from AR" follows the claim's tag:
  the claims a desk sent back, until AR sends them to the desk again; the desk's **Assistance from AR** tab lists the same claims
  while none was sent again, and keeps a return for 30 days as the desk's record even after AR sends the claim back. The count,
  the selection and both CSV downloads follow the filter.
- **Only a team lead takes anyone off a client.** A client's billers are everyone on its list: the people of its Purview
  Shastra projects, added by themselves every hour, and everyone a team lead adds on the client card or Locations. Once
  someone is on it, nothing automatic takes them off or changes it; only a team lead who may change that client does, by
  hand (the × next to their name). Not the hourly refresh, whatever Shastra says about them later (another project or
  department, switched off for a while; switched back on, they are in the allocation again), not the roster taking over
  an account made by hand, and not a Shastra project matched to the client or moved off it: someone Shastra moves to
  another project is on both clients until the old client's team lead takes them off. Someone a team lead takes off
  stays off (kept in `team_off_json`): the hourly refresh does not put them back until a team lead adds them again, and
  they no longer work the client, even when it is their Shastra project or they were added by hand with no project: their
  claims of it go back to the pool with a bell line (being responsible on its profile, or a share, still gives it). A list
  holds up to 500 people (people who left stay on it until a lead takes them off); asking for more says so. The
  page saves only the change made on screen (the list it showed and the list wanted), so an older screen never takes off
  someone another team lead or the hourly refresh put on meanwhile. Before 2.115.0, the hourly refresh took the added
  people off and their claims were hidden from them while Live status still counted them.
- **Server errors are kept.** The server keeps no logs of its own, so an unexpected error (the page says "Server error.")
  is written to the audit trail as "Server error (send this line to support)": the action that failed and the error text,
  never the request's data, at most one a minute for each action. Manage › Audit trail › Server errors lists them. A fresh
  start of the server reads a setup mark instead of checking every table (6 queries for a sign-in instead of over 100),
  and two copies starting together after an update no longer trip over the same new column.
- **Download the allocation as a CSV.** A biller's My allocations has Download CSV (the claims shown, filters applied); a team
  lead's Allocate has Download allocation CSV under Currently on desks (every biller's claims on a desk for the client, a
  Biller column first). The file has each claim's details (Claim #, Account #, Patient, Payer, DOS, CPT, Balance, Age, File
  status, Due) and then the note's own fields in the note's order, empty, for the person to fill in: Denial, Source, Ref, Pre
  call check, RCA/Findings, Denial date, TFL, AFL, SAAG status, sub status and action, Bucket, Effective, Follow-up, Call
  start and Call end. Nothing is read back from it: people keep or upload it themselves.
- **Today's inventory is less** than the team can take (30 claims for 3 people with a daily target of 25, who could
  take 105): the claims are still split evenly (10 each), and the team lead is asked in a pop-up whether to set each
  person's number by hand instead, so someone given fewer claims, or none, can be given other tasks. After an upload
  (and Allocate now on Locations) the even split is already on the lists: the team lead's numbers move the claims
  (`alloc.resplit`), the lowest priority ones of whoever is over their number, a patient's claims kept together where
  someone has room for them; numbers that add up to less send the rest back to the pool. A claim moves only while it
  is still untouched on the list it was given to (never one open on a desk, or moved by someone else since). Whoever
  gets claims, or loses them, is told in the bell; each claim's history says "team lead's own numbers" and the audit
  trail (Allocation) keeps the counts. On Allocate nothing is assigned yet: Preview asks first, and the numbers go into
  the preview (Change, or Back to the even split, until it is assigned). The pop-up is offered once per upload line;
  "Set the numbers myself" on the line (or on Allocate) opens it again.
- Roster people sign in only with a Purview email, or an address the admin
  lists under Extra sign-in emails. Self sign-up is closed. People no longer in
  Shastra, or past their exit date, are switched off and their open claims go back
  to the pool, each claim's history saying so (someone Shastra moves off AR also gets a bell line); those who never
  signed in and have no work in Brahmastra are removed, unless a team lead or the admin named them somewhere (a client
  profile's person, a share, the RACI): then they are kept switched off, so someone Shastra leaves out of one hourly answer
  comes back as the same account with those still pointing at them. Names match ignoring letter case and extra spaces.


#### Straight from Purview Shastra (automatic)

The Worker pulls the roster from Shastra's database every hour (`[triggers]` in `wrangler.toml`). Any supervisor
can press **⟳ Sync from Purview Shastra** on the Team tab (at most once every 2 minutes, recorded in the audit
trail), and an admin can press **Sync now** on the Roster page. It applies the changes at once
and keeps a list of what changed (joined, changed, left; a change names each field, the shift, an "also in" department,
the Emp ID, position and city too). Date of joining (DOJ) is kept too. If Shastra sends an
empty or very short list (under half of the active people), nothing is changed and the Roster page says why.

Shastra answers through one read-only database function, `brahmastra_roster(p_key)` (`dev/shastra-roster-feed.sql`, run once in Shastra's Supabase SQL Editor), which returns the roster
export's columns and nothing else, and only for the right key. Shastra stores only the key's hash.

Time on the floor and idle time for Team status come from a second read-only function, `brahmastra_floor(p_key,
p_from, p_to)` (`dev/shastra-floor-feed.sql`, run once the same way). It uses the same key (no new secret) and
returns, for each person and day, the attendance status, time on the floor, time logged in, breaks, and the minutes
Shastra Guard saw no movement or a locked screen while they were punched in (outside their breaks; two breaks that
overlap count once). Each Guard event counts for whoever was signed in on the computer when it happened, so a computer
shared or moved to someone else keeps everyone's own idle time. People are matched by Emp ID, then
email. Brahmastra keeps the days it fetched, settles a day once it was fetched 12 hours after it ended, and asks
again for newer days after 10 minutes. Shastra corrects days afterwards (a missed punch-out, a day regularised at
month close), so a settled day of this month or last month is asked for again after 3 hours, and every kept day
after a roster sync that brought in or changed someone (their rows may have matched nobody). The function answers
at most 93 days a call, so longer dates are asked for in parts and joined. Until the function is added, Team status shows – for on floor and idle.

| Name | Type | Value |
|---|---|---|
| `SHASTRA_FEED_KEY` | **secret** | the key made when the function was added in Shastra's Supabase |
| `SHASTRA_URL`, `SHASTRA_PUBLIC_KEY` | text (optional) | only if Shastra's Supabase project changes |

### Accounts and sign-in

- **People come from Purview Shastra** (the roster, above): there is no sign-up,
  and team leads do not add or remove people. Only the admin can add someone by
  hand on the Team screen.
- **Signing in**: people find their name on the sign-in screen. The first time, a
  one-time code goes to their official email (or their team lead gives them one
  from the Team list when there is no usable email) and they choose a password;
  after that they sign in with their name and password. **Email code** (a code to
  their email each time) and **Email & password** work too.
- A team lead can give someone on their team a sign-in code when an email is
  slow, or reset their password, from the Team list (**Sign-in code**, **Reset
  password**). The code's pop-up says how to use it: someone with an email
  chooses **Email code**, enters it and presses **Send me a code** (it goes out at
  once: the team lead's code holds nothing back), then types this code or the
  emailed one; someone with no email types their name on **Sign in**, picks
  themselves (with a password already: **Forgot it?**) and enters the code. No
  code is given for an email that is not a Purview address (no sign-in screen
  takes one for it): the pop-up says why. Someone with no email in Purview
  Shastra is shown as having none, never with a made-up address.
- **Deleting accounts**: only the admin deletes an account, from the Team list
  (**Delete**); nobody deletes their own account. Claims on that person's desk go
  back to the pool and their open hand-offs go to the backup, as when someone is
  switched off; their notes stay in the claim history. The last active team
  lead cannot be deleted. People who leave are switched off by the roster sync.
- **Starting a client fresh**: only the admin, from Manage › Clients & locations (**Start fresh** on the client,
  then the client's name typed to confirm). It clears the client's inventory and the work on it: every claim with
  its notes and comments, files and history, its hand-offs, holds and escalations, its upload and allocation
  history, patient-detail uploads, inventory and AR snapshots, and the bell lines about it. Work counted from those
  claims leaves Team status and the Stack report (a locked month keeps what it locked). The client's setup stays:
  locations, team, responsible people, targets and TATs, shares, RACI, insurance limits, note templates, team tasks,
  month-end, the call log, the client report's texts and EV files; files already in OneDrive are not touched. It
  cannot be undone; the change history and the audit trail say who did it, when, and how much was cleared.
- Anyone signed in with a code can set or change a password from the menu
  without typing the old one.

Accounts are limited to email domains with "purview" in them (`*purview*` in
`ALLOWED_DOMAINS`; exact names and `*.suffix` patterns work too, and the
Worker's `ALLOWED_DOMAINS` variable can tighten it). Passwords are hashed in
the browser and hashed again on the server with a per-user salt and the
`PEPPER` secret. Codes are six digits, hashed on the server, valid for ten
minutes. Asking for a new code does not cancel one that is still valid: any of
them works, once, and signing in uses them all up. Codes to one email are paced,
never stopped: at most one per 45 seconds, and once ten went out in the last
hour, one per five minutes. Whoever asks gets a code within five minutes, and a
code someone else asked for in a person's name lands in the person's own
mailbox and works for them, so nobody can lock a person (or the admin) out by
asking for codes in their name, nor by typing a wrong code as well. Wrong
codes are counted for each email per caller (the network address Cloudflare
gives) and in all, on every screen that takes a code (Email code, Access Admin,
sign in by name): five wrong codes from one network in an hour stop that network
trying codes for that email for the hour, but the person's codes keep working
from anywhere else, so typing wrong codes in someone's name no longer locks them
out. A code ends only after ten wrong codes in all, from every network: twice one
network's five, so guessing stays hopeless (with the pace, at most about twenty
codes go to an email in any hour, and twelve an hour after that, so at most 210
tries in an hour and 120 an hour after against codes of 900,000 possible, and only
by someone using dozens of networks who also fills the person's mailbox with
codes). People on one office network
share one address: there, five wrong codes stop everyone in that office from
typing codes for that email for the hour (a password, or another network, still
works). Each wrong code and each wrong password is counted before it is checked, so codes or
passwords sent at the same moment are counted one by one: five wrong passwords lock the account
however fast they come, and no more than a network's five codes are ever weighed. No Cloudflare
setting is needed. Sessions last at least 24 hours after the last use and extend while in use.

**Security (2.121.0, the owner's batch).**

- **Wrong passwords per network.** In front of each account's lock, wrong passwords are counted per network address
  (Cloudflare's CF-Connecting-IP): once 50 were wrong from one address in the last hour, passwords from there are not
  checked (and lock no account) for the rest of the hour: "Too many wrong passwords were typed from this network...".
  A right password counts nothing. 50 leaves room for an office whose people all come from one address.
- **The lock clears by itself after an hour.** Five wrong passwords lock an account for an hour ("locked for an hour");
  then the count starts again. Forgot it? or the admin still opens it at once. A team lead's code or reset is refused
  only while the lock is on.
- **Sign-in answers never show whether an email has an account.** A password typed for an email with no account, a
  switched-off account or an account with no password yet gets exactly the answer a wrong password gets ("That email
  or password doesn't match. 4 tries left...", then locked for an hour), counted per email and per network. **Email
  code** for such an email answers as for a real one (no "no account" message): a code is kept for it, paced the same
  way, but never sent, so a code typed for it says "doesn't match" as for anyone. The email's own rule (no email, not
  a Purview address) is said only after the right password. Name searches on the sign-in screen (Sign in by name) are
  limited to 600 an hour per network address (the whole office signs in through one address, a few searches a
  person): "Too many name searches from this network...".
- **Send a test email**: the admin only, to their own address or a company address (`ALLOWED_DOMAINS`), at most five a
  day; the Team screen shows the box to the admin only.
- **Passwords and sessions.** With `PASSWORD_PBKDF2` on, passwords are kept as PBKDF2 (Web Crypto, SHA-256, 100,000
  rounds, the person's own salt, the `PEPPER`), "pbkdf2$100000$..."; a password kept the older way (one SHA-256 round,
  or made before `PEPPER` was set) still signs in and is kept the new way from that sign-in. Turned off again, PBKDF2
  passwords still sign in. Session tokens are kept as their SHA-256, so the sessions table holds no token that works; a
  session from before 2.121.0 keeps working and is kept as its hash at its next use.
- **CORS**: only the app's own address (the origin of `APP_URL`) and a page on this computer (localhost, 127.0.0.1) may
  call the API from a browser; without `APP_URL`, any page, as before.
- **The page's scripts from cdnjs** (React, ReactDOM, SheetJS) carry their `integrity` hash (SHA-512 of the exact files)
  and `crossorigin="anonymous"`, so a changed file is not run.
- **meta.info** gives the signed-out only whether codes are on; the allowed domains, the email provider and the sender
  mailbox only after sign-in.
- **Allocate's pool** is read up to 20,000 open claims, highest priority first; when a client has more, Allocate says so:
  "Showing the first 20,000 open claims (highest priority first): the pool has more."
- **Production rows OneDrive refused** (an AR entry, a desk's step) are kept and written by the hourly job, oldest first,
  to the month's file they belong to, each once (kept by the claim and the entry's time, or the hand-off and the step's
  time; a run takes a row before writing it, so two runs never write it twice). The client card's OneDrive line says
  how many rows are waiting. Before, such a row was lost.

**Email delivery** (needed for codes in production). Set these on the Worker:

| Variable | Value |
|---|---|
| `EMAIL_PROVIDER` | `resend`, `brevo`, `sendgrid`, `graph` or `webhook` |
| `EMAIL_FROM` | `Brahmastra <no-reply@purview-healthcare.com>` (a sender the provider allows) |
| `EMAIL_API_KEY` | the provider's API key (secret); for `webhook`, a shared secret |
| `MS_TENANT_ID`, `MS_CLIENT_ID`, `MS_CLIENT_SECRET`, `MS_SENDER` | for `graph` only: the app registration with the **Mail.Send** application permission (admin consent) and the mailbox to send from |
| `EMAIL_WEBHOOK_URL` | for `webhook` only: a URL that accepts `POST {secret, to, subject, text, html}`, for example a Google Apps Script web app like Gurukul's |

Without a provider, password sign-in still works and a team lead can hand out
codes from the Team screen. In demo mode no email is sent: the code is shown
on screen. The Team screen shows which provider is active and, for the admin, a **Send a
test email** button (to their own or a company address, five a day).

#### Sending codes through Microsoft 365 (Graph), step by step

You need a Microsoft 365 admin (Global Administrator, or Application
Administrator for the registration plus Exchange Administrator for the
mailbox policy) and a mailbox the codes will come from.

**A. App registration.** Use a separate registration for the mailer so the
browser-facing Brahmastra registration never holds a secret.

1. Entra admin center (entra.microsoft.com) → Identity → Applications → App
   registrations → **New registration**. Name `Brahmastra Mailer`, single
   tenant, no redirect URI → Register.
2. On Overview, copy the **Application (client) ID** and the **Directory
   (tenant) ID**.
3. Certificates & secrets → Client secrets → **New client secret**
   (description `brahmastra-api`, expiry up to 24 months) → Add → copy the
   secret **Value** immediately; it is shown once. Put a reminder in the
   calendar for the expiry.
4. API permissions → Add a permission → Microsoft Graph → **Application
   permissions** → Mail → **Mail.Send** → Add permissions. Then **Grant admin
   consent for (your tenant)** → Yes. The Status column must show a green
   check. The default delegated `User.Read` can be removed.

**B. Sending mailbox.** Decide `MS_SENDER`, for example
`no-reply@purview-healthcare.com`. It must be a real Exchange Online mailbox:
a licensed user, or a shared mailbox (Microsoft 365 admin center → Teams &
groups → Shared mailboxes → Add; shared mailboxes need no licence).

**C. Limit the app to that mailbox (strongly recommended).** An application
`Mail.Send` permission can send as any mailbox in the tenant. Restrict it with
an Exchange application access policy (Exchange Online PowerShell; replace
the ids):

```powershell
Connect-ExchangeOnline
New-DistributionGroup -Name "Brahmastra Mailer" -Type Security -PrimarySmtpAddress brahmastra-mailer@purview-healthcare.com
Add-DistributionGroupMember -Identity "Brahmastra Mailer" -Member no-reply@purview-healthcare.com
New-ApplicationAccessPolicy -AppId <client id of Brahmastra Mailer> -PolicyScopeGroupId brahmastra-mailer@purview-healthcare.com -AccessRight RestrictAccess -Description "Brahmastra may send only as no-reply"
Test-ApplicationAccessPolicy -Identity no-reply@purview-healthcare.com -AppId <client id of Brahmastra Mailer>
```

The policy can take up to 30 minutes to apply.

**D. Worker variables** (Cloudflare → Workers & Pages → brahmastra-api →
Settings → Variables and secrets):

| Name | Type | Value |
|---|---|---|
| `EMAIL_PROVIDER` | text | `graph` |
| `EMAIL_FROM` | text | `Brahmastra <no-reply@purview-healthcare.com>` |
| `MS_TENANT_ID` | text | the Directory (tenant) ID |
| `MS_CLIENT_ID` | text | the Application (client) ID of *Brahmastra Mailer* |
| `MS_CLIENT_SECRET` | **secret** | the client secret value |
| `MS_SENDER` | text | `no-reply@purview-healthcare.com` (the address in `EMAIL_FROM`) |

Save, and deploy if the editor asks.

## Settings and themes

Everyone opens **Settings** from their name (top right): the theme (Light, Navy or Gold, the same as Purview
Shastra, or Match my computer), the text size, their password, signing out on every other device, their roster
profile (Emp ID, designation, department, who they report to, projects, shift, daily target) and the connected apps.
The theme is saved to the account (`users.prefs_json`), so it follows the person to any computer.
Money, numbers and dates are always written US style ($146,376 · Nov 11, 2026 · Wed, Nov 11 · 9:30 AM), whatever
language the browser or the computer is set to.

## Each client's folders in OneDrive (Brahmastra Clients)

Every client gets its own folders in the Purviewautomate OneDrive, made by Brahmastra when the client is added (the
hourly job makes them for every existing client, a few per run; admins can press **Make OneDrive folders** on
Clients & locations, or **Make folders now** on one client):

```
Brahmastra Clients / <Client> /
   Inventory        the client's inventory files; Upload inventory > Open OneDrive opens this folder
   Production /
      AR                "AR Production - <Client> - Nov 2026.xlsx": one row per entry a biller saves
      Payment posting   "Payment posting Production - …": one row per claim the posting desk works
      Submission        submissions and the 48-hour rechecks, in the team's Production Format Conso layout
      Rejections        rejected claims worked by the Rejections person
```

OneDrive names leave out / \ : * ? " < > | # % and a final dot, and keep the first 80 characters. A file name too long
for that keeps its month and cuts the client's name instead, so each month still has its own file. Two clients whose
names would be the same in OneDrive would share one folder, so such a name is refused when a client is added or renamed.
A renamed client keeps its folder and the names of its Production and Escalation Tracker files as they were when the
folder was made, so a month's rows stay in one workbook; that old name stays taken, so no other client can be given it
and share the folder.

Dates are written as Excel dates shown as mm/dd/yyyy and amounts as money, so the files read the same whatever OneDrive's language.
Each desk's rows go to a tab of its own (**Payment posting**, **Submission**, **Rejections**) under that tab's header; a new
month's file starts from the AR template, so its first tab is renamed and given the desk's header. A file that already held
rows in another layout earlier in the month gets a new tab, so no tab mixes two layouts.

- **Submission** uses the team's *Production Format Conso* columns, spelling included: Client (the client code), UID, Date
  (DOS), Patient, Invoice, NAEC Order No, VEC S/W Insurance Name, Insurance, Balance, VEC Patient Balance, Location, Type,
  VEC Claims Sourse, VEC Submission Type, Old status, Old Comment, old bucket, Old Onhold/Pending, Allocation Date,
  Allocation (left blank), DOW, EMPID, Worked by, Inventory Status, Comment, Bucket, Claim Type. Most fill themselves:
  the client's own columns (NAEC, VEC, UID, Type...) come from the client's inventory file row, whatever their case or
  spacing (blank when the file has no such column); the old status, comment and bucket are the inventory file's; UID
  is the file's own, otherwise the same key as the AR file (patient, DOS, payer, CPT). The person types **Inventory
  Status**, **Bucket**, **Claim Type** and **Type** in the Completed form (free text with suggestions for now; Type left
  empty takes the inventory file's; Claim Type starts from the biller's SAAG action), and the comment is the Comment
  column. Pending, Need assistance and the rechecks write their own status, bucket and comment.
- **Payment posting** is one row per claim with what the poster enters in the Completed form from the EOB / ERA:
  Check / EFT #, Check / EFT date, Payment type, Posted date, Allowed, Paid, Adjustment and its reason (e.g. CO-45),
  Deductible, Co-insurance, Co-pay and Write-off (all optional but the check number and posted date), next to what
  Brahmastra knows (client, UID, DOS, patient, invoice, insurance, location, CPT, billed, balance). Patient
  responsibility (deductible + co-insurance + co-pay) and the balance after posting (balance - paid - adjustment -
  write-off) add up by themselves. The amounts must add up: **Allowed = Paid + Deductible + Co-insurance + Co-pay +
  Adjustment**, to the cent, or the claim cannot be marked completed (the form shows the difference; the server checks the same). With no
  amount entered (a posting correction with no payment) there is nothing to check. Paid is also the amount posted the
  reports add up.

A new file starts by itself on the 1st of each month in each folder; nobody links or renames anything. Each folder
gets a link anyone at Purview can open, and supervisors see every path, this month's file and when the last row was
written on the client card (billers do not). If OneDrive refuses a write, the client's AR person and team leads
get a bell notice and an email (once a day), and the card says why; the entry itself is always saved in Brahmastra.
Older workbook links on clients and locations are no longer used.

Typed text stays text in every Excel file Brahmastra writes (the Production files, the Escalation tracker and its
SLA copy, the TAT report): a cell that starts with = + - or @ gets a leading apostrophe, which Excel hides, so a
comment like "-ve balance" is not read as a formula. Numbers, negative amounts too, stay numbers. The CSV downloads
follow the same rule.

It needs the **Files.ReadWrite.All application permission** on the Microsoft 365 app (already used for the
sign-in emails). Optional Worker variables: `REPORTS_OWNER` (default `Purviewautomate@purview-healthcare.com`) and
`REPORTS_AUTO=off` to stop it.

Sasha's Third Eye and Drishti still keep their own folders where they were: **Brahmastra Reports / Team lead /
Client / QA tracker, Quality insights, SLA & KPI** (moving them needs changes in those two apps).

## The QA tracker and quality everywhere (2.128.0)

Every active client gets one **QA tracker** a month (AR), made by Brahmastra in the Purviewautomate OneDrive under the
client's first team lead: `Brahmastra Reports / <Team lead> / <Client> / QA tracker / QA - <Client> - AR - Dec 2026.xlsx`,
the folder Sasha's Third Eye opens its QA box in. The hourly job makes the month's file for every client (a few a run); the
admin or the client's team lead can press **Make the QA tracker now** on the client's card.

- **The file** (`tools/qa/qa_template.py`, embedded in worker.js between the QA_TPL markers): the columns Third Eye reads.
  Tabs: Read me, Audit Data, Error Parameters, Validation, and a hidden Lists tab. The auditors fill it by hand: Validation
  once (billers and auditors, Emp ID, team lead), then one row a claim on Audit Data, Yes / No on each error column (the
  name ends in (F) fatal, (M) major or (NF) non-fatal). Dropdowns for the people, Yes / No and the statuses; dates and
  amounts must be dates and numbers.
- **Locked columns.** The formula columns are locked (sheet protection, no password) and purple: Sr. No, Emp. ID, Team
  Lead, Auditor Emp ID, Age, Bucket, Week, Fatal / Major / Non - Fatal Error Count, Defects / Error Count, Total
  Deduction, Final Audit Score %. On Error Parameters the Error Category and Criticality are locked (they match the column
  names); the weightage and description can change.
- **The score.** Final Audit Score % is 0 when any fatal error is found, else 100% minus the weightage of each error found
  (Third Eye's rule). Quality % for a client's month is the average Final Audit Score % of its audits; a person's is the
  average of their audits on every client, weighted by audits.
- **The error names are placeholders** until the team's real QA tracker is shared; only `ERRORS` in the generator changes.
- **Reading.** Brahmastra reads Audit Data every hour (this month, and last month for its first 5 days so late audits
  count), or at once with **Read now**. A row counts once it has an Associate Name. It keeps the month's figures only
  (audits, quality, fatal / major / non-fatal, open rebuttals and rework, each biller's audits and quality, each day's
  audits): no claim number, patient or finding.
- **Until a row is typed every place says "QA in process".** Where quality shows: the client's card (Quality: the file
  with Open QA tracker, Copy path, Read now, and the billers' quality), Team status (a Quality column per person and per
  team lead), the Inventory dashboard's By client table and the Client reports table, stack ranking (a person's Quality
  comes from the QA trackers unless the team lead typed one: a typed value wins), the SLA scorecard (Drishti's AR Quality
  KPI, below), the evening AR email (each of the person's clients' quality this month and yesterday's audits) and the
  Monday digest (a Quality column and line per client). Green at 98% and above, amber from 95%, red under 95%.
- **Drishti.** A month Drishti has no AR Quality for gets the QA tracker's quality in Brahmastra's copy of the scorecard
  (Portfolio, SLA scorecard, digest), marked "QA tracker in Brahmastra". A Quality Drishti has (a file or typed) is kept.
  Drishti's own app does not change: it still scores its Quality from its own audit report or typing.

## Drishti and Sasha's Third Eye inside Brahmastra

Both apps open **as part of Brahmastra**, not as a page inside a box: with `?embed=1` each hides its own
logo, header and menu, takes the Brahmastra theme (Light, Navy, Gold) and lines up with Brahmastra's edge,
and **Brahmastra draws their tabs in its own tab row** (Drishti: Overview, Clients, Formulas...; Third Eye:
Production, Agent Quality...). A click there opens that tab inside the app (a `brahmastra:hello` /
`embed:tabs` / `brahmastra:go` message handshake). Opened on their own addresses, both apps look and work
exactly as before. Both have their own tabs, first in the bar: **SLA** (the Drishti scorecard) and
**Sasha's Third Eye** (the internal reports; Posting and Submission leads get Quality only, for their own
work; Third Eye's own Team Status tab is not drawn, because Brahmastra's Dashboard has Team status, so the tab opens
on the first tab of the row, Production). The client report is **Dashboard › Client 360 report** (Client 360 has a button to it). There is no
My day & reports tab any more: **Claims › Entries** lists every entry the team wrote (with the CSV QA uses; loaded 5,000 at a
time, and past 5,000 the table draws the first 5,000 and says so, while its counts and downloads hold them all), Team
status opens a person's allocations, and a team lead who works claims gets **Work › My desk**.

**Brahmastra's data goes in by itself, with a note.** Nobody exports and re-uploads what Brahmastra already has:
- *Internal reports*: Brahmastra's production (and the roster) loads into the Production Sheet box when the page
  opens and whenever the work, client or dates change, every entry of the dates however many (it loads in pages of
  5,000, as Claims › Entries › Download CSV does). The roster that goes with it lists the associates (team leads,
  managers and the VP only when they have production in it), each with the status Third Eye reads: Production for
  Shastra's Working or Serving Notice, else Training, OJT or Sabbatical. Payment posting rows carry what the poster entered (check /
  EFT date, allowed, paid, adjustment and its reason, deductible, co-insurance, co-pay, patient responsibility,
  write-off) and Submission rows their Type and Claim Type, under the column names Third Eye reads.
- *SLA*: when a client's upload page is open in the scorecard, today's AR Inventory for the Brahmastra client
  of the same name is added to it, and the scorecard shows it in its "Check these before they are applied" list,
  so nothing is calculated until someone presses apply.

Each page says what was filled and from where. To use different figures, choose another file in the same box;
it takes the place of Brahmastra's.

Where the reports are, for team leads and above:

| Where | Page | What it is |
|---|---|---|
| Claims › Entries | Every entry | every entry the team wrote with its claim, for any dates, by client, location and biller; CSV in the Production Conso layout, or Brahmastra's columns |
| Dashboard › Team status › allocations | Team allocations | what was allocated to a person and what they worked, the dates picked, with its CSV |
| Sasha's Third Eye tab › Internal reports | Internal reports | Third Eye's Internal Reporting; Brahmastra's production and the roster load into it by themselves |
| Dashboard › Client 360 report | Client 360 report | Brahmastra's own client report (Third Eye's pages and rules) to present, edit and send as a PDF; see *Dashboard › Client 360 report* above (the month-end step "Client pack built" opens it) |
| SLA › SLA scorecard | SLA scorecard | Drishti's scorecard in Client 360's style, read only (see *SLA* above) |
| SLA (Drishti's tabs) | Drishti | Drishti's own pages, signed in, in Brahmastra's theme. **Save AR Inventory to OneDrive** writes the AR Inventory report to the client's SLA & KPI folder for Drishti to pick |

Both apps run from their own addresses (`THIRD_EYE_URL`, `DRISHTI_URL` in the config block of `index.html`) with
`?embed=1&theme=…`, which hides their own header and takes Brahmastra's theme; their formulas, Google Sheet and
OneDrive files are unchanged. Every upload comes only from the Purviewautomate OneDrive: nothing is picked from the
computer or downloaded to be uploaded again. Third Eye has no sign-in. **How it works** on each page explains it.

**Drishti opens signed in** as the Brahmastra user once one Worker secret is set:

| Name | Type | Value |
|---|---|---|
| `DRISHTI_TOKEN_SECRET` | **secret** | the value of `TOKEN_SECRET` in Drishti's Apps Script → Project Settings → Script properties |
| `DRISHTI_API` | text (optional) | Drishti's Apps Script web app URL, only if it changes |

Brahmastra then signs people in to Drishti with Drishti's own 12-hour session token. Someone who has no Drishti
account yet gets one, created from their Brahmastra profile under the manager they report to (that manager must
be on Drishti's People tab). Brahmastra's admin opens Drishti as its Admin, and nobody else does. Everyone else
gets the Drishti account of their own email, and only of an email from Purview Shastra, one the admin set, or one the
person showed is theirs: an address the person or their team lead typed on Team (where Shastra had none) still gets
their sign-in codes, but it opens Drishti only once the person has signed in with a code emailed to it (**Email code**
on the sign-in screen, or the code emailed when they sign in by name; a code a team lead hands over does not count),
or once the email is added in Shastra. The SLA tab tells them so. A roster sync keeps that while the email stays the
same; typing another email makes it a typed one again. Never put the secret in the repository.

**E. Test.** Sign in as the admin → Team → **Send a test email**. When it
arrives, sign out and try **Sign in with a code**.

### Locations: who works what

**Locations** lists every client and location with the billers mapped to it
and an "Allocate automatically" switch (the allocation on upload and the
automatic 5 PM allocation; see Allocation). A location with no billers of its own
uses the client-level billers. "Allocate open claims now" hands every open
claim of that place to its billers at once.

### Inventory uploads

Files open straight from OneDrive: **Upload inventory → Open OneDrive** signs
you in with your Purview Microsoft account (pop-up) and opens the pinned
Purview Automate inventory folder; pick the file and it is read from OneDrive
(nothing is written back). A team lead pins that folder once with "Pin the
Purview Automate folder" at the top of the Inventory screen (paste the
folder's sharing link); you can also paste a link to any folder or file inside
the picker, or drop a file from the computer. **Upload history** links each
batch back to its OneDrive file (only an https link is kept and shown as a link; anything else is kept as no link).

Microsoft sign-in works only when the app is opened from the address
registered on the Brahmastra app registration in Entra ID
(`MS_REDIRECT_URI` in `index.html`, currently the GitHub Pages site). If you
host the app elsewhere, add that address as a single-page application redirect
URI on the registration and update `MS_REDIRECT_URI`.

One screen: pick the client (and location), choose the file from the Purview
Automate OneDrive or from the computer, done. When the file's claim number,
patient, date of service and balance columns are recognised the claims load at
once; a file where any of them is not recognised stops at a column check, which
names the ones not found. As soon as the claims load they are handed to the
billers mapped to that location (evenly, each up to their daily target and 10 more for
the day, highest priority first, patients and payers kept together inside each share)
unless you untick "Allocate after loading"; when the file has fewer claims than the team
can take, a pop-up offers the team lead their own numbers for each person; a team lead
can move them afterwards on Allocate or Claims.

- **Fresh inventory**: claims never worked. New claims are added; claims already
  on file are refreshed (balance, status, payer...). Rows whose status reads
  paid/closed, or whose balance is zero, close the claim; credit balances and
  unbilled rows are excluded from work. A claim with several lines takes its status from the lines that still owe money:
  a paid first line does not close a claim whose other line still owes $250.
- **Previously worked inventory**: claims the team or the client already
  touched. Map the **Date worked** and **Comments** columns; each claim gets a
  follow-up date (date worked + the client's follow-up days, or the file's own
  follow-up column) and comes back into the pool when it is due.

Excel (`.xlsx`, `.xls`) and CSV are accepted. A claim or account number keeps its leading zeros, also in an Excel
file where a cell format shows them (Excel shows 00012: Brahmastra reads 00012). Dates are read month first (05/06/2026 is 6 May) unless a date in
the same column, such as 13/06/2026, shows the column is written day first: then the whole column is read day first
(05/06/2026 is 5 June). A date that is no date either way (31/31/2026) says nothing about the column. A date without its year or day (26-Oct, October 2026) is not read: the cell is left empty
and the upload says how many dates it could not read (the EV upload leaves such a row out and says so). Columns are matched by name
(`IG Claim ID#/Charge ID#`, `Claim ID`, `Patient Name`, `Payer`, `DOS`, `CPT`,
`Provider`, `Balance Amount($)`, `Status`, `Sub Status`, `Action`,
`Comments/Notes`, `Date Worked`, and the usual variants); when a claim column
cannot be found the column check lets you point at the right ones. The row of column names is the one Brahmastra recognises
best among the sheet's first 40 rows, so summary or title lines above the table are passed over; in a workbook of several
sheets the sheet whose columns it recognises best is opened first. The column check shows **Sheet** and **Column names are
in** (the row), to pick by hand when the file is laid out differently. A location column is matched as a whole word
(Allocation type is no location); with both, Carrier Name is taken for the payer before Plan Name, and Aging Bucket for the
bucket before Aging. A longer header is taken for a key column only
when it really is one: Claim Submitted Date or Claim Type is no claim number, Account Balance no account number,
Patient DOB no patient name, Next Visit Date no date of service and Paid Amount or Patient Balance no balance. A claim is recognised across uploads by its claim number, or,
without one, by patient + date of service + payer + provider. A claim that came without a claim number gets a
BR-... number from Brahmastra; when a later file carries its real number it is found by patient + date of service
(and payer, when both files have one), refreshed, and takes the real number. Two different claim numbers are always
two claims: the same number written differently (spaces, letter case, dashes, leading zeros, "CLM-12345" and "12345") is one
claim, but numbers whose letters differ (MAP-7300001 and MPB-7300001, two locations' prefixes) are two. A row with neither a
claim number nor a patient is skipped, never stored as an empty claim. A file with the patient's name in two columns (Last
Name and First Name) gives the patient as "Last, First", in an inventory file and in the urgent box's file alike. Several service
lines of one claim are rolled up into one claim with the lines kept
underneath. A file that has a Location column can be split across the client's
locations automatically: a name the client does not have yet becomes a new location (the result says so).
When no location is picked (All locations) and the file's Location column is recognised, this split is chosen for it
(the box is ticked), also when the client was picked before the file and it loads at once, so the rows go to their own
locations, not to "(no location)". A location that is picked is used for every row, as before.
A location is switched off only when the team has stopped working it (on the client card it reads
**stopped working here**), so an upload never loads claims into it and never switches it on: its rows are
left out, and the result says how many rows, for which location, and that it is switched off because the
team stopped working it: switch it on in Clients & locations if the work starts again, then upload again.
Claims already in a switched-off location stay as they are.

**Upload history** lists every batch. **Undo** removes the claims that upload added which nobody has
opened or worked yet (no entry, never opened, no note, attachment or hand-off), also when the upload had already
handed them to a biller, who is told in the bell; claims already opened or worked stay, so no work is lost. A claim
the file closed, excluded or reopened goes back to how it was, also one it reopened that its own automatic
allocation then gave to a biller, while nobody has opened it (it leaves their list and they are told). A claim that was
already there before the file gets back what the file overwrote (since 2.121.0): its balance, payer and every other detail the
file wrote (each upload keeps what it overwrote), unless a later file refreshed it since; its date worked and follow-up go back
only while nobody worked it since, and its score only while it is in the pool. Its history says so. Undo of the
load that finished an upload stopped part way (**Load the file again**) also removes the untouched claims the
stopped one added: the two are one file. An upload is undone once. When an upload whose result is still on the
Upload inventory screen is undone (in Upload history in another tab, or by another team lead), that screen stops
showing its numbers and says it was undone, as soon as the page is back in view.

A big file loads in parts of 250 claims. An upload that stops part way (the page was closed or reloaded, or the
connection dropped, before its last part) keeps the claims that arrived and says so: Upload history marks it
"stopped part way: upload it again", and the upload screen tells the person who uploaded it. A file split across
locations loads one location after another and is finished only when its last location is in, so a load that stops
between two locations says so too. One location written two ways in the file (Downtown and DOWNTOWN, or with extra
spaces) is one location: loaded and allocated once. An error half way
shows on the upload screen with how many claims loaded before it stopped, and **Load the file again**. Loading the
file again refreshes the claims already loaded (none is added twice) and adds the rest. Two loads of the same file at
the same moment (two team leads, or the same file picked again while it still loads) also add each claim once: the
second refreshes what the first added.

### Prioritisation (the Revenue Doctor's rules)

Every claim gets a priority score when it is loaded and again when it is
allocated, so ageing is always current.

| Signal | Points |
|---|---|
| Status read from the file: Rejected 100 · Denied 90 · Partially paid 75 · Awaiting secondary 65 · Awaiting payer 50 · Other / unknown 40 · Patient responsibility 20 | up to 100 |
| Age since date of service: 75–90 days (near the 90-day timely filing limit) 45 · 91–120 (past the window, appeal soon) 35 · 121–360 (aged, appeal-eligible) 30 · 361+ (confirm the appeal filing limit first) 25 · 61–74 20 · 31–60 10 | up to 45 |
| Value tier: High (above the inventory's average balance) 30 · Medium ($100 up to the average) 15 · Low (under $100) 0 | up to 30 |
| Balance: 6 × log10(balance) | up to 25 |
| Previously worked: follow-up due 15, overdue by 15+ days 25 | up to 25 |
| Escalated +10 · each skip −5 · Low tier halves the total | |

The "why this order" text on every claim spells the reasons out, and the
biller's day list is sorted by it.

### Allocation

Pick a client (and optionally a location). The pool is every unassigned claim
plus every worked claim whose follow-up date has arrived. Filter it (fresh or
worked, tiers, status, payers, minimum balance); the claims go to the client's people, each up to their daily
target, skipping anyone marked out today (**Change people on the client card** to add or remove someone); choose a
strategy, preview, assign.

- **Smart batching**: every claim of a patient stays with one person, the rest
  are grouped by payer, all in priority order.
- **Payer batching**: fewest payers per person for the most money.
- **Patient batching**: one touch resolves several claims.
- **Straight priority, round robin** and **Balance the dollars**.

**AR follow-up after submission.** When Submission submits a claim it comes back to AR 15 days later. On that
day it joins the pool like any follow-up due (the same points), its priority reason says "AR follow-up after
submission", and it has its own count and tick box on Allocate, so a team lead can send these out or leave them.

Claims already on a desk are not touched; "Return unworked to pool" or the
bulk actions on the Claims screen move them.

**Not before the date of joining (2.121.0).** Someone whose date of joining (from Shastra) is still to come is given no claims:
Allocate lists them as "joins Dec 7, 2026" (not counted in what the team can take), and Allocate, the allocation after an upload,
the 5 PM allocation, urgent allocation, Assign, sharing out and a Needs attention review all leave them out or say "<name> joins
on 12/07/2026: claims can be given to them from that day."

**A client switched off (2.121.0).** A client made inactive takes no uploads ("<client> is switched off (inactive), so nothing
was loaded. ...") and no allocation of any kind: Allocate's preview and Assign, "Allocate open claims now", urgent allocation,
Assign on the Claims page and the 5 PM allocation all skip it with the same plain message ("... so its claims are not
allocated. ..."), and sharing out someone's claims leaves its claims where they are. Its claims, desks and reports stay readable.

The plan (each claim's score as of today, the order, the strategy and the even split) is worked out by the server, the same
code for Allocate's preview, "Allocate open claims now", the allocation after an upload and the 5 PM allocation (until
2.120.0 the page worked it out itself). For a client with locations each place's claims are taken first and then scored, so a
claim's tier comes from its own place's average balance. Every claim given is checked by the database as it is given: only while
it is still in the pool, and only while the biller is under the day's limit, so two team leads (or a team lead and the 5 PM
allocation) at the same moment never put anyone over it.

#### Automatic 5 PM allocation

Team leads and supervisors often sign in later than the billers, so billers do not wait for a lead: every working day at 17:00
India time Brahmastra itself tops up each biller's day from the pool. Allocate, Locations and the client card say so in one
line: "Automatic allocation every working day at 5 PM India time tops up each biller's day from the pool."

- **When.** Monday to Friday at 17:00, 17:10 and 17:20 IST (the cron `30,40,50 11 * * MON-FRI`, UTC, weekdays by name), never on
  a Purview Shastra holiday. Each client is done once a day and written down (`auto_alloc_runs`); a run stops after about 600
  statements and the next fire goes on, and the hourly job after 17:00 finishes any client still left, so every place is covered
  the same day however many clients there are. A client that fails is tried again by the next run; the others go on.
- **Places.** Every active client whose switch (Locations, Allocate automatically) is on: its own claims (no location) to the
  client's team, and each active location whose switch is on to the location's own team, or the client's when it has none. A
  client switched off stops its locations too.
- **Who.** The people Allocate plans: active AR billers who work the client. Never anyone marked out today (their own working day:
  a night shift after midnight is still the day it began), a leaver (Resigned, Exited and the like in Shastra, or past their exit
  date, even before the hourly sync switches them off), a team lead, a desk person or the admin.
- **How many.** Top up only: each biller gets claims only up to the day's room, their daily target and 10 more (the client's AR
  target, else their own; the team lead's own "Claims to assign a day" wins), less what they were given today, counted exactly as
  Allocate and the day's team count it. Nothing is taken off anyone; urgent claims are not touched and not counted. Fewer claims
  than the team can take: an even split, as Allocate does (no pop-up). The smart strategy, highest priority first.
- **Pool.** The same as Allocate's: unassigned claims, and worked claims whose follow-up date has come (India's date). A worked
  claim is never given before its follow-up date, the automatic one (date worked + 15) or a date the biller set.
- **The bell.** Each biller who got claims: "N new claims were allocated to you by Brahmastra (5 PM allocation) for Sunrise Eye
  Care." Each team lead of the client, one line a client every working day, for example "5 PM allocation, Sunrise Eye Care: 120
  claims to 4 billers; 30 short of the day's target." (short: each planned biller's day less what they were given today, where
  that is more than nothing; the day is the team lead's own "Claims to assign a day" for that person when one is set, else the
  daily target, since 2.121.0), "every biller has the day's target." when nobody is short, or "no claims given (no open
  claims); ..." when nothing went out. Counts only, never patient data. The audit trail has "Automatic 5 PM allocation" for each
  client, by Brahmastra, and Team allocations show it as "Brahmastra (5 PM allocation)".
- **Twice, or at the same moment.** A second run gives nothing extra (each biller is already at the day's room), and a team lead
  allocating at the same moment cannot put a biller over the limit: the give checks it claim by claim in the database.

### Help bot (Ask Brahmastra)

Every signed-in page has a round bot button, bottom left (so it does not cover the Feedback tab), with a label beside it:
**Ask me anything** about workflow, or how to set anything up (2.129.0; on a phone just "Ask me anything"). The label sits on
the side of the circle with more room, hides while the panel is open, and a click on it opens the panel too. Drag it anywhere with
the mouse or a finger (or move it with the arrow keys); this browser remembers the spot, and it always stays inside the
window. A click, a tap, Enter or Space opens **Ask me anything**: a search box and, with nothing typed, the popular topics
for this person (billers, team leads, Payment posting and Submission people each get their own). Type in plain words
("assign claims", "add client", "undo upload"): it finds the topic even with a small typo or only the start of a word.
Each topic says who it is for and gives 2 to 6 short steps, and **Take me there** opens the page when this person can
open it. With no match it offers **Send feedback** (the Feedback form). Esc or ✕ closes it. The help is a fixed list in
the page (over 60 topics, no network call); the button is not printed and not in a feedback screenshot. (Check: suite78.)

### The biller's day

**My day** lists everything on the biller's desk plus what they worked today,
in priority order, with filters for claim #, patient, account, payer,
provider, CPT, amount, SAAG status, bucket and state. Rows are coloured:

- **green**: the SAAG entry closed the claim (bucket Closed, or Effective Matrix
  Processing-Closed / Payment-Cash In Bank);
- **yellow**: worked today with any other status;
- **white**: not worked yet.

**Work the next claim** opens the highest-priority claim; clicking any row opens
that claim instead. Only one claim is open per biller at a time (Next pressed in two tabs at once opens the same claim in
both). A % or _ typed in a search box is that character, not a wildcard. A claim opened and left without a save (another claim
opened, Back to My day, Next) goes back exactly as it was: Worked stays Worked, a claim on the list stays on the list.

### The claim profile

**Carrier and insurance plan (2.123.1).** When the inventory file has a carrier column and a plan column beside the
insurance (for example CarrierName and PlanName), both are kept in full on the claim, as in the file, and the claim profile
shows them (Insurance plan, Carrier) when they differ from the payer. The payer stays as before. A cell left empty never
wipes what is there. Claims loaded before this keep the whole row of the file, so the admin fills the carrier and plan for
a client from the column names (a dry run counts them first). The desk list shows the plan under the payer.

**Review feedback (2.122.0).** When the inventory file's comments carry review parts ("Review found:", "To do:", "Send to:",
"Production issues:", separated by "|"), the claim shows them in a red box at the top, with no click needed (My day and the
Claims page), and the claim's history has a red "Review feedback from the file" entry with the same parts, just after the
upload it came in. A claim needs "Review found" or "To do" for the box; without them nothing extra shows. (Check: suite77.)

Everything about the claim in one place: the file facts, service lines, the
priority reasons, the patient's other open claims (an entry can be applied to
them too; when its action needs the document, the EOB or letter attached to the first claim is attached to each of them,
stored once), **Suggested next steps** from the Gurukul denial library (matched to
the SAAG sub-status or the file's wording, searchable), and the **history** of
every entry.

A work entry has two parts:

1. **SAAG**: Status › Sub-status › Action from the matrix (only valid
   combinations are offered). The Effective Matrix value comes from the
   workbook and sets the **bucket** (Payer, Client, Closed or Purview), which
   the biller can change.
2. **Note**, in the team's fixed format, each field its own box: DOS
   (MM/DD/YYYY), CLM#, DENIAL, SOURCE and REF (a call needs its reference),
   PRE CALL CHECK (what was verified before acting) and RCA / FINDINGS. There is no separate
   note ACTION: the action is the one picked in the SAAG entry above it. (Entries written before
   this change keep the ACTION they were saved with.)

The note is stored as **one cell**, for example:

```
DOS: 08/09/2026 | CLM#: 7711130 | DENIAL: TFL - Timely filing | SOURCE: Call, REF: 88120345 | PRE CALL CHECK: Eligibility active on DOS; Claim status with payer | RCA/FINDINGS: ... | SAAG: Claim Denied > TFL Exceeded/No POTFL > Need to Appeal | BUCKET: Client | EFFECTIVE: Pending-Client Assistance | FOLLOW-UP: 11/10/2026
```

A closing entry closes the claim: the SAAG entry's bucket is Closed or its Effective Matrix value is
Processing-Closed or Payment-Cash In Bank. Any other entry sets a follow-up date (14
days for Client Assistance, 7 for Purview internal review, 30 for the
collectible buckets, or the client's default) and the claim comes back into the
allocation pool when the date arrives.

Entries can be **edited at any time** by their author or a team lead (no time
limit); another biller cannot edit them, and each edit shows in the claim history.
Editing a claim's latest entry into Need to Post, a resubmission or a paper claim
sends the claim to that desk, exactly as saving it that way does. An edit never
undoes a team lead's Close or Exclude: only a claim its own entry closed opens
again when that entry is edited into a follow-up.

### SAAG reference and updates

**SAAG** shows the matrix: pick a status, a sub-status, and see the actions
with their Effective Matrix and bucket. The four desk actions show where the work form puts them, Purview's workflow
(tagged "workflow"): Need to Post/Posting Correction lands in AR Closed-Pending Posting (Closed); Need to Resubmit,
Need to Submit Paper Claim and Correction, Resubmission & Reprocessing land in Pending-Submission (Purview). When the
workbook changes, run

```
powershell -ExecutionPolicy Bypass -File dev\build-saag.ps1 -Workbook "C:\path\SAAG_Claim_Entry_Tool.xlsx"
```

and commit the new `lib/saag.js`. The whole team gets it on the next refresh.
The bucket mapping lives in `EFFECTIVE_BUCKET` in `index.html`.

### Reports

**Claims › Entries** lists every entry with its claim (worked claims, skips, plain
notes) for a date range, client, location or biller. **Download CSV** gives the
Production Conso layout (the team's consolidation columns, one row per entry; DOS and Date Worked written
mm/dd/yyyy, in the Claims file too);
**Brahmastra columns** gives the SAAG fields, every note field and the one-cell
note. **Team** shows claims worked per person per day. **Claims** exports the
filtered claim list in the Production layout too, one row per claim with its
last SAAG entry (blank work columns for claims nobody worked), or Brahmastra's
own columns. The Claims page's age box also has **Turning 90 in 7 days** and **Turning 90 in 14 days** (open claims
77 to 90 days old by date of service, the same list as the Dashboard's Turning 90 card), so they can be picked with
any other filter, selected and assigned, or downloaded.

## Limits and notes

- Demo mode is for trying the app; it is one browser, one tab, no sharing.
- The Worker has no rate limiting on sign-in; keep the allowed domains and
  strong passwords. Put the Worker behind Cloudflare Access if you want SSO.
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
