## Settings and themes

Everyone opens **Settings** from their name (top right): the theme (Light, Navy or Gold, the same as Purview
Shastra, or Match my computer), the text size, their password, signing out on every other device, their roster
profile (Emp ID, designation, department, who they report to, projects, shift, daily target) and the connected apps.
The theme is saved to the account (`users.prefs_json`), so it follows the person to any computer.
**Theme wipe (owner, 27 Dec 2026, page 2.282.0):** the new theme takes over the whole screen slowly, in
about 3 seconds, from the clicked card, like smoke or ink spreading in water, with a soft edge (the owner picked "the smoke one" over a paint spill, brush strokes and a clean circle) (`themeWipe`; the
owner did not want a line of light or a sharp edge). It plays only on the person's own
click, not at sign in and not when the computer switches by itself. A computer set to less motion, or an old browser, changes at once.
**Sarthi size (owner, 17 Dec 2026, server 2.178.0 / page 2.193.0):** under Appearance, a slider and a number box set how
big the Sarthi bot is, 80 to 150 pixels (140 to start). It is saved to the account with the theme (`prefs.bot`), and the
bot changes size at once. The "Ask Sarthi" box stays the same size.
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
  write-off) add up by themselves. The amounts must add up: **Allowed = Paid + Patient responsibility** (deductible +
  co-insurance + co-pay), to the cent. The adjustment is not part of it (owner, 11 Dec 2026, 2.133.4; before it was
  wrongly added in). With no amount entered (a posting correction with no payment) there is nothing to check. Paid is also the
  amount posted the reports add up.
- **Amounts that do not add up go to the posting supervisor (owner, 16 Dec 2026, 2.168.0 / page 2.181.0): "send it to supervisor
  review, if any calculation related issue sent to supervisor".** They are not blocked and not posted. The poster writes why (a
  comment is needed) and presses **Send to supervisor review**: the hand-off stays open, assigned to the client's posting
  supervisor (the desk's person, else backup), with what the poster typed (`handoffs.sup_review`), a bell, a note and a line in the
  claim's history. The desk list shows "Supervisor review: amounts". The supervisor (desk person, backup, a posting supervisor of
  the client, or admin) sees the poster's amounts and comment, ticks **I checked the amounts**, writes a comment and marks it
  completed (the balance-left rule still applies), or sends it for assistance. The posting keeps who approved the amounts
  (`proof.sup_ok`, `proof.calc_issue`). The same goes for the Posting ledger: a Posted - closed row whose only problems are the sums
  (paid over allowed, patient resp not the parts, a balance left) goes to **Supervisor review**, not Needs fixing; "As the poster
  said" posts it with the supervisor's comment. Checks: suite34, suite83, qa_desk_1.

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

## Each client's own report columns (owner, 29 Dec 2026, server 2.268.0 / page 2.313.0)

Owner: "for every scope of work ... a particular lead wants to add some additional column or wants to remove a column ... something
like workflow", at client creation and later, for all scopes and all clients; "the moment that change is being done, then accordingly
the file should be updated".

- **Report columns** is one step a report file: AR Production file; Payment posting ledger and Production file; Submission ledger and
  Production file; Rejections; the EV appointment sheet (or the month's EV sheet). Each step: the columns to tick off or on, own new
  columns (Text, Number, Amount, Date, List, Yes / No), and the Excel's header as it will be, with its real letters.
- **Where:** Add client › 1. Report columns (a must since page 2.313.0: every file needs a yes; saved with Create client); a client that is there: the client card's **Report columns** line, just above Workflow, and Edit profile step 6 (owner, 30 Dec 2026, page 2.334.0: "this is not availble for exsting clients"; it was hidden in Files and ⋯);
  the Ledger page's **Columns** button.
- **Who:** the client's AR team lead (and backups) and admins every file; the lead of Payment posting, Submission (Rejections too) and EV
  their own files. The rest look only. Each change is in the change history and rings the other leads' bell.
- **Removed is hidden, never deleted:** ticked on again, the column is back with its data. **No locks** (owner,
  30 Dec 2026, server 2.286.0 / page 2.335.0: "No locks has to be there because if anyone doesn't want certain columns they should be able to
  remove it"): any column can go, only one must stay. The page says what Brahmastra uses it for. A ledger row is never "Needs fixing" for what
  sits in a hidden column (`colsQuiet`); without Next step (REC: Status) a claim stays open; without Paid no claim closes by itself.
- **A ledger waits for its columns** (owner, same day: "Incorporate edit changes to the sheet, without it sheet should not be created, which is
  any sort of a ledger"): a client's first Posting or Submission ledger is made only after its columns are gone through, kept or changed
  (`colsWait`), with the changes in it. Add client sends them with Create client. The client card says "not made yet"; the button there is
  *Keep it as it is, make the ledger* or *Save and make the ledger*. A client that has had the ledger goes on every month as before.
- **Dropdown choices** (owner, same day: "for whatever columns there are dropdowns ensure that that's also being shown in the same section"):
  under the columns, every drop down of the file (`colsLists`): tick a choice off, add new ones, back to standard. They go in the Excel's
  hidden Lists tab (`lists_json`), and Brahmastra's own Mode and Reason boxes offer the same. An added Next step (REC: Status) keeps the claim
  open, to check. Not changed here: Location, Payer, Emp ID (filled by themselves) and AR's Status, Sub Status, Action (SAAG, the same for
  every client). A day's EV sheet made before 30 Dec 2026, and REC's January 2027 ledger for Type, Mode and Status, keep their old choices
  in the Excel. (Check: suite270, shot-cols.cjs ONLY=choices.)
- **In the Excel soon, and a real drop down** (owner, 30 Dec 2026, on a real client: "it didn't get updated in the excel file"; server 2.300.0):
  the run right after a save has 30 seconds (Cloudflare); cut off, it left the ledger locked for 5 minutes. Now the lock ends with it, the
  every-minute job goes on with it before it reads the ledgers, all writes of a file go in one Graph session (`graphSession`), two files at a
  time, the choices first, then one column at a time: a refused one never stops the rest, and the page says why. An added List or Yes / No column gets its drop down in the file itself (`colsDropsToFile`): choices on the Lists tab from column O, the
  rule in the .xlsx, only when nobody changed the file for a minute and only over the version that was read. A header's filter arrow never
  shows the choices: they are in the cells. (Checks: suite278; live: the workflow test's last step, `WFT_COLS`.)
  **Never change a whole column ("B:B") with a range call**, only through one of its cells, or its `/format`: OneDrive answers with the million cells and the run dies
  without an error (31 Dec 2026: the first column was hidden, the sheet stayed unprotected, nothing after it was done, at every try). The live test may take 100 minutes.
- **New columns go after the last one.** The people who work the claim get a box for each: AR's work form, the desks' close box, the
  ledger's Update status box. Never a must. Typed in the ledger's Excel, they show on the Ledger page. A List is a dropdown in
  Brahmastra only, not in Excel.
- **When:** this month's file changes right after the save, and every new file has them from the start. Older months stay. A file that
  is busy (open and locked) is tried again by itself.
- **EV clients whose team keeps its own sheets** change their own blank sheet; Brahmastra copies it.
- **Carrier and Plan are two columns** (owner, 30 Dec 2026, server 2.277.0 / page 2.323.0: "better to have carrier name & plan name both
  separately ... this is why we are asking supervisors to select row names of all the scopes of report while creating client card"). Every
  download has Carrier and Plan side by side where it had one Payer or Insurance. With one client picked, a desk's Download CSV follows
  that client's report columns: taken off is out, own columns come last. In the OneDrive production files Payer / Insurance keeps its
  title (the team's lookups read it) and Plan is a standard column after the last one; a lead can take it off, and a client's own older
  Plan column stays theirs. Rows written before this have no Plan. The Third Eye and Drishti feeds, the check-wise posting CSV, the
  client report and the Submission QA tracker keep one name. (Check: suite256.)
- Code: COLS_FILES, colsLayout, colsApply, colsCron in worker.js; ops columns.get / save / added; tables client_columns and
  client_column_files; page ReportColumns, OwnCols. Tests: suite249, shot-cols.cjs.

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
  comes from the QA trackers : a typed one stands in only when the person has no audit in the month), the SLA scorecard (Drishti's AR Quality
  KPI, below), the evening AR email (each of the person's clients' quality this month and yesterday's audits) and the
  Monday digest (a Quality column and line per client). Green at 98% and above, amber from 95%, red under 95%.
- **Drishti.** A month Drishti has no AR Quality for gets the QA tracker's quality in Brahmastra's copy of the scorecard
  (Portfolio, SLA scorecard, digest), marked "QA tracker in Brahmastra". A Quality Drishti has (a file or typed) is kept.
  Drishti's own app does not change: it still scores its Quality from its own audit report or typing.

## The Audit tab (owner, 14 Dec 2026, 2.139.0)

AR quality inside Brahmastra, with Sasha's Third Eye's rules. **One menu tab, Audit**, with sub tabs; each person sees only
what they need.

- **Who audits:** the client's **QA people** (Edit profile › Quality & Audit, the AR auditor; each other scope has its own auditor there, docs/rules/03; a team lead or above
  sets them; they get the client), and the client's team leads and SMEs. They see every claim the client's billers worked.
  Nobody audits their own work. The admin sees every client.
- **Everyone on the client's RACI but R audits it (owner, 17 Dec 2026, 2.180.0):** Accountable (each desk's team lead and
  backups on the profile, and who is saved as A on the RACI tab), Consulted and Informed, even a person outside the client's
  project. A **desk person** (Posting / Submission) audits AR only as the client's QA person or when saved as A, C or I on
  the RACI tab (their menu: **AR audit** under Work). **A Payment posting team lead audits their own team** in the Posting audit
  (below), not AR: on every client in their scope, named on the profile or not; **Audit** on their bar opens the Posting audit
  (owner, 18 Dec 2026, 2.193.0). Responsible only (the billers, the desk people)
  audits only as a QA person. Any person picked as a QA person, a biller too, audits the client (owner, 17 Dec 2026). Auditing
  reads the claims; it never lets them work them.
- **Sub tabs:** Claims (below), Dashboard, Rebuttals, Rework, Error list. A biller gets **My quality** only (an auditor who also
  bills gets it too). **No Reports sub tab** (owner, 16 Dec 2026): the Dashboard and its download do that job (Reports › Sasha's
  Third Eye still shows the reports).
- **Dashboard (owner, 16 Dec 2026, server 2.169.0 / page 2.182.0):** the counts on top, then **one block a biller** (stage,
  claims, audited day / month, sampling vs target, QA score this month, F / M / NF, top error, Stage button); **▸ opens that
  biller's claims under them** (★ sampling pick, status, score, each error with its note), then the next biller. Expand all /
  Collapse all. Filters: biller, claims (sampling picks not audited, not audited, audited, no error, with errors, rework to do /
  done, rebuttal waiting), error, search (claim #, payer, SAAG). Sort billers: lowest score, most errors, under target, most
  worked, A to Z. **Download just what is needed:** tick claims or a biller (all their claims shown), or filter by an error; pick
  the columns (claim, SAAG and note, status and score, errors, notes, rework and rebuttal); Excel with Claims and Errors sheets.
- **Sampling (Third Eye's SAMPLING_RULES):** PIP / QIP 100%, OJT fresher 80-100%, OJT experienced 60-80%, Production fresher
  40-50%, Observation 30-40%, Outlier 20-30%, Production experienced 5-10%. Fresher: joined under 6 months (DOJ from Shastra).
  PIP, OJT and Observation are set by the team lead (with a reason); Outlier by itself after 2 weeks in a row under 95%.
  Each morning the past days' entries are picked: each biller's lower end of the target, the same picks every time.
  Sampling % = audits ÷ claims worked, by the day the work was done. Any claim can be audited, picked or not.
- **Audit › Claims (owner, 16 Dec 2026, server 2.169.0 / page 2.182.0):** the first sub tab. **Every** claim the billers worked
  (default the last 7 days and today; client, DOW and biller filters), not only the sampled ones. Brahmastra **suggests** a sample
  and says **why** on each claim: *Target* (the biller's stage share above; today's worked out live) and *Past error* (the same SAAG
  or payer as an error an auditor found on that biller's work in the last 30 days, up to 3 a biller a day, highest balance first;
  the rest show it as a hint). A "Why this sample" table per biller (stage, worked, by target, by past errors, errors in 30 days).
  Plans: All claims, Suggested sample, Stage target only. Counts: audited, rework to do, rework done, rebuttal waiting.
- **Audit: Download CSV on every list (owner, 18 Dec 2026, page 2.208.0):** the rows shown, with the filters on (as Needs
  attention). AR audit: Claims (All claims, Suggested sample, Stage target only: every row of the list, not only the 1,000 drawn),
  Why this sample, My audit set (the tile picked), Dashboard (shown or ticked claims, in the columns picked; the Excel stays),
  Rebuttals (to re-audit, verdict, decided), Rework, Error list, My quality. Posting audit: Each poster (and Submission
  production), Check-wise (the filter picked; the Excel stays), Rework, Rebuttals, My audited lines. Admin › Audit trail too.
- **Scores, error type and Auditor Comments in the Audit downloads (owner, 29 Dec 2026, server 2.258.0 / page 2.304.0):** every Audit
  download with one row a claim, line or check has Score Achieved, Score Deducted (100% less the score, so a fatal error deducts 100%)
  and Error Type (Fatal, Major, Non-fatal; Critical, Major, Minor in Submission). AR: Errors has each error with its own deduction, the
  types in the same order. Claims, Rework and Rebuttals have Auditor Comments (error notes, QA note, suggestion); so do Submission
  claims and Posting Check-wise (score: the average of the check's lines; its auditors only). Empty until the audit is submitted.
- **Audit › Claims filters (owner, 17 Dec 2026, server 2.184.0 / page 2.200.0):** above the claim list: Payer, Patient (name has),
  Claim # / account, SAAG status, Sub-status, Action (each list narrows to the one picked before), Follow-ups (Any, 3+, 5+ or Custom:
  a number typed; the count is every work entry by billers on the claim, as the Claims Follow-ups box), Why suggested (Any,
  Suggested, Target, Past error, Hint only, Not suggested); More filters: Provider, Location, Balance from / to. They work in every plan
  (All claims, Suggested sample, Stage target only), and the count, tick all and "Add N per biller" follow them. The list gains
  Patient and Follow-ups columns. qaa.claims rows carry patient, provider, account_no, location, status_s / sub_status / action and
  follow_ups; the page filters (auFilterRow). Test: suite169.
- **My audit set:** tick claims (or "Add N per biller", suggested first) into the auditor's set (kept on that computer). It shows in
  the set: audited, no error, with errors, rework to do / done, rebuttal waiting, the **error categories** (claims and billers) and
  each biller; each claim with its errors and notes and QA note. **Download** = Excel (Summary, Claims with every note, Errors one
  row per error). **One status per claim to the end:** Not audited › Audit draft › No error, or Error · rework to do › Error ·
  rework done, with Rebuttal waiting in between (Agreed: errors off; Disagreed: rework stays).
- **The audit:** Data Audit or Call Audit (a call audit needs the VOIP#), a category, each error **Yes / No** (Yes needs a
  note on that error), the **QA note** (needed when there is an error) and a **suggestion**, Rework needed. "No error on this
  claim" sets all to No. FYI for no error with a point to share. A draft can be saved; a submitted audit changes only by a
  rebuttal.
- **The errors:** the owner's AR QA sheet (Error Parameters): 20 errors, 11 fatal, 8 major, 1 non-fatal, weights adding to
  100%. The admin edits the list (Audit › Error list); audits already done keep their score.
- **Score:** 0% if any fatal error, else 100% minus the weights of the errors found (the sheet's formula). QA Status: Error,
  No Error or FYI. Pass 98% (green 98% and above, amber from 95%, red under 95%).
- **The biller sees it at once:** a notice, Audit › My quality (their score this month and last 7 days, F / M / NF, top error,
  rework to do, each audit with its errors, deductions, QA note and suggestion), and the claim timeline: "QA audit · No Error ·
  Score 100%", or each error with its deduction, the score, the QA note and suggestion.
- **Rebut or accept (owner, 16 Dec 2026):** on each audit with an error, My quality gives the biller two buttons: **Rebut**
  (within 48 working hours, pick the errors and say why) or **Accept and do the rework**. A rebuttal goes straight to the
  auditor who made the audit (for a supervisor's error return, that supervisor); no team lead re-audit step. A QA person on
  the client can give the verdict too. **Agree takes the rebutted errors off and the score is revised at once** (no errors
  left: no rework). **Disagree keeps the errors and the score: the biller does the rework.** While a rebuttal waits, it is not
  counted as rework to do. Old rebuttals already with a team lead finish the old way.
- **Rework (owner, 16 Dec 2026, server 2.161.0 / page 2.175.0):** every audit with an error needs rework; there is no
  checkbox and no separate Return to biller for auditors. On submit the claim goes back to the biller, first on their list
  (a claim they completed or closed opens again; one Posting closed stays read only; one another biller holds or a desk has
  stays there). A **Needs fixing** list (each error with the auditor's note, then the QA note and How to fix it) shows on the
  audit screen, on top of the claim for the biller ("QA rework: fix all N of these"), with a "QA rework" badge on My day, and
  on the claim timeline. Done once the biller saves an entry on the claim after the audit. Test: suite155.
- **Every rework shows on the biller's My day (owner, 30 Dec 2026: "14 claims were assigned to the user for rework, Brahmastra is displaying
  only 6"; server 2.301.0 / page 2.349.0).** The box **QA rework to do** lists all of them with what to fix and where the claim is now. On their
  list: *Open and fix*, done once an entry is saved. Somewhere else (a desk has it, Posting closed it, someone else holds it): the claim does not
  move; the biller corrects the work and presses **Fixed it** with a note, which the auditor sees on Audit › Rework. A take-back to the pool
  leaves claims with rework still to do on their biller's list and says how many stayed; one found in the pool goes back to that biller within
  the hour (reworkHome). Test: suite280, shot-myrework.cjs.
- **Quality everywhere** (client card, Team status, stack ranking, SLA, emails, digest) counts these audits, by the month they
  were submitted. Each audit is also **written into the client's monthly QA tracker** (Audit Data: its typed columns, the error
  columns by name; formula columns untouched), so Sasha's Third Eye reads it as before; a changed audit is written again in its
  row. Trackers made before 2.139.0 keep their old error columns: those are skipped when writing. (Check: suite106.)
- **The audit window has tabs** (2.141.0 page, 2.142.0): Audit, Claim details, Timeline and Patient's claims. Claim details
  shows the facts of the claim screen (payer, plan, DOS, CPT, billed, balance, age, bucket, tier, state, biller, follow-up,
  location, provider, the file's SAAG, the last entry, posting or submission); Timeline is the claim's full history (files
  and EOBs too); Patient's claims lists this patient's other claims on the client (a click shows its details). The score
  stays on the right and the marks are kept while moving between tabs. An auditor of the client (QA people included) reads
  the claim, its timeline, its files and the patient's claims **read only**: they never work it or add a note. (Check: suite109.)

## The posting audit, check-wise (owner, 16 Dec 2026, 2.172.0)

Payment posting is audited a whole check at a time, by the posting supervisor of the client (a team lead of the client and the
admin can too). Nobody audits their own posting.

- **Check-wise list** (*Posting audit › Check-wise*): one row is one check or EFT. Brahmastra groups the patient rows of the month's
  Posting ledger by Check / EFT # (spaces and capitals do not split a check). Posted is the sum of Paid on its lines. The row
  also shows the lines, how many are in the AR inventory and how many are not, and who posted. It downloads as Excel, and the same
  list is the **Check-wise** sheet of the Posting ledger workbook, which Brahmastra fills after it reads the ledger.
- **The check amount** is typed by the auditor in the audit, from the EOB or the bank (the owner's choice: no new ledger column).
  Until a check is audited the list says *After audit*; then *Matches*, *Short $x* or *Over $x*. The posted amount is read from
  the ledger each time, so once the poster fixes a line the check adds up again by itself.
- **Each line** is marked on the 20 categories of the Posting QA tracker: Yes, No or FYI. Any Yes makes the line an error and
  needs a few words on what is wrong. FYI cuts no score.
  **What is wrong is a must on every Yes** (owner, 21 Dec 2026: "this box should be must if marked error"): the box of each
  category marked Yes has a red *Must* tag and a red border while empty, the line shows *Write what is wrong*, and *Submit audit*
  stays off until every Yes on every line has a few words (the footer says how many are left, with *Go to row n*). *Save draft*
  still works with the box empty. The FYI box stays optional. The server refuses a submit with an empty Yes box too. An error is the poster's of that line only; the other posters on the
  same check are not cut. A line with no claim in the inventory is audited the same; a line with a claim also gets a line on the
  claim's timeline (Audit side).
- **Score, like AR** (owner, 18 Dec 2026: "i am marking error but not showing score deducted. like in ar"): each of the 20
  categories has a type (Fatal / Major / Non-fatal) and a weight, shown next to it while marking. A line's score = 100% less the
  weights of its Yes errors; any fatal error makes the line 0%; FYI takes nothing off. The audit window shows each line's score and
  the check's score (the average of its lines) live while marking. The type and weight are saved with each error, so audits
  already done keep their score. The admin changes the types and weights in *Posting audit › Error list* (the 20 names stay, as
  they are the tracker's columns); team leads see the list. Starting weights (Brahmastra's, until the owner's sheet gives
  others): Fatal 8%: Payment Application, Payment Reversal, Patient Responsibility, Duplicate / Previous Payment. Non-fatal 2%:
  Documentation / Notes, Task / Follow-up, System / Application, Timeliness, Quality Control. The rest Major 4-5%.
- **Quality** = the average line score of the audited lines. Pass 98%. The tracker's Final Score % is the line score.
- **Sampling** is AR's: the share of the poster's stage (5% for experienced production, up to 100% on PIP), counted on checks.
  The checks in the sample are tagged *sample* and are the same ones every time. There is no "always audit" kind.
- **Rework**: every error line goes to its poster (a bell line with the check number only). The poster fixes the ledger and
  clicks *Fixed it* with a few words. **Rebuttal**: within 48 working hours, with a reason, straight to the auditor. *Agree*
  takes the error off the line; *Disagree* keeps the error and the rework.
- **Where it stands** (the deck, for the posting supervisor and the admin): team quality, checks audited against the sample,
  errors, rework pending, rebuttals waiting, ledger rows not adding up (found by Brahmastra on the ledger), and one row a poster.
  It is kept simple on purpose: trends, repeat errors and category charts are Sasha's Third Eye's.
- **My quality** (each poster): posted today against the target, quality this month, the lines to fix or rebut. A Submission
  person sees their claims submitted today against the Submission target.
- **The Posting audit sheet** of the ledger workbook is the QA tracker's layout: one row an audited line, the 20 categories,
  Final Score %, rework and rebuttal columns.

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
- **Files table on the client card (owner, 21 Dec 2026, 2.199.0 / page 2.215.0: "current ledger path, then sync now, next edit ... give it for everyone"; picture approved: "GOOD TO GO").** One table under Files, one line a file or folder, by team: AR (AR inventory, AR production, AR QA), EV (EV production, EV QA: this month's whole-client EV folders), Submission (Submission ledger, Submission QA, Rejection ledger), Payment posting (Posting ledger, Posting QA, Denial EOB folder). Owner: the Posting and Submission ledgers are the production files (no second line); Rejections is its own team (its line is the Rejections production file, named Rejection ledger); inventory only for AR. Each line: current path, Open, Sync now (ledgers, EOB folder, AR production and Rejection ledger write waiting rows, AR QA reads the tracker, EV reads the folders) or Copy path, Edit. Edit (admin or the client's team lead): type a path (Brahmastra Clients › Client › ...), paste a OneDrive link, or pick it from OneDrive (files.browse). A folder line takes a folder in Brahmastra's OneDrive that no other client uses (not the client's top folder); it is kept for good (hand-set, never made again). A ledger line takes an Excel file; the ledger is read again from the start, and once Brahmastra has acted on its rows the ledger keeps its file. A hand-set AR QA or Posting QA folder gets the next month's QA file; this month's stays. Every client also gets QA › QA Submission. Rare ledger steps (title, Turn Live / Test mode, Names to Emp IDs, Make this month's ledgers, Import past ledger) sit in the ⋯ menu; every ledger, past ones too, stays under "All ledgers". Suite193.
- **Edit: Create new or Select from OneDrive (owner, 21 Dec 2026, 2.203.0 / page 2.219.0: "when we click on edit, give option to create new ledger, select ledger from OneDrive. remove change the title name & do it for all ledgers & production file").** Edit on a ledger line: Create new ledger (a new file from the template next to the old one, named "(2)", "(3)" ...) or Select ledger from OneDrive (pick, type or paste). A picked file must have the Ledger sheet (the production file is refused: another layout). If Brahmastra already acted on rows of the old file, the old ledger is kept as a past ledger ("(old file)", Test mode) and a new ledger of the month reads the new file; otherwise the ledger switches and reads the file from the start. Edit on AR production and the Rejection ledger: Create new file / Select file from OneDrive for this month (new rows go there; files.current shows it). "Change the title" is gone from the Files table. A sync that cannot read the Ledger sheet says why (not a ledger file, or the file is gone) and to use Edit.
- **Only the client's own OneDrive folder (owner, 29 Dec 2026, server 2.269.0, security check).** Everyone but the admin points a client only at files and
  folders inside that client's own folder (Brahmastra Clients › Client): picking, typed paths and pasted links, on the Files table (odMine, odInside). The
  picker does not go above it. EV folders kept elsewhere (Dental Client › Costa ...): the admin adds the first one; after that the client's supervisors add the
  next months, when only the month or the year in the path is different (odPlace). Sheets made ahead: a place or blank sheet outside is the admin's to pick, and
  the folders under such a place too. What is linked already keeps working. Test: suite250.
- **EOB, not Denial EOB (owner, 21 Dec 2026: "keep the name of that folder as EOB everywhere").** The folder is Production › Payment posting › EOB; a client's old "Denial EOBs" folder is renamed in OneDrive by the hourly folder job (its link stays). Every label says EOB (EOB folder, EOB missing).
- **A ledger can read the production file (owner, 21 Dec 2026, 2.205.0 / page 2.221.0: "the Excel sheet which I just loaded ... has all the payment posting details", and "make this month's Excel sheet ... one option to load data from OneDrive").** Edit > Select takes any Excel file, the production file too. A file with no Ledger sheet is read as it is: its "Payment posting" tab (else the first tab), header row = the row naming most columns, each ledger column matched by the team's own names (Invoice / Claim #, Patient, Insurance, Status = Next step, EMPID = Posted by (Emp ID), Date = Date worked, ...: LEDGER_ALIAS). Read only: Brahmastra writes nothing in it (no purple columns, Row IDs, Lists tab or rows from AR). Row id = claim + check + DOS + CPT + paid (a repeat gets -2). The file's own Status words are understood (2.207.0): Posted = Posted - closed, Need assistance from AR = Need AR assistance, Need assistance from client = Need client assistance, Denied = Denial, Submitted = Submitted - AR follow up, Pending / In process = to check (LEDGER_RO_NEXT); its Comment counts as the Reason. A ledger line "Not made yet for this month" has Edit too: Create new (template) or Select (key ledgernew:<kind>).

## Data health (owner, 23 Dec 2026, server 2.221.0 / page 2.252.0)
- Manage > Data health, **admin only** (op health.data; everyone else is refused). One card per client with every active ledger
  and the EV folders of this month and the last: the last read, Error (the last read failed, with its words), Not read today (a
  working ledger or folder with no read in 24 hours; a past ledger is never old), rows, rows with a problem, and ledger rows whose
  Emp ID is not in Shastra. Five count cards on top and "Only with a problem". Counts only: no patient names.
  At the end, Speed: how long the server takes for each action (docs/rules/10, 2.242.0).

## My note, the sticky note (owner, 25 Dec 2026, server 2.235.0 / page 2.271.0)
- Owner: "a notepad, a sticky note type for every account ... they should not need save button". Everyone signed in has one: the
  **My note** tab on the right edge, under Feedback. Workflow, Feedback and My note are one set (owner, 26 Dec 2026, page 2.272.0:
  "formatting & colors of these tabs"): same size, shape, letters and the theme's own colour. The note itself stays yellow.
- **No Save button.** It saves 0.7 seconds after the typing stops, and when it is closed, the page is hidden or closed, or the person signs
  out. The bottom line says Saving, Saved, or "Not saved yet, trying again" (tried every 5 seconds).
- **Only its own person sees it**: not the team lead, not the admin. sticky.get and sticky.save take no user id. It is left out of
  Feedback's screen capture and of printing. Its words are never kept on the computer, only where it sits and whether it is open.
- Kept with the account, so it is the same on any computer. Typed in two places at once, both texts are kept, one under the other.
- Up to 10,000 characters. It stays open from page to page and over a claim's window; drag it by its top. A deleted account's note is deleted.
- Check: suite221, workflows.cjs "My note".
