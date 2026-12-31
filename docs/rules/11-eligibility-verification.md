# Eligibility Verification (the dental EV team)

The EV team's own screens, under **Work › Eligibility Verification**. A biller only on EV sees nothing else: the
server allows them the EV screens, Settings and Feedback and refuses the AR, Posting and Submission work. An EV team lead
has the same bar and reports as every team lead, on EV people and claims sent to EV (rules 02, *Same in every scope*). Admins
and anyone on EV reach it from the Work menu. Each person sees the clients their roster projects put them on, and
a manager also every project of the people below them, the same span as everywhere else in Brahmastra.

**Client and date** are the two filters on show; everything on the page follows them. The rest (location, team, verifier, insurance,
appointment status, form type) are under **More filters**.

**Dates (owner, 28 Dec 2026, server 2.245.0 / page 2.291.0: "only month option is getting", then "need filters to see date wise breakdown").** The
Date box on top says **Day wise, Week wise** (Monday to Sunday), **Month wise** (to start) or From and to dates (up to a year). The arrows go
to the day, week or month before or after. Audit › Eligibility Verification has the same box.
- Work counts on its DOW, an audit on its **audit date**. So with dates picked nobody is red for "QA not done" and the 5% still to audit is not
  shown: both are a month's.
- Always the whole month (of the last day picked): data issues, pending appointments, files. The page says so.
- Looked at and not wanted (do not bring back): a table with a column a day, a list of every day, a graph, number cards, Insights and the
  stack rank on this page. Stack rank is in Reports, People - Stack Rank.
- Fixed with it: the Quality table lost its columns since 26 Dec (Ask a doubt used the same style name, .dq).
- Test: suite229. Pictures: shot-evdates.cjs.

**DOW wise or Appointment date wise (owner, 28 Dec 2026, server 2.246.0 / page 2.292.0: "give filter to see details apt date wise & DOW wise").**
Next to the Date box; DOW wise to start. Appointment date wise shows the same counted rows by the date of the appointment (a sheet with one date
column: that date), dates after today too, and how many of those appointments are still pending.
- Verifier performance then has production, days worked and the DOW days it was done on. Time, target, achieved and quality belong to a working
  day, where a person also does other dates' appointments, so they are shown DOW wise only. Quality has no such choice: an audit has its own date.
- An appointment date typed with the wrong year in the sheet is under that wrong year.
- Counted rows show both dates. Sheets worked up to 4 months before the appointment are found.

**Present days are Shastra's (owner, 28 Dec 2026: "present days from Shastra")**: every day in, a half day 0.5, for the dates picked. **Days worked**
are the days with work on the sheets, and the average a day uses those, so days on another client do not pull it down. Test: suite230.

**The appointment sheet carries the employee ID**, so the name, the status (Production, OJT, Training) and the
team come from Purview Shastra, never from how a name was typed. Time on the floor, break and idle come from
Shastra's floor feed, the same one Team status reads.

- **Production** (owner, 28 Dec 2026, page 2.291.0: "no need of graph", "dashboard of verification should only have details of their
  verification"). Two tables for the client and the dates picked, each with an Excel:
  - **Verifier performance**: user and employee ID, days worked, time on floor, break, idle time (all for the days with work on the sheets), production,
    target (the daily target for each day worked), achieved, quality score, and quality Done or Not done (any audit dated on those dates), with a total.
  - **Production breakdown** (owner's picture, 23 Dec; 28 Dec: "i want this format", then "i don't think dates are needed here"): one line a
    person for the dates picked on top, with a total: where the work was (Brambleton as BM), a column for every form type, present days,
    Total and Avg / day incl. RV, Total and Avg / day excl. RV, Urgent (FYI). **No date rows and no dates in the table titles.** A client whose
    sheets have no form type has a column for each status. A line on top says how many are pending or to fix, with a link to Data issues.
  - **The average a day is over the days worked**, the days with work on the sheets (a half day in Shastra is 0.5), never the month's attendance (owner, 28 Dec
    2026: "these numbers are incorrect"; 51 done on 4 days read 3.1 a day, over 16.5 days present). evPresent in worker.js.
  - The server's dentalev.stack still works (suite202) but no page calls it.
- **Four tabs** (owner, 24 Dec 2026, server 2.231.0 / page 2.266.0): Production, Quality, Data issues and, for a client on the PMS
  report, Upload appointments. Do not bring back Dental QA board, Day summary, Daily & conso or Files & targets as tabs.
- **Needs attention, in red on top of Production** (team leads and up, this month only; owner, 28 Dec 2026, page 2.286.0: "remove this
  today from EV as we have live & keep need attention tab with red highlighted so supervisor can see it"). One red line, always red, with how
  many wait on the team lead (escalated, client requests, sent back). It opens to the start of the day and now, and the day summary
  email (who gets it, preview, send me a test). It is the whole client, whatever the page's filters. **No Today block here:** today is on
  Live. Do not bring it back. The email still has each verifier's day.
- **Quality.** One table a verifier: production, audited and sample %, needed at 5%, still to audit, QA score, audits at 100%, under
  95%, with an error, fatal / non fatal, top error; "QA not done" in red. Then QA insights, the error-by-verifier grid (a row with
  two errors counts in both) and QA by auditor with the score spread. Team leads and the admin switch between the client and **All EV
  clients** (op dentalev.board, which takes the page's filters). Everyone else sees the client's from dentalev.summary. Test: suite217.
- **Data issues.** On top, always: the red box (rows not counted, 6 lines then Show all, bad QA rows on their own line) and Pending appointments by date. Then three parts: Rows to fix (Errors by sheet and the rows), **Counted rows** (every counted row, production and QA, downloadable) and Files. Nothing is ever thrown away. A row with no date, no employee ID, an employee ID Shastra does not
  know, or the same work twice is kept exactly as it came, left out of the counts and listed here with what is
  wrong, so it can be put right at source and the file uploaded again.
- **Data issues › Files.** The month's production and QA files, with how many rows each carries and how many wait to be fixed;
  upload by hand for a client with no folder. A team lead changes targets on Manage › Team; only people of another desk who help
  on EV are changed here. Targets: one default a client
  (`clients.targets_json.ev`, 25 a day when it is not set) and a verifier's own target on top of it. A target is
  only ever changed **with the reason for it**, nobody changes their own, and every change is kept: when, the
  month, the verifier, from, to, why and who did it.

Columns are matched by their names, so a sheet does not have to be rewritten: employee ID, date, verifier,
patient, insurance, form type, status, patient type, location, urgent and the Est. Plan Entry Time for production;
employee ID, date, verifier, auditor, patient, score, result, error and comments for QA. Sending the same file and
sheet again replaces the rows it held, so a corrected file never doubles the month.


## An EV client and its monthly folders (2.131.0)

- **Adding an EV-only client.** A client with only Eligibility Verification ticked has no follow-up and no AR
  target. It needs a **daily EV target** (25 to start), and **no location**: an EV-only client may have none (the
  client itself is the one place); locations stay optional. The person who adds it is the **Supervisor
  (accountable)**; Supervisor 2 and 3 are optional.
- **What a new client must have (2.153.0, owner 15 Dec 2026).** Only the client name, the scope of work, the target
  (or TAT) of each scope, and who is responsible (RACI) for each. Everything else is optional and can be added later:
  locations (a client with one place needs none, for any scope), the EV folders, a second supervisor.
- **The folders.** Each month the team keeps one appointment sheet a day in a OneDrive folder, and the QA sheets in
  another. On a new client, and after that on the client card (**Eligibility Verification · folders**), a
  supervisor pastes this month's **appointment sheets folder** (production) and **QA folder** for the whole client.
  A location that keeps its own sheets may get its own folders (optional); a row from a location's own folder counts
  for that location. Each row carries the **employee ID**.
- **Reading.** Brahmastra reads every Excel or CSV file in the folders **every 3 minutes** (only files that changed; hidden
  sheets are skipped), and on **Read now**. The rows fill the EV dashboard; a file taken out of the folder takes its
  rows out; rows that cannot count go under Data issues. A link that is a file, not a folder, is refused.
- **Saving does not wait for the reading (2.133.1).** Saving a client or a folder answers at once; Brahmastra reads the
  sheets just after (a few minutes for a month of daily sheets). Anything not finished is read within the next minutes.
- **Names and empty rows (2.133.2, owner).** The team will type the **Emp ID** in the appointment sheets from now on. Until
  then, a sheet that has only the verifier's name (often a first name, like "chaitanya") gets the Emp ID from Shastra among
  the people under the client's EV supervisor (the EV lead's span, by Reports to, any depth). Only one match counts: a name
  two people share, two names in one cell, or someone outside the span stays under Data issues. An Emp ID in the sheet
  always wins. An empty row (no Emp ID, no verifier, no status: nobody worked it yet) is skipped, not a data issue.
  **Blank rows and two names (2.135.3, owner; 2.135.5).** A truly blank row (no patient, no name, no Emp ID, no status, no
  payer) is skipped. A row with a patient but no name and no status ("not worked"), or with no date, is kept as a data issue:
  not counted, and highlighted in red on the dashboard with the reason. Two names in the verifier cell ("Darshan/Chaitanya") give the row to the last one that is a person on the team
  (Chaitanya); a name that matches two people is still not guessed.
  **Short, on the Data issues tab (owner, 24 Dec 2026, server 2.231.0 / page 2.266.0: "just with necessary info & send them to data
  issue tab & from there to each apt tab").** The red box is no longer on Production: it is on top of Data issues, one line a person
  and reason, each with links to its own appointment sheets. On Production the two count cards open the tab.
  **Rows not counted, in red (2.135.4, owner).** The EV dashboard shows a red note at the top when rows are not counted
  because of a data issue: each name and how many rows, with the reason (for example "Manasvi: 13 rows not counted, not on
  the EV team in Shastra"). The rows stay loaded and are counted once the sheet or Shastra is fixed. The note lists the **sheets to fix** with a link to each,
  and every row on the Data issues tab has **Open sheet**, which opens the exact appointment sheet in OneDrive (2.135.6). The Data issues
  tab starts with **Errors by sheet**: each sheet, how many of each kind of error (not on the team in Shastra, not worked, no
  date, no name or ID, twice), the total and a link, so the team sorts them out sheet by sheet.
- **Change a folder (2.133.1).** On the client card each saved folder has **Change**: paste another link, or move it to
  another location (or the whole client), or to the other sheet type. The old folder's rows come out, so nothing counts
  twice; the new place is read again.
- **A new month.** Last month's links move to the card's history. Last month's folders are still read **until the
  5th** (late entries), then kept as history only. The new month's folder is **found by name** when it sits next to
  last month's and is named the same way ("Appointments Dec 2026" to "Appointments Jan 2027"; "2026-12" and
  "December" work too, and "12. December" to "01. January"). In January it also looks under the new year's folder
  ("2026 › Great Falls › 12. December" to "2027 › Great Falls › 01. January"). Until this month's appointment sheets folder is there, the card is red and the client's EV
  supervisors get a bell line and an email **each morning from 9 AM** (India time), once a day, until it is added.
- **Next month ahead (owner, 22 Dec 2026, 2.207.0 / page 2.224.0).** *Add January 2027 folder links* saves next month's links any day
  of this month (one month ahead, no more). This month's links and rows stay; the new ones show under their own month and are read
  every 3 minutes from then on (2.215.0). A folder already named for the new month, or for the year ("2027", one sheet for the year), goes on by itself.
- **This month left out (owner, 22 Dec 2026, 2.209.0).** No folder this month but next month's is in: the card is not red and nobody is reminded.
- **Too big, or gone.** A sheet formatted to its last row (OneDrive says RangeExceedsLimit) is read 2,000 rows at a time. A folder
  deleted or moved in OneDrive says "Folder not found in OneDrive" on the card; rows already read stay.
- An EV-only client is left out of AR places: no AR QA tracker, no posting or submission ledgers on its card.
- Who may set the folders: admins and the client's supervisors (not view-only shares). Every change is in the
  change history ("Set a client's EV folder", "Took off a client's EV folder").

## Appointment sheets made ahead (server 2.150.0, page 2.164.0)

Owner, 15 Dec 2026: nobody makes the daily appointment sheets by hand. Brahmastra makes them **at least 2 weeks**
before the month starts. The format does not change: each sheet is a copy of the client's own blank sheet.

- **A plan per client or location** (client card › EV folders › **Sheets made ahead**): the folder the sheets go under
  (like Dental Client › Costa), a **blank sheet** (the client's own sheet with the header row only), a folder pattern
  (like `{YYYY}/GreatFalls/{NN}. {Month}`), a file name pattern (like `Great Fall Appointment_ {MM-DD-YYYY}.xlsx`), the
  working days and the closed days. In names: `{YYYY}` year, `{NN}` month number, `{Month}` January, `{Mon}` Jan,
  `{DD}` day, `{MM-DD-YYYY}` 01-04-2027.
- **Working days**: Costa Monday to Friday, Alpha Monday to Saturday. A closed day (like 01-01, 12-25) gets no sheet.
- **When**: on the plan's make day (the **15th** by default, 1 to 15 allowed, so always at least 2 weeks early) the hourly
  job makes next month's folder and one sheet per working day. **Make (month) now** on the plan does it at once (the month
  after, when next month is made already).
- **One sheet for the whole year** (Dr. Vontela: both locations in one sheet): a yearly plan makes next year's sheet in
  December, on its make day.
- A file that is already there is **never written over**; a folder that is there is used, not made again.
- The blank sheet must hold **no patients**: a sheet with any row under the headers is refused when the plan is saved.
- The new month's folder becomes that month's **EV appointment sheets folder** (whole client or the plan's location;
  shown as "made"), so the EV dashboard reads it with no link to paste. A link someone set already is kept.
  A yearly plan does not change the EV folders.
- **Bell**: the admins and the client's EV supervisors get "Appointment sheets ready for (month): (client · location),
  N sheets made". If OneDrive fails, one warning with the reason; Brahmastra tries again every hour until it works.
- A plan can be switched off or removed; the sheets already made stay in OneDrive. Who may change plans: admins and the
  client's supervisors. Every change is in the change history ("Saved an appointment sheet plan", "Took off an
  appointment sheet plan", "Made appointment sheets now").

## Brahmastra makes the sheets (server 2.156.0, page 2.170.0)

Owner, 15 Dec 2026: a client with no sheets of its own does not wait for a folder link. **Brahmastra makes the sheets** in
its own default format.

- **New client, step 5**: **Brahmastra makes the sheets** is the default; **We already have sheets** is for a client that
  keeps its own format (Costa, Alpha): paste the folder link, as before. Pick the **working days** (Monday to Friday to
  start) and, for a client with locations, **one sheet for all** or **a sheet per location**.
- **The default blank sheet** (made by `tools/apt/apt_template.py`): Appointment Date, Time, Location, Patient Name,
  Birth Date, Primary Insurance, Secondary Insurance, Form Type, Status, Patient Type, **Verifier's EMP ID**, DOW, Urgent,
  Notes, Auditor EMP ID, Audit Comments, Audit Date. Lists on Form Type, Status, Patient Type and Urgent; header frozen,
  filters on, 1000 rows. Verifiers type their **EMP ID**, never their name, so Brahmastra counts their work.
- **Where**: Brahmastra Clients › (client) › Eligibility Verification: the blank sheet ("Blank appointment sheet -
  (client).xlsx"), then `{YYYY}` › `{NN}. {Month}` › "(client) Appointment `{MM-DD-YYYY}`.xlsx" (a location: its own
  folder first, and its name in the file name).
- **When**: on save, the **rest of this month** (from today; never a sheet for a day before the plan) and **next month**.
  Then every month on the **15th**, like any plan. What OneDrive could not finish at once is made within the hour.
  This month's and next month's EV folders are set by themselves.
- **Client card**: an EV client with no plan gets the same with **Brahmastra makes the sheets** (EV folders › Sheets made
  ahead). A place that has a plan keeps it: nothing is made twice. Change history: "Brahmastra makes the appointment
  sheets".
- Microsoft 365 not set up on the server: the client is still made, and the page says the sheets were not made.


- **Own columns (owner, 29 Dec 2026, server 2.268.0):** 07 "Each client's own report columns".

## Dental EV quality board and one QA sheet (server 2.191.0, page 2.207.0)

Owner, 18 Dec 2026: one monthly **Dental QA** sheet for every dental client (Costa, Alpha, Dr Vontela), and a quality board.

- **The QA sheet** (OneDrive: Dental Client › QA › `{YYYY}` › `{NN}. {Month}` › "Dental QA - (Month YYYY).xlsx"; blank in
  Dental Client › Blank sheets): Associate EMP ID, Associate Name (auto), Manager (auto), Pt. Name, Form Type (list), **Client
  (list of dental clients)**, Insurance, Comments, Date Worked, Month/Year (auto), Auditor EMP ID, Auditor Name (auto), Audit
  Date, 9 checks marked **1 (error) or 0**, then Fatal, Non Fatal, Total, Error% (DPO), Final Score % (formulas, locked).
  Fatal checks: Form Uploaded in PMS, TAT Maintained, Dual Coverage Verified. Builder: /mnt/project-files/ev-urgent-qa/.
- **Reading it**: each dental client's QA folder link points at that one month folder. The **Client** column says whose row
  it is: a client keeps only rows whose Client names it (evSameClient: "Costa - Great Falls" is Costa; words like Dr,
  Dental, Clinic do not count alone). A column whose filled cells are all 0/1 is a check: the row's error is the names of
  the checks marked 1; Fatal / Non Fatal counts go in row_json. Final Score % is the score.
- **Urgent requests**: "(Location) Urgent Request - (Month YYYY).xlsx" in the location's month folder, same columns as its
  appointment sheet, so its rows count as production.
- **The board** (op dentalev.board; Audit › Eligibility Verification, and part of EV › Quality; team leads and the admin only): every
  EV verifier (not supervisors), even with no rows, with clients, production, urgent, audited, sample %, QA score (average
  Final Score), fatal / non fatal, top error. Filters: client, month, team lead, show, search; CSV.
  **Production but no audit = red row "QA not done · no quality score", never 0%.** Listed first. Test: suite173.
- **Open the QA sheet from the board** (owner, 31 Dec 2026, 2.311.0): Audit › Eligibility Verification has a button that opens the picked
  month's QA sheet in OneDrive, and next month's when its folder is linked. A sheet shared by several clients shows once. The link comes from
  the client card's QA folder; a month with no folder says so. It opens only for people the OneDrive folder is shared with. Test: suite173.

## The raw PMS report into the month's EV sheet (server 2.210.0, page 2.231.0)

Owner, 22 Dec 2026 (NAEC): nobody formats the PMS report by hand any more. The EV supervisor uploads the **raw PMS report**
("Appointment Status Report") every day, and Brahmastra adds the appointments to **one EV sheet a month**, where the verifiers work.

- **Where**: Work > Eligibility Verification > the client > **Upload appointments**. Pick the file, press
  **Upload to the sheet**, and the page says "Data uploaded to this sheet. Please start working." with the sheet's link.
- **No patient names in Brahmastra** (owner, 22 Dec 2026): the page shows counts and the link only, and Data issues (Counted rows too) has
  no Patient column for such a client. The names are in the OneDrive sheet. Brahmastra shows the EV dashboard, like Costa's.
- **Where the sheet is** (owner, 22 Dec 2026): after an upload the message says the sheet's location. Every other EV tab of such a client
  shows the picked month's sheet on top: its name, its place
  in OneDrive, Open sheet and Open folder, and links to the other months. Everyone who sees the client's EV page sees it.
- **Who**: only the client's EV supervisors (the accountable one and the two others), who is Consulted on the client's RACI (a team lead or up), and the admin. The client needs Eligibility
  Verification ticked. A client on daily appointment sheets (Costa, Alpha) does not get the tab.
- **The sheet**: Brahmastra Clients > (client) > Eligibility Verification > `{YYYY}` > `{NN}. {Month}` > "(client) EV - (Month YYYY).xlsx",
  made on the first upload of the month (or in the month's own EV folder, when one is set).
  Blank sheet: `tools/apt/ev_month_template.py`.
- **Filled from the PMS**: DOS, Patient Name (first name first), DOB, Visit Type, Provider, Primary and Secondary Insurance, and at the end
  Phone, PMS Status, PMS Note, Appt Time. The verifier fills the rest, with their **EMP ID**.
- **Payers**: two plans ("VSP/CIGNA") are the medical one in Primary, the vision one in Secondary. Insurance empty: the plan the
  patient picked online ("Selected Insurance: VSP" in the note). Else it stays blank for the verifier.
- **Left out**: non-patient appointments, and cancelled or deleted ones that are not in the sheet.
- **No doubles** (owner, 22 Dec 2026): the same patient, the same day and the same time is one appointment, however often it is uploaded.
  The same patient at another time that day, or on another day of the month, is a new row. The time is in the last column, Appt Time;
  a row made before that column takes the time of that patient's appointment at the next upload. An appointment moved to another
  time is a new row; the old one says Cancelled only when the PMS report lists it as cancelled. The EV board counts such
  repeat visits too (they are not "the same work twice").
- **Nothing a verifier typed is changed.** On a row already there only PMS Status is brought up to date, and an empty Row Note gets
  **Cancelled** when the PMS cancelled it (taken off again if it is booked again).
- A row nobody has worked yet is **waiting**, not a data issue on the EV board.
- **Dashboard** (owner, 22 Dec 2026): in place of "Form types by verifier" such a client gets **Appointment status by verifier**: a column for every
  EV Status (Active, Inactive...), total, present days, average a day. Costa and the others keep the form types table.
- **Worked ahead**: next month's sheet is read every hour from the first upload, not from the 1st. A row counts in the month of its
  Work Date (January appointments verified on 22 December count in December).
- Kept in Brahmastra: who uploaded, when, and the counts. Test: suite197.

## Production counts on the DOW (server 2.215.0, page 2.241.0)

Owner, 22 Dec 2026: "Dental users are working but dashboard not showing with live data. count user's production with the DOW".

- **The day is the DOW.** In a sheet with a **DOW** column (Costa, Alpha, Dr Vontela, Brahmastra's own blank sheet) each row counts on its
  DOW, in the DOW's month, never on the appointment date: January appointments verified on 22 December count on 22 December. A
  sheet with no DOW column counts on its date as before (NAEC: Work Date).
- **Worked ahead.** Next month's folders (appointment sheets and QA) are read from the day their link is saved, for every client,
  not from the 1st.
- **Data issues.** A Status with an empty DOW, or a DOW that cannot be read, is **No DOW**; a DOW later than today is **DOW after today**. Both
  are red in the month they are found, not counted, until the sheet is fixed.
- **Pending appointments** (owner, same day: "add apt count without status & dow to see how many are still pending"). A row with no Status and
  no DOW is pending, with or without an Emp ID. It is not a data issue and is not in that count. The Production tab has only the count; the table is on
  the **Data issues** tab (owner, 24 Dec 2026, page 2.266.0: "add this to data issue tab no needed in productivity"), by appointment date and sheet (counted, pending, with and without an Emp ID; red when the date has passed; link to the sheet). This month's page shows
  everything still pending, next month's sheets too; another month shows its own.
- **Emp ID** typed with a space or dash ("PHC 100") is PHC100.
- One patient with two appointments worked on the same DOW is two pieces of work.
- Every sheet of the months being read was read once more after this change (EV_READER in the file's stamp). Test: suite200.
- **Every 3 minutes, and Sync now** (owner, 23 Dec 2026). The every-minute run reads each folder every 3 minutes (only changed files are
  opened, at most 25 a run, one read of a folder at a time). The EV page refreshes by itself every 3 minutes, says when the sheets
  were last read, and has **Sync now** for everyone who sees the client's EV page. With no folder link saved it says so in red.
