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
1. **Data.** EV production is the one thing to upload, and it is asked for only when the client has Eligibility Verification in its
   scope of work, or a file is there already (24 Dec 2026): the report reads EV from that file, not from the EV sheets. *Upload EV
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
- **Quality (10)**: the month's average audit score from the QA trackers. Typed by the team lead only for someone with no audit
  in the month, as for Payment posting; once an audit is in, a typed one no longer counts (owner, 24 Dec 2026). 99% and above: 10; 94.51%: 8; 92.51%: 6;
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

#### Dashboard › Payment posting stack

The same monthly stack for the Payment posting team, on the owner's Posting Stack Sheet (June 2026). One row a poster:
points, a total out of 35, a percentage and a **Stack** from 5 to 0, ranked by percentage, with a **Team** line under
them (the money and the days added up, the percentages averaged).

- **Who is on it**: the associates whose department in Purview Shastra, or an "also in" department, is Posting.
- **Productivity (10)**: Achieved / Expected. **Achieved** is the Paid the person posted on the posting ledgers in the
  month (the rows with their Emp ID). **Expected** is the client's Payment posting target ($ a day a person, set on the
  client's card) times the days the person was present (working days less AL and LWP, as on the AR stack). Someone who
  posted on more than one client gets the average of those targets, weighted by the days posted on each. If a client
  they posted on has no target, Expected is empty and the row says which client: Brahmastra never makes a target up.
  The lines are AR's: 110.51% and above: 10; 99.51%: 8; 95.51%: 6; 90.51%: 4; 84.51%: 2; less: 0.
- **Quality (10)**: the month's posting audit, the average line score (each error takes its weight off, a fatal one makes the line 0%; FYI takes nothing off); the sheet's Expected is 98%.
  99.51% and above: 10; 94.51%: 8; 92.51%: 6; 89.51%: 4; 84.51%: 2; less: 0 (the top line is 99.51%, not AR's 99%).
  The team lead types it only when none of the person's lines was audited in the month.
- **Attendance (10)** and **Others (5)** (late login 1, breaks over 1, Team player 1, PKT 2): the same sources, lines
  and typed cells as the AR stack above.
- **Time on floor (5)**: scored and shown as on the AR stack (7 h 59 min: 5; 7 h 30 min: 3), but **not added to the
  total**: the sheet's total is Productivity + Quality + Attendance + Others.
- **Stack**: the total out of 35 as a percentage: 95.51% and above: 5; 90.51%: 4; 85.51%: 3; 80.51%: 2; 75.51%: 1;
  less: 0.

**Where the sheet's legend and its formulas differ, the formulas are followed.** The legend tab gives Quality and
Attendance 5 points each; the formulas give 10 each, and the total is divided by 35. The Stack column's first two
rows carry AR's lines (92%, 85%, 72%) with broken cell references; the other rows, the total row and the legend use
95.51% to 75.51%, which is what Brahmastra uses. The sheet's attendance formula tests "exactly 4" and "exactly 3" days,
so 3.5 or 4.5 days would fall through to 10; Brahmastra uses AR's lines here (3 and above: 8; 4 and above: 6), the same
on whole days.

**Posting team lead stack.** The sheet has no formulas of its own for a posting team lead, so the owner's rule is used:
the same formula as the AR team lead stack, a total out of 50. On the report, switch between **Poster stack** and
**Team lead stack**. One row a Payment posting team lead (the person the posters report to), worked out from their
posters' rows:

- **Productivity (10)**: the average of the posters' productivity percentages (the posters who have one).
- **Quality (10)**: the average quality of the posters who have one.
- **Shrinkage (10)**: the average of the posters' shrinkage (AL + LWP as a share of the working days).
- **Attrition (5)**: the posters of the team who left in the month. The manager types it only where Brahmastra cannot
  tell.
- **Adherence (5)**: the posters' late logins and breaks over, added up.
- **Team handling (5)** and **Client forefront (5)**: the same ten ticks as on the AR report, by the manager, kept with
  name and date.
- **Addition point**: the average of the posters' Stacks, added as it is.
- The lines of each part, and of the Stack (96%: 5; 91%: 4; 86%: 3; 81%: 2; 76%: 1), are the AR team lead stack's.

A manager and above (and the admin) see the team leads of their span and tick; a team lead sees their own row once it
is locked and never ticks their own. The ticks and a typed attrition are kept with the posting stack's own typed
values, never with AR's. Locking the month locks a team lead's row too, once every poster of theirs is locked. Click a
team lead for the lines of how it was worked out. The Excel download has the team lead table under the posters.

**Compare with.** Off, Last month, Pick month or Custom dates, as on the AR report: this month against another month
(a month still under way against the same days of the other month), or two date ranges. Person by person: rank,
productivity, quality, leave, late logins, days over, time on floor, total, percentage and Stack, before → now, with
**What changed** (worst first) to copy for 1:1s, and an Excel of the compare. A locked month shows its locked
numbers; dates are worked out for those days only. With Team lead stack on, it compares the team leads.

**Client filter.** Pick a client to see only the people who posted on that client in the month. Their Achieved is the
Paid they posted on that client, Expected is that client's target times the days they posted on it, and Quality is
the audit of that client's lines (the typed quality stands in only when none of their lines was audited on any
client). Attendance, late logins, breaks, Team player, PKT and time on floor stay the person's own. A locked month is
saved for all clients, so with a client picked the page shows the live working, read only, and says so. Compare with
follows the picked client too. A team lead can pick only their own clients.

**Who sees and types what.** The admin sees every poster (Reports › People - Stack Rank, the scope
switch). A Payment posting team lead sees their own desk's people on **Reports › People - Stack Rank** (one dashboard
since 23 Dec 2026, page 2.243.0, see rules 04), and
types PKT, Team player and the quality fallback for the people who report to them. A posting manager (or the admin)
**locks** the month once it is over, one snapshot a person; the admin alone unlocks; both are in the audit trail. A
poster sees only their own row (**My posting stack**, on the desk page and in My performance › My stack): the month so far, and the locked months. AR people
cannot open the posting stack, and its typed values and locks are kept apart from the AR Stack report's.
**How it is worked out** and **Download Excel** (the sheet's column order, then the bands) work as on the AR report.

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

## One team page, and compare (owner, 14 Dec 2026, 2.148.0 / page 2.162.0)

- **One team page.** The Dashboard opens on the **Stack report**; Team status is no longer a team lead's tab (it stays only for
  people who cannot open the Stack report). Team status's **suggestions** and **roster checks** are on **Live status** (this week).
  The Stack report keeps its client and team lead filters.
- **Breaks + idle.** Purview Shastra's break time and idle time (no movement or screen locked while punched in) count together
  toward the 60-minute limit: a day over is a day whose break + idle is over 60 minutes (it was breaks only). The Stack report shows
  a day on average as break + idle, the days over (/1 as before), each day in the person's card (e.g. 47m + 35m = 82m), and a box
  with the days over and the people. **PKT %** is typed by the team lead (yellow cell), as before.
- **Inventory status › Compare:** Off, Week vs last week, Month vs last month, or two dates, from Brahmastra's own daily
  snapshots (no file to upload): workable AR, open claims, over 90 days, unassigned (counted from 2.148.0 on), the claims added
  and closed in the period, a trend (the last 8 week ends, or 6 month ends), the age of the AR now against before, and each
  client's change; an Excel of it. Snapshots are kept daily for 45 days, then every Sunday and month end.
- **Compare people:** on the posting stack's Compare with (23 Dec 2026), and on a biller's My day (their own week). For AR team leads and up the compare is the Stack report's **Compare with** (below; page 2.180.0).
  Each person, this period (this week, this month or custom) against the one before (last week, last month or dates), every
  measure: AR (claims worked, attainment, closed, QA score and errors from the in-app audits, the top error, sent back by the desks,
  late logins, breaks + idle, time on system, leave) or a desk (done, within TAT, sent back to AR). Each person has a **read and a
  next step** (the insight: "Both down: sit with them today", "More work, quality slipping", "Better on both: thank them"),
  worst first; click a person for every measure in both periods; an Excel. A biller sees only themselves, a team lead their team,
  managers their span. (Check: suite114.)


## Same in every scope (owner, 23 Dec 2026, server 2.219.0 / page 2.248.0)

Owner: "if 20 members are reporting me, does not matter where they work, their stack rank should come to me"; "whatever is available for
AR team lead, it should be available for all the team leads. If something is not there, mention in process"; "SLA and Live should have
their own dashboard, and all other reports can come under report"; the RACI is "just as an FYI". This replaces the parts below and in
rules 01, 03 and 04 that say where a page sits.

- **One bar for every team lead, SME, manager and the admin**, whatever the scope: **Work ▾ · Claims · Audit · Live · SLA · Reports · Manage ▾**.
  Workflow is not on it: it is the side tab above Feedback (rules 03).
- **One client box, on top, and the cards follow it (owner, 24 Dec 2026, 2.225.0 / page 2.258.0: "fix all").** On the desk pages, Claims,
  Escalation tracker, TFL / AFL, Live (every scope) and Manage › Team targets the client box sits above the number cards. A client's people
  on Live and targets (server peopleClients): it is in their projects, they are on its team or it is shared with them to edit, they worked it in
  the last 45 days, or hold open claims of it. With a client picked, On desk and Late are that client's; Done today and Of target stay the
  person's whole day (the target is the person's), with their work on that client under it. Only the viewer's own clients. (Check: suite210.)
- **Payment posting and Submission team leads: the desk first, Claims inside Work (owner, 23 Dec 2026, page 2.250.0: "claim tab should be
  under Work", "submission tab should be in front", "same for posting"; Claims is AR's list, they need it little).** Their bar:
  **Payment posting** (or Submission, or Posting & submission) **· Work ▾ · Audit · Live · SLA · Reports · Manage ▾**. Work ▾: Needs
  attention, Claims, Escalation tracker. AR, EV, managers and the admin keep the bar above.
- **A team lead over AR and EV (owner, 24 Dec 2026, server 2.223.0 / page 2.254.0: "what if someone is accountable for EV & AR").** The AR bar,
  with one Heads up box and one stack for both. When both are on it, a tag beside each name says AR or EV. Live and Audit have the AR / EV
  switch. The EV supervisor or backup on a client's card gets it too, when the verifiers report to someone else.
- **The whole team of a client's EV or Submission supervisor and backup (owner, 31 Dec 2026, server 2.311.0 / page 2.358.0: "total 16 users should be
  visible").** On Live, Manage › Team, Heads up and Feedback they see everyone put on that client (Shastra project, its team, a share to edit),
  whoever that person reports to, also with no work on it yet. Before, only people with work on it in the last 45 days. Someone taken off the
  client is not shown. (Check: suite209 section 4, and the workflow test: the backup sees the client's submitters on Live.)
- **The desk page is one page (owner, 23 Dec 2026, page 2.250.0: "why do we have this desk list & dashboard two separate?").** Desk and
  Ledger only. The old Dashboard is the **Team numbers** box over the list, for team leads: received, done, within TAT, average and back to
  AR for the dates picked, on the client picked in the list; *By day, person, client* opens the rest. Old links to it still work.
- **Work ▾**: Needs attention (team tasks on it, for every scope), the scope's own page (Payment posting, Submission or Eligibility
  Verification), Escalation tracker. For Payment posting and Submission see below.
- **Files** is under **Manage ▾**, after Clients & locations, for every team lead and up (owner, 23 Dec 2026: "move this files to manage tab").
- **Reports**: **People - Stack Rank**, **Sasha's Third Eye**, **Client 360 report**, **RACI**. SLA is not in it.
- **The scope switch** (All my people · AR & EV · Payment posting · Submission) is on Stack Rank, Live and Audit. It shows only for someone
  whose people are in more than one scope (people.scopes); a team lead of one scope never sees it. A manager sees everyone below them in every
  scope; a team lead only the people who report to them.
- **Stack Rank**: one stack for AR and EV, one for Payment posting, one for Submission. *All my people* ranks everyone by percentage (the totals differ).
- **Everyone sees their own stack while the month runs (owner, 29 Dec 2026: "Show it to all users", server 2.254.0 / page 2.300.0).** My stack card, marked *So far, not final*: AR on My day, Posting on the desk page.
  Submission has no card on its Submission tab, only My performance (owner, 30 Dec 2026, page 2.320.0: "remove this from submission tab", "keep in my performance"). Never on My quality. The same numbers as the team lead's report, work up to yesterday, only their own row, no rank. The month before stays as a draft until it is locked. The working is kept 10 minutes
  (op stack.mineLive, stackDraft), so a typed value can take that long to show.
- **My performance, a tab for every user (owner, 29 Dec 2026: "show them the details of their stack, like production, quality ... time on floor, break ... do not add this in quality ... a separate tab", page 2.300.0).** AR, Submission
  and EV: a tab of its own (view mystack); Payment posting: *My stack* inside their My performance. The details (no boxes that repeat the table: owner, "why we need this if already above table is available"): the person's own row in the same table as the supervisor's Stack Rank (Posting: the Team status & Stack Rank table), no rank; a click shows how each point was worked out (owner, same day: "same format as supervisor").
  On top, two cards (owner, same day: "we maintain a stack of weekly ... for this week where they stand and for this month where they stand"): **This week** (Monday to Sunday, its finished days) and
  **This month** (so far), each with the stack, the points, against the week or month before, the points the next stack needs and the 3 biggest losses; a line says why the two differ.
  Under them, one box (owner: "in this month a option to change dates to see weekly stack rank"): the month, then each of its weeks with its stack (op stack.mineWeeks), Whole month, or Custom dates.
  Custom dates (op stack.mineRange: worked out as the team lead's Compare with, at most 92 days; the typed values, and AR's and Posting's quality, stay the month's). No day by day list (owner: "not needed as my work already available"). Under it, *Feedback from my supervisor* (owner, same day): the newest first, unread to be marked read, Show all. A month so far, or a locked one. Only the person's own numbers.
- **The Submission stack (owner, 23 Dec 2026, server 2.220.0 / page 2.251.0: "submission stack report", her Nov stack file)**, out of 40. Bands as AR's, except:
  - **Productivity**: the Submission ledger by Emp ID and Date worked. A claim filed (Next step Submitted) counts **1**, any other row worked **0.5**. The same
    count is used on Manage › Team, Live and the production tables. Expected: the person's own target by day, else the client's Submission target. Never typed (owner,
    24 Dec 2026, server 2.224.0 / page 2.255.0): with no ledger row the cell says *no ledger work*, with no target *no target*.
  - **Quality** (10): the month's escalations that are the person's error (Escalation tracker): none 10, 1 to 4 8, 5 to 8 6, more 0. Never typed.
    The Submission audit's score is shown under it and gives no points.
  - **Attendance**: AL + LWP up to 2 days 10, up to 3 8, up to 4 6, up to 5 4, more 2 (3.5 days count as 4); LWP of half a day or more 0.
  - **Team lead** (out of 50), when every member is Submission: Productivity = the team's done / expected; Quality = the team's escalations (none 10, 1 to 8 8, 9 to 16
    6, more 0); Shrinkage under 8.51% 10, then 2 less at 8.51, 10.51, 12.51, 14.51 and 16.51%. The rest as AR's. Her sheet has two slips that we do not copy: Attrition typed 10 (it is out of 5) and an Additional
    Point of 33.25 (the average total); we add the average of the team's Stacks, as in AR's.
  - Compare, lock, PKT, expand / collapse and the Excel are AR's; the compare shows Escalations in place of Quality.
- **Expand and collapse** (owner, 23 Dec 2026): on every stack table, its compare, and Live, people sit under their team lead; a click on the team
  lead's row opens or closes their people, Expand all and Collapse all do every team (useFolds, FoldAll, FoldRow). The rank stays the overall one.
- **PKT is typed in every stack table** (owner, 23 Dec 2026: "PKT option should be editable"): a yellow PKT cell on All my people, AR & EV, Payment
  posting and Submission too. Who may type it did not change: the person's own team lead, the managers above them and the admin, until the month is locked.
- **Live**: every person in, working, idle, out, with Out today and Share out, for every scope (live.people, live.setOut, live.share). AR's Floor
  now and Inventory stay as they are. Share out moves only that desk's open claims, equally, oldest due first.
- **Audit**: Payment posting audits posting, EV has the dental QA, AR has AR's. Submission has its own on her tracker's 11 points (docs/rules/04).
  Nobody audits their own work, and a posting lead audits AR only when an auditor on the RACI.
- **Coaching card**: a click on a name opens it in every scope (people.coach, people.coachNote).
- **What a team lead of another scope still does not get**: AR's claims pool, Inventory & allocation, From ledger, repeat denials, the TFL / AFL and
  SAAG pages. They hold patients of AR's work, and nothing in them is theirs.
- **An EV team lead** (EV_LEAD_ALLOWED) now has the same pages. On Claims they see only claims sent to EV (evClaimSql); on the people list only EV
  people; the AR, posting and submission month files and ledgers stay closed. **A biller on EV** sees what they saw before.
- The **Client 360 report** opens for the Payment posting, Submission and EV team leads too, for their own clients.
- Test: suite204.

## Heads up on the team lead's Dashboard (owner, 24 Dec 2026, server 2.222.0 / page 2.253.0)
Owner: "give the team lead heads up that this is happening, and user may lead to observation, or his performance is dipping, move to PIP."
- On top of People - Stack Rank, every scope, own people only (as on Manage › Team). Billers do not see it.
- **Low week** (Sasha's Third Eye): a full week, Monday to Sunday, with work under 95% of the target or quality under 95%. A week with nothing recorded (leave, or a ledger not here yet) is skipped, never 0%. Work is Team status's figure (AR, Posting) or Manage › Team's (Submission, EV); quality is each scope's own audit.
- **Dipping**: 1 low week. **May go to Observation**: 2 or more in a row. **May go to PIP**: short while on Observation, or after it. **On Observation**, **On PIP**: with the day and what to decide. **Training**, **OJT**: due in production within a week, past it, or (OJT) under 80% work or 90% quality.
- The steps are Store Room PL-08's: feedback within 2 working days, 3 working days of watching, one-on-one, 5 working days of Observation, 2-week PIP (1 more week if extended). A step counts for 28 days. Back to production starts them again.
- Joined under 6 months: Observation, then Senior Management; never PIP. PIP needs a tick that the steps are done.
- **Give heads up** sends the message to the person's bell and keeps it on their coaching card. The stage is the same one the audits sample by. All steps are dated (people_steps) and in the Audit trail.
- Training and OJT are due 6 weeks from the start (or the date the lead agreed on Team status): Brahmastra does not know who joined experienced (3 weeks in Third Eye).
- On the week's first working day from 10:00 IST each team lead's bell names who needs a look.

## The Live tab and the Reports tab (owner, 15 Dec 2026, page 2.166.0)

Replaces the Reports menu of page 2.163.0 (six pages, where Sasha's Third Eye showed twice: under People and under Quality).

- The bar: see *Same in every scope* above (SLA is its own tab again, RACI is inside Reports).
- **Live › Floor now** shows each person's **TOF, idle and break** today (their own working day so far) from Purview Shastra's floor feed, beside the Shastra column: idle only where Shastra Guard is on, a break over 60 minutes or idle of 30 minutes or more in amber, "–" when Shastra has nothing for them today (owner, 15 Dec 2026, server 2.152.0).
- **Live** is a tab of its own (was Reports › Today, before that Live status). Two sub tabs: **Floor now** (who is in, what moves now; suggestions and roster checks stay on it; the escalations badge sits on the Live tab) and **Inventory** (was Dashboard › Inventory status).
- **Reports** is one tab with sub tabs (owner, 16 Dec 2026: the Compare tab is gone; 17 Dec 2026: Client 360 report is its own sub tab beside Sasha's Third Eye, page 2.197.0). Each report is in one place only (no duplicates):
  - **People - Stack Rank**: the Stack report (Team status for those who cannot open it), with its **Compare with**.
  - **Sasha's Third Eye**: Sasha's Third Eye, and for auditors the Audit dashboard and Audit reports.
  - **Client 360 report**: the client's report pack (page `#/c360report`; old links `#/dashboard?tab=report` and `#/sla?sub=c360` open it).
- **No Compare tab (owner, 16 Dec 2026, server 2.166.0 / page 2.180.0).** It showed the same AR people compare as Sasha's Third Eye's Comparison (QA score, attainment, errors, this period against the one before). Each compare now lives in one place:
  - **People - Stack Rank › Compare with**: Off, Last month, Pick month or Custom dates. A month is the report as it stands (locked teams from their snapshot); a month still under way is compared with the same days of the other month; Custom dates are two date ranges (at most 92 days each, the last 12 months, up to today), worked out for those days only with the month's typed PKT, Quality and Team player (a locked month never changes). Each cell before → now and the change (green the better direction); rank and stack moves; tiles: stack moved, floor average, each stack's count, days over 60 min. **What changed** (was Insights): Do today (stack down), This week (same stack, total down), Keep going (up), with the biggest moves; Copy for 1:1s; an Excel of the compare. Works on the Team lead stack too (managers and up). Server: stack.compare (team leads and up, their span). (Check: suite114, suite118.)
  - **Live › Inventory**: the inventory compare (Inventory status › Compare, above).
  - **Sasha's Third Eye › Comparison**: the quality compare (error types, rework, repeats, auditors).
  - **Submission**: in the Submission stack report (owner, 23 Dec 2026, page 2.251.0), not on its desk page. **Payment posting** (owner, 23 Dec 2026, page 2.243.0): on Team status & Stack Rank › Compare with, not on the Payment posting tab.
- Ctrl+K finds each sub tab by its name ("Reports › SLA", "Live › Inventory") and by old names: "dash" or "people" People - Stack Rank, "portfolio" Live › Inventory, "quality" Sasha's Third Eye, "Client 360" SLA, "today" or "team today" Live, "compare" or "insights" People - Stack Rank.
- Old links still work: #/dashboard opens Reports › People - Stack Rank, #/live and #/teamtoday Live, #/portfolio Live › Inventory, #/thirdeye Sasha's Third Eye, #/sla SLA, #/compare and #/insights People - Stack Rank with Compare with on Last month.
- The desk and EV team leads have the same bar since 23 Dec 2026.

## Sasha's Third Eye fills by itself (owner, 15 Dec 2026)

- On the Quality and People pages, Brahmastra hands Sasha's Third Eye everything it reads, with no upload: the production and the roster (as before), **the Audit tab's audits** as its QA sheet (qa.thirdEye: the QA tracker's Audit Data columns, Format A "Name (F|M|NF)" Yes/No per error, the counts, deduction and score, and the Error Parameters tab), and **the period before** (the same length just before the dates picked): its production and its audits, for Third Eye's Comparison.
- AR only (the audits are AR's); team leads and up, their own clients.

### Targets by day: Manage › Team (2.218.0, owner, 23 Dec 2026)
- A team lead sees only their own billers and posters (a manager everyone below them, the admin everyone, a backup the people of
  the clients they stand in for): name, Emp ID and status from Purview Shastra, the usual target, the QA target, the target of the
  picked day, what was done that day, and the month. The accounts, sign-in codes and passwords are on the tab **Accounts & sign-in**.
- **Usual target** ($ a day for a poster, claims a day for an AR biller) and **QA target** hold from the picked day until changed.
  The days before keep theirs.
- **The day's target** is for one day (or each working day up to a second date) and wins over the usual one; empty goes back to it,
  0 means nothing is expected. **Inflow**: type what came in, tick who works it, press Split: it is shared by the usual targets.
- A month's Expected is the **sum of its days' targets** on the days present (a half day counts half). A $4,000 day finished is
  100%, and so is a $10,000 day. Team status, the date ranges, Live, the Stack report (AR and posting), the coaching card, My day,
  the day summary and allocation (the day's target and 10 more) all read it.
- Order: the day's target, then the usual one, then what was there before (AR: the client's target for allocation, else Claims per
  day; posting: the person's own target, else the clients' targets).
- **Every scope (2.218.0, owner, 23 Dec 2026: "we need this for all the scopes")**: Payment posting ($), AR (claims), Submission
  (claims) and Eligibility Verification (verifications). Submission's done is the Submission ledger by the Date worked, EV's the EV
  sheets by the DOW. A day worked on two clients shares its target by the work on each. Before a
  target is set, the client's counts. They feed the desk production page, My quality, the EV page, the day summary and, once a target
  is set, the Stack report (days present, EV: DOW days, x the days' targets; a typed number wins). Submission has no QA target: its audit's score gives no points.
- **Days present from Shastra, everywhere (2.221.0, owner, 23 Dec 2026: "present days only from Shastra")**: for Submission and
  EV the Team page and the coaching card count Expected the way the Stack report does: the working days present in Shastra before
  today (a half day is half, a day on leave is none, from the date of joining to the last day) x each day's target. A working day
  Shastra has nothing for yet counts as present. The Team page says how many days present. Days with work no longer set Expected.
- **EV's target counts on the DOW (owner, 29 Dec 2026, server 2.248.0 / page 2.295.0: "target should be count with DOW")**: for EV this
  replaces the line above. Expected is the target of each day with work on the EV sheets (its DOW), a half day in Shastra half; 25 a day on
  4 DOW days is 100, whatever the days present. The same on the Stack report, Manage › Team, the coaching card, Heads up and the EV page
  (evDowDays in worker.js). A day in with no work on the sheets no longer lowers the score. Locked months do not change. Submission,
  Posting and AR stay on the days present. Tests: suites 202, 203, 207.
- **A submitter's desk claims count too (2.221.0, owner, 23 Dec 2026)**: Submission's done is the Submission ledger rows by the
  Date worked plus the Submission and Rejection claims that person completed on the desk in Brahmastra that day. A claim on both
  counts once; rechecks, claims sent back and open ones do not count. Live, the Team page, the coaching card and the stack read it.
- Who sets it: the person's team lead or a manager above them, and the client's EV or Submission supervisor and backups. Someone of
  another desk who helps on EV has their EV target on the EV page (Data issues › Files), as before.
- **A comment is a must** (owner, 23 Dec 2026) on every change: a person's target, a client's Payment posting or Submission target,
  and the AR or EV target on the client card. A few words at least; it shows under the target, in History and to the person.
- Nobody sets their own, every change is kept (History, Audit trail). From last month to two months ahead; never
  in a month whose stack is locked for the person. No target on a weekend or a holiday (AR's Overtime day takes the usual one).
- The QA target is shown and judged on posting Team status and the day summary. The stack's quality points keep the sheet's bands.

## Feedback (owner, 24 Dec 2026, server 2.230.0 / page 2.263.0)
Reports > Feedback, right after People - Stack Rank. People sit under their team lead, closed at first; Expand all / Collapse all, a
search, filters and Download Excel. The numbers (production, quality, TOF, breaks, idle) fill in by themselves; the supervisor writes the words.
- **Daily**: everyone on Observation, PIP, OJT or Training, for the last working day, due the next working day at 6 PM IST. A day on
  leave needs none. Training shows no production and no quality.
- **Weekly**: everyone, Monday to Sunday, due the second working day after it at 6 PM IST. Three musts: what went well, what to improve,
  the goal for next week. Managers review their team leads, and their SMEs, also
  one with nobody reporting to them in Shastra (2.238.0). People of a department with no stack here are on the list too, from their
  supervisor. Where no work or quality is counted the row says **Stack not available** (owner, 26 Dec 2026). One review may go to several ticked people only when each met every mark.
- **It says why it can't send** (owner, 28 Dec 2026, page 2.290.0): each must box needs a few words (at least 2 words, 8 letters or
  more), and says so under it. Send is never grey for that: pressed too early, it names what is still needed, in red, and goes to the
  first box. The same on one-on-ones, comments, a stage's time and Heads up.
- **The weekly email is laid out like the stack Excel** (owner, 28 Dec 2026, server 2.244.0): Productivity, Quality, Attendance (working
  and present days, AL, LWP), Others (late login, breaks, Team player, PKT) and TOS, each with this week, the month so far and its
  score, then the total, percentage and Stack. The score is the month's own stack up to that week's Sunday (a locked month: as locked),
  by the Stack Rank rules of the person's desk. What is not there says **Not available** (PKT too) and counts 0. So a person sees their
  month so far in this email before the month is locked. A week over two months counts in the month of its Thursday. Training, team
  leads and people with no stack keep the short email; the daily email is unchanged.
- **The stack is on the feedback window** (owner, 29 Dec 2026, server 2.257.0 / page 2.303.0: "for all the supervisor stack this details should
  come in the feedback screen so that it would be easy to see share the feedback on the call"): Daily, Weekly and One-on-ones, for AR, EV,
  Payment posting and Submission. The titles of People - Stack Rank, that person only, so the window can be shared on a call. Weekly: a line
  for the week and one for the month up to its Sunday (the email's score). Daily: the month up to that day. One-on-one: up to yesterday. A
  team lead's review has the team lead's row. A locked month shows as locked. A click on a line shows how each point was worked out. Nothing
  is typed there. Consulted sees it, Informed does not. Training, and people with no stack, say why there is none. Op people.fbStack.
- **Send answers at once** (owner, 31 Dec 2026, server 2.313.0: "stack feedback send time is too long"; it was 16 seconds): the words and the
  time are saved and the person's bell rings, then the window closes. The numbers, the stack and the email follow in the background ("Email
  on its way"). A refused or cut-off email is tried again by itself, 3 times in all; then the sender's bell says it did not go out, and
  Send again shows. Never sent twice. The same for one review to many. (fbSave, fbMailRun, fbMailCron; check: suite299.)
- **Where sent feedback is** (owner, same day: a sent weekly review was looked for under One-on-ones, Done): Daily and Weekly have a **Sent**
  filter, and Daily, Weekly and One-on-ones have a line "Sent feedback: Daily ... Weekly ..." with the numbers; a click opens that list.
- **Marks**: 95% work and quality (OJT 80% and 90%), TOF 8 h, break 60 minutes.
- **The person** gets an email (team lead and manager in CC), a bell line, and reads it on My feedback or on top of My quality, with "I have
  read this". A supervisor's comment is emailed the same way. A failed email shows, with Send again.
- **RACI**: the team lead and those above write. Consulted reads all, may comment, and hears on the bell that it was sent. Informed sees the
  numbers and sent or missed, never the stage or the words, and gets one summary email a week.
- **Missed** means the supervisor did not send it by its due time (the supervisor's miss, not the person's); every Feedback tab says so in
  words under the tabs (owner, 26 Dec 2026). One email to the supervisor, the clients' Consulted and Informed in CC (a one-on-one: the manager in CC), and red on their To do.
  No feedback emails on a day off. Feedback starts from the day it goes live: nothing older counts as missed.
- **One-on-ones** come by themselves when the policy's steps ask for one (still short after 3 days of monitoring, or OJT not cleared).
- **Stage times are Store Room's** (WF-08, PL-08): Training 5 weeks for a fresher, 1 for an experienced hire; OJT 2 weeks or 1; Observation 5
  working days; PIP 2 weeks. OJT, Observation and PIP can be extended once by a week: why and what they must reach are must, OJT also
  needs the one-on-one held, Observation and PIP also who in Senior Management approved it. Training has no extra week. A wrong start
  date, or an experienced hire, is put right under Dates with a reason.
- **Team leads** (2.230.0, managers and up): a line a team lead with what is to send, missed in 14 days, stage times over, and on time over
  the last 8 working days. Remind sends the team lead a bell line and an email, once a day. Tasks they typed are never shown.
- **On leave** (2.230.0): when Shastra (or Mark out) says the team lead is on leave today, what is still to send goes to the backup on the
  person's client card, else to the team lead's manager: on their To do, in their Feedback ("For ..."), and the missed email. It goes back
  by itself when the team lead is in again.
(Check: suite214.)

## To do (owner, 24 Dec 2026, server 2.230.0 / page 2.263.0)
The bell is a tab between Reports and Manage (the last tab for people without Manage), for everyone, with a number: open to dos and
reminders, and what is new.
- **To do**: a person's own tasks; for supervisors also the feedback, reviews and one-on-ones still to do and the stages whose time is
  over. Those come and go by themselves, missed ones first in red. A manager also gets a red line for each team lead right under them
  who missed any, until it is sent.
- **Reminders**: tasks with a time (India time). Red once the time has passed, until done or moved. Reschedule any time.
- **Notifications**: what changed, by category. Any line can go on the list: Add to to do, or Remind me.
- 10 minutes before its time a task shows on the screen, on any page, and once more when the time has passed: Done, Open, Reschedule, OK.
- A person's own tasks are seen by nobody else (a shared one: see Share with my team).
- **Repeat** (2.230.0): a task with a time can come every working day, every week, or on the last working day of the month. Done brings
  the next one; Stop repeating ends it.
- **Remind me on a claim** (2.230.0): the reminder opens that claim. No patient name goes into it.
- **Morning box** (2.230.0): once a day, at the first sign-in in a browser: late, with a time today, feedback and one-on-ones to do. Not
  shown when there is nothing.
- **Done** (2.230.0): this week's finished tasks and sent feedback, with Put back, and Copy for the weekly review.
- **Four lists, no All** (owner, 26 Dec 2026, page 2.276.0): To do, Reminders, Notifications, Done. It opens on To do; when that is empty, on
  Reminders, then Notifications. A task added with a time takes you to Reminders.
- **Filters** (owner, 26 Dec 2026, server 2.239.0 / page 2.276.0): on To do, Reminders and Notifications. Find a name or a word (every
  name of a feedback line, not only the 3 shown). **Scope**: AR, EV, Posting, Submission (Rejections is Submission's), No scope (own typed
  tasks, team tasks, a client's profile and month end); a feedback line is in the scope of each person on it, and names the ones of the
  scope picked. Scope shows for supervisors, and for anyone with lines of two scopes. **Issue**: what the line is about (Daily feedback, Past
  TAT, Flagged by billers ...), only the ones in the scope picked, with their number. **When**: Late (time passed, or a red line with no
  date), Today, Next 7 days, No date. The numbers on the chips and on the tab never change with a filter. Filters are off each time the
  list opens, and after a task is added.
- **Delete** (owner, 27 Dec 2026, server 2.241.0 / page 2.280.0): "give them option and when it's delete it should give effect like delete collapse".
  Every task a person has on To do or Reminders has Delete: the line turns red, squeezes into its middle and the gap closes (owner: "I want it to squeeze in"). Undo stays 8 seconds. A deleted
  task is not in Done; a repeating one does not come again. The automatic lines (feedback to send, a doubt waiting) have no Delete: they
  go when the work is done, so nobody can hide missed work. That part is my choice, told, not confirmed.
- **Share with my team** (owner, 30 Dec 2026, server 2.280.0 / page 2.328.0): "give option to share the tasks to all the team". Team leads and
  above, on a new task and on one they typed before. One tick for All my team, a team lead's team, or some people. The team is everyone
  under them in Shastra (nobody there: the users on their Team page), never someone above. Each person gets their own copy, "From" the
  giver, on To do (with a time: Reminders, repeats too). The giver sees "Shared with 12 people · 5 done", and the names with See who.
  My choices, told, not confirmed: users can't share; a person can't delete a task given to them or take its time off (they can move
  their own reminder) while the giver is here; the giver's Delete, Undo, new time and Stop repeating go for everyone who has not done
  it, the giver's Done is only theirs; in-app only, no emails; a line from a notification or a claim is not shared.
(Check: suite261, shot-todoshare.cjs, suite214, suite222, suite225, shot-feedback.cjs, shot-todofilters.cjs, shot-tododelete.cjs.)

## Ask a doubt (owner, 26 Dec 2026, server 2.237.0 / page 2.274.0)
- Owner: "need one tab for like ask doubt to supervisors ... whomever they want to send, but hierarchy should be followed", then "no
  users can't ask managers", "give option to add claim link hyperlink". The **Ask a doubt** tab is on the bar right after To do, for everyone.
- **Who may be asked** (server, doubtTo): a biller, poster, submitter or verifier gets their team lead in Shastra, then the team leads
  and backups of their own desk on their clients. **Never a manager or above**, even one they report to or one set on the client card.
  Nobody left: the page says no team lead is set. A team lead, SME or manager gets the person they report to; with nobody set, the Vice President.
- **A manager and above may ask every user** (owner, 30 Dec 2026: "i just have (one name) but want all the users, as i am manager"; server
  2.282.0 / page 2.331.0): the person above them stays first and picked, then a search box over all users, their own team first. A team lead's
  and an agent's list did not change. Sending up still goes only to the person above. A user who is asked gets **Asked to me** on the page.
- About a claim (its link or number, up to 10), workflow or general. Claims go in only if the person may open them; whoever may not
  open one sees its number with no link. A claim has **Copy link**; `#/claim?claim_id=` opens it.
- The one who has it answers, or sends it up to the person above them. The answer goes to the one who asked and whoever sent it up.
  Ask again goes back to the team lead, not to the manager who answered. Got it closes it.
- To do has a line for each doubt waiting (red after 4 working hours, my choice, not the owner's) and one for each answer. The
  doubt's words are not in it. Only the people a doubt was with can read it, not the admin. No emails.
- What is typed and not sent stays while the person looks at a claim or another page, until the tab closes (2.279.0). An answer's line in
  To do opens where the answer is. Only a manager or above is called "Your manager".
- Tables doubts, doubt_msgs, doubt_files. Checks: suite223, suite224, shot-doubts.cjs.
