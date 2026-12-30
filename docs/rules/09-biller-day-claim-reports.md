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
(tagged "workflow"): Need to Post/Posting Correction lands in AR Closed-Pending Posting (Purview until posted, then Closed); Need to Resubmit,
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

## The SAAG note says where the claim goes (owner, 15 Dec 2026, page 2.163.0)

- In the SAAG entry (My day, the claim's Work this claim, editing an entry, the team lead's Review: one form), a small note under the SAAG says where the claim goes before the biller saves:
  - Need to Resubmit: "This claim goes to the Submission desk when you save" (the Rejections desk for a rejected claim when the client has one), Pending-Submission, bucket Purview; write clearly what to resubmit and why.
  - Need to Post / Posting Correction: "This claim goes to the Payment posting desk when you save"; attach the EOB (a must) and write what to post, or it comes back to AR.
  - Need to Submit Paper Claim: "No desk: the client sends paper claims", bucket Client; it stays with the biller.
  - Any other action: no note (the claim stays with AR).

## Return to biller (owner, 15 Dec 2026, server 2.158.0 / page 2.171.0)

A team lead or account manager can return any claim to an AR biller from the claim profile (**Team lead actions ›
Return to biller**), any number of times, while the audit is still being built. Two notes are required: **why** it is
returned and **what the biller must do now**. The claim goes first on the biller's list (opened again when it was closed,
completed or excluded) with a notice. A claim still with Posting, Submission or Rejections stays at the desk and comes to the
biller when the desk finishes. A claim Posting closed can be returned too (owner, 18 Dec 2026, 2.192.0 / page 2.208.0; before, it was refused): it
opens again, and its entries and files from before stay locked, as after a take-back upload. **Where is the error?** is asked on
every return: **AR** (the biller fixes it, as above; Posting's record stays as it is), **Payment posting** or **Submission** (it
opens again on that desk as a pending hand-off with the client's TAT and the note, sent on purpose so the desk's auto returns leave
it alone; no biller is picked and no AR QA score changes). The claim's timeline shows "Returned to Payment Posting" and so on. The note shows on top of the claim
until a biller saves an entry, and stays on the claim's timeline ("Returned to ..., 2nd return" and so on). Only AR team leads,
account managers and up can do it; billers and desk people cannot. Checks: tools/tests/suite153.mjs.

**Error or no error (owner, 16 Dec 2026, server 2.161.0 / page 2.175.0).** Every Return to biller says which it is. **Error**:
the team lead picks the errors from the QA error list, each with a note; it is saved as a QA audit (category Supervisor
return) on that biller's latest entry on the claim, so their QA score goes down, and the claim goes back for rework with the
Needs fixing list. This works any number of times, with any number of errors: an entry already audited gets one more audit of
its own (a claim with no entry by that biller too). **No error**: a new update
came (a new EOB, a client answer); the claim goes back with the note and no score change. Each return counts (2nd return, 3rd
...), also for a closed claim that needs work again. Auditors have no separate Return to biller: every audit with an error
already goes back to the biller for rework. **In bulk**: on Claims, tick many claims, **↩ Return to biller**: the same choice,
notes and errors for all; each claim goes to the biller who last worked it, and the ones that cannot be returned (Posting
closed, no AR biller) are listed with the reason. Checks: suite153, suite155.

### Claim history: Operations and Audit (owner, 16 Dec 2026)
- The claim history panel has two tabs so it is not messy: **Operations** (work, notes, hand-offs, files, assignments,
  uploads, with the old filters) and **Audit** (QA audits, rework, rebuttals and verdicts). A supervisor's error return shows
  in both, because it moved the claim and also took the score down. Each tab shows its count.

## Claim Paid: With EOB or Without EOB (owner, 15 Dec 2026, 2.163.0 / page 2.176.0)
- Every Claim Paid entry (any sub-status, any action, every client) says **With EOB** or **Without EOB**. Not saved without it.
- **With EOB**: the EOB must be attached (a file added since the last entry), whatever the sub-status and action. Everything else is as before.
- **Without EOB**: for payers that give no EOB by call, portal or fax, when the client agreed to post from the line details. Not offered
  when the sub-status says the EOB is there (EOB Available, Claim Applied Towards Offset (EOB Available)). No file needed (an appeal action
  still needs its letter). The biller types the remittance:
  - one row per service line (Add service line): date of service, CPT, units (optional), billed, allowed, co-pay, deductible,
    co-insurance (these three optional), paid, adjustment. The first line takes the DOS, the single CPT and the billed amount from the inventory.
  - Check or EFT, its number and its date (both needed when anything was paid; the date not in the future; owner 16 Dec), Single or Bulk;
    Bulk needs the bulk amount (at least the paid total). No client-approval box (owner said no).
- The sums (standard EOB math). Patient responsibility = co-pay + deductible + co-insurance. Per line: paid + patient responsibility is never
  more than the allowed, the allowed never more than the billed, and paid + patient responsibility + adjustment never more than the billed.
  Outstanding from the payer = allowed - paid - patient responsibility (an underpayment). Balance after = billed - paid - adjustment =
  patient responsibility + outstanding from the payer. An adjustment that is not billed - allowed only gets a warning (a payer cut such as CO-253).
- The note gets one line: `REMIT: With EOB (attached)` or `REMIT: Without EOB, N line(s), EFT 123 (bulk $5000.00), billed ..., allowed ...,
  paid ..., adj ..., PR ..., payer owes ...`. The lines are kept in the note's fields and shown on the claim timeline and to Posting.
- Payment posting desk: Completed opens with Allowed, Paid, Adjustment, Deductible, Co-insurance, Co-pay (line totals), the check / EFT
  number, date and type filled from the AR entry that sent the claim (owner 16 Dec). The poster checks and changes them.
- A Without EOB remittance is for one claim: it is not applied to the patient's other claims.
- **Posting ledger (owner, 16 Dec 2026, 2.164.0).** Every Without EOB entry goes straight into the client's Payment posting ledger of the month,
  one row per service line: DOS, CPT, billed, allowed, paid, adjustment, deductible, co-insurance, co-pay, patient resp, check / EFT number,
  date and type. The Comment names the AR biller who typed it: `From AR (Without EOB: Client update): typed by <name>, line 1 of 2`. Next step,
  Posted date and Posted by stay for the poster. With the Posting hand-off these rows take the place of the plain From AR row; without one
  (the entry closes in AR) they are still added. No ledger made for the month: nothing is added. An edited entry adds no rows. Checks: suite157, suite83.
- Same rule on the page (remitCheck) and the server (cleanRemit). Test: suite157. The older checks get the answer a biller would give
  from the rig (With EOB where the EOB was already needed, else one made-up Without EOB line); suite115's form text check moved to the new note.


## Claims page: one line on top (owner, 24 Dec 2026, page 2.267.0)
- Owner: "so many empty space in the one side, we can just add everything to one line & categorize it". The title, Claims / Entries,
  the client and location, and every button sit on one line, each kind under its own small name with a thin line between: Show,
  Client / Location, Priority, Upload, Download. One line from a 1280 px window up; smaller windows wrap by group. A new button goes
  into the group it belongs to, never on a line of its own.
- The line that explained the page is on the title (hover). A desk or EV team lead still sees it at the end of the line.
- Entries uses the same line for its own client box and downloads. Its dates are back (last 7 days to start, any dates can be picked).
  Check: suite218; pictures: tools/browser/shot-claimsbar.cjs.

## Claims page cards (owner, 21 Dec 2026, server 2.196.0 / page 2.212.0)
- Six cards above the Claims filters, each with the count and the $ amount (balance): Total inventory (with Fresh · Worked),
  Assigned today (and how many billers), Worked today (and % of today's assigned worked), Unassigned (open, nobody has it, not at
  a desk), Follow-up due (worked, follow-up today or earlier), Overdue.
- Overdue (owner: "overdue means assigned but users done complete"): given to a biller before today (India day) and still on
  their list (assigned / in progress), not worked since. A claim at a desk or with the client is not overdue. The old
  "Overdue, no new entry" tick box (follow-up date passed) stays as it was.
- The cards follow every filter below them (op claims.summary, same WHERE as claims.list: claimsWhere). Clicking a card filters
  the list to those claims (claims.list card); the cards themselves stay put. Total inventory shows all again. Check: suite191.
- **For someone only on Eligibility Verification (2.221.0, owner, 23 Dec 2026: "Verifiers")** the six cards are in a verifier's
  words and count the EV hand-offs: Sent to EV (waiting, answered), Sent today, Answered today, No verifier yet, With verifiers,
  Late (open past its TAT). The AR-only filters (fresh / worked, posting and submission desks, follow-up due, overdue) are hidden.
- **Only clients with AR are in the client box (page 2.265.0, owner, 24 Dec 2026: "Costa & Alpha don't have AR, still coming in claim
  tab").** Claims and Entries list a client only when AR is in its scope of work (no scope saved = AR). On a desk or EV lead's Claims
  page only the EV-only clients are left out. A client opened from a link stays listed. Check: suite216.
