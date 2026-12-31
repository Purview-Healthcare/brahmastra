#### Payment Posting, Submission and Rejections

A biller's SAAG action sends a claim to the person set on the client (Clients &
locations): Need to Post / Posting Correction to Payment Posting; resubmissions and
paper claims to Submission; a **Claim Rejected** entry to the
client's **Rejections** person first (top of their list), else Submission. While it is
there the claim is **In process** for AR (own dashboard card, off the biller's list).
A team lead can close, exclude or reopen it once the desk finishes it or sends it back
to AR, not while the desk still has it; and a claim that is closed or excluded is never
opened again by a later desk step.

**Purview's workflow in the SAAG entry.** These actions set the effective status and the bucket
themselves. For Need to Post and Need to submit / Resubmit the biller must pick the bucket, Purview or Client; the table is for Purview. Client goes to
no desk (31 Dec 2026, docs/rules/08 "the bucket decides"). For the others the bucket is locked, with a "Workflow:" hint:

| Action | Effective | Bucket | What happens |
|---|---|---|---|
| Need to Post / Posting Correction | AR Closed-Pending Posting | Purview (Closed until 2.283.0) | AR's part is done: the claim goes to Posting with no follow-up date |
| Posting marks it Completed | Posting Closed | Closed | The claim closes; only QA is left (a separate workflow, not started yet) |
| Need to Resubmit, Need to Submit Paper Claim, Correction, Resubmission & Reprocessing | Pending-Submission | Purview | Not closed: it goes to Submission (or Rejections first for a rejected claim) |
| Submission marks it Completed | Pending-Collectible Insurance | Payer | Back with the biller: follow-up in 15 days (no Submission follow-up) |

**The bucket while Posting has it (owner, 30 Dec 2026, server 2.283.0 / page 2.332.0).** Purview until Posting marks it Completed, then Closed; sent back or
a balance left: still Purview. Only the bucket changed: AR's part counts as closed as before (the effective status decides). Claims with Posting before the
change were moved once (postingBucketBefore); earlier notes and rows already in OneDrive keep what they said. (Check: suite267, shot-postbucket.cjs.)

When the client has no active Posting person, nothing is sent: a posting entry closes the claim for AR, bucket Closed (the form says
to ask the team lead to set one). When it has no active Submission person, the claim stays on the biller's
list with a 15-day follow-up. A claim taken back to a biller while a desk still had it keeps the biller's
own SAAG when Submission finishes; when Posting completes it, it closes (audit only, 2.260.0).

**After Posting closes a claim, everyone working on that client can open it to read**, billers through managers and above
(owner, 12 Dec 2026, 2.135.0: before, anyone signed in on any client could, which is more than HIPAA's minimum necessary). Search (Ctrl+K) finds it for them, marked
"posted · closed". Someone it is not with sees it read only: no entry, no note, no team lead actions, not the
patient's other claims. Its notes are **locked** for everyone, the biller who wrote them and team leads included, and no
new note can be added to it either (files still can).
A team lead cannot reopen, exclude or close it again (from the claim or the Claims list), and a Needs attention review
can only keep it closed. **A posted claim is open for audit only and never goes in allocation** (owner, 29 Dec 2026, 2.260.0): a later
inventory file that still lists it no longer opens it. A payer take-back is opened by a person: Return to biller, or the Posting ledger;
the entries and files it had before stay locked. When the claim was on a biller's list meanwhile, completing the posting closes it there too.
A claim AR closed itself (not posted) stays with its own people.

**Past TAT, inside the tabs (no separate page).** Each tab shows its own reminders: **Posting & submission** has
cards for Total, Past TAT, Open and Closed, and On hold and Waiting on client when there is one (30 Dec 2026, last part of this file) (a card filters the list; the client
filter and the dates narrow the cards too), and **Needs attention** has one client filter for all its lists, its tab
counts and its cards for Past 48 working hours, Due in the next 4 hours and On hold. Every Needs attention list has **Download CSV** (the rows shown, filters on; owner, 17 Dec 2026).
Flagged by billers, every Sent back list and Client requests have a **Received date** box (owner, 29 Dec 2026, page 2.294.0): the day the
claim landed there (flagged, sent back, asked), India's date; today, yesterday, this / last week, this month or custom dates. The pick stays from list to
list; the counts on the left do not follow it. Claims past their TAT are at the
top of each list; one on hold goes after the rest and is no longer counted or shown in red as past the TAT (the Needs attention list's own past-48-hours flag and count included). **Hide claims waiting on the client** takes those out of Open and of the Past
TAT count. A team lead with edit access to the client clicks **Can't close yet** on a row past its TAT (why, and the
expected close date, up to 30 days): no reminders for it until that date, then it is back, marked as past the
expected date; **Clear hold** undoes it. The bell, the red bar on other pages, the Dashboard's pending card and the
08:30 / 18:30 IST reminder emails open these tabs. **The past-TAT reminder emails** (Monday to Friday, Shastra holidays left out): **Payment posting, Submission and
Rejections go out at 08:30 IST; AR (Needs attention) at 18:30 IST** (owner, 11 Dec 2026, 2.134.2; before 09:00 and 19:00).
A send that fails is tried again on the hourly runs for 3 hours; nobody gets the same one twice in a day.

**Someone only on Eligibility Verification (24 Dec 2026, 2.232.0)** is told on the bell and the red bar about late claims sent to
EV on their clients, never about Posting, Submission, Rejections or AR (`tatDepts`). The link opens Needs attention.

Each hand-off has 24 working hours (a TAT tag and bar; red once past). The department
has four choices: **Completed** (with proof; on Submission and Rejections the batch or claim ID is
optional, owner, 30 Dec 2026, the date is still needed; Posting still needs the check / EFT number), **Pending** (still theirs; the comment
shows on the row and the clock keeps running), **Need assistance from AR** (back on
the biller's list today with the reason; the third return escalates to their team
lead) or **Need assistance from client** (stays In process under Waiting on client;
the 24-hour clock keeps running, and **Client answered** puts it back in the open
list). Every choice takes a comment, required except on Completed and Client
answered. Posting complete closes the claim as Payment posted. Submission complete
sends it back to the biller with a 15-day follow-up, and nothing more is open at Submission.

**Assigning within the desk.** The lead or backup of a hand-off can give it to a person of the same desk (Payment
posting; Submission for submissions and rejections) who works that client. The list offers only those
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

**Ledgers (2.125.0).** Each client gets one Payment posting ledger and one Submission ledger a month, covering every location. Brahmastra makes them in OneDrive (Brahmastra Clients › client › Production › Payment posting / Submission) from the templates in `tools/ledger/ledger_template.py` (run it after changing a column; it writes the files and the layout into worker.js). The first month is made by itself when the client is created (owner, 29 Dec 2026, 2.262.0: "the submission ledger should create automatically once the client has been created"): a Submission ledger when Submission is in its scope of work, a Posting ledger when Payment posting is. The same happens when Submission or Payment posting is ticked later on a client already there: its ledger is made as soon as the card is saved. Since 2.286.0 (owner, 30 Dec 2026) the first one waits until its report columns are gone through (docs/rules/07). The hourly job makes one that is still missing (OneDrive was down). *Make this month's ledgers* on the client's card (the admin or the client's team lead) still makes them at once. The next month's are made 5 days before the 1st (below), in the same mode.
- **The next month's ledgers, 5 days early (owner, 30 Dec 2026, server 2.281.0 / page 2.330.0: "for posting & submission create 5 days before", "so team can open it").** The hourly job makes every client's next Posting and Submission ledger from 5 days before the 1st (January's from 27 December). One line on top of the Submission and Posting desk and on the client card's Files has a button for each; the ledger list says "(next month)". The current month stays the one that opens first; in the month list the newest month is on top, past ledgers last (owner, 30 Dec 2026: "2027 should be in the top", 2.288.0). Brahmastra reads the new one every 5 minutes too, from the day it is made (2.288.0; before, only from the 1st). Turning this month's ledger Live or to Test mode does the same to the next month's. A Fax entry ledger is still made on the 1st. REC: January's two-sheet ledger is Live when the January Fax entry ledger it replaces was. (Check: suite266, shot-nextmonth.cjs.)
- **Last month's open claims (owner, 31 Dec 2026, server 2.311.0 / page 2.358.0: "need one box to inform if anything from last month is pending with submission, bcz if next month will came there are chances dec tasks will be unfinished").** From the 1st an amber box is on top of the Submission page, and of a supervisor's first page, while an earlier month (up to 12 back) has claims open with Submission. A line for each client and month: regular submissions (to submit, to fix, waiting for the supervisor, marked not submitted, with nobody), and AR claims sent before this month that are still open. *See the claims* opens exactly those. A supervisor counts the team's, a submitter their own (as on their Pending list); AR billers and Posting have no box. A claim AR sent counts once. Nothing left: no box. An earlier month's Submission ledger is read every half hour while a row in it is open (before, a one-sheet ledger was not read after the 5th, so a claim finished late in the Excel stayed open). Op `ledger.left`, ledgerLeftOf. (Check: suite300, shot-lastmonth.cjs, wftLeft in the live workflow test.)
- The team types in the Ledger sheet. Dropdowns for Location, Payer, Payment type / Mode, Next step, Reason, Status, codes and Emp ID; dates and amounts are checked. People are named only by Emp ID: Brahmastra writes the name from Shastra. The hidden Lists sheet is refilled from Brahmastra (locations, payers, the desk's Emp IDs).
- Brahmastra reads each month's ledger every 5 minutes (owner, 30 Dec 2026, server 2.288.0 / page 2.336.0: "it should automatically sync every 5min"; the minute schedule, up to 6 ledgers a run; a past ledger every 15 minutes) and on Sync now; the note is next to the button (at most every 20 seconds). Last month's ledger is still read for the first 5 days of a month; a Submission ledger as long as a claim in it is open (2.311.0).
- The closing checks. Posting "Posted - closed": the claim found once; Check / EFT #, Check / EFT date and Posted date filled and not in the future; Paid 0 or more and not over Allowed; Billed - Paid - Adjustment - Write-off - Patient resp = $0.00; Patient resp = Deductible + Co-insurance + Co-pay (when given); no repeated Check / EFT # on the claim; Billed the same as Brahmastra's. Submission "Submitted - AR follow up": the claim found (2.200.0: a Fresh claim not in Brahmastra is added, see New submissions below); Submission date filled, not in the future, not before the DOS; Type and Mode picked; Status Submitted or Accepted; Billed the same; not twice on one day. Every check passes: the claim closes (Payment posted) or is marked submitted with its follow-up (15 days, or the days given). A failed check keeps it open (Kept open) with the problem written in the row.
- Need AR / client assistance, Denial (code needed), Credit / overpayment, Posted - balance left (reason needed): the claim goes to the client's AR team lead (Needs attention › From desks), as Send claims to AR did. Poster / Submission to check, Rejected (code needed), On hold: the desk's To check list; nothing changes in AR. A paid row whose claim is not in Brahmastra is Recorded only.
- **Who opens a ledger (owner, 29 Dec 2026, server 2.249.0: "ledger is available still it's not showing").** Everyone on the desk who works the client (the people its claims can be given to), not only the desk's team lead and backups: Submission people the Submission ledger, Payment posting people the Posting ledger. A person who is not its supervisor, person or backup only reads it. A view-only share does not open it.
- The supervisor decides kept-open, to-check and on-hold rows on the Ledger board (2.171.0: no longer in the sheet; see Locked columns below) (pick rows, Close with a comment / Send to AR / Send to client). Only the client's Posting / Submission supervisor or a team lead; a comment is always needed.
- Brahmastra never edits the team's columns. It writes only the purple ones (result, problem, names, the AR / team lead's answer, synced on, Row ID), which are locked. A row is known by its Row ID, so sorting the sheet is safe. Each version of a row is acted on once. One sync of a ledger runs at a time (2.125.1): a Sync now while another sync of that ledger runs is told it is busy, so no row is ever kept twice. The admin can read a Test mode ledger again from the sheet (`ledger.reset`, with a note) when nothing on it was acted on. A deleted row undoes nothing; the team leads hear of it. Claims AR sends to a desk are added to that desk's ledger as new rows (From AR: to work).
- A new ledger is in Test mode: every row shows what Brahmastra would do and nothing changes in AR until the admin turns it Live (with a note). Live acts on 150 rows a sync; the rest wait for the next. The admin can import a client's past ledgers into their own file (`ledger.import`, Test mode, no Emp ID needed on past rows).
- **Import past ledger (owner, 15 Dec 2026, 2.163.0).** On the client's Ledgers box (Files: OneDrive, ledgers, QA tracker) only the admin sees *Import past ledger*. Pick an Excel or CSV whose first row is the ledger's own column names; the page tells Posting from Submission (a Posting ledger has "Check / EFT #", a Submission ledger "Submission date"), shows the rows, the days worked and the count by Next step, then writes the rows in chunks of 3,000 into one history ledger with the title typed (Test mode). A file without "Claim # / Invoice" is turned down; a title already used for that kind is turned down. (Check: workflows "Import past ledger".)
- **Edit a ledger (owner, 21 Dec 2026, 2.198.0 / page 2.214.0).** Each ledger on the client's Ledgers box has *Edit* (the admin or the client's team lead). It changes the ledger's title; Brahmastra renames the OneDrive file to match (the link stays). The admin can also add rows to a past ledger (an import) from an Excel or CSV file with the ledger's own column names: same kind only, at most 6,000 rows in one ledger, rows go after its last row in Test mode. Rows are never added this way to a month's ledger. (Check: suite177, workflows.)
- The ledger's Brahmastra result wraps inside its column instead of running over In AR inventory. (Check: crawl, text spills out.)
- The desk page has a Ledger board: every row with its result, filters (result, next step, location, person, search), rows picked at once, and the row count and the claim count (and each result's rows) in a line at the top, so the table has the full width (owner, 16 Dec 2026, page 2.184.0). Where both kinds show, a **Ledger type** box (Posting ledger / Submission ledger) comes first and the ledger box lists only that type's ledgers (client · month); the Posting page shows only Posting ledgers and the Submission page only Submission ledgers. Type a claim and Send claims to AR are gone from the page: the ledger does both.

- **Sending a ledger claim to AR or the client (owner, 16 Dec 2026, 2.164.0 / page 2.177.0).** The team sets Next step Need AR assistance or Need client assistance (Reason + Comment) in the sheet; the claim goes to the AR team lead (Needs attention › Sent back to AR › By Payment posting / By Submission, and From ledger), or first on the biller's list when a biller has it. A claim not in AR is added for the team lead. The Ledger board's tick boxes are only on Kept open, To check and On hold rows; when none are shown a line says why (and Test mode). The claim's history says "with the AR team lead" when it waits there, and a claim a desk added says "Added to AR by Payment Posting (not in the inventory file)", not "Loaded from inventory". Sarthi topic `ledgersend`. (Check: suite158, suite78.)

- **New submissions are added to AR by themselves (owner, 18 Dec 2026, 2.200.0 / page 2.216.0).** Owner: "new submission account should be automatically tagged to submitted". On a monthly Submission ledger, a row with Next step Submitted - AR follow up and Submission type **Fresh claim** whose claim is not in Brahmastra is no longer kept open: once its checks pass, Brahmastra adds the claim to AR as submitted (status Pending-Collectible Insurance, bucket Payer, Worked on nobody's list) with its follow-up (15 days, or the days given). On that day it joins the pool as "AR follow-up after submission", like any submitted claim. The new claim takes the row's Claim #, Account #, Patient name, DOS, Payer, CPT, Billed (the balance too) and Location; without a Claim # it gets Brahmastra's own BR- number. A new claim needs Patient name, DOS, Payer and Billed (more than $0), and a Location that is one of the client's: without them the row is Kept open with what is missing. Any other Submission type (Corrected claim, Resubmission, Secondary claim, Appeal) must already be in Brahmastra: Kept open, "only a Fresh claim is added by itself", pick Need AR assistance. The same new claim twice on one day: the second row is Kept open; on another day it is marked again, not added twice. A past (imported) Submission ledger adds no claims. Test mode says "Test mode: add to AR as submitted, AR follow up" and adds nothing. The claim's history says "Added to AR from the Submission ledger (new claim)" and "Added to AR by Submission (not in the inventory file)"; the audit log counts the new claims. A row kept open before this release for "Claim not in Brahmastra" is added on the first sync after it, when it is a Fresh claim on a Live monthly ledger. (Check: suite83.)

- **Supervisor review (owner, 16 Dec 2026, 2.164.0 / page 2.177.0).** On the Posting ledger, a row the poster sends to AR (Need AR assistance, Need client assistance, Denial, Posted - balance left, Credit / overpayment) no longer goes straight to the AR team lead: once its checks pass it waits in **Supervisor review** (status `review`, nothing changes in AR). The posting supervisor (or a team lead, or the admin) picks an action on each row on the Ledger board (Action box: As the poster said, Send to AR, Send to client, Close: no help needed, and a comment) and presses Do each row's action, or ticks rows and presses one button for all (`ledger.decide` with `rows` or `rids` + `decision`). Send to AR / client keeps the poster's reason and note and adds the supervisor's comment; Close means no help is needed and the claim closes as posted, for audit only (2.260.0); Close on a claim not in AR is recorded only. The board has tabs: All rows, Supervisor review, Sent to AR, Sent to client, Closed, Needs fixing. The Submission ledger is unchanged. (Check: suite158, suite83, suite91.)

- **Denial EOB folder (owner, 21 Dec 2026, 2.197.0 / page 2.213.0: "EOB of denial need to be uploaded in App by posting team", then "instead of this let's give option to add path to upload EOB folder like we have for ledger").** Every client has a OneDrive folder Brahmastra Clients › client › Production › Payment posting › **Denial EOBs** (made with the client's folders; the hourly job adds it to older clients). Its path shows like the ledger's: on the client card's Ledgers box (Open in OneDrive, Copy path) and on the Posting Ledger board (Denial EOB folder ↗, Copy EOB path). The posting team saves each denial EOB there (folders inside it are read too) with the **Claim #** in the file name (letters and digits, case does not matter, 4 or more). Each Posting ledger sync (every 2 minutes, or Sync now) reads the folder: a file whose name has a Denial row's Claim # is that row's EOB, shown as a link in the board's EOB column. Until a Denial row has one, its result says "Supervisor review: denial EOB missing (save it in the Denial EOB folder, Claim # in the file name)" (also in the sheet), it shows a red **Denial EOB missing** tag, and the supervisor's action on it is skipped with that reason; a chip **Denial EOB missing: N** filters them. With the file: "Supervisor review: denial, EOB in the folder". When the supervisor acts, the claim's note to AR says "Denial EOB in OneDrive: <file> (<link>)". A file taken out of the folder is dropped at the next sync. Nothing is uploaded into Brahmastra. Only Denial rows need it. The Posting desk (claims AR sends) is unchanged. (Check: suite192.)

- **Locked columns (owner, 16 Dec 2026, 2.171.0).** Nobody types in a column nobody needs to edit. The Supervisor columns (decision, comment, Emp ID) and Balance left (a formula) are locked like the purple ones. The supervisor decides only in Brahmastra; Brahmastra writes the decision (Close - with comment / Send to AR / Send to client), the comment and the supervisor's Emp ID into the row, and nothing in Supervisor (name) (names are not written to the sheet since 2.176.0: the Emp ID columns are the record, Posted by / Submitted by (name) are empty too). What was typed there before is not read (rows decided in the sheet earlier stay decided and keep what was typed). An older OneDrive file gets these columns locked at its next sync (`ledgers.locked_v`). (Check: suite83, suite158.)

- **Ledger claim to AR: reopen and details (owner, 16 Dec 2026, 2.171.0).** When the posting supervisor sends a ledger row to AR or the client, the AR team lead gives it to a biller (Needs attention › Sent back to AR › Review). Not in inventory: added. In inventory: status Sent back by Payment Posting (a biller who has it gets it first). A claim Posting already closed (posted) opens again for the AR team lead ("Reopened by the Payment Posting supervisor"; its older entries and files stay locked); only the supervisor's ledger decision does this, desk.toAR from a person still skips it. The note carries the posting details (Check / EFT, date, payment type, Paid, Allowed, Adjustment, Patient resp, Posted date, Balance left, code) or the submission details, the poster's note and the supervisor's comment. (Check: suite158.)
- **Ledger page: client wise, cards, filters, then the rows (owner, 23 Dec 2026, page 2.249.0).** Owner: "some cards, filters and all the claims, not this kind of dashboard"; each client has its own process, "keep it simple, client wise"; "for supervisors it is confusing to manage multiple clients". Someone with more than one client starts on a client list (ledger, rows, Supervisor review, Needs fixing, last read; clients with work waiting come first) and opens one client's ledger at a time; the Client box switches, and the filters start clean. Someone with one client goes straight to its ledger. One row of cards takes the place of the count badges, the tabs and the console boxes: All rows, Payments posted, Charge backs, Supervisor review, Sent to AR, Sent to client, Closed, Needs fixing (posting); All rows, Submitted, Not submitted yet, MBC / Office responsibility, Needs fixing (submission). A card a client's process does not use is not shown. A card is a filter; its count follows the other filters. The months, top carriers and claim kind / payment status are in the **Breakdown** popup only. Month, Responsibility, Claim kind and Payment status are under More filters. (Checks: suite162, suite83; pictures: tools/browser/shot-ledgerpage.cjs.)
- **NAEC columns and the ledger console (owner, 16 Dec 2026, 2.173.0 / page 2.186.0).** Posting: Payment type adds Charge back; a new Payment status column (Posted / Resolved) right after Balance left. Submission: new Responsibility (MBC responsibility / Office responsibility / Medicare crossover / Voucher claim) and Claim kind (Exam / Glasses / Contact lens / Voucher) after Status. A value not in its list is a problem in the row. A charge back (Paid below 0) on Posted - closed says "A charge back leaves a balance: pick Posted - balance left". The new columns are optional: an older OneDrive file without them still syncs, Brahmastra writes its columns by the file's own header, and empty new columns never change a row's version. The Ledger board showed a console on top (since 2.246.0 only the Breakdown popup and the cards, see above). Posting: Payments posted, Charge backs, Net posted, Posted, Resolved, net by month, top carriers (net), quick picks. Submission: Submitted, Not submitted yet, MBC / Office responsibility, Needs fixing, rows by submission month, top carriers, claim kind split, Medicare crossover / Voucher counts. Every box, bar and carrier is a filter (click again to clear). Month = Posted date (else Check / EFT date) for posting, Submission date for submission, else the day worked. (Check: suite162.)
- **Assigning Submission ledger claims, and Category (owner, 24 Dec 2026, 2.229.0 / page 2.262.0).** Owner: "in submission TL should be able to assign ledger claims as well & their Emp ID should come in ledger. Same for AR claim which came for submission should be added to submission ledger mentioning category AR submission & Regular submission."
  - **Assign.** On a month's Submission ledger, rows nobody worked yet (no Next step) have a tick box. The Submission team lead, an AR team lead who can edit the client, the admin, or the card's Submission person and backups press *Assign to…* and pick one person: someone on Submission who works the client and has an Emp ID (the desk's own list). No note is needed. The Emp ID goes into Submitted by (Emp ID) of the sheet at once; when the file is busy or open in the Excel app it goes in at a later sync, and the board says "going into the sheet". The person gets one bell line. For an AR submission the hand-off on the Submission desk goes to the same person; and one assigned on the desk list puts the Emp ID in the ledger. A row with a Next step keeps the Emp ID of who worked it (it is their count); giving a flagged row back to fix is as before, with a note.
  - **AR claims.** Every claim AR sent that is open with Submission or Rejections has a row in this month's ledger: AR's entry adds it, and each sync adds the ones missed (sent before the ledger was made, or sent by a team lead's review). A row the team deleted is not added again. A row finished on the desk page says "Done on the Submission desk" (or "Sent back to AR on the Submission desk") and is no longer to work.
  - **Finished on the desk page = done in the ledger** (31 Dec 2026, 2.308.0, found on NAEC). Whatever AR's action was (Need to submit too), the row says Done or Sent back to AR on the desk at the next read, and is not to work any more. A row still without a name takes the person the desk page gave the claim to. The ledger page's cards count it too: Done = Submitted, Sent back to AR = Sent to AR, not Not submitted yet (page 2.361.0). (Checks: suite212, suite272.)
  - **Category** is a locked column Brahmastra fills: AR submission for a claim AR sent, Regular submission for every other row. New files have it before Submission date; a file made before gets it after its last column. The board has the column, a filter, a card for each, and it is in the CSV. Past ledgers have none.
  - **Payment posting too** (owner, same day: "do this for payment posting as well"). The Posting ledger has the same: Assign to, Emp ID into Posted by (Emp ID), every open claim AR sent, and Category AR posting / Regular posting. A row with its Posted date or Date worked but no Next step is a poster's own to fix, so it is not one to assign. A claim with a row a line: posting one line keeps the others to work.
  - **Share evenly.** In the Assign box: the picked rows go to the desk's people of the client who are in today (not marked out, not out in Shastra; not the team lead), the same number each, the longest waiting first. Who has the fewest to work gets the odd one. The lines of one claim stay with one person. The box shows who gets how many before it is done. At most 300 rows at a time.
  - **Waiting.** A row nobody worked yet shows the working days since AR sent it (any other row: since Brahmastra first read it), the longest on top; red past the client's TAT of that desk. Card: Late to work.
  - **Only a claim with no issue can be Submitted (owner, 30 Dec 2026: "if no issue in the claim only then anyone would be able to submit", "it should be sent back to supervisior to fix it").** The Update status box checks the claims as it opens (ledger.workCheck: the ledger's own checks, as if submitted now). One with an issue (DOS in the future, Type or Entered By missing, Billed not matching...): Submitted is off, the reason in red, and one press sends it to the supervisor to fix (Need supervisor assistance, with the reason). Several picked: the clean ones are submitted, the others go to the supervisor. The server refuses too, for the supervisor as well until it is fixed in the Excel. A Status typed in the Excel itself cannot be stopped: the row says Needs fixing and does not go to AR (a row Brahmastra acted on before stays as it is). (Check: suite237 6d.)
  - **Every must-have detail stops Submitted, and is added in Brahmastra (owner, 30 Dec 2026: "page number, dob is must for submission. If anything is missing, then won't be able to submit", "give responsible person to edit option in Brahmastra ... it will also update in the Excel sheet", "Either they'll add the details in Brahmastra or they'll send for assistance from AR or client").** Fresh sheet: Entry Date, Fax Date, Entered By, Type, File, Page No., Primary Ins ID#, Patient, DOB, DOS, Location, Payer, Billed (Auth# is optional; a column the lead took off is not asked). The Update status box has the missing ones in red, the others behind "Edit other details"; a Posting ledger row that needs fixing has Add details. Who: the person on the row and who can fix it (supervisor, backup, team lead, admin). Checked as typed, kept in work_json (had: the cell before) until the Excel has it; a cell changed in the Excel meanwhile wins. Ask AR / Ask the client start that status with what is missing. The submitter gets a bell line when the supervisor has filled it in. (ledger.details, ledger.saveDetails, ledger.work fix; check: suite237 6e.)
  - **The Claim # comes after the claim is submitted (owner, 31 Dec 2026: "in rec claim no will get after claim submittted").** Fresh sheet: an empty Claim # is no issue, never red, and does not stop Submitted. Later: Add Claim # on the submitted claim (its own person, or who can fix it), or typed in the Excel. The number goes on the same claim in AR; nothing is done again (no new note, follow-up, status or biller change). Another number than the real one AR has, or one another claim has (same insurance and DOS), is refused; typed in the Excel it says Needs fixing. Never a second claim. Same patient and DOS with another Type or DOB and no number: a claim of its own (ledgerFind apart, ledgerNewKey, ledgerNewNo). If the client's ledgers are hidden from the team (REC), a submitter's own submitted claims stay on their list until the Claim # is on them; other earlier work stays hidden. (ledgerCanNo, ledgerOnlyNo, ledgerNoTaken; check: suite237 6f, WFT_NO_LATER, shot-twosheets.cjs.)
  - **A location is the same in any spelling (owner, 31 Dec 2026, ST.CHARLES and St. Charles: "they both are same").** Capitals, dots, dashes and spaces do not matter (locKey, in worker.js and app.jsx): it cannot be added twice, an upload uses the one there is, lists have it once, the ledger shows the client card's spelling. (Check: suite237 6g.)
  - **Red box for the supervisor (owner, 30 Dec 2026: "highlighted ... in red in supervisor's account as soon as they open").** On top of the first page and the desk page of who can fix it (the desk's supervisor and backup, a team lead of the client, the admin): every Submission and Posting ledger of last month on (no past ledgers) with an issue, what is wrong, how many, the Excel rows; press a line to see the claims, or open the Excel. (ledger.issues; check: suite237 6d, shot-twosheets.cjs.)
  - **Every heading sorts (owner, 30 Dec 2026: "need filetrs in all these headers to sort a to z or vuce versA").** The ledger, AR claims, the inventory upload list, Rows to fix and From ledger: press a heading for A to Z (dates and amounts: smallest first), press again for Z to A. Waiting starts with the longest on top, and is how the ledger opens; Row is the sheet's own order. Empty cells are last both ways. The CSV follows the order. AR claims over 500 sort the page shown. (Check: shot-sortheads.cjs.)
  - **Morning bell line.** From 9:00 India time on a working day, once: the client's Submission or Payment posting person and backups get one line a ledger with how many claims have nobody and how many are late. Counts only; no line when both are 0.
  - **Counts by Category.** Under each person's productivity on the Submission stack and on the Posting dashboard: claims worked in the ledger, AR and Regular. It gives no points.
  (Check: suite212, suite213, shot-subassign.cjs.)
- **Remove a past ledger (owner, NAEC, 18 Dec 2026, 2.187.0 / page 2.202.0).** On the client card, the admin can Remove a past ledger (an import) that is in Test mode, with a note, so a wrong import can be imported again. It leaves the list, the sync and the console; nothing in AR changes; its rows and its OneDrive file stay; the same title can be used again. A month's ledger and a Live ledger cannot be removed. (Check: suite171.)

**Ledger page and AR (2.133.0).**
- **A completed posting closes the claim, for audit only** (owner, 29 Dec 2026, 2.260.0: "if posting is marking as completed posting then they should be open for just audit, can't go in allocation"). A "Posted - closed" row whose checks pass (balance left $0), or the posting supervisor's Close, closes the claim as posted (balance 0), off every list, with a note and a history line; the row says "Posted and closed". It is the same on the Payment posting page. This replaces the older rule (2.133.0) that a ledger row waited for the AR biller to close the claim. Rows posted before this and never closed by AR are not allocated any more and are listed on Upload inventory (N closed claims came back) to close. A row with a balance left, a denial, a credit or help needed still goes to AR.
- For a balance left or a credit, the AR biller checks every billed CPT was paid (a claim can be split over payments) on the claim page card: the CPT lines with the ledger rows that paid them and the paid total. **Close claim: all CPTs paid** closes it (posted, balance 0). **Not all paid: keep open** needs a reason from the list (A CPT is not paid, Claim split: the rest is still to come, Underpaid, A line is denied, Patient balance left, Other with a note) and a follow-up date today or later. Only the claim's biller or a team lead does either.
- Other rows sent to AR carry a tag too: Denial · pending biller review (worked in AR, not closed from the card), Posted · balance left · pending AR review, Credit / overpayment · pending AR review, With AR team lead · pending review. The tag shows on the biller's worklist, in AR inventory and on the claim page until the biller closes it, keeps it open or works the claim.
- Team leads: Needs attention › **From ledger** shows the counts by kind and the claims, red when waiting over 2 days.
- The ledger page has an **In AR inventory** column (where the claim is in AR now, with colours) and its filter.
- **Few filters, the Excel's titles (owner, 28 Dec 2026, page 2.289.0).** Owner: "so many filters... make it compact", "add the same title as we have in Excel sheet", and claims where the team needs AR assistance were hard to find. Always shown: Search, **Next step**, **Supervisor decision**, **Brahmastra result**, **Payer**. Each choice says how many rows it has (Next step: Need AR assistance (5)). Brahmastra result lists the Excel's own words (a date or an error text left out); Supervisor decision has Not decided yet (rows with an Action box) and the decisions saved. More filters: Posted by / Submitted by, Date worked, DOS, Location, Reason, Payment type, Payment status, denial / rejection code, month, AR / TL answer, In AR inventory, Assigned to (with Late to fix), Show rows deleted in Excel; for submission also Status, Submission type, Mode, Responsibility, Claim kind. A list with nothing to choose between is not shown. Gone, because something else does it: Patient (Search), Category, Has a problem and Balance left (cards, Next step), Assignment. The table's headings and the CSV's use the Excel's titles too; a decided row shows the decision and comment. Each filter is a chip with ×, Clear all, and the CSV has the filtered rows. (Checks: suite228 compares the titles with the Excel layout; shot-ledgerpage.cjs.)
- **Give rows to someone.** The supervisor (or a team lead) picks To check, Needs fixing or On hold rows and gives them to who worked each (the row's Emp ID) or all to one person, with a note (needed) and a fix-by time. The person gets a bell (claim number only, never the patient). They mark it Done with what they fixed; the supervisor and backups are told. After the next read of the sheet, a row that still has its problem **comes back** to the person (up to 3 times), with a bell. A row not done by its time tells the supervisor and backups once. "Assigned to me" shows a person's rows.

**Done work stays counted (owner, 22 Dec 2026, 2.208.0 / page 2.225.0).** When a client is started fresh, its claims and hand-offs go, but the
work a desk person finished stays counted: Done · 30 days, Completed, Assistance from AR, Download CSV, Team compare, the desk dashboard, Team status
and the coaching card read it from the saved production rows. Such a row says it is from an older inventory and cannot be opened. When it was sent
and due is not known, so it is left out of Within TAT and of a "Sent to the desk" date filter. (Check: suite196.)

**Download CSV (2.120.1).** The Payment posting, Submission and Rejections pages download the claims the list shows (the
same tab or card, client and sent dates, every page) in the saved layout of that desk's production file in OneDrive, with the same columns
in the same order: Payment posting's (client, UID, DOS, patient, invoice, insurance, location, CPT, billed, balance, the
check / EFT number and date, payment type, posted date, allowed, paid, adjustment and its reason, deductible, co-insurance,
co-pay, patient responsibility, write-off, balance after posting, allocation date, DOW, EMPID, posted by, status, comment),
Submission's Production Format Conso columns, or the Rejections file's. After them come **Desk status**,
**Sent by (AR)**, **Sent at (IST)**, **TAT (working hours)**, **TAT due (IST)** and **Within TAT** (Rejections already has
the status, the sender and Within TAT, so only the time sent and the TAT are added). A claim still open has its posting
columns empty; a finished one has exactly the row saved in OneDrive, with dates written mm/dd/yyyy. A list holding both
Submission's and Rejections' work has a button for each layout. Each person downloads only the hand-offs the list shows
them: their own desk's and, for a team lead, their own clients'.

**Each client's TAT.** The person setting up the client sets the Payment posting TAT and the Submission TAT in
working hours (Saturday and Sunday not counted; 24 to start). Rejections use the
Submission TAT. Only AR has a daily target; Payment posting, Submission and Rejections work to the TAT. The month's
**Submission TAT %** (SLA scorecard, Monday digest, the TAT report in OneDrive) counts every time a claim is sent to
Submission, a first submission or a resubmission, and the Rejections tasks.

**Desk choices.** Completed, In process (comment optional), Pending (with a comment), Need assistance from AR, Need
assistance from client, and Other (with a reason and a comment). In process, Pending and Other keep the claim open
on the desk; the TAT keeps running.

**No Submission follow-up (owner, 31 Dec 2026, server 2.305.0: "we'll be removing submission follow up workflow", "remove those claims from their
allocation").** There used to be a check 48 working hours after submitting. Now nobody gets one. AR's own 15-day follow-up stays. When AR
finds the claim rejected, the biller saves **Claim Rejected** and it goes to Rejections (else Submission). The follow-ups that were still open
left everyone's list by themselves (subcheckOff, every minute; the rows are kept in the table handoffs_off). A claim one of them had put on
"waiting on the client" is Submitted again. Those finished before stay in the claim's history and in the reports, as Submission follow-up.
A client with Submission in its scope still cannot be saved without an active Submission person. (Check: suite295, and "Once sent, no
follow-up is left" in the live workflow test.)

**Supervisor review in Needs attention.** Each escalation (and each claim a department sent back) has **Review**:
four notes (why it came, what was reviewed, the findings, the next action) go on the claim's timeline only (who escalated it and when, who reviewed it, where it went; the claim's notes and work stay as they were), and the claim
goes to the biller who sent it, another biller (first on their list, with a notice), or back to the department that
sent it (with the client's TAT). A claim still with a desk stays there: when Submission or Rejections finish it, it
goes on that biller's list, first (Payment posting closes it instead), and the desk's notices go to
that biller.

**Client assistance from the review (owner, 31 Dec 2026, 2.310.0 / page 2.357.0: "in Sent it to tab give option to send this to client
assistance").** A claim Payment posting, Submission or Rejections sent back also has **Client assistance** under Send it to. One line, why the
client is needed, is a must (the four notes are optional then: owner, "directly to client assistance in mentioning one liner note"). When the
submitter or poster picked Need client assistance in the ledger, Client assistance is picked and their words are in the line. The **claim page**
gives the supervisor the same choices (Your review: what happens next?). The claim goes to **Client requests to send**, leaves
Sent back to AR, and waits as "Waiting on client" on the desk that sent it back: that desk chases the client 3 working days after it is marked
sent and works the claim when the client answers. Its ledger row comes then, not before. A claim a biller flagged that no desk sent back does
not have it.
**Who sent it (REC, 31 Dec 2026, 2.310.0).** "The biller who sent it" is only an active AR biller. A claim a desk sent to AR itself (from its ledger)
has none: the box then shows **The person who sent it**, with their name and desk, picked by default, and the claim goes back on that person's list
(to the desk's Responsible when that person no longer works the desk). A biller who left the client is shown as such and cannot be picked. (Checks: suite296, shot-reviewclient.cjs, WFT_REVIEW_CLIENT.)

**Sent back to AR.** Need assistance from AR goes straight to the biller, first on their list with a notice, and also lands in the client's AR team leads' (and managers') **Needs attention →
Sent back by Posting / Submission**: when, who sent it, the department, the reason and comment, the biller, and how many
times the claim has come back. It counts on the Needs attention badge, turns red after 48 working hours, and leaves the
list once a biller saves an entry on the claim. A claim coming back to AR (sent back, a Needs attention answer that sends it back) whose biller is switched off or no longer works
the client goes to the pool instead, first in the next allocation, and the client's team lead(s) get a bell line with the
claim number saying why (one Submission completes stays Worked with its follow-up on nobody's list until allocation hands it out).

## Submission runs its Rejections too (owner, 18 Dec 2026, 2.186.0)
- The client's Submission person and backups act on its Rejections claims too (assign, Completed, Need assistance from AR, client,
  Can't close yet), as the Rejections person and backups do. Rejections is part of the Submission team: the Submission tab already
  listed those claims, but with no buttons a claim could not move (a team lead saw "Can't close yet" and nothing else). Routing
  is unchanged: a rejected claim still goes to the Rejections person first. (Check: suite170.)

## EV is one more "send to" (owner, 18 Dec 2026, 2.189.0)
- Payment posting, Submission and Rejections: More ▾ › **Need assistance from EV**, with the usual comment (the claim's notes have
  the details). The client's EV person (EV on the profile, else its backup) gets it in a list "Claims from AR / Submission" on the
  EV page, with a bell line. The desk's step stays open as **With EV** (the TAT keeps running) and can't be sent to EV twice.
- AR: Needs attention › Review › Back to the department › **EV** (when the client has an EV person and no desk has the claim).
  The claim waits With EV.
- EV: Open claim (read only: notes and history) and **Done ▾** with a note: back to who sent it (default), the AR biller (first
  on their list today; a desk that still had it closes its step as "EV: needs AR"), Submission or Posting (a new step for that
  desk, or its open step goes on). Another desk is refused while one still has the claim. Back on a desk it shows **EV answered**
  with EV's note. EV's note goes on the claim's timeline.
- Someone only on EV opens only claims sent to EV; the desk lists never show EV's steps. (Check: suite172.)

## No payment posting, one person for resubmissions (owner, 30 Dec 2026, 2.297.0)

A client can have its own way (docs/rules/03, "A client's own way"): Need to Post closes the claim after the account is closed in the PMS and
never reaches Posting, and every AR claim for Submission or Rejections goes to one person instead of being shared.

## No notes, no desk (owner, 15 Dec 2026, 2.149.0)

- Every hour, and always: an open **Submission** hand-off whose claim has no AR notes, and an open **Payment posting** hand-off whose claim has no AR notes or no EOB attached, goes back to AR by itself.
- AR notes: a SAAG entry with findings (8 characters or more), or a note by the person who sent it, saved up to the hand-off (two minutes after it: the same save). The EOB: a file on the claim.
- The reason on it says what is missing: "Sent without what the desk needs: AR notes missing" (or "EOB missing", or "AR notes and EOB missing"). It lands in Needs attention › Sent back by the desk, held for the team lead; a claim AR closed only to send it for posting opens again (it was never posted). The team lead, the AR person and backups get one bell line per client and desk, with the count only.
- The biller's own entry already asks for findings, and for a file on Need to Post: this catches the claims that reached a desk another way (older claims, desk to desk, a file).

## Desk downloads: AR SAAG and AR note (owner, 15 Dec 2026)

- The Payment posting, Submission and Rejections downloads end with **AR SAAG** (status > sub-status > action), **AR note**, **AR note date (IST)** and **AR note when sent**. The team's columns stay as they are, so their lookups keep working. "Old status" and "Old Comment" are only what the client's inventory file had; "Comment" is the desk's own.
- **The Excel and Brahmastra show the same note (owner, 31 Dec 2026: "In Brahmastra, note is different, and this note is different, which is making our work confusing").** AR SAAG and AR note are AR's latest entry, the one on the claim. Before, they were the entry that sent the claim to the desk, so a claim AR worked again after it was submitted still showed its old note. That older note is now in AR note when sent, filled only when AR has written a newer one since.

## Team · compare on the desks (owner, 15 Dec 2026)

- **Payment posting (owner, 23 Dec 2026, page 2.243.0):** no Team · compare on its tab. It is in the posting stack's Compare with: Last week, Last month, Pick month or Custom dates, each poster's stack and desk work (done, within TAT, past TAT now, back to AR) on one row. A poster's own week is on My performance. The desk columns count every client, also with a client picked.
- **Submission (owner, 23 Dec 2026, page 2.245.0):** no Team · compare on its tab either (Desk list and Ledger only). Its numbers go in the Submission stack report, built when the owner shares the format. The server still has them (people.compare, scope submission): done, within TAT, **past TAT now** (open with them, past the TAT, on hold left out), sent back to AR.

## Bulk choices and filters on the desk list (owner, 16 Dec 2026, 2.171.0 / page 2.184.0)
- Owner: "Give option to take bulk actions on all the claims. The same we have in drop down of each claim. ... add some filters
  to see the data properly. Payer, provider, patient, etc."
- Tick claims (or the box on top: every claim shown). The bar offers only the choices each claim already has (Completed /
  Completed · accepted, Client answered, Rejected, In process, Pending, Need assistance from AR, Need assistance from client,
  Other), and only when every ticked claim has that choice; plus Assign all to (the people every ticked claim can go to).
- One box, the same as on one claim (HandoffCloseModal with hs); each claim is saved on its own with handoffs.close (same server
  checks, a claim moved meanwhile is refused and listed). Proof files are attached to each claim.
- Completed / Rejected need claims of one department. Payment posting Completed stays claim by claim (each claim's own amounts).
- Filters (server side, deskFiltersSql, so the counts, pages and Download CSV follow them): Payer, Provider, Patient (contains),
  Claim # / account (contains), Assigned to (or nobody); More filters: Location, AR status (SAAG), AR action, Sent by, Balance
  from / to. The pick lists come with page 1 (deskFacets: values in the list before the filters, with counts). Test: suite160.
- **Emp ID from names (owner, 17 Dec 2026, 2.177.0 / page 2.192.0).** Everything is tracked by Emp ID, not by name. A past ledger that has the biller's name in Comment ("By: name", the REC history) is fixed by the admin with **Names to Emp IDs** on the ledger (client card > Ledgers; Test mode ledgers only). It first shows a preview, then Fill now: each name is matched to one person of that desk in Brahmastra's people list (Shastra, kept current), the Emp ID is written, "By: name" is taken out of Comment and other comment text stays. A name with no match, or shared by two people, is left as it is and listed. (Check: suite83.)

## Posting team performance and the AR gaps closed (owner, 17 Dec 2026, 2.179.0 / page 2.194.0)

Owner: "Fix all, in posting want a performance report exactly like AR users and TLs dashboard for poster TL and users".

- **Where these pages sit since page 2.248.0**: rules 02, *Same in every scope*. Stack Rank is in Reports, Live and Audit are tabs, for every
  scope in the same place.
- **One dashboard: Team status & Stack Rank (owner, 23 Dec 2026, page 2.243.0).** Team status and People - Stack Rank of posting are one page
  with one filter bar and one row a poster: rank, Stack and total, then the work for the dates picked, then the month's points and the typed cells
  (Team player, PKT, quality fallback). The stack is always the whole month the dates end in; picking a Month sets the dates. Team lead
  stack, Compare with, Lock, Download Excel, CSV, Posted by day and Suggestions stay on it. Check by hand: tools/browser/shot-postboard.cjs.
- **Team status for posting** (Dashboard of a posting team lead or manager; the admin: Reports > AR / Payment posting > Team status).
  One row a poster, under their team lead: $ target a day, $ posted (up to yesterday, or today when the dates are today),
  lines, attainment, desk work (completed, sent to AR, within TAT, open now, past due now), posting audit quality, Shastra
  floor time, breaks over, attendance, escalations, the team lead's comment, and suggestions to copy for 1:1s. CSV.
- **My performance**: a poster's own row and their $ posted by day (a tab of their own).
- **A poster's own target**: the team lead (or a manager above) sets $ a day for one poster, with a reason; 0 goes back to the
  client's target. Every change is kept. Team status and the posting stack use it.
- **Live** (posting team leads; its own tab on the bar since 23 Dec 2026, page 2.243.0, as AR has; it was Dashboard > Floor now): each poster working / idle / out / not started, their open desk claims and past due,
  claims nobody has been given yet. **Out today** with a reason. **Share out**: an absent poster's open desk claims go to the
  client's posters who are in today, the same number each, the oldest due first; each claim's history and each receiver
  gets a line.
- **Return to poster** (posting ledger, By column): the posting supervisor (or the poster's team lead) returns any line,
  any number of times. **Error**: errors picked from the 20 posting audit categories, each with a note; saved as a posting
  audit error line (Supervisor return), so the poster's quality goes down and the line needs rework (Fixed it, or a
  rebuttal). **No error**: a new update came; no score change. Both need a why and a to do, have a fix-by time, put the
  line on the poster's Assigned to me, send a bell, and add a line to the claim's timeline when the claim is in AR. The
  board shows every earlier return of the line.
- **Coaching card** (name on Live, or "Coaching card" on Team status): last 30 days, $ posted a day against the target,
  quality, returns, desk work, attendance, and 1:1 notes (1:1, praise, concern, goal). Never shown to the poster.
- **Note templates for posters**: Manage > Note templates has "For: AR billers / Posters / Submission". A posting or
  submission team lead writes and changes only their own desk's. Posters pick one with "Insert a template" under the
  desk comment box. AR billers see only AR templates in RCA / findings.
- **Day summary email**: a Payment posting table (each poster's $ posted today against their target, lines, achieved, this
  month's posting quality) and "Posting x%" in the subject, for a client with posting.
- **Monday digest**: posting quality under each client's quality, the week's $ posted in the text, and a line under Needs
  your attention when posting quality is under 98%.
- **Posting audit, check-wise**: **Suggested to audit** = the sampling share (AR's stages) plus checks with the same payer as a
  posting error found on one of the check's posters in the last 30 days (at most 3 a poster, the biggest first), each with
  why. **My audit set**: tick checks and add them; kept until taken out. The Excel download has Suggested, Why and In my set.
- **AR: Fix by on Return to biller**: today 6 PM (default), in 2 hours, tomorrow 6 PM, or no time. The biller sees it on the
  claim and on My day (red "late" once past), and in the notice.
- **Ledger line history (owner, 17 Dec 2026, server 2.179.0 / page 2.194.0)**: "History" under the row number on the ledger
  board, also for a line with no AR claim. Two tabs like AR's claim history. **Operations**: read from the ledger, supervisor
  decisions, given to fix (to whom, fix by, note), marked done, came back, returned to the poster, sent to AR and what AR did.
  **Audit**: posting audits of the line (errors with notes), fixed, accepted, rebuttal and its verdict. Who opens the ledger
  sees it; on posting also the line's poster and their team lead. Steps before 2.179.0 show from the row's last saved state.
- **Owner said no (17 Dec 2026)**: no supervisor review before AR hands a claim to a desk; no "work the next" order for
  posters (they work as they want); no extra money checks in AR (Claim Paid without EOB already checks the math).

## Submission routing: removed (owner, 22 Dec 2026, server 2.207.0 / page 2.224.0)

Owner: "I don't want it in workflow, delete this from our logic of Brahmastra." The Vision / Medical / Meridian routing of 17 Dec is gone, for every client. Every Submission claim goes to the client's Submission person (and backups), who may give it to someone on the team. Do not build it again unless the owner asks.

- **The client box is on top of the desk page (owner, 24 Dec 2026, page 2.257.0: "there are two clients for submission ... I can see only REC, it's confusing").** It moves the cards, Team numbers, the list and the Ledger board together (Posting and Submission). A client's Fax entry ledger box opens only when that client is picked, or is their only client; on All clients there is a small button per client that has one.
- **No Upload new submission claims button (owner, 24 Dec 2026, page 2.256.0: "for REC, Demo & VEC we did not set up any workflow to upload submission allocation ... it's going to be confusing").** Off for every client: a client gets an upload only when its own process is set up, as NAEC's *Upload inventory to the ledger*. The server's `desk.subUpload` stays, unused.
- How that upload worked (was a desk page button; the client's Submission person, backups, team lead, admin; `desk.subUpload`): the page reads the file (claim #, patient, DOS, carrier / insurance, plan, Type, balance, location), shows a preview (new, skipped), then sends. Claims not in Brahmastra are added (Source "Submission file", Type kept) and go to the Submission person. No AR biller on them: when Submission completes, the claim waits for its follow-up date and then goes to the pool. A claim already in Brahmastra, twice in the file, or with no claim # (nor patient and DOS) is skipped.
(Check: suite180.)

## Apply a review file (owner, 18 Dec 2026, server 2.190.0 / page 2.205.0)

Owner (REC TL review): the accounts the previous supervisor closed and took out of the AR inventory, and the 2025 accounts already paid and closed, are excluded; Roselle is no longer handled; an account now in the client's inventory is added at once ("do not need to wait for another inventory").
- Claims page, **Apply a review file** (admin or the client's team lead; `claims.reviewFile`). Pick the client and the answered sheet. The page finds the claim # (or patient + DOS) columns and the answers column (Additional Comment, Decision, Answer...). Each answer gets **Exclude**, **Add to AR** or **Skip** (a guess first: closed / removed / paid = Exclude, added / in inventory = Add).
- Preview first: how many will be excluded, added, nothing to do (not in Brahmastra, already in, already closed or excluded), skipped (no action, twice, no claim #). Then Apply.
- Exclude: the claim is excluded with the reason typed (default "Closed by the previous supervisor, not in the client's inventory"), as Exclude on the Claims list does; a claim with a desk now or closed by Posting stays as it is. A row not in Brahmastra stays out.
- Add to AR: a row not in Brahmastra is added as a fresh open claim (Source "Review file"), to the pool, given out by allocation. A claim already in is left as it is.
(Check: suite170.)

## Own columns in a ledger (owner, 29 Dec 2026, server 2.268.0 / page 2.313.0)

- The **Columns** button on the Ledger page. Rules: 07 "Each client's own report columns". An added column is never part of what makes
  a row new: filling it changes nothing in AR. The Fax entry ledger has no own columns.

## Fax entry ledger (owner, 21 Dec 2026, server 2.202.0 / page 2.218.0)
- For clients that get claims by fax (REC first). Admin makes it on the client card > Ledgers > Make Fax entry ledger. It sits in the client's Submission OneDrive folder.
- Data entry types each claim by hand. Entered By = their Emp ID. Insurance is typed (no dropdown). No Assigned to column; no payer routing. Claims go to the client's Submission person like other clients.
- Brahmastra syncs every 2 minutes. Test mode: only checks rows. Live: each good row goes to the Submission desk (same patient + DOS = linked to the claim already there). The same claim typed twice is one claim.
- Submitter works the claim on the desk (Submitted / Need Client Assistance / Need AR Assistance / Pending). Brahmastra writes status, date, comment and the submitter's Emp ID into the locked purple columns.
- No extra dashboard: the Submission desk shows the strip (Open ledger, Sync now, counts by Emp ID, rows to fix). Supervisor sees everyone; data entry sees their own.
- After the month ends the ledger is still read, every half hour for 3 months, while a row is not Submitted yet, so a claim worked in January gets its status in December's file.

## REC: one Submission ledger with two sheets (owner, 29 Dec 2026, server 2.259.0 / page 2.305.0)
- From January 2027 REC (client name or code REC) has one Submission ledger with two sheets: *Fresh Claim Submission* and *AR Submission*. It takes the place of the Fax entry ledger ("One ledger, two sheets"). An empty Fax entry ledger from January on is switched off when the new ledger is made; December's stays. No new Fax entry ledger can be made for REC. Every other client keeps the one-sheet ledger.
- Columns added: Entry Date, Fax Date, Entered By (Emp ID, typed), Type (Vision / Medical), File Name/Location, Page No., Auth#, Primary Ins ID#, DOB. One Submission Mode column. No Responsibility, Claim kind, Submission type or Category column (the sheet says it). Status: Submitted, Not submitted, Need AR assistance, Need client assistance. Submission Comments. Next step fills itself from Status (a locked formula; Brahmastra never writes it).
- Fresh sheet: data entry types the fax claim. A row with no Status is "New claim: to work", or "Needs fixing" when Entered By, Patient, DOS, Payer, Type or Location is missing. Other missing cells are only named in Problem. Submitted adds the claim to AR with its follow-up. The fax details go on the claim.
- AR sheet: claims AR sends come by themselves. AR Notes has who sent it and for what, then AR's last 3 notes with date and name. The claim's Type, DOB, file, page, Auth# and Ins ID# fill in when its file had them.
- A comment is enough for Not submitted, Need AR and Need client in the Excel; Reason may stay empty. A corrected fax detail is saved but nothing is sent to AR twice.
- **The submitter gets the claims by themselves (owner, 29 Dec 2026: "those claims should be reflected to the person who is assigned as a submitter").** A claim to work with nobody on it goes to the client card's Submission person (away for good: the backup) at the first read; Submitted by (Emp ID) is in the sheet at the next one. A claim AR sent that the desk gave to someone goes to them. A name typed in the sheet or given by the supervisor stays. Since 30 Dec 2026 (server 2.287.0, owner: "claims which are blank in ledger did not went to" the submitter) it is the card's **Responsible** for Submission, not the team lead (two or more share, fewer open first; nobody Responsible: the Submission person), and a row that needs fixing goes to them too once it has a patient name.
- **Pending and Completed (same day, every client's submitters).** On *Regular submissions* a submitter has Pending (their claims with no Status, or to fix), Completed (a Status and what it needs, the comment) and Everyone's rows. For REC a comment with no Status stays Pending and says "Pick the Status". AR's claims are on *AR claims* (Open, Completed), the same screen as NAEC's.
- Stack and audit: every worked row of both sheets counts for the Emp ID on its Date worked; left empty, it is the day Brahmastra first read the Status.
- Supervisors work fresh claims from the Ledger tab (Assign to, Update status), not the Desk list. The Submission desk box counts rows entered by Entered By and claims by status.
- A renamed sheet or header stops the sync and is named; no rows are lost. An older month is still read every half hour for 3 months while a row is not Submitted. (Check: suite237, shot-twosheets.cjs.)

## Submission inventory into the ledger (owner, 22 Dec 2026, NAEC, server 2.216.0 / page 2.242.0)
- Only for NAEC (owner, 23 Dec 2026, page 2.249.0): the button shows on the Submission desk only when the desk's client filter is NAEC (name or code), and the box is fixed to that client.
- The Submission team lead uploads the client's raw submission inventory as it comes (Submission desk > "Upload inventory to the ledger"). Only the admin, the client's Submission person, its backups and the Submission team lead.
- **The supervisor decides who gets which claims (owner, 29 Dec 2026, 2.250.0 / page 2.296.0; takes the place of the even split and "never picked on the upload" below).** The button is *Upload inventory and assign*, shown only to who may upload.
  - Each claim gets a unique ID (claim # and insurance; no claim #: patient and DOS) and is matched to the client's Submission ledgers and AR's claims. It shows one status: Fresh, Pending with AR, Pending with client, Unable to submit (rejected, to check, on hold, not submitted), In the ledger not worked yet, Submitted already, Closed. The one worked last says it; a claim closed in AR is Closed. The old notes, who and when are on the line. Same claim # in AR under another insurance: Fresh, and it says so.
  - Many statuses can be ticked at once (owner, 29 Dec 2026), on the cards or in the Status filter; "Pick all shown" ticks their claims, to give in one go.
  - The supervisor filters by status, payer, patient or claim #, groups by payer or patient, ticks many and gives them to a person (or shares them evenly between the client card's Submission people; one patient's claims stay together). Nothing is given by itself, only a name in the file's Assign To column is set to start with, on fresh claims. A changed filter clears the ticks.
  - Assign adds the given claims to this month's Submission ledger with the Emp ID; Comment has the old status and notes. A claim in a ledger nobody worked yet moves to the new person in its own row. A worked claim given again gets a new row, the old row stays. Fresh claims with nobody go into the ledger with no Emp ID unless that box is unticked; every other claim not given stays out. A claim whose status changed since the check is not assigned, and named.
  - The person gets one notification; ledger notifications open the Ledger. The ledger opens on *My claims to work* for a submitter or poster; History > *Earlier work* has the claim's other ledger rows and AR's notes. (Check: suite234, shot-subledger.cjs.)
- **The submitter works the claims in Brahmastra (owner, 29 Dec 2026, 2.252.0 / page 2.298.0: "how users will receive the details in Brahmastra? They need to add status, submitted, need AR or client assistance or supervisor assistance with comment").** On the Submission ledger, *Update status* on a row (or on many ticked rows, up to 100) shows the claim, its old status and notes, and asks a status and a comment (always needed).
  - Submitted (how, and the date, today to start with) = Next step "Submitted - AR follow up". Need AR and Need client assistance (a reason too) = the same Next steps. Not submitted (owner, 29 Dec 2026: "need status of not submitted as well"; a reason too) is a new Next step: on hold, it stays with the submitter, who can change it later, on its own card *Marked not submitted*; in the next inventory it is Unable to submit. Need supervisor assistance is a new Next step: status check, "Waiting for the supervisor", its own card; the client card's Submission person and backup get a notification (else the submitter's team lead). The supervisor decides it as any kept-open row.
  - Who: the person whose Emp ID is on the row; any row for who assigns ledger claims. Only until Brahmastra has acted on it (to work, needs fixing, to check, on hold). Not for past or read-only ledgers. Everyone else on the desk still only reads.
  - It goes into the sheet's own columns (Next step, Reason, Comment, Status, Mode, Submission date and type, Date worked), then the ledger's checks run as for a row typed in Excel. A file that is busy: kept, written at the next read. The Next step changed in the sheet meanwhile: the sheet stays, History says so. The Comment before is kept in History. (Check: suite236, shot-subledger.cjs.)
- **Clear for users, claims given again, DOW (owner, 29 Dec 2026, 2.253.0 / page 2.299.0).** "Desk & ledger is good but for users it should be clear like AR claims & Regular submissions": a submitter (not a supervisor) sees the tabs *AR claims* (open claims AR sent) and *Regular submissions* (their inventory claims to work), each with its count. Supervisors and the Posting desk keep *Desk* and *Ledger*.
  - Regular submissions leaves out AR claims, except the person's own AR row that needs fixing in the sheet (it shows nowhere else).
  - "It's possible that they will receive previously worked claims again": such a claim says *Worked before* with its last status, DOW, who and note, on both tabs and in Update status. The latest of: the client's other Submission rows, the Master Conso, the "Before:" in Comment. The same insurance only. Card *Worked before, to work again*.
  - Submission ledger: two different claim numbers are two claims, also for one patient on one DOS. Patient and DOS (or account # and DOS) only find an AR claim that has no real number of its own.
  - Upload inventory and assign: a DOW column (the day the claim was last worked), a DOW filter (today, weeks, month, custom dates, not worked yet) and Group by DOW, so the supervisor can assign by it.
- **A claim is never in the Excel twice because a save was cut off** (found by the live workflow test, 30 Dec 2026, 2.299.0). Uploading a submission
  inventory, and AR's claims going to a ledger, first look for the same row: written by Brahmastra, not touched by anyone. It is not written again;
  when another person was picked the second time, that row gets the new Emp ID. A row somebody worked is left alone, and a new one is added.
  (Check: suite284.)
- **The Master Conso (owner, 29 Dec 2026, 2.251.0 / page 2.297.0: "from master console, which I'll be uploading, it automatically adds category like claim type, medical, vision by mapping at the time of allocation").** Uploaded in the same box (*Upload the Master Conso*; picked with the inventory's button it is recognised too). Columns by name: UID, Claim No, Insurance, Type, Inventory Status, Comment, Worked by, DOW. No patient names leave the page. A console of all clients: only this client's rows.
  - Match: the unique ID (ClaimNo-INSURANCE-LOCATION), else claim # and insurance. A unique ID listed many times: the latest worked row; up to 5 older ones are kept for *Earlier work*. A newer upload adds newer work; an older one never takes newer work out.
  - Inventory Status: Submitted = Submitted already; Client = Pending with client; AR Assistance = Pending with AR; EV / Posting Assistance = With EV or Posting; Pending, Not Submitted, Partially Submitted = Unable to submit; Untouched, Created = Fresh. It counts with the ledgers and AR: the one worked last wins, the same day the ledger or AR. A row not worked yet in a ledger, and a claim closed in AR, stay as they are.
  - Medical or Vision, in this order: General Vision Services and Vision Screening are always Vision (owner, 15 Dec 2026); the Master Conso's own claim; the file's Type; the payer's usual type in the Master Conso (9 of 10, at least 3 claims); else "Type not known". The box filters and groups by it.
  - The Submission ledger gets a *Claim type* column after its last one, filled by Brahmastra, once a row has a known type. One typed in the sheet stays. The Ledger page has it under Payer, as a filter and in the CSV. (Check: suite235.)
- **The Master Conso in two past ledgers (owner, 29 Dec 2026, 2.255.0 / page 2.301.0: "add this conso, divide it Jan to Nov & then Dec", "map every new allocation for the entire year").** Uploading the Master Conso also writes its rows into *Conso Jan-Nov YYYY* and *Conso Dec YYYY* (Submission ledgers in OneDrive), by DOW. They are past ledgers in Test mode: nothing in AR, the counts or the stacks comes from them, and the month's own ledger is not touched.
  - Next step: Submitted = Submitted - AR follow up; Client = Need client assistance; AR Assistance = Need AR assistance; anything else = Submission to check. Comment holds the conso's own status, comment and Worked by. A row with no claim #, patient name or DOW is left out and counted.
  - The same file again adds nothing; a newer one adds only its new rows. The patient name goes to the ledger, as with an inventory upload; the matching data (subled_master) still has none.
  - A new inventory is matched with every Submission ledger of the client (each month and the past ones), the Master Conso and AR. The latest work says it; on the same day the Master Conso wins over a past ledger. An Untouched row says nothing about a claim.
  - A row cleared from the month's ledger no longer makes the claim "Unable to submit": its earlier work shows, or Fresh, and it can be given again. (Check: suite238.)
- **Full insurance names in the Submission ledger (owner, 29 Dec 2026, 2.270.0: "full name of insurance which available in the allocations file same name is needed", "we won't delete or remove any name").** The full name is the allocations file's Carrier (the Master Conso's Insurance). The Plan stays in Comment.
  - Every upload keeps the file's Carrier and Plan names (table subled_names). AR's claims have names cut at 18 letters: when AR sends a claim to the ledger, Payer is written with the file's full name. The Payer drop down has the full names too.
  - Never a guess: the claim's own row in the Master Conso, else the only name of the file that starts with the cut one, else a Plan name in full. When two could be meant, the name stays as it is.
  - A row already in a sheet with a short name: the Ledger page shows the full one, the sheet's cell is not changed. AR's claims keep their own names (payer limits use them). (Check: suite242.)
- (Until 29 Dec 2026) Who gets the claims is never picked on the upload (owner, 24 Dec 2026, 2.226.0 / page 2.259.0: "we are already selecting it in client card"): it is who works Submission on the client card (Responsible), or its Submission person and backups when nobody works it there. The box only shows their names. Someone with no Emp ID in Shastra is left out and said. The new claims are split evenly by Emp ID; a payer's claims stay with one person where the counts allow. An Assign To column (Emp ID or name) in the file wins; a name not on the team is split evenly and said.
- **Same claim = same claim number and same insurance** (owner, 24 Dec 2026, 2.228.0 / page 2.261.0: "one patient has more than two insurances"). A claim in a ledger under another insurance comes in again, and the page and the Comment say which insurance is there. Different spellings of one insurance (BCBS, Blue Cross Blue Sh) count as the same. In the file too: one claim listed under two insurances is two rows.
- Past ledger (an import, a separate file): submitted there to the same insurance stays out; never submitted there comes in. The page names the past ledger, its insurance and links it. A month's ledger wins over a past one.
- No doubles: a claim already in a month's Submission ledger with the same insurance, or uploaded before, is left out. The check shows its status in the ledger (owner, 24 Dec 2026): the sheet's Next step, else its Status, which ledger, who and when, and a count by status. A claim twice in the file is added once.
- The rows go into this month's Submission ledger in OneDrive (made on the first upload). Filled: Claim #, Account # (Order No), Patient name, DOS, Location, Payer (Carrier), Billed, Submission type Fresh claim, Submitted by (Emp ID), Comment "Inventory MM/DD/YYYY · Type · Plan: X: to work". The team fills the rest as for any ledger row.
- Until the team sets the Next step, the row shows "New inventory: to work" (not Needs fixing).
- (Until 29 Dec 2026; the page now shows the patient names of the picked file, to pick by patient; the server sends none.) No patient names on the page: only claim #, payer, who it goes to, then "Claims added to this sheet. Please start working." with the ledger's link and place.
- The old "Upload new submission claims" button (claims on the desk) is gone since 24 Dec 2026 (above).

## Submission audit (owner, 23 Dec 2026: "QA format", her Submission QA tracker; server 2.220.0 / page 2.251.0)
- **A submitter's My quality is like AR's and Posting's (owner, 29 Dec 2026: "even Audit tab is not like posting & ar rework & rebuttal"; server 2.254.0 / page 2.300.0).** Score of the month and of the last 7 days, Critical / Major / Minor,
  top error, Rework to do, My rebuttals waiting; one list with Rework to do, Rebuttals, All audited; *Fixed it* and *Rebut* on each error. "To fix" is called *Rework to do* everywhere, as in Posting.
- Audit › Submission: Claims, Dashboard, Rebuttals, Rework, Error list. Who audits: the Submission team lead of the client, its Submission supervisor on the client card, the admin. Nobody audits their own work.
- One audit is one row of a Submission ledger (Emp ID and Date worked filled), on 11 points: Facility / Location Details, Insurance, Correct patient / DOS (these three are **critical**), Provider, CPT / Procedure Codes, ICD / Diagnosis Codes, Modifier Validation, Charges & Unit Validation, Demographics, Notes, PDF in Teams.
- Score: a critical one wrong = 0%; else the right ones out of 11. What is wrong is a must on each wrong point. Error type: Critical by itself, else the auditor picks Major or Minor. SOP reference, RCA and remarks are optional.
- Many claims can be ticked and marked No error at once; an error is saved one claim at a time.
- The person sees it on My quality: Fixed it (with a note), or Rebut within 48 working hours. Agree takes the error off (100%), Disagree keeps it. An answered audit is closed.
- The Excel has her tracker's sheets: Master_Scorecard, Daily_Lean_Audit, Daily_Summary_Tracker, User_Monthly_Summary (Average Score % = clean / total, as on her sheet), Rebuttal_Tracker. PIP Required: the next point.
- PIP Required (owner, 24 Dec 2026: "Yes only after the steps"; the rule is Store Room PL-08 and WF-09; server 2.222.0 / page 2.253.0), on the dashboard and in the Excel. **Yes**: the team lead put the person on PIP, which needs a tick that feedback, 3 days of monitoring, a one-on-one and 5 days of Observation are done. **No (Observation)**: on Observation. **Review**: under 95% in each of the last 2 full weeks (a past month: the 2 weeks before its end). Else **No**. Joined under 6 months: Observation, never PIP. The mark is the person's stage now, the same one as in the AR audit.

## NAEC: a submitter's earlier work is a count, and two more Excel columns (owner, 29 Dec 2026, server 2.266.0 / page 2.311.0)
- Owner: "submission of NAEC user don't show them their previous work in details just the count. Date wise". On NAEC a submitter sees their claims to work and what they did today (*Pending*, *Done today*). Earlier days are on *My work* as one line a date: submitted, not submitted, need AR, need client, need supervisor, claims worked, production (submitted 1, any other half, as the target counts). No claim, patient or comment.
- The server does not send the rest (cutIds): ledger rows, finished desk claims (Completed, Assistance from AR, their CSV), My work's list, past ledgers. The month's Excel link is off for them since 2.278.0 (owner, 30 Dec 2026: the client card's No, see the end of this file). "Worked before" on a claim given again stays.
- Not for the client card's Submission person and backups, team leads and the admin: they see all as before. Other clients: no change.
- Owner, from an email about the ledger: NAEC's Submission ledger has two more columns after the last one, kept by Brahmastra: **Unique ID** (claim number, insurance, client: the inventory's own, else the Master Conso's, else made the same way) and **Allocation date** (the day the claim was given to the person in Submitted by; given to someone else, the new day). One typed in the Excel stays; an emptied cell is filled again. Rows from before get the day assigned in Brahmastra, else the inventory's day, else the day first read. Not on past ledgers.
- Both ways (owner: "if someone is entering data in the excel it should get updated in Brahmastra"): the Excel is read about every 2 minutes (Sync now reads it at once). Status, reason, comment, Emp ID, dates and new rows typed there come in.
- **Plan** is one more column after Allocation date (owner, 30 Dec 2026, 2.277.0: Carrier and Plan both). On the page a plan's name in Payer shows as its Carrier with the Plan under it; the cell in the Excel is not changed.
- No separate daily Excel for each biller: their own screen does that job from one ledger. (Check: suite246, shot-subdays.cjs, shot-subledger.cjs.)

## The Submission tab is the same for everyone (owner, 30 Dec 2026, server 2.274.0 / page 2.320.0)
- Owner: "it should be same for everyone so that no one could get confused". Supervisors have the submitters' two tabs, **AR claims** and **Regular submissions** (were Desk and Ledger). A supervisor's numbers are the team's, a submitter's their own.
- A supervisor's Regular submissions opens on **Regular claims** (AR's rows that need fixing or a decision stay in it); **Whole ledger, with AR's claims** has every row.
- **The same titles on every desk page (owner, 30 Dec 2026, page 2.337.0).** Payment posting: **AR claims** and **Regular postings**. The combined page of AR leads and the admin: **AR claims** and **Regular claims**. No Desk | Ledger any more. Only the titles changed: these two pages' second tab still has the whole ledger, and shows no number.
- **Who works the client's Submission (Responsible on its card) sees its open claims given to nobody yet**, with the ones given to them: on the list, the cards, the CSV and the tab's number (deskFreeSet). Before, only the desk's lead and backups saw them (NAEC: supervisor 70, the only Responsible person 13).
  Working one makes it theirs; a refused save gives it back; two people at once: the first one gets it. A claim given to another person stays with that person. More than one Responsible: each of them sees the claims given to nobody. Submission and Rejections; not Payment posting.
- **Cards (owner: "total claim, then past TAT in that, then ... close claims and open claims ... cards little smaller")**, all desks: Total = Open + Closed; Past TAT is part of Open; Open = with the desk or waiting on the client, and says how many are not given to anyone yet; Closed = completed, rejected or sent back in the last 30 days, with the share within TAT.
  On hold and Waiting on client are part of Open and show only when there is one. Each card lists exactly what it counts (views openall, closed, all). (Check: suite254, shot-subcards.cjs.)
- **AR's claims go to the Responsible person by themselves (owner, 30 Dec 2026: "Send the submission and posting claims of AR to responsible person. If has two person assign them equal divide them").** Every minute (deskShareRun), Payment posting, Submission and Rejections, the claims already waiting too, 100 a minute.
  Two or more Responsible: the same number each a day, counted by client and desk (who was given the fewest today is next). Only who is in today shares; when nobody is in, all of them. Nobody Responsible: it waits for the team lead. A claim someone has is never moved; the team lead can still give it to another person. Its ledger row takes the person's Emp ID.
  Not the new claims from an inventory: the upload and the ledger pick their person. (Check: suite255.)
- **Taken off a client: the open claims move (owner, 30 Dec 2026: "when some is removed then all the claims in his account will be moved to the currecnt accountable person's account"; "this is for all the scopes").** AR, Payment posting, Submission (with its Rejections), Rejections and EV. When the person or a backup is taken off a desk on the client card, their open claims of that client and desk go to the person the card names now, at once (roleLeft, table role_left; one that fails is tried again every minute).
  Waiting on the client stays waiting. Closed work and other clients stay theirs. Ledger rows with their Emp ID that nobody worked yet get the new Emp ID. The new person and the one taken off each get one bell line with the count; each claim's history has a line.
  Someone Responsible taken off: the others who work the desk get equal shares, else the accountable person. Still on the card for that desk in another place: they keep their claims. An AR biller taken off the billers: back to the pool, as before.
  The client is also off that desk team lead's Submission / Posting page and numbers, even when it is still in their Shastra projects or shared with them (deskLeftSet); put back on the card, it shows again. AR's team leads and the admin watch the desks as before. People taken off in the two weeks before this version: done once by itself (roleLeftBefore). (Check: suite259.)

## Show the ledger and production files to the team, by scope (owner, 30 Dec 2026, server 2.278.0 / page 2.324.0)
- Owner: "supervisor's requirement is that user should not be able to see previous conso of their work ... yes no that too in the must option", then "this should scope wise". The client card has Yes or No for AR, Payment posting, Submission and Rejections. EV is not asked: verifiers work in the sheet.
- **No**: the team sees its claims to work and today's work; earlier days are a count by date on *My work*; no past ledgers, no Files, no links to the client's folders. **Yes**: all their work, and the desk's own production files. The server does the hiding, not only the page.
- **Every link to the ledger's Excel goes too, in every scope (owner, 30 Dec 2026, server 2.289.0: "selected hide still showing??", "fix this for all the scope")**: this month's, the next month's line, REC's two-sheet ledger, the Fax entry ledger (it follows Submission), Payment posting's. The server sends no link; the button stays, greyed out, and says why (owner: "get greyed it out instead of removing it & mention don't have access due to"). Before, the link stayed where the team types in the Excel. Someone who types in the Excel itself needs Yes. (Check: suite257.)
- Team leads, the client card's leads and backups and the admin always see everything.
- Not answered: as it was before, and NAEC is No for Submission and Rejections. Rejections not answered follow Submission.
- Brahmastra does not change the file's sharing in OneDrive: a link someone saved before still opens.

## Saving a status: fast, and it says what is missing (owner, 30 Dec 2026, server 2.289.0 / page 2.337.0)
- Owner: "after updateing submitted & adding notes it's taking too much time to save the data". ledger.work keeps the status, answers at once, and then reads and writes the Excel and tells AR (it took 8 to 12 seconds). If the Excel is busy it goes in with the next minute's run. A row that still needs fixing: the person gets a notice, and the list reads itself again after 15 seconds.
- Owner: "unable to save? why added note alredy". While Save is off, a red line next to it says what is missing (SaveNeeds), and the empty Reason box says it too: the ledger's Update status, every box of the Submission, Payment posting and Rejections desks, and Return to poster.

## A status is for its own claim only (owner, 30 Dec 2026, server 2.289.0)
- Owner: "i added ar assistance on one claim it applied all these". A row with no Claim # is tied to AR by patient and DOS, and the name match left numbers out: Test3 to Test10 on one DOS were one claim, so all showed its AR status. Nothing was written on the other rows. Now names with different numbers are different people (ledgerNameOff), a wrong tie made before goes at the next sync, and on a two-sheet ledger a claim already sent for another row with another DOB or Type is not this row's: it asks for the Claim #. (Check: suite237, 6c.)

## Typing kept safe in a power cut (owner, 30 Dec 2026, page 2.324.0)
- What a person types on one claim (Update status on the ledger; Completed, Pending, Need assistance and the others on the desk) is kept in that browser as they type, under their own id, locked (06, Second check). The claim shows *Not finished*; the same box opens with the typing and *Restored what you were typing*.
- It goes with Save, Cancel, Start again and Sign out (not the idle sign-out), and by itself after 3 days. It is never sent anywhere. Files and the "I checked it" ticks are not kept, and many claims at once are not.

## The allocation logic card of the desks (owner, 30 Dec 2026, page 2.326.0)
- Owner: "like AR allocation logic create a logic card for submission & posting. for AR desk & regular allcoation". *See allocation logic*, next to the client box on Submission and Payment posting, for everyone on the desk. One card for AR's claims (given out by themselves), one for the regular ones (the team lead gives them): who gets it, which one to work first, what happens then. Someone with both desks picks the desk on top.
- It only explains the rules (deskLogic in app.jsx). When a rule of the sharing changes, change its line there too. (Check: suite260, shot-desklogic.cjs.)
