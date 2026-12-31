#### Client profile: scope of work, responsibility, change history

Every client has a profile: the **scope of work** Purview does (AR follow-up, Payment posting, Submission,
Rejections), its **locations**, a daily **target** for each part of the scope, the **production file** (Brahmastra
keeps it, or the client's own workbook), and the **responsible person** for each part, with an optional backup
(the Submission recheck is off the client card, Add client and the setup sheet: owner, 29 Dec 2026, page 2.307.0. The step after
submitting stays: the biller who sent the claim does it, 48 working hours later. A client that had a person or fewer hours keeps them;
if that person leaves, the next save gives it to the biller).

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
  whole desk, counted on its own) and **Every desk together**.
- **Filters and sorting on every Needs attention list (owner, 30 Dec 2026, page 2.339.0: "need more filter option & a filter
  direclty in tab to A to z").** Named biller can't take it, Flagged by billers, every Sent back list, Client requests, From ledger
  and Repeat denials: Search (claim #, account, patient, payer, note), Payer, Biller and the list's own (why, who sent it, last
  status). More filters: Location, DOS from / to, Balance from / to, Times returned; one with nothing to choose between is not
  shown. The number at a choice is the rows left with the other filters on. Clear filters takes all off, the Received date too.
  Every heading sorts, A to Z, then Z to A (dates and amounts: smallest first); empty cells are last both ways; until a heading is
  pressed the oldest is on top. Sent back and Client requests also show Payer and Balance. The CSV has the rows shown, in that
  order; the counts on the left stay the whole list. (Tests: suite271, shot-attnfilters.cjs.)
- **3+ follow-ups, still open is a Claims filter (owner, 21 Dec 2026, server 2.201.0 / page 2.217.0):** "Remove 3+ follow up claim
  tab from need attention tab & add this to filter in Claim tab" and "one drop down where they can see claims follow with 3, 4, 5
  and can enter their number". Claims has a Follow-ups box for team leads: Any, 3+, 4+, 5+ follow-ups, still open, or Type a
  number (1 to 99, that many or more). The count is the work entries by billers on the claim; still open means not paid (not
  closed) and not waiting on the client. Each listed claim shows its count. It works with every other Claims filter and the CSV.
  The claims stay in allocation as they are. The day summary email keeps its 3+ follow-ups line.
- **A part of the scope always has a responsible person.** On the client card a part that is in the scope of
  work can only be given to a person; to stop a part,
  take it out of the scope on the profile.
- **Responsible means access.** Whoever is set on a client as AR, posting, submission, follow-up or rejections
  person, or is on the client's team, gets that client straight away: its profile in **My clients** and its
  claims. Supervisors set there can change the profile; billers only see it. Posting and submission people get a
  **Claims** page with every claim of the clients they are responsible for (their work still happens in their
  desk tab).
- **They are told.** Whoever is made responsible (or put on the team) gets a line in their bell ("Sweety made you
  the Submission person for <client>...") for two weeks and an email; someone taken off is told too.
- **Change history.** Every change to a client (profile, responsible people with what they were before, teams,
  locations, shares, RACI, month-end) is kept with who and when; **Change history** on the client card shows it
  to the supervisors on the client (not billers; billers have no RACI either).
- SAAG: **Claim Not On File › Policy Active** is added in the app (with the same actions as the other Claim Not
  On File sub-statuses) until the SAAG workbook carries it; add it to the workbook too.

## The client card and Edit profile (owner, 14 Dec 2026, 2.140.0)

- **The card is short.** Top: the name, scope, locations, and the buttons **Edit profile**, Open Client 360 and **⋯** (Change
  history, Start fresh for the admin, Delete). Then 5 status tiles (green fine, amber in progress, red to fix): Profile (what
  is left to fill; a click opens Edit profile), Quality this month, Ledgers this month, Day summary email (To whom), OneDrive.
- **Who works it:** one line a desk: Accountable team lead, backups, Responsible (from Shastra unless set), and Quality
  (Audit): the auditor of each scope, who else can audit, the quality target. One line for the RACI Consulted and
  Informed and the shares.
- **The rest is folded** (a click opens it): People and desks (change who works it, AR billers, sharing), Files (OneDrive,
  production files, ledgers, QA tracker), Day summary email, EV folders (EV clients), Locations. "People and desks" opens by
  itself when a link points to it.
- **Edit profile has every setting**, 11 steps on the left with ✓ done or ! to fill (a click goes to the step; new order by the
  owner, 24 Dec 2026, page 2.260.0): 1 Details, 2 Scope of work, 3 Locations, 4 Target and TAT, 5 RACI, 6 Report columns,
  7 Workflow, 8 Quality & Audit, 9 Files, 10 Sharing, 11 Emails. Report columns and Workflow are their own steps since 30 Dec 2026 (page 2.334.0,
  owner, with a picture of the two on Add client: "this is not availble for exsting clients"); on a client that is there they are not a must. Save profile saves 1 to 4 and the Accountable names; the rest saves on its own.
- **RACI is one step** (owner: "all the racy details should be available like a tab name racy and sub tabs"): **All** shows every desk
  with all four letters. **Responsible**: who does the work, a line a desk, saved at once (AR = the client's billers, the others from
  Purview Shastra until changed). **Accountable** (Must): the team lead and two backups of each desk.
  **Consulted** (up to 5) and **Informed** (the VP always, and one more) are the same for every desk. Save RACI keeps the card open.
- **An auditor for each scope** (step 8, owner, 24 Dec 2026, server 2.227.0): a line a scope shows its responsible people, then
  "Select the auditor". The scope's team lead is suggested first. Who does that scope's work cannot be picked. **Submission lists every
  team member too, its own people included** (owner, 29 Dec 2026, server 2.263.0): a member picked gets an Audit tab with the Submission
  claims, rebuttals and rework of that client, no dashboard and no PIP column, and can never audit a claim they worked. For Payment
  posting, Rejections and EV an auditor is an SME or above; (Check: suite245.) an EV-only person audits EV only. They get a bell line, see the client view only, and audit that scope (Rejections
  are audited with Submission). The step shows ! until every scope has one; it does not make the profile incomplete. Who could audit
  before still can. The "also audit" tick boxes are off the page; what a client had saved stays. (Check: suite211.)
- **Files is one step** (step 9; it was OneDrive folders, EV folders and Ledgers & QA tracker): the client card's Files table by team,
  each line with what it is in plain words, if this month is ready (✓) or needs someone (!), Open, and ⋯ (Sync now, Copy path, Edit,
  ledger steps). "More for EV" has a location's own folder and next month's links.
- **Add client has one needed box on top** (owner, 22 Dec 2026, page 2.240.0; replaces the numbered step list of 2.174.0 on Add
  client only): "Needed to create the client" holds the client name, the work (tick one or more) and, for each ticked desk, its
  target or TAT, its team lead and **who does the work (responsible), at least one person for every scope** (owner, 29 Dec 2026, page
  2.307.0: without them the client cannot be created; the server refuses it too; backups optional). Under the
  desks: **Show the ledger and production files to the team?**, Yes or No for every scope but EV, nothing picked at first (owner, 30 Dec
  2026, page 2.324.0; docs/rules/04, end; later in Edit profile, step 2). An empty needed box is red. A bar
  that stays at the bottom of the screen names what is left (a click goes to that box), and Create client turns on when nothing is
  left. Under the box, **1. Report columns** and then **2. Workflow** are needed too (owner, 29 Dec 2026, page 2.313.0: "this workflow &
  report column is must & first report column should come"): red till done. Every report file of the ticked work needs a yes (Keep it as it
  is, or Use these columns); Workflow needs a pick, nothing is picked to start with. The other steps are closed lines under "Optional". What is needed is the same as before. Quality & Audit (the auditors, quality target), **Sharing** (pick people,
  View only or Can edit) and **Emails** (who gets the day summary, preview, send me a test, each email On or Off) are filled before
  Create client and saved with it (owner, 29 Dec 2026). After Create client the card
  stays open on the new client as Edit profile, to finish any step there.
- The step list shows ✓ (the step has what it needs) or ! (still needed). Steps 1, 2, 4 and 5 carry a red **Must** tag (page 2.178.0; Edit profile only since 2.240.0).
- **OneDrive (owner, 16 Dec 2026, server 2.165.0):** every client also gets **QA › QA AR and QA EV** (Payment posting and Submission QA
  later) and, with EV, its **Eligibility Verification** folder. A new client gets this month's Production file for each scope it has
  and the AR QA tracker at once; the hourly job makes any that are missing (existing clients too). A new month's AR QA tracker goes in
  Brahmastra Clients › Client › QA › QA AR (same format); one already made stays where it is. The client card and Edit profile step 9
  have an **Open folder in OneDrive** link for each scope folder (the year and month are picked inside).
- **Posting QA sheet (owner, 17 Dec 2026, server 2.179.0):** a client with Payment posting also gets **QA › QA Posting**. Each
  month Brahmastra makes "QA - <Client> - Posting - <Mon YYYY>.xlsx" there and writes the posting audits into it every hour
  (sheets Posting audit and Check-wise, the same as the Posting audit download). The first 5 days of a month it also finishes last
  month's file. The client card has an Open folder link for QA Posting. Submission QA comes later.
- With the client's team leads (or SMEs) turned off, only its QA people (and the admin) audit it. The Audit dashboard of one
  client uses its quality target as the pass mark. A change is in the client's change history ("Quality & Audit").
  (Check: suite107.)

- **Report columns (owner, 29 Dec 2026, page 2.313.0):** Add client and the client card let the leads remove or add columns in each
  report file of the client. Rules: 07 "Each client's own report columns".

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

**The response goes back (owner, 30 Dec 2026, server 2.284.0 / page 2.333.0: "give option respond to feedback & feedback response should be sent
back").** Each card in the inbox has **Respond**: write it, then **Send and mark done**, or **Send** to keep it open. It can be answered more than
once, also when done. The person who sent the feedback gets it by email and as a line in To do, and reads it on **My feedback › What I
reported** (all they sent, with Waiting, Responded or Done). The Feedback window links there. Only the people who read the inbox can respond;
each person sees only their own feedback. If the person has left Brahmastra the server says so and nothing is saved. The inbox says when the
email did not go out. Table feedback_replies; ops feedback.respond, feedback.mine. (Check: suite268, shot-fbreply.cjs.)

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

Since 23 Dec 2026 (page 2.248.0) it is not a tab: it opens inside **Reports** (owner: "just as an FYI"), and from Ctrl+K.

Everyone from SME up (never billers) gets the **RACI** page: one row per client
with who is **R**esponsible (does the work, the billers), **A**ccountable (owns
the outcome, the team lead), **C**onsulted (asked before decisions, the manager)
and **I**nformed. Until a row is saved it is filled from the roster. Team leads
and managers edit the rows of their own clients (SMEs read); Informed holds at
most two people and the VP is always the first, which cannot be removed.

**One line per desk (owner, 14 Dec 2026, 2.136.0).** Each client shows one line for each desk in its scope (AR follow-up,
Payment posting, Submission, Rejections, EV):
- **A · Accountable** is the desk's team lead on the client profile (for AR, the person who made the client, by default),
  with up to two backups. They get the desk's claims first and give them out.
- **R · Responsible** are the people who work the claims, **no limit**. It is **filled from Purview Shastra**: the active
  people of that desk who report to the Accountable team lead (up to three levels down). A team lead edits it on the line's
  **Edit** (any people); **Back to Shastra** fills it from Shastra again. AR's Responsible are the client's billers (Clients ›
  Billers). The page says when a list comes from Shastra.
- **Giving out a desk claim** offers the whole Responsible team, then the team lead and backups, then anyone else of that desk
  on the client. Whoever is given it can open and complete it.
- C and I stay one set per client (Edit C and I). Changes to a desk's team are in the audit trail (client.deskTeam).

Each row also counts **missed tasks**, with the claims (patient, who, due,
late by) one click away: **AR** = claims allocated before today and still not
worked by the biller; **Posting** and **Submission** (with rechecks and
rejections) = hand-offs past their 24-hour TAT, still open or finished late
in the last 30 days.

## The new client setup sheet (owner, 15 Dec 2026, page 2.170.0)

- **Add client › Download setup sheet**: one Excel sheet with every setting a new client needs, step by step (Details,
  Scope of work, Locations, Target and TAT, Appointment sheets for EV, Who is responsible, Who does the work), with an Answer
  column and choices or an example on each row. Send it to the client or the team lead.
- **People by EMP ID only**, never names (team leads, backups, EV supervisors, who does the work of each scope).
- **Fill from setup sheet**: the form is filled from the answers. Brahmastra says how many answers it filled, anything
  it could not read (an EMP ID with no active person, a number that is not a number, working days it cannot read), and
  what is **still needed** before **Create client**. Nothing is saved until Create client; every step can still be changed.
- Working days can be written as Mon-Fri, Mon-Sat, Monday to Saturday, or Mon, Wed, Fri.
- The AR billers on the sheet are put on the client's team right after it is made.
- Quality & Audit, who works each desk and the day summary emails are set on the client card once it is made.
- Only the client name, the scope of work, the target (or TAT) and who is responsible of each scope are needed
  (2.153.0); everything else on the sheet is optional.

**The demo test client (owner, 16 Dec 2026, server 2.160.0).** "Create a demo client ... add some claims of each and every scope ... basically all the workflow we will test here on this client." Brahmastra makes **Demo Test Dental** once, by itself, after the release: AR (the owner's AR team lead, backup and biller), Payment posting and Submission (their team leads) and EV (the AR team lead; Brahmastra makes the sheets), two locations, 40 made-up claims ("Test Patient 01" to "40": fresh, no response, denied, paid not posted, rejected, in process, three near TFL) given to the AR biller, both ledgers with one row for each next step (Live, so Send to AR and Send to client can be tried), this month's ledgers, and today's appointment sheet with 12 made-up rows. The admin gets a bell line saying what was made. Nothing is made until each person is found (one active person by that first name). Delete the client when testing is done: it removes every demo claim.
- **Its data (owner, 16 Dec 2026, 2.167.0):** "there is no Excel for that demo client ... at least give 200 claims ... QA should be done by us." Once, after the client is made: a 200-claim inventory Excel in its OneDrive Inventory folder (loaded and given to the AR biller), 28 rows in this month's Posting ledger and 28 in the Submission ledger (Live), and 15 made-up appointments in every appointment sheet of this month. Nothing in QA: the team audits.

## The daily targets of Payment posting and Submission (owner, 16 Dec 2026, 2.172.0)

A client with Payment posting or Submission in its scope has a daily target for each: **$ posted a day, each person** for
Payment posting (the Paid on the Posting ledger), **claims a day, each person** for Submission. They are not needed to save a
client. While one is not set, the client card and the desk's *Where it stands* page highlight it with **Set target**. The
desk's supervisor on the client, a team lead of the client, or the admin types it. Every poster and submitter sees their
production against it on *My quality*.

#### Workflow tab: how the work runs, client by client (2.214.0 / page 2.238.0, owner, 22 Dec 2026)

- **Workflow** is a side tab on the right edge, just above Feedback, on every page (page 2.247.0, owner, 23 Dec 2026: "like a feedback
  tab instead of entire tab"). Not on the top bar. A click opens a panel over the page; Close, Esc or a click outside shuts it. For
  every supervisor (team lead, SME and up), and for anyone else set on a client card. Ctrl+K and Sarthi open it too.
- Small client buttons in one row, tabs for the parts of the scope below, one chart at a time. The chart fits a laptop, no scrolling.
- It names only the clients the person is set on, and nobody else's. The tabs show only their part of the work: AR,
  Payment posting, Submission & Rejections, Eligibility Verification. The person who rechecks submitted claims sees Submission.
- It follows the client card. Change the person, a backup or the scope of work there and the tab changes. Backup 1 and backup 2 see
  what the lead sees.
- A manager also sees the clients of their own projects. The admin and the VP see every client and every part of the work.
- Green box = the viewer's own step (for the admin and managers: the supervisor's step). White = someone else's. Grey = the end.
  A click on a box opens that page, when the person may open it.
- The chart uses the client's own settings: names, TAT hours, monthly ledgers, the fax ledger, the PMS report upload.
- Names of the team only. No claims and no patients.
- **Submission has two starts (owner, 29 Dec 2026, page 2.308.0: "only AR submission is available, not the fresh submission").** *AR claim*
  (AR sends it) and *Fresh claims come in* (from the client: the Submission ledger, NAEC's inventory upload, the Fax entry ledger, or the Fresh Claim Submission sheet). The
  supervisor gives fresh claims out (a fax goes straight to the submitter). Both are worked the same way. Once submitted, an AR claim is
  rechecked; a fresh claim is added to AR with a 15-day follow-up. On every client with Submission, and on the standard workflow.

## A client's own way (owner, 30 Dec 2026, server 2.297.0 / page 2.347.0)

Owner, for Hagion: "If received payment we close account in PMS we do not do payment posting so add this, also all the claims that needs
resubmission needs to go to Madhukar". Two choices for any client, on the client card's **Workflow** line and step 7 of Edit profile. Team leads and up who can edit the client.

- **When the payment is received:** Send to Payment posting (the usual way), or **Close the account in the PMS**. With the second one Need to Post
  goes to no desk: the biller ticks **I closed this account in the PMS** (a must) and saves; the claim closes (Payment-Cash In Bank, bucket
  Closed). No EOB and no remittance is asked, since nobody posts. Payment posting leaves the scope. Claims open with Posting at that moment go
  back to AR, on the biller's list. Ticking Payment posting in the scope again brings back the usual way.
- **Resubmissions go to:** one person. Every claim AR sends to submit or resubmit (rejected ones and rejected rechecks too) is theirs at once, in
  today or not, also with no Submission in the scope. The open ones move when the person is picked; they get a bell line and can open the client.
  The Submission lead can still give one to somebody else by hand. Fresh claims from an inventory are not touched. A person who left: the
  usual Submission people, and the card says it.
- The Workflow chart, the change history and the card's badges show both.
- Hagion got both by itself, once (hagionWay; the person by hagionPerson, any place in the name): only when one client is called Hagion and one active person Madhukar, else the admins get a bell line.

## Standard workflow (owner, 25 Dec 2026, server 2.234.0 / page 2.270.0)

Owner: "let's create one standard workflow ... if everyone will look at the workflow while creating client, and if they want to do any
changes, they'll let me know." Every client follows the one standard workflow: the chart is the Workflow tab's own (AR, Payment posting,
Submission, Rejections, Eligibility Verification), drawn from the client card, showing only the work the client has.

- **New client:** the needed line after Report columns is **2. Workflow**: "This is the standard workflow. If this client needs any change, write it
  here. It goes by email to the people set to receive feedback (and to their Feedback inbox)." **See the standard workflow** opens the chart
  for the work ticked. Pick **Standard workflow, no changes** or **Changes needed** with a few words; the change is sent when
  Create client is pressed. Create client stays off until one is picked, and until the change has words.
- **Client card:** **Report columns** (badge Standard columns, or how many reports are changed), then a **Workflow** line above People and desks, with a badge: **Standard workflow**, **Changes asked · waiting**, or
  **Standard + changes done**. Inside: every change asked (who, when, done by), **Open the workflow**, **Ask a change** (team leads and up who
  can edit the client), and **Mark done** / **Open it again** (only the feedback people and the admin).
- **The email** goes to the feedback people (Settings › Feedback, else Shreya and Sweety): "Workflow change asked: <client>", the scopes,
  who asked and the change. No claim or patient data. The same item is in their Feedback inbox as "Workflow change for a client"; done in
  the inbox is done on the card, and the other way round. Table client_wf_asks; ops clients.wfAsk, clients.wfDone. (Check: suite220.)
