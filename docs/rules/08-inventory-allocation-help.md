### Locations: who works what

**Locations** lists every client and location with the billers mapped to it
and an "Allocate automatically" switch (the allocation on upload and the
automatic 5 PM allocation; see Allocation). A location with no billers of its own
uses the client-level billers. "Allocate open claims now" hands every open
claim of that place to its billers at once.

### Inventory uploads

**One page in plain words (owner, 16 Dec 2026, server 2.174.0 / page 2.187.0).** Inventory & allocation has no cards on top any
more. Top to bottom: a banner "No need to map your inventory anymore", **1 · Upload your claims** (pick the client, then one of
three boxes: **Upload fresh inventory here**, **Upload worked claims here**, or **Upload everything here** for one Excel file
with both, either as two sheets, fresh on one and worked on the other, read together, or one mixed sheet), **2 · Allocate**
(after a client is picked: Ready today, Waiting for follow-up, and the next day worked claims come back with how many), and an
amber box **Patient details missing in the file?** that opens the patient details report. Past uploads and Undo open from the
link "Past uploads / undo a file" in step 1. Every box loads the same way: each claim is still sorted by itself (one smart
upload, below); a worked claim's follow-up is its Date worked + 15 days (or the file's own follow-up date), and it comes back
to allocation on that day. No emojis. (Check: suite162.)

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

- **One smart upload** (owner, 15 Dec 2026, 2.151.0 / page 2.165.0): the page no longer asks Fresh or Previously
  worked. Every file is sorted claim by claim (batch kind `mixed`):
  - **Fresh**: no Date worked, no follow-up date, and an empty or "-" comment, or a status that says untouched
    ("Un touch"). New claims are added and go to the pool now; claims already on file are refreshed (balance, status,
    payer...).
  - **Worked**: every other claim (a Date worked, a follow-up date or a comment). Map the **Date worked** and
    **Comments** columns. Each gets a follow-up date (date worked + the client's follow-up days, or the file's own
    follow-up column) and comes back into the pool when it is due.
  - A worked claim named in **Assign To** keeps its name while it waits: nobody gets it before its follow-up date (not
    the pool, not the named biller). On that date the named biller gets it (the 5 PM run, or the next upload), and until
    then it stays out of the pool for anyone else. Its why reads "waits for its follow-up date".
  - Rows whose status reads paid/closed, or whose balance is zero, close the claim; credit balances and unbilled rows are
    excluded from work. A claim with several lines takes its status from the lines that still owe money: a paid first
    line does not close a claim whose other line still owes $250.
  - **How the numbers add up** (owner, 21 Dec 2026, REC: "663 shown, sheet has 2193, Claims shows 2145"; page 2.222.0):
    before Load, the mapping step lists rows in the sheet, rows skipped (blank, total), rows joined into a claim already
    in the file (same Claim #), = claims in the file (all saved), claims not to work by reason (closed / paid, $0,
    credit, unbilled), = claims to work (worked / fresh). The Load button says "Load N claims to work". After loading,
    one line repeats rows = claims saved, to work, closed or left out.
  - The upload screen always shows an FYI box that explains this (nobody was told how it works), and the column step
    shows the file's counts ("N previously worked, M fresh"); with no Date worked and no Comments column mapped it warns
    that every claim will load as fresh.
  - It is the same for every client, those already there and those added later: there is no per-client switch.
  - The server still takes `fresh` and `worked` (the whole file one kind) from an older page.
- **Claim history order** (owner, 15 Dec 2026, page 2.172.0): oldest at the top (first the load, then assignments, then work and notes), newest at the bottom; the panel opens scrolled to the newest. Each entry shows its date and time (IST). A "Jump to latest" button shows when scrolled away from the newest. A "Newest first" switch turns the order round and is remembered on that computer (localStorage brahmastra:history-order).
- **Earlier work (before Brahmastra)** (owner, 15 Dec 2026, 2.159.0 / page 2.172.0): a claim worked before Brahmastra went live shows its old work from the inventory first when it opens (card "Earlier work (before Brahmastra)": date worked, who, status, action, the full comment and the file's other comment columns such as AR Notes or Remarks; newest entry open, older ones behind a button) and on its timeline. Each upload keeps its own copy (file_work); a claim loaded before those copies were kept, or with none, is shown from the claim itself (file_comments, the file's date worked while nobody has worked it in Brahmastra, file status). Nothing is written to the database for old claims: it is read when the claim opens. The same date and comment show once.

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

**Every column is kept as it is** (owner, 29 Dec 2026, every client, server 2.267.0 / page 2.312.0: "just not the amount, I want all the data").
Every column of the file's row is on the claim (Full claim details > All file columns), with its whole text; a date Excel keeps as a number
is written as the date. A claim with several rows keeps, under each service line, what that row says that the first one does not. A row over
200,000 characters gets only its longest cells shortened, never a column dropped. A file loaded again brings its own columns; the patient
details added by hand ("Details · ...") and what data entry typed in a ledger stay beside them. The same for the patient details file and the
desk upload. Claims loaded before keep what was kept then: load the file again to get the rest.
**One row per CPT** (owner, 30 Dec 2026, server 2.297.0 / page 2.347.0, "specifically this is the scene for this client"): Hagion's file has as many
rows as the claim has CPTs. Upload inventory has the tick **<client>'s file has one row per CPT: join them into one claim** (on for Hagion from the
start, off for every other client; kept for the client, changed by who may edit it). With it on a file never loads at once: the page first shows
how many rows became how many claims, with examples.
- **Which rows are one claim:** the same claim number, insurance and DOS. A row with an empty number, or with only its CPT, goes to the claim it stands under, or to the
  file's one claim of that patient, DOS and payer. Two claim numbers of one patient and DOS stay two claims (Hagion's own cleaned files keep them
  apart, with different statuses), and the page says how many. Second choice, for a file that numbers every CPT: same patient, DOS and payer.
- **Two insurances or two DOS are never one claim** (owner, 31 Dec 2026, server 2.302.0 / page 2.350.0: "we don't want one claim for two separate
  insurances of one patient ... two separate claims depend upon date of service"), also with the same claim number: 2 insurances x 2 CPTs = 4 rows =
  2 claims, both with that number. A row that does not say its insurance or DOS goes with the row above it. A name written another way counts as
  another insurance inside one file. The next upload finds each claim by number, insurance and DOS (pickPart); a number with one claim on file and
  one in the new file is refreshed as before, also when its insurance changed. Merge duplicates and the ledgers keep them apart (claimByNo, ledgerFind).
- **Money:** each CPT's amount is added. When 9 of 10 joined claims (three at least) have one same amount on all their rows, the file repeats the
  claim's total: it counts once. The team lead sees which one it is and can change it.
- After the load the page says in points: patients in the file, rows before, claims after, how many patients and rows were joined, how many were not (CptJoinDone).
- Every CPT stays on the claim (CPT box and Lines, with its own amount and whatever its row says that the first does not).
- Words in a cell with a date format are read as words (Hagion's heading DOS From was "Invalid Date"). A file with both Work date and DOW: Work date is
  the date worked, DOW fills in where it is empty (owner, 31 Dec 2026), but not when DOW only repeats the DOS or the claim is marked untouched.
  (Check: suite285; pictures: shot-cptjoin.cjs.)
**Data entry's ledgers** (Fax entry, Submission): every filled column goes on the claim the ledger adds, also a column the team added to the
sheet. A cell corrected later changes the same claim (patient, DOS, payer, account #, claim #, CPT, location, and the rest in its columns), with a
line on the timeline; never a second claim. Only claims the ledger added, Live, not closed or posted. A cell made empty, a DOS that is no
date and a location that is not the client's change nothing.
**Every scope the same** (owner, 29 Dec 2026: "for all the client, all the scopes"). Posting and Submission: a ledger line's **History >
All columns** shows every column of the sheet, and of the submission inventory file it came from; that file's columns also go on the AR claim. EV:
the sheet's other columns (birth date, notes...) are kept with each row and are in the download of the counted rows and the data issues, not
for a client whose page shows no patient names. Kept by their format, so not every column: the PMS report into the EV sheet and the
Master Conso into the past ledgers (fixed Excel columns).

**NAEC: the claim's payer is the insurance the PMS has** (owner, 30 Dec 2026, server 2.272.0 / page 2.318.0: "this claim is showing as Versant in
Brahmastra but in PMS BCBS"; "reading plan name as an insurance name instead of carrier name"). The payer is the PMS's Carrier. NAEC's inventory file has two names
a row, CarrierName and PlanName, and its CarrierName can be old, empty, #N/A or a plan's name. So, in this order (pmsNames): the claim's Carrier in the
submission file or Master Conso, when the PlanName is that insurance or its plan, or is no Carrier at all (HealthPlus is a plan of BCBS); the one Carrier the submission files
give for that plan (Fidelis is Davis Vision's); the PlanName, when it is another insurance than the CarrierName. The claim's Carrier field keeps the old name. The same
insurance under two names is not changed. **Carrier and Plan are kept as two names** (owner, 30 Dec 2026: "read both separately, carrier & plan, keep both"): the claim shows Carrier (the payer; the file's
other name beside it) and Plan, the Claims list, a biller's list and entries, the desks, the Submission ledger and Payer concentration on the dashboard show the Plan under the Carrier.
**The entire name** (owner, same day): a short or cut name (BCBS, UHC, "General Vision Ser") is written in full, as the submission file or the PlanName has it. TFL and AFL days saved under the short name are copied to the full one (pmsCron). COMMERCIAL is no name (General Vision Services and Vision Screening stay). A file with a column named Carrier is the PMS's own: read as it is. Claims loaded before are put right by
themselves (owner: "do this for current inventory"; pmsCron): once after the release, and again after each Master Conso or submission upload. If any is left, Upload inventory, with NAEC picked, shows **N claims show another insurance than the PMS** with See them and Use the
PMS insurance (op inventory.pmsPayer, those who can edit the client). Closed claims are left as they are. Other clients are not touched.
With no Master Conso or submission file uploaded yet, a short built-in list (PMS_KNOWN, 2.277.0) gives the Carrier of the plans the owner's own files and PMS show: HealthPlus is
BCBS NY Empire's, Versant Health is Superior Vision's, Con Edison Local 1-2 is Comprehensive Professional Systems', and a few more. An upload always wins. Fidelis is not in it: only an upload says it is Davis Vision's.

**A note is never cut** (owner, 30 Dec 2026, every client, server 2.295.0 / page 2.345.0: "Brahmastra is displaying only partial notes
instead of the entire content"). A note is saved whole, up to what one Excel cell holds (32,767 letters): the file's comments, the AR
Comment and other note columns, the claim's latest note, and AR notes sent to the Submission ledger. The claim and its history show all of
it; a list shows the start and a **Show full note** button. Claims loaded before 29 Dec 2026 kept 200 letters of a column: the whole note
shows once the claim holds it (its comment, or a later load of the file). (Check: suite276.)

**The charge is the balance when the file has none** (owner, 29 Dec 2026, REC, server 2.265.0 / page 2.310.0: "even after updating the
charge amount still the balance on all claim is reflecting as $0.00"). A file with a charge column and no Balance column (or an empty one)
gives each claim its charge as balance. It never goes over a closed or posted claim, or a claim whose balance is no longer its charge (a payment, an
earlier file). A file with a Balance column is read as before: $0 there is $0. Amounts are read as written, for every
client (owner, 29 Dec 2026: "while uploading any files as well, data should be read as it is"): the upload says how many amounts could not be
read, and how many claims have a charge but an empty Balance cell (read as $0.00, not to work). Claims loaded at $0.00 before this: Upload inventory, with the
client picked, shows **N claims show a $0.00 balance** with See them and Use the charge as balance (op inventory.zeroBalance). A charge typed or
corrected later in the Fax entry or Submission ledger changes the claim that ledger added, and a claim from a file that stands at $0 takes the
amount data entry typed (ledgerCharge; every client, owner 29 Dec 2026: "want the same numbers which are available in data entry"). (Check: suite247.)

**Closed stays closed** (owner, 29 Dec 2026, server 2.260.0 / page 2.305.0: "accounts that have already been closed are appearing
again in the allocation list"). A claim the team closed in Brahmastra (the biller's entry or a team lead's Close) stays closed when a
later file still lists it; its file details are refreshed and the upload says how many stayed closed. To work one again a team lead
presses Reopen. The same for a claim Payment posting completed: open for audit only, never in allocation. A file still opens a claim that
only an earlier file had closed and one that was excluded. Claims open again from before this: Upload inventory, with the client picked, shows **N closed claims came back** with
See them and Close them again (op inventory.cameBack; only claims with nothing done since; an insurance name Brahmastra corrected by itself is not work, 2.308.0). (Check: suite239.)

**An upload that cannot load says why (owner, 30 Dec 2026, page 2.329.0: "i want this message that why unable to load").** A red box
stays on the page until it is put right or closed; it is not a message that fades. With no client picked, the file is not opened: "Pick a
client first. Nothing was loaded.", and the client box turns red. The same on the patient details report and Apply a review file. Other
reasons, each with what to do: not an Excel or CSV file (a PDF, Word file, picture, ZIP folder, email), a password, a damaged file, 0 KB, no
rows, a file moved or still syncing, more than one file dropped, a drop with no file in it (dragged from an email). Once the file is read,
"Not loaded yet. Still needed" lists what is left: the client, the Claim # column, the Location column for a split, or that no claim is to
work with what was left out; the same words are next to Load. A bad file picked in OneDrive says so in the OneDrive window, where another
can be picked. The words live in UploadStop, uploadNeeds, readWorkbook and fileSay (app.jsx); the submission inventory, past ledgers, the
urgent list, the PMS report and the EV files use the same ones. (Check: suite265; pictures: shot-uploadwhy.cjs.)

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

#### File labels to SAAG (owner, 14 Dec 2026, 2.138.0, North Ave Eye Care)

- On upload, a client's own **Status / Sub status / Action** words are read as **SAAG**, with Brahmastra's own mapping. A
  client's own lookup or mapping sheet ("Mapping data") is **never** used.
- **Allocation type** (when the file has it) is read as the SAAG status and **Denial Summary** as the sub-status. Spaces,
  capitals and the client's spellings do not matter ("Client Assistence" is Need Assistance, "Need to Refile" is Need to
  Resubmit, "Denied For TFL" is TFL Exceeded/No POTFL).
- The list is in the page (owner's list) plus the admin's own lines: **Manage › SAAG reference › File labels**. Everyone
  sees them; only the admin changes them (audit "saag.fileMap"). A word with no match is kept as typed.
- The client's own words stay on the claim's file row (raw) for the record. Whether a claim is closed as paid is decided
  from the file's own words, as before.
- **Write-off approval, bill-patient approval and portal access** get a proper SAAG line (one in the matrix) on upload. The
  old **Needs attention › From the file: TL takes care** list is gone (owner, 17 Dec 2026, page
  2.201.0): it is no longer shown in Needs attention. Portal access is Unable to Get Status › Required portal Login › Need Portal Access (2.144.0).
- **Staff names** typed many ways in client files are one person: capitals and spaces are matched without a line ("KRISHNA"
  is Krishna); other spellings by the admin's lines on the same screen ("Krishna T" is Krishna).
- **Chargebacks** in the posting ledger (Paid below 0, or the payment type or comment says chargeback, take-back or
  recoup) show a **Chargeback** tag with the SAAG the AR biller saved on the claim (before any entry, the SAAG in the
  client's file). The ledger checks do not change.
- Submission: the ledger's own date checks stand (DOS missing or not a date, Submission date before DOS). Old DOS are not
  flagged.
- EV is off for North Ave Eye Care (client profile scope). (Check: suite105.)

## SAAG fix (owner, 14 Dec 2026, 2.143.0)

- **Need to allow some time is an action**, not a sub-status. Claim In Process has the sub-statuses Recently Billed, Recently
  processed, Under review and Pending for Additional Info, each with the action Need to allow some time (Pending-Collectible
  Insurance, Payer). It stays with the AR biller with a follow-up date.
- **Correction, Resubmission & Reprocessing is a sub-status** (why a claim goes back) of Claim Denied, Claim Rejected,
  Partially Paid and Claim Paid, with the actions Need to Resubmit, Need to Submit Paper Claim, Need Assistance and Need to
  update Payer Information. It is no longer an action.
- **Only the action decides where a claim goes:** Need to Resubmit → the Submission desk (Pending-Submission, Purview);
  Need to Post / Posting Correction → Payment posting (as before); **Need to Submit Paper Claim is the client's** (Purview does
  not send paper claims): bucket Client, Pending-Client Assistance, no desk, the bucket locked. Every other action stays with AR.
- **Claims at Submission by mistake** (sent by an entry that was not Need to Resubmit): Needs attention › At Submission by
  mistake, for team leads, with Return to AR (picked or all) and a reason; they come back as sent back by Submission, with the
  reason on the claim.
- **Spellings fixed** (Inconsistent, Recently Billed, Medicaid, Not Available, Contract, Issued more than, Paid more than,
  CountyCare) and **twins merged** (Max Benefit Reached into Max Benefit Reached/Unit Issue; Incorrect Mem ID/DOB/Demo into
  Incorrect Mem ID/DOB/Demo/Eligibility). Entries already saved keep their words; client files with the old words still read.
  (Check: suite110.)

## Resubmission actions (owner, 15 Dec 2026, 2.155.0 / page 2.169.0)

Four new actions. The owner chose to drop no old action (Need to Resubmit, REPROCESS and Need to Submit Paper Claim stay).

| Action | Effective | Bucket | Where the claim goes |
|---|---|---|---|
| Need to submit | Pending-Submission | Purview | The Submission desk, like Need to Resubmit (only these two go there) |
| Client to refile | Pending-Client Assistance | Client | No desk: the client refiles; it stays with AR (like Need to Submit Paper Claim) |
| Sent to reprocess | Pending-Collectible Insurance | Payer | Stays with AR, 15-day follow-up |
| Resubmission Completed by AR | Pending-Collectible Insurance | Payer | Stays with AR, 15-day follow-up |

- They are offered wherever Need to Resubmit is (Correction, Resubmission & Reprocessing and the other resubmit sub-statuses).
  Primary EOB Required and Bill to Vision Plan take only Need to submit of the four (they keep their own actions, 2.144.0 review).
- At Submission by mistake counts neither Need to submit nor Need to Resubmit.
- Add them to the SAAG workbook too, so the next `build-saag.ps1` run keeps them. (Check: suite120.)

## Need to submit, Need to Post: the bucket decides (owner, 31 Dec 2026, server 2.304.0 / page 2.352.0)

The owner: "need to submit but by whom? By Purview team or by client", "bucket is must, depending on bucket claim will go", "do the same for
payment posting". 14 glasses claims the client submits had gone to Submission.

- For **Need to submit**, **Need to Resubmit** and **Need to Post/Posting Correction** the Bucket box starts empty and is a must. Two choices:

| Action | Bucket Purview | Bucket Client |
|---|---|---|
| Need to submit, Need to Resubmit | Submission desk (Pending-Submission) | saved as **Need to submit by client**: no desk, Pending-Client Assistance |
| Need to Post/Posting Correction | Payment posting desk (AR Closed-Pending Posting) | saved as **Need to post by client**: no desk, Pending-Client Assistance |

- Bucket Client: the claim stays with AR, open, with the 15-day follow-up. When the client has posted it, AR saves Claim Paid with a closing action.
- Need to post keeps its EOB rules (With EOB: attached; Without EOB: typed) for both buckets.
- The two "by client" actions are not listed in the Action box; the bucket picks them. They show in reports and the SAAG reference.
- No Posting person on the client: bucket Purview closes the claim, as before (saved as Closed). A client closed in the PMS (Hagion's way): not asked.
- The note says SUBMIT BY or POST BY: Purview team or Client. The server goes by the bucket too: Client never reaches a desk. An entry from a page opened
  before the change has the bucket Purview or Closed and goes to the desk.
- **A warning** shows for Need to submit when the client's Submission ledgers or Master Conso already have this claim (same claim number and same
  insurance) as the client's to submit (Client Responsibility, Need client assistance, Office responsibility), or as submitted. The row worked last
  says it. Already submitted is not shown for a denied, rejected or paid claim. It warns, it does not stop the save.
- Add both "by client" actions to the SAAG workbook too, so the next `build-saag.ps1` run keeps them. (Check: suite287.)

## Unable to Get Status: Need to allow some time (owner, 17 Dec 2026, page 2.199.0)

- Unable to Get Status takes a 4th action, **Need to allow some time**, on every sub-status (CLAIM INQUIRY SENT, Labour Fund,
  NO STATUS AVAILABLE/LEFT VOICEMAIL, Patient Not found, Required portal Login, TPA, PTAN Issue).
- Same as under Claim In Process: Pending-Collectible Insurance, bucket Payer, stays with the AR biller, 15-day follow-up. No desk.
- Add it to the SAAG workbook too, so the next `build-saag.ps1` run keeps it. (Check: suite111.)

## Assign on upload (owner, 14 Dec 2026, 2.147.0 / page 2.161.0)

- An inventory column **Assign To Emp ID** (also Assign To, Assigned To, Assignee, Allocate To) is found by itself; a plain Emp ID
  or ECN column is picked by hand only (it is often who worked the claim). Each cell is an Emp ID or a name.
- Each claim goes to that biller with the usual checks: on the client's team, not Out today, joined, and room under today's limit
  (target + 10, less given today). The upload screen lists each name: given, or waiting and why (Out today, over today's limit,
  not on this client's team, unknown Emp ID or name). An empty cell: the usual flow (pool, Allocate, 5 PM).
- **A claim that waits for its biller is not in the pool for anyone else.** The 5 PM run gives it to them first when they have
  room. The biller gets one bell line with the count.
- **Needs attention › Named biller can't take it** (team leads): claims with TFL (date of service + payer TFL days) under 10 days
  that wait, or sit unworked with their biller who is not in on the next working day (Brahmastra's Out mark, or Shastra's leave,
  week off or holiday) or has more left than a day's limit. Each has a suggested biller (in today and on the next working day,
  room under today's limit, the fewest claims near TFL) and Give; Give all as suggested. The claim goes first on that list.
- **A pop-up on the team lead's screen** (like the not-logged-in alert) with the same list: Give all as suggested, Open the list,
  Remind me in 1 hour; it comes back each hour until every claim is given. From 18:00 IST on a working day the team lead and the
  client's AR backups get one bell line (counts only).
- **The not-logged-in pop-up** (an hour after the shift began) says they may not be coming today, and how many of their claims are
  near TFL, to reallocate first. (Check: suite113.)

## Sent back to AR: done means done (owner, 14 Dec 2026, 2.145.0)

- A claim a desk (or the admin) sent back that the team lead **gives out with Reassign** (or Urgent) leaves **To review**: it shows
  as reviewed, "given to" the biller. Reassign now also gives out a claim held In process for the team lead (sent back, no desk
  holding it): it goes to the biller's list, first. Before, Reassign skipped those claims, so nothing changed.
- A claim the client's own AR file shows as **worked on a later day** than the day it came back (e.g. NAEC billers work in the
  file) leaves the Sent back list and its count. Worked the same day it came back still waits (that may be the work from before).
- Claims at Submission by mistake (the AR entry was a follow-up or anything but Need to Resubmit) **go back to AR by themselves**
  every hour: Sent back by Submission, reason "Sent to Submission by mistake", by Brahmastra; the client's team leads get one bell
  line with the count. No separate list (owner, 16 Dec 2026, 2.171.0): when a team lead opens Needs attention they move at once, and show only in Sent back to AR › By Submission.
- **A claim sent to a desk on purpose stays there** (owner, 17 Dec 2026, 2.183.0): Review › Back to the department (admin or team
  lead) and a rejected recheck sent to Submission to resubmit are never "by mistake" and never "no notes / no EOB". Before, the
  review's hand-off (action "Returned after supervisor review") came straight back as Sent back by Submission the moment a team
  lead opened Needs attention. Marked from_dept 'review' / 'subcheck' (older ones by their words). (Check: suite168.)
- **A claim sent to a desk on purpose also goes on that desk's ledger** (REC item 5, owner 30 Dec 2026, server 2.298.0). "After review,
  claims are not going back to selected scope": Needs attention › Review › Back to the department, and Return to biller › Posting /
  Submission, made only the desk item, so a desk that works from its ledger never saw the claim. Now the claim also gets a new row on that
  desk's ledger this month, as a biller's entry does: Posting on the Posting ledger, Submission and Rejections on the Submission ledger
  (EV has no ledger). The row says "From review (<team lead>): <next action>" or "Returned by <team lead>: <what to do>". No live
  ledger this month: the desk item is made as before. (Check: suite277. Live workflow test, 2.316.0: the AR team lead sends a test
  claim back to Submission; it must be on the desk and a new row of the Submission ledger, in all three test clients; suite272.)
- **The number on Sent back counts only the claims still to review** (2.146.0): a reviewed or given out claim stays in the list
  (Reviewed tab) until a biller saves an entry, but no longer counts.
- **Left tabs show a number only when something waits** (page 2.160.0): no "0" badges.
  (Check: suite112.)

## SAAG with clear labels (owner, 14 Dec 2026, page 2.159.0)

Latest work shows the last entry as a small table: **Status, Sub-status, Action, Bucket** (in colour: Purview purple, Client amber,
Payer blue, Closed green), **Effective, Follow-up**, then the note. On the claim timeline, the notes list and the Audit window each
entry has 3 short labelled lines: Status · Sub-status, Action · Bucket, Effective · Follow-up. (Check: suite111.)

## SAAG review (owner, 14 Dec 2026, 2.144.0)

The owner went through the 33 SAAG questions one at a time. What changed:
- **Unable to Get Status** keeps its 7 sub-statuses, and every one takes only 3 actions: **Need Client Assistance** and
  **Need Portal Access** (Pending-Client Assistance) and **Need Supervisor Assistance** (Pending-Purview internal review).
  A file's old action there reads as the new one (Need Assistance → Need Client Assistance; Web Portal Request → Need
  Portal Access, the team lead's portal list).
- **Only their own actions:** Information Requested From Patient → Need to contact Patient; Primary EOB Required → EOB not
  Available/Requested EOB or Need to Resubmit; Bill to Vision Plan → Need to Resubmit; Prior Auth Missing → Need
  Authorization/Referral or Requested Retro Auth.
- **Renamed:** Need Primary EOB → Primary EOB Required; Need to add Insurance in PMS → Insurance Missing in PMS; Need to Bill
  Vision → Bill to Vision Plan; Requested PA - Fax/Email → Prior Auth Missing; W-9 Form Requested and Denied for W9 Form →
  one **W9 Form Required** (Denied, Rejected, all actions). Old words in client files still read; saved entries keep theirs.
- **Kept as they are:** the Claim In Process sub-statuses, Manufacturing Invoice Requested, Pending for Additional Info,
  Pending IOF, Under review, Required portal Login, CLAIM INQUIRY SENT, and the actions CIP, Appeal Sent, Billed Patient,
  Claim Voided, Recon/Appeal In Process, Balance > $2500.00 and every client or project code.
- An EOB is asked for again on Claim Applied Towards Offset (EOB Available) (its 2.143.0 spelling had stopped the check).
  (Check: suite111.)

## DOW filter (owner, 14 Dec 2026, 2.141.0)

One DOW (date of work) control on every claim list, every scope: Any DOW, Today, Yesterday, This week, Last week, This month,
Custom dates (from, to) and Not worked yet. A chip shows it is on; ✕ clears it. Where it is and what DOW means there:
- **Claims** (the inventory list, AR): the last date the claim was worked; the server filters, so the count, the $ total, the
  table and Download CSV follow it. Not worked yet: claims never worked.
- **Posting & submission desk**: the day the desk worked the claim (posted, submitted, rechecked); not worked yet: still open.
- **Needs attention** (every category): the last date the claim was worked.
- **Audit** (dashboard): a range of days worked (Yesterday by default); the counts, billers and claims follow it.
- **Eligibility Verification** rows: the verification day, inside the month picked.
- **Escalation tracker**: the DOW of the error.
- **Ledgers**: the Date worked filter uses the same control.
- **Claims › Entries, My work** and every other date range: Yesterday and Last week were added. (Check: suite108.)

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

**TFL / AFL before the follow-up date** (owner, 15 Dec 2026, server 2.154.0). Once a day (the hourly job, first run of the
India day) a worked claim whose TFL (DOS + the insurance's TFL days, while the payer has not accepted it) or AFL (denial date +
the insurance's AFL days, once denied or underpaid) ends within 15 days, and whose follow-up date is later than today, gets today
as its follow-up date, so it is back in the pool now and the deadline points put it near the top. This also overrides a date the
biller set. Left alone: a deadline already past, a deadline more than 15 days away, a claim with an open hand-off, an insurance
with no saved limit. Each move is a line on the claim's timeline ("Follow-up moved from ... to today: TFL ends ..."). The limits
are the ones saved under Insurance TFL / AFL. (Check: suite150.)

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

**Everyone at today's limit (owner, 30 Dec 2026, page 2.343.0).** When nobody who is in has room left (daily target and 10 more, less
what they were given today), the preview is never an empty table: it says "No claims can go out: everyone is at today's limit", with
each person's target, limit, given today and room, and **Set the numbers myself**, which goes on top of the limit as the team lead
types it. The same line stands under Who works it before Preview is pressed. (Check: shot-allocfull.cjs.)

**A waiting claim waits, whatever its state (owner, 30 Dec 2026, server 2.293.0).** A claim with a follow-up date still to come is never in
the pool: not one the Submission ledger marked submitted, nor one returned to the pool from a biller's list while it waited. It stands as
Worked on nobody's list and is back on its date. A team lead's Reopen clears the date, so the claim is in the pool at once. The closed
claims an upload had opened before 2.260.0 are closed again by themselves, once. (Check: suite275.)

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

**Its name is Sarthi (owner, 16 Dec 2026, page 2.179.0):** same bot face, new name. The label reads **Ask Sarthi**, your charioteer
through Brahmastra (on a phone just "Ask Sarthi"); the panel is titled **Sarthi** with the same tagline under it. Wherever the text
below says "Ask me anything", it now says Ask Sarthi. The sign-in page did not change. (Check: suite78.)

**Plain questions and Show me the way (owner, 16 Dec 2026, page 2.187.0):** not everyone knows the workflow words, so Sarthi
answers a fresher's plain questions too. With nothing typed it offers **Try asking** (3 or 4 plain questions for this kind of
user, a tap fills the box) and puts the fresher's start first in Popular ("I am new here. Where do I start?", one each for
billers, team leads and the desks). It finds everyday words: I am new / first day, I am stuck, my list is empty, I made a
mistake (galti), who do I ask, my boss, my score, log out, how many claims today; a few Hindi words (kaise, kya, kahan, hai...)
are skipped like "how" and "what". Every work word has a **What does ... mean?** topic: what it means in one or two short
lines, an example, and where you see it in Brahmastra (SAAG, AR, claim, payer, DOS, TFL, AFL, TAT, EOB, denial, rejection,
follow-up, escalate, hand-off, payment posting, submission, allocation, inventory, pool, ledger, QA, rework, rebuttal, RCA,
REF, pre call check, bucket, write off, patient responsibility, CPT, aging, SLA, Stack Rank, Shastra, TOF, RACI, SME, EV,
credit). They come first when the question asks a meaning ("what is TFL", "TFL meaning", "full form of RCA", "kya hai TAT");
otherwise the how-to topics stay first. Each topic with a page shows **Where to click**: the clicks from this person's own top
bar (for example Work › Inventory & allocation › Past uploads / undo a file; Settings starts at your name, top right; a Reports or Live
sub tab after its tab), then the button on the page. **Show me the way** rings each button in turn with a small note (Step 2
of 3: press Inventory & allocation); pressing it moves on, and at the end it says You are there and the next step. **Take me
there** opens the page and rings the button on it. If a button is not on screen it says so (and offers Skip this step after 8
seconds). Esc or Stop ends it; the ring lets clicks through, does not pulse with reduce motion, and is not printed. (Checks:
suite163, shell.)

**Everything you can do (owner, 24 Dec 2026, page 2.264.0):** "not always users will know what questions to ask & what they are looking
for". Sarthi's box has two buttons: **Ask** (as before) and **Everything you can do**: every feature this person can open (92 in all),
in 12 groups by what they want to do (Start here, Work claims, Load and give out claims, Check quality, Run your team, Reports and so
on). Press a group, then a feature: the steps, Where to click, Show me the way, Take me there. Each person sees only what their login
opens; the admin sees all, each with who it is for. **Only in Sarthi** (owner: no side tab). The list is GUIDE in app.jsx: a new
feature gets a line there and a topic in HELP_TOPICS. Features that had no topic (audit, rebuttals, heads up, return to biller, EV,
Data health...) are now found by Ask too. (Checks: suite215, shell, shot-guide.cjs.)

**The button (owner, 17 Dec 2026, page 2.189.0; 2.190.0 bigger, 76px; 2.193.0 owner: 140px to start, and each person sets 80 to 150 px in Settings › Appearance › Sarthi size (saved to their account); the "Ask Sarthi" box stays the same size; was a 54px square head):** a 140px floating egg bot (page 2.227.0, owner: from 1 Dec to 6 Jan it dresses as Santa, with a hat, beard, bell and gift sack, and the same expressions) (page 2.196.0, owner: a small pink bow on the right of its head; the border stays as it was) from the owner's picture:
white shell, dark visor with big round dome eyes, jets under both legs, small arms. He faces front. **Face cycle (owner, 17 Dec 2026, page 2.191.0):** one 58 second loop, the hands always move with
the face: wave hello, wink with a thumbs up, thinking (eyes up, hand on chin, "..." dots), smirk with a hand on the chin,
shy blush (hands on cheeks), happy (both hands up), flying kiss (wink, pucker, blows a kiss, two hearts fly), surprised
(round eyes, "O" mouth, a jump), heart eyes, celebrate (star eyes, big smile, confetti, hands up), namaste (palms
together, a small bow), tongue out with a wave, yawn and stretch, then sleepy Zzz. Owner removed: looking left and
right, and the eye roll. Salute and peek-a-boo were shown and not wanted. Glow colors follow the theme:
Light = cyan and teal, Navy = mint and sky, Gold = gold. He floats all the time and bounces 2 times when the page opens;
with "reduce motion" nothing moves. (Check: suite78.)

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
- The box is the same pick box as every other filter (2.252.0, owner, 23 Dec 2026), not the browser's own list.
