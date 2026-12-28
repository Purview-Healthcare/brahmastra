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
A verifier (only on EV) has the My tasks tab too when a task is theirs (24 Dec 2026, 2.232.0).

The team lead's list has the cards **Open**, **Due in the next 4 hours**, **Past TAT** (at the top, red) and **Done ·
7 days** (how many within the TAT), and each task shows everyone's count. **Open** shows each person's share, their
updates and files in **What happened**, with **Remind** (one person or everyone), **Can't close yet** (a reason and an
expected date, up to 30 days: no past-TAT reminders until then), **Edit or reassign** (the name, the description, the
TAT, add people, change a share; never below what the person has done, and someone who has done some stays on it) and
**Close the task**. A team lead sees the tasks they gave and, with edit access to a client, the ones on that client;
admins and the VP see all. The person given a task sees only their own share and updates.

Past the TAT, the task is on the bell of everyone on it and of the team lead until it is updated, closed or put on
hold, and in the team lead's 18:30 email with the client, the scope, the count done and the due time only (never the
task's name or description). Task items done count on **Dashboard › Team status** (the *Tasks* column and the
attainment).

**Daily task reminder** (2.134.0, owner 11 Dec 2026). Every working day at 10:00 IST (Monday to Friday, Shastra holidays left
out) each supervisor (team lead, SME) gets one email with what is open for them: the team tasks they gave and the ones given
to them, in **Past TAT**, **Due today**, **Need help from you**, **On hold** and **Other open**; and, for a Payment posting or
Submission team lead, the **claims AR sent to their desk** on their clients (open, past TAT, due in the next 4 hours, on hold).
It goes **To the supervisor, CC only their managers and the VP** (the roster managers up their Reports-to line in Shastra, and
the Vice President (2.134.1); not an admin, no billers, nobody else). **Not for EV** (2.134.1): an EV supervisor gets no task
reminder (they have the EV folders' own morning reminder) and Eligibility (EV) tasks are left out of everyone's. Client, scope, who, counts and due times only: never a task's name or description,
no patient details. Nothing open, no email. Managers and the VP do not get their own. The hourly runs retry a failed send
until 13:00; nobody gets it twice in a day. `tasks.reminderPreview` shows a supervisor their own email and who is copied.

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

## Day summary (2.132.0)

One email a client each working day (Mon to Fri), sent by **11 PM US Eastern**: from 22:00 US Eastern the every-minute
run sends 3 clients a minute (180 an hour), so the database is never asked too much at once. The hourly run takes at
most 3 new clients' first count a run. Also on screen: the EV page's Production tab (the red Needs attention line) and the client card (Emails: preview with today's numbers). **Needs attention has no Day summary tab** (owner, 26 Dec 2026: "don't need day summary in attention tab"): do not bring it back. The email's button opens Needs attention for that client; old links with tab=day open Claims there.

- **To:** the client's team lead (AR person or EV person) and the backups. **Cc:** the managers and the VP above them,
  and whoever is Accountable, Consulted and Informed on the client's RACI. Nobody twice.
- **Subject (AR):** `Sunrise Eye Care · AR day summary · Wed 9 Dec 2026 · Production 88% · QA 97.4%`.
  **Subject (EV):** `… · EV day summary · … · Production 100% excl. RV · QA …`.
- **Needs attention:** each category at the start of the day (the counts saved with the last summary; the first time,
  the first hourly count) and now, with the change. No "came in / cleared" columns.
- **AR, each biller:** production (claims worked today, each claim once) against the production target, and QA score
  against the QA target. Then claims worked by status, and hand-offs: sent to posting, pending with posting, pending
  with submission, and how many are over TAT. No paid-claims or sent-to-posting columns in the biller table.
- **EV, each verifier:** form-type counts (Recently verified, RV, in its own column), total and average a day both with
  and without RV, the EV target, achieved % both ways, and QA. Production % in the subject is without RV.
- **Targets:** QA target is **98%** by default. A team lead or above can change one biller's production and QA target
  on the client card, always with a reason (production 1 to 999, QA 50 to 100). Nobody changes their own. Every change
  is kept (from, to, who, why) and shows in the change history. EV production targets stay on the EV screen.
- Emails carry counts and names of staff only, never patient names. Demo mode never sends.

### Turn a client's emails on or off (owner, 18 Dec 2026, 2.194.0 / page 2.210.0)

"Daily emails which we share, give option to turn on and off emails in the client card." Manage › Clients & locations ›
the client's card › **Emails**: one line per email with **On / Off**: Day summary (11 PM US Eastern), Posting, Submission
and Rejections past TAT (8:30 AM India), AR past TAT (6:30 PM India), Monday digest. All on by default.
- **Off:** that email is not sent for that client. Nothing else changes: the screens, counts and lists stay; the day
  summary still keeps the day's counts (tomorrow's start) and marks the day "Switched off on the client card."
- Team leads and above on the client switch it (op `clients.setMail`); everyone else sees On / Off only. Every change is
  in the client's Change history. The card's Day summary tile says "Switched off" when that one is off.
- Kept in `clients.mails_off_json` (list of keys day, tat_desks, tat_ar, digest). Locations have no emails of their own,
  so the switch is per client. A person's own Monday digest switch (Settings) stays as it was. Check: suite190.

### Who gets the emails (owner, 14 Dec 2026, 2.137.0)

Every email Brahmastra sends about a client goes **To the Accountable person** of each desk it is about (the desk's team
lead on the client profile, shown as A on the RACI tab) and **CC their backups and the client's Consulted and Informed**
(the RACI tab: C is the manager, I the VP and one more). Nobody else: SMEs and other team leads on the client no longer get
them. With no team lead set, it goes to the CC people.
- **Posting, Submission and Rejections past TAT (08:30 IST)** and **AR past TAT (18:30 IST):** one email per client, To the
  team lead of each desk that has late items.
- **End of day summary** and **Monday digest:** one email per client, To the team lead of each desk in its scope.
- **Daily task reminder (10:00 IST):** To the supervisor (their own tasks), CC the Consulted and Informed of the clients in
  their tasks (the VP when no client is in it).

\n- **The client at a glance (owner, 17 Dec 2026, 2.181.0).** The 08:30 IST (Posting, Submission, Rejections) and 18:30 IST (AR) reminder emails open with one line for the client: `<Client> today: AR pending N · Payment posting N · Submission N`, with "(x past TAT)" where something is late. Submission includes Rejections. EV is not in it. Times, people and the lists below are unchanged. (Check: suite28.)\n