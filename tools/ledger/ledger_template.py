"""Builds the two monthly ledger workbooks Brahmastra makes in OneDrive (Payment posting, Submission) and embeds them in
worker.js between the LEDGER_TPL markers, with the column layout the sync reads. Run: python3 tools/ledger/ledger_template.py
No patient data: the templates are empty. Brahmastra fills the Lists sheet's client columns (locations, payers, Emp IDs)."""
import openpyxl, base64, io, json, re, sys, os
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side, Protection
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
from openpyxl.utils import get_column_letter as L

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
ROWS = 1000  # formatted rows (a row after these still syncs; it only has no number format or formula)
G = {"match": ("1F3A5F", "Claim (to match with Brahmastra)"), "work": ("0F766E", "The work done"), "next": ("B45309", "What next (Brahmastra acts on this)"),
     "who": ("475569", "Who and when"), "fax": ("1F3A5F", "Fax entry (data entry types here)"), "cat": ("6D28D9", "Filled by Brahmastra"), "sup": ("9F1239", "Supervisor (Brahmastra fills it from the app: locked)"), "back": ("6D28D9", "Filled by Brahmastra (do not type here)")}
POST_NEXT = ["Posted - closed", "Posted - balance left", "Need AR assistance", "Need client assistance", "Denial", "Poster to check", "Credit / overpayment"]
SUB_NEXT = ["Submitted - AR follow up", "Need AR assistance", "Need client assistance", "Rejected - fix and resubmit", "Submission to check", "On hold"]
POST_REASONS = ["Claim already posted", "Claim denied", "Partial payment received", "Payment pending", "Claim not processed by insurance", "Authorization issue", "Eligibility issue",
  "Incorrect billing/coding", "Medical records required", "Claim submitted to incorrect payer", "Duplicate claim", "Contractual adjustment pending", "Underpayment",
  "No EOB / ERA attached", "Wrong EOB or wrong information from AR", "Amount mismatch", "Patient / account not found", "Payer not set up", "Duplicate payment",
  "Need EOB / ERA from the client", "Need payment / deposit details", "Need patient or account details", "Posted to wrong claim / patient", "Wrong amount posted", "Other"]
SUB_REASONS = ["Missing claim data", "Wrong information from AR", "No payer ID / address", "Authorization missing", "Duplicate claim", "Not ready to submit",
  "Need corrected demographics / insurance", "Need signature or documents", "Need authorization / referral", "Need coding clarification",
  "Subscriber / member ID invalid", "Patient name or DOB mismatch", "Payer ID or address invalid", "Rendering / billing NPI invalid or missing", "Taxonomy missing",
  "Diagnosis code invalid", "CPT or modifier invalid", "Place of service invalid", "Timely filing", "Coordination of benefits", "Other"]
PAY_TYPES = ["EFT", "Check", "Virtual card", "ERA", "Eyefinity", "Payspan", "APEX", "Instamed", "Portal", "Fax EOB", "AR EOB", "Patient payment", "Charge back", "Other"]
# 2.173.0 (owner, NAEC ledgers, 16 Dec 2026): Payment status (posting), Responsibility and Claim kind (submission). An older file without these columns still syncs
PAY_STATUS = ["Posted", "Resolved"]
RESPONSIBILITY = ["MBC responsibility", "Office responsibility", "Medicare crossover", "Voucher claim"]
CLAIM_KINDS = ["Exam", "Glasses", "Contact lens", "Voucher"]
# 2.229.0 (owner, 24 Dec 2026): Category: AR submission or Regular submission, AR posting or Regular posting: locked, Brahmastra fills it. A file made
# before has it added after its last column at the next sync
NEW_COLS = {"Payment status", "Responsibility", "Claim kind", "Category"}
SUB_MODES = ["Electronic", "Paper", "Portal", "Fax"]
SUB_TYPES = ["Fresh claim", "Corrected claim", "Resubmission", "Secondary claim", "Appeal"]
SUB_STATUS = ["Submitted", "Accepted by clearinghouse", "Accepted by payer", "Rejected by clearinghouse", "Rejected by payer", "On hold", "Not submitted"]
SUP = ["Close - with comment", "Send to AR", "Send to client"]
CODES = ["CO-4", "CO-11", "CO-16", "CO-18", "CO-22", "CO-27", "CO-29", "CO-45", "CO-50", "CO-96", "CO-97", "CO-109", "CO-119", "CO-131", "CO-197", "CO-204", "CO-252", "CO-253",
  "PR-1", "PR-2", "PR-3", "PR-27", "PR-96", "PR-119", "PR-204", "OA-18", "OA-23", "OA-109", "N290", "N362", "MA130", "A7:562", "A7:21", "A8:562"]
# Lists sheet columns: fixed letters the sync refreshes (D Location, E Payer, F Emp ID, G Name)
LISTS = ["Next step", "Reason", "Payment type / Mode", "Location", "Payer", "Emp ID", "Name (from Shastra)", "Supervisor decision", "Submission type", "Status", "Codes", "Payment status", "Responsibility", "Claim kind"]
# (header, width, needed, kind, list) kind: text|date|money|num|days|formula; list: Lists column letter, ! = strict, ~ = warning only
POST = [("match", [("Claim # / Invoice", 16, 1, "text", ""), ("Account # / MRN", 13, 0, "text", ""), ("Patient name", 20, 1, "text", ""), ("DOS", 11, 1, "date", ""),
          ("Location", 13, 1, "text", "!D"), ("Payer", 15, 1, "text", "~E"), ("CPT", 9, 0, "text", ""), ("Billed", 10, 1, "money", "")]),
        ("cat", [("Category", 18, 0, "text", "")]),
        ("work", [("Check / EFT #", 14, 1, "text", ""), ("Check / EFT date", 11, 1, "date", ""), ("Payment type", 12, 1, "text", "!C"), ("Posted date", 11, 1, "date", ""),
          ("Allowed", 10, 0, "money", ""), ("Paid", 10, 1, "money", ""), ("Adjustment", 10, 0, "money", ""), ("Adjustment code (CARC)", 11, 0, "text", "~K"),
          ("Deductible", 10, 0, "money", ""), ("Co-insurance", 10, 0, "money", ""), ("Co-pay", 9, 0, "money", ""), ("Patient resp", 10, 0, "money", ""), ("Write-off", 9, 0, "money", ""),
          ("Balance left", 11, 0, "formula", ""), ("Payment status", 13, 0, "text", "!L")]),
        ("next", [("Next step", 21, 1, "text", "!A"), ("Reason", 28, 0, "text", "!B"), ("Denial code (CARC / RARC)", 13, 0, "text", "~K"), ("Comment", 40, 0, "text", "")]),
        ("who", [("Posted by (Emp ID)", 12, 1, "text", "!F"), ("Date worked", 11, 1, "date", "")]),
        ("sup", [("Supervisor decision", 18, 0, "text", "!H"), ("Supervisor comment", 30, 0, "text", ""), ("Supervisor Emp ID", 12, 0, "text", "!F")]),
        ("back", [("Brahmastra result", 22, 0, "text", ""), ("Problem", 40, 0, "text", ""), ("Posted by (name)", 18, 0, "text", ""), ("Supervisor (name)", 18, 0, "text", ""),
          ("AR / TL answer", 36, 0, "text", ""), ("Synced on", 15, 0, "text", ""), ("Row ID", 10, 0, "text", "")])]
SUB = [("match", [("Claim # / Invoice", 16, 1, "text", ""), ("Account # / MRN", 13, 0, "text", ""), ("Patient name", 20, 1, "text", ""), ("DOS", 11, 1, "date", ""),
          ("Location", 13, 1, "text", "!D"), ("Payer", 15, 1, "text", "~E"), ("Payer ID", 9, 0, "text", ""), ("CPT", 9, 0, "text", ""), ("Billed", 10, 1, "money", "")]),
       ("cat", [("Category", 18, 0, "text", "")]),
       ("work", [("Submission date", 11, 1, "date", ""), ("Submission type", 15, 1, "text", "!I"), ("Mode", 11, 1, "text", "!C"), ("Clearinghouse batch #", 13, 0, "text", ""),
          ("Payer claim # (ICN)", 14, 0, "text", ""), ("Status", 20, 1, "text", "!J"), ("Responsibility", 18, 0, "text", "!M"), ("Claim kind", 12, 0, "text", "!N")]),
       ("next", [("Next step", 23, 1, "text", "!A"), ("Reason", 28, 0, "text", "!B"), ("Rejection code", 12, 0, "text", "~K"), ("Follow up after (days)", 10, 0, "days", ""), ("Comment", 40, 0, "text", "")]),
       ("who", [("Submitted by (Emp ID)", 12, 1, "text", "!F"), ("Date worked", 11, 1, "date", "")]),
       ("sup", [("Supervisor decision", 18, 0, "text", "!H"), ("Supervisor comment", 30, 0, "text", ""), ("Supervisor Emp ID", 12, 0, "text", "!F")]),
       ("back", [("Brahmastra result", 22, 0, "text", ""), ("Problem", 40, 0, "text", ""), ("Submitted by (name)", 18, 0, "text", ""), ("Supervisor (name)", 18, 0, "text", ""),
          ("AR / TL answer", 36, 0, "text", ""), ("Synced on", 15, 0, "text", ""), ("Row ID", 10, 0, "text", "")])]
# 2.199.0 (owner, 21 Dec 2026, REC): the Fax entry ledger. Data entry types each fax claim by hand (Entered By = their Emp ID); Brahmastra
# puts the row on the client's Submission desk, the Submission person sets the status in Brahmastra, and Brahmastra writes it back into
# the purple columns. No Assigned to (owner): the claims go to the Submission desk as for every client.
FAX_TYPES = ["Vision", "Medical"]
FAX = [("fax", [("Entry Date", 11, 1, "date", ""), ("Fax Date", 11, 1, "date", ""), ("Entered By (Emp ID)", 12, 1, "text", ""), ("Patient Name", 22, 1, "text", ""),
          ("DOB", 11, 1, "dob", ""), ("Insurance", 15, 1, "text", ""), ("Type", 10, 1, "text", "!A"), ("DOS", 11, 1, "date", ""), ("Location", 13, 1, "text", "~D"),
          ("Total Charges", 11, 1, "money", ""), ("File Name", 15, 1, "text", ""), ("Page No.", 8, 1, "whole", ""), ("Auth#", 12, 0, "id", ""), ("Primary Ins ID#", 15, 1, "id", "")]),
       ("back", [("Submission status", 20, 0, "text", ""), ("Submission date", 11, 0, "text", ""), ("Submission comment", 36, 0, "text", ""), ("Submitted by (Emp ID)", 12, 0, "text", ""),
          ("Inventory status", 26, 0, "text", ""), ("Brahmastra result", 24, 0, "text", ""), ("Problem", 40, 0, "text", ""), ("Synced on", 15, 0, "text", ""), ("Row ID", 10, 0, "text", "")])]
thin = Side(style="thin", color="C9D3DD")

def build(kind, cols, nexts, reasons, modes, readme):
    wb = openpyxl.Workbook(); ws = wb.active; ws.title = "Ledger"
    flat = [it for _, items in cols for it in items]; idx = {it[0]: i + 1 for i, it in enumerate(flat)}
    c = 1; groups = {}
    for g, items in cols:
        color, label = G[g]; s = c
        for (h, w, req, k, lst) in items:
            cell = ws.cell(2, c, h + (" *" if req else "")); cell.font = Font(bold=True, color="FFFFFF"); cell.fill = PatternFill("solid", fgColor=color)
            cell.alignment = Alignment(wrap_text=True, vertical="center"); ws.column_dimensions[L(c)].width = w
            groups[h] = g; c += 1
        ws.merge_cells(start_row=1, start_column=s, end_row=1, end_column=c - 1)
        b = ws.cell(1, s, label); b.font = Font(bold=True, color=color); b.alignment = Alignment(horizontal="center")
        for k in range(s, c): ws.cell(1, k).fill = PatternFill("solid", fgColor="F1F5F9")
    purple = PatternFill("solid", fgColor="F3E8FF")
    col = lambda h: L(idx[h])
    for i, (h, w, req, k, lst) in enumerate(flat, 1):
        cd = ws.column_dimensions[L(i)]
        cd.protection = Protection(locked=(groups[h] in ("back", "sup", "cat") or k == "formula"))  # 2.171.0 (owner): only the team's own columns can be typed in
        if groups[h] in ("back", "cat"): cd.fill = purple
        if k in ("date", "dob"): cd.number_format = "mm/dd/yyyy"
        if k == "id": cd.number_format = "@"
        if k == "money" or k == "formula": cd.number_format = '"$"#,##0.00'
    for r in range(3, 3 + ROWS):
        for i, (h, w, req, k, lst) in enumerate(flat, 1):
            if k == "formula":
                cell = ws.cell(r, i); cell.number_format = '"$"#,##0.00'; cell.protection = Protection(locked=True)
                cell.value = (f'=IF({col("Billed")}{r}="","",{col("Billed")}{r}-N({col("Paid")}{r})-N({col("Adjustment")}{r})-N({col("Write-off")}{r})-N({col("Patient resp")}{r}))')
    last = 2 + ROWS + 4000  # validations reach well past the formatted rows
    lt = wb.create_sheet("Lists")
    vals = {"A": nexts, "B": reasons, "C": modes, "H": SUP, "I": SUB_TYPES, "J": SUB_STATUS, "K": CODES, "L": PAY_STATUS, "M": RESPONSIBILITY, "N": CLAIM_KINDS}
    for j, h in enumerate(LISTS, 1):
        lt.cell(1, j, h).font = Font(bold=True); lt.column_dimensions[L(j)].width = 28
        for n, v in enumerate(vals.get(L(j), []), 2): lt.cell(n, j, v)
    lt.sheet_state = "hidden"
    for i, (h, w, req, k, lst) in enumerate(flat, 1):
        rng = f"{L(i)}3:{L(i)}{last}"
        if lst:
            strict, letter = lst[0] == "!", lst[1]
            dv = DataValidation(type="list", formula1=f"=Lists!${letter}$2:${letter}$600", allow_blank=True, showErrorMessage=True,
                                errorStyle="stop" if strict else "warning", errorTitle="Pick from the list",
                                error="Pick a value from the list." if strict else "This is not in the list. Press Yes to keep it anyway.")
        elif k == "date":
            dv = DataValidation(type="date", operator="between", formula1="DATE(2000,1,1)", formula2="DATE(2100,12,31)", allow_blank=True, showErrorMessage=True,
                                errorTitle="A date", error="Type a date, like 12/31/2026.")
        elif k == "money":
            dv = DataValidation(type="decimal", operator="between", formula1="-1000000", formula2="1000000", allow_blank=True, showErrorMessage=True,
                                errorTitle="An amount", error="Type a number, like 125.50 (no $ or text).")
        elif k == "dob":
            dv = DataValidation(type="date", operator="between", formula1="DATE(1900,1,1)", formula2="DATE(2100,12,31)", allow_blank=True, showErrorMessage=True,
                                errorTitle="A date", error="Type a date, like 03/08/1990.")
        elif k == "whole":
            dv = DataValidation(type="whole", operator="between", formula1="1", formula2="100000", allow_blank=True, showErrorMessage=True, errorTitle="A number", error="Type a whole number, like 12.")
        elif k == "days":
            dv = DataValidation(type="whole", operator="between", formula1="1", formula2="365", allow_blank=True, showErrorMessage=True, errorTitle="Days", error="Type days from 1 to 365.")
        else: continue
        ws.add_data_validation(dv); dv.add(rng)
    ws.freeze_panes = "D3"; ws.row_dimensions[2].height = 40; ws.auto_filter.ref = f"A2:{L(len(flat))}{2 + ROWS}"
    p = ws.protection; p.sheet = True; p.autoFilter = False; p.sort = False; p.insertRows = False; p.deleteRows = False; p.formatColumns = False; p.formatRows = False; p.formatCells = False
    rm = wb.create_sheet("Read me", 0); rm.column_dimensions["A"].width = 120
    for l in readme: rm.append([l])
    rm["A1"].font = Font(bold=True, size=14)
    for row in rm.iter_rows(min_row=2):
        if row[0].value and str(row[0].value).isupper(): row[0].font = Font(bold=True, color="1F3A5F")
    wb.active = 1
    buf = io.BytesIO(); wb.save(buf); data = buf.getvalue()
    open(os.path.join(HERE, f"ledger_{kind}.xlsx"), "wb").write(data)
    layout = [{"h": h, "g": groups[h], "need": bool(req), "kind": k, "col": i, **({"opt": True} if h in NEW_COLS else {})} for i, (h, w, req, k, lst) in enumerate(flat, 1)]
    return base64.b64encode(data).decode(), layout

COMMON = ["HOW IT WORKS", "Type your work on the Ledger sheet. Brahmastra reads it every 2 minutes (or press Sync now in Brahmastra).",
  "Pick from the dropdowns. Emp ID: pick your own Emp ID. Brahmastra writes your name from Shastra in the purple columns.",
  "Purple and Supervisor columns are Brahmastra's, and so is Balance left (a formula). They are locked: you cannot type there.",
  "The purple columns show what Brahmastra did with the row and the AR / team lead's answer.",
  "Do not delete a row after Brahmastra acted on it. Deleting it undoes nothing; the team lead is told.", "",
  "SUPERVISOR", "The supervisor decides in Brahmastra (Ledger board: Supervisor review, Kept open, To check, On hold rows): an action and a comment.",
  "Brahmastra then writes the decision, the comment and the supervisor's Emp ID into the Supervisor columns here. Nobody types in them.", ""]
pb, pl = build("posting", POST, POST_NEXT, POST_REASONS, PAY_TYPES, ["Payment posting ledger", ""] + COMMON + ["NEXT STEP",
  "Posted - closed: Brahmastra checks the row. If every check passes, the claim is closed in AR. If not, it stays open with the problem written here.",
  "Checks: claim found once, Check / EFT # and dates filled (not in the future), Paid 0 or more and not over Allowed, Billed - Paid - Adjustment - Write-off - Patient resp = 0,",
  "Patient resp = Deductible + Co-insurance + Co-pay (when given), no repeated Check / EFT # on the claim, Billed the same as in Brahmastra.",
  "Posted - balance left: Reason needed. The claim goes to the AR team lead with the balance left.",
  "Need AR assistance / Need client assistance / Credit / overpayment: Reason needed. The claim goes to the AR team lead.",
  "Denial: Reason and Denial code needed. The claim goes to the AR team lead.", "Poster to check: stays on the Posting desk's To check list. Nothing changes in AR.", "",
  "CATEGORY", "AR posting: AR sent this claim to Payment posting (Brahmastra adds the row). Regular posting: every other row. Brahmastra fills it.",
  "ASSIGNED", "The Payment posting team lead assigns rows in Brahmastra (Ledger board, Assign to). The person's Emp ID is then in Posted by (Emp ID)."])
sb, sl = build("submission", SUB, SUB_NEXT, SUB_REASONS, SUB_MODES, ["Submission ledger", ""] + COMMON + ["NEXT STEP",
  "Submitted - AR follow up: Brahmastra checks the row. If every check passes, the claim is marked submitted and comes back to AR for follow up after the days given (15 if empty).",
  "Checks: claim found, Submission date filled (not in the future, not before the DOS), Submission type and Mode picked, Status Submitted or Accepted, Billed the same as in Brahmastra, not twice on one day.",
  "Need AR assistance / Need client assistance: Reason needed. The claim goes to the AR team lead.",
  "Rejected - fix and resubmit: Reason and Rejection code needed. Stays on the Submission desk's To check list.",
  "Submission to check / On hold: stays on the Submission desk's To check list. On hold needs a Reason.", "",
  "CATEGORY", "AR submission: AR sent this claim to Submission (Brahmastra adds the row). Regular submission: every other row. Brahmastra fills it.",
  "ASSIGNED", "The Submission team lead assigns rows in Brahmastra (Ledger board, Assign to). The person's Emp ID is then in Submitted by (Emp ID)."])
fb, fl = build("fax", FAX, FAX_TYPES, [], [], ["Fax entry ledger", "", "HOW IT WORKS (one row = one claim from a fax)",
  "Data entry: type each fax claim on the Ledger sheet (navy columns). Columns with * are a must. Entered By = your own Emp ID.",
  "Brahmastra reads the sheet every 2 minutes and puts each new row on the client's Submission desk (as for every client).",
  "The Submission person works the claim in Brahmastra and picks: Submitted, Need Client Assistance, Need AR Assistance or Pending.",
  "Brahmastra then fills the purple columns by itself: Submission status, date, comment, the submitter's Emp ID and where the claim is now.",
  "Purple columns are Brahmastra's and locked: nobody types there.", "",
  "NEEDS FIXING", "A row with a must column empty, a wrong Type, or an Emp ID that is not in Shastra is not sent: the Problem column says what to fix.",
  "Fix the row in the sheet; Brahmastra reads it again at its next sync.", "",
  "COUNTS", "The Submission dashboard shows rows entered per data entry Emp ID and claims submitted per submitter Emp ID.",
  "Do not delete a row after Brahmastra sent it. Deleting it undoes nothing."])
# 2.254.0 (owner, 29 Dec 2026, REC): one Submission ledger with two sheets: Fresh Claim Submission (it takes the place of the Fax entry ledger) and
# AR Submission (each claim with AR's notes). One Submission Mode column, no Responsibility or Claim kind, four choices of Status, Submission
# Comments. Next step fills by itself from Status (a locked formula). Headers the sync reads under another name: LEDGER_TWO_AS in worker.js
TWO_STATUS = ["Submitted", "Not submitted", "Need AR assistance", "Need client assistance"]
def two_sheets():
    navy, blue, teal, amber, slate, rose, purple = "1F3A5F", "1D4ED8", "0F766E", "B45309", "475569", "9F1239", "6D28D9"
    fax = lambda m: ("Fax entry", blue, "fax", [("Entry Date", 12, m, "date", ""), ("Fax Date", 12, m, "date", ""), ("Entered By (Emp ID)", 13, m, "text", ""), ("Type", 10, m, "text", "!A"),
        ("File Name/Location", 28, m, "text", ""), ("Page No.", 9, m, "whole", ""), ("Auth#", 14, 0, "id", ""), ("Primary Ins ID#", 16, m, "id", "")])
    # a fax claim has no Claim # yet: it is a must only for AR's claims
    claim = lambda fresh: ("Claim", navy, "match", [("Claim # / Invoice", 18, 0 if fresh else 1, "id", ""), ("Account # / MRN", 13, 0, "id", ""), ("Patient name", 22, 1, "text", ""), ("DOB", 12, 1 if fresh else 0, "dob", ""), ("DOS", 12, 1, "date", ""),
        ("Location", 13, 1, "text", "!D"), ("Payer", 16, 1, "text", "~E"), ("Payer ID", 10, 0, "id", ""), ("CPT", 10, 0, "id", ""), ("Billed", 11, 1, "money", "")])
    notes = ("From AR", purple, "ar", [("AR Notes", 50, 0, "lock", "")])
    rest = [("Submission Team", teal, "work", [("Submission date", 12, 1, "date", ""), ("Submission Mode", 13, 1, "text", "!C"), ("Clearinghouse batch #", 14, 0, "id", ""), ("Payer claim # (ICN)", 15, 0, "id", ""),
              ("Status", 22, 1, "text", "!J"), ("Submission Comments", 44, 0, "text", "")]),
            ("What next", amber, "next", [("Next step", 24, 0, "next", ""), ("Reason", 28, 0, "text", "!B"), ("Rejection code", 12, 0, "text", "~K"), ("Follow up after (days)", 11, 0, "days", "")]),
            ("Who and when", slate, "who", [("Submitted by (Emp ID)", 13, 1, "text", "!F"), ("Date worked", 12, 1, "date", "")]),
            ("Supervisor (from Brahmastra: locked)", rose, "sup", [("Supervisor decision", 18, 0, "lock", ""), ("Supervisor comment", 28, 0, "lock", ""), ("Supervisor Emp ID", 12, 0, "lock", "")]),
            ("Filled by Brahmastra (locked)", purple, "back", [("Brahmastra result", 24, 0, "lock", ""), ("Problem", 36, 0, "lock", ""), ("AR / TL answer", 32, 0, "lock", ""), ("Synced on", 18, 0, "lock", ""), ("Row ID", 13, 0, "lock", "")])]
    wb = openpyxl.Workbook(); rm = wb.active; rm.title = "Read me"; rm.column_dimensions["A"].width = 130; layout = {}
    last = 2 + ROWS + 4000; fmt = {"date": "mm/dd/yyyy", "dob": "mm/dd/yyyy", "money": '"$"#,##0.00', "id": "@"}; grey = PatternFill("solid", fgColor="F1F5F9"); red = PatternFill("solid", bgColor="FECACA", fgColor="FECACA")
    for key, name, groups in (("fresh", "Fresh Claim Submission", [fax(1), claim(True)] + rest), ("ar", "AR Submission", [claim(False), notes, fax(0)] + rest)):
        ws = wb.create_sheet(name); flat = [(color, g, *it) for _, color, g, items in groups for it in items]; at = {it[2]: L(i) for i, it in enumerate(flat, 1)}; c = 1
        for label, color, g, items in groups:
            ws.merge_cells(start_row=1, start_column=c, end_row=1, end_column=c + len(items) - 1)
            for k in range(c, c + len(items)): ws.cell(1, k).fill = PatternFill("solid", fgColor=color)
            ws.cell(1, c, label).font = Font(bold=True, color="FFFFFF"); c += len(items)
        for i, (color, g, h, w, req, k, lst) in enumerate(flat, 1):
            cell = ws.cell(2, i, h + (" *" if req else "")); cell.font = Font(bold=True, color="FFFFFF"); cell.fill = PatternFill("solid", fgColor=color); cell.alignment = Alignment(wrap_text=True, vertical="center", horizontal="center")
            cd = ws.column_dimensions[L(i)]; cd.width = w; lock = k in ("lock", "next"); cd.protection = Protection(locked=lock); cd.alignment = Alignment(vertical="top", wrap_text=h in ("AR Notes", "Submission Comments", "Problem"))
            if lock: cd.fill = grey
            if k in fmt: cd.number_format = fmt[k]
            rng = f"{L(i)}3:{L(i)}{last}"; V = lambda **a: DataValidation(allow_blank=True, showErrorMessage=True, **a); dv = None
            if lst: dv = V(type="list", formula1=f"=Lists!${lst[1]}$2:${lst[1]}$" + {"A": "3", "C": "5", "J": "5"}.get(lst[1], "600"), errorStyle="stop" if lst[0] == "!" else "warning", errorTitle="Pick from the list",
                           error="Pick a value from the list." if lst[0] == "!" else "This is not in the list. Press Yes to keep it anyway.")
            elif k in ("date", "dob"): dv = V(type="date", operator="between", formula1="DATE(1900,1,1)" if k == "dob" else "DATE(2000,1,1)", formula2="DATE(2100,12,31)", errorTitle="A date", error="Type a date, like 01/15/2027.")
            elif k == "money": dv = V(type="decimal", operator="between", formula1="-1000000", formula2="1000000", errorTitle="An amount", error="Type a number, like 125.50 (no $ or text).")
            elif k in ("whole", "days"): dv = V(type="whole", operator="between", formula1="1", formula2="365" if k == "days" else "100000", errorTitle="A number", error="Type a whole number, like 12.")
            if dv: ws.add_data_validation(dv); dv.add(rng)
        st, cm, sd, nx = at["Status"], at["Submission Comments"], at["Submission date"], at["Next step"]
        for r in range(3, 3 + ROWS):
            x = ws[f"{nx}{r}"]; x.value = f'=IF({st}{r}="Submitted","Submitted - AR follow up",{st}{r}&"")'; x.protection = Protection(locked=True); x.fill = grey
        cf = lambda a, f, fill: ws.conditional_formatting.add(f"{a}3:{a}{last}", FormulaRule(formula=[f], fill=fill))
        for v, hexc in zip(TWO_STATUS, ["DCFCE7", "FEE2E2", "FEF3C7", "DBEAFE"]): cf(st, f'${st}3="{v}"', PatternFill("solid", bgColor=hexc, fgColor=hexc))
        cf(cm, f'AND(${st}3<>"",${st}3<>"Submitted",${cm}3="")', red); cf(sd, f'AND(${st}3="Submitted",${sd}3="")', red)
        ws.freeze_panes = "D3"; ws.row_dimensions[2].height = 34; ws.auto_filter.ref = f"A2:{L(len(flat))}{2 + ROWS}"
        p = ws.protection; p.sheet = True
        for a in ("autoFilter", "sort", "insertRows", "deleteRows", "formatColumns", "formatRows", "formatCells"): setattr(p, a, False)
        layout[key] = {"name": name, "cols": [{"h": h, "g": g, "need": bool(req), "kind": k} for (_, g, h, w, req, k, lst) in flat]}
    lt = wb.create_sheet("Lists"); lt.sheet_state = "hidden"
    for a, (h, vs) in {"A": ("Type", FAX_TYPES), "B": ("Reason", SUB_REASONS), "C": ("Submission Mode", SUB_MODES), "D": ("Location", []), "E": ("Payer", []), "F": ("Emp ID", []), "G": ("Name (from Shastra)", []), "J": ("Status", TWO_STATUS), "K": ("Codes", CODES)}.items():
        lt[a + "1"] = h; lt.column_dimensions[a].width = 28
        for n, v in enumerate(vs, 2): lt[f"{a}{n}"] = v
    for l in ["Submission ledger", "", "TWO SHEETS", "Fresh Claim Submission: new claims from faxes. Data entry types the blue and navy columns; Entered By = your own Emp ID.",
      "AR Submission: claims AR sent for submission, each with AR's notes. Brahmastra adds these rows.", "",
      "SUBMISSION TEAM", "Fill Submission date, Submission Mode, Status, Submission Comments, your Emp ID and Date worked. Next step fills by itself from Status.",
      "Submitted: Brahmastra checks the row and AR gets the claim back for follow up (15 days if Follow up after is empty). A fresh claim is added to AR by itself.",
      "Need AR assistance / Need client assistance: the claim goes to the AR team lead. Write what is needed in Submission Comments.", "Not submitted: stays with you. Write why in Submission Comments.", "",
      "HOW IT WORKS", "Brahmastra reads both sheets every 2 minutes (or press Sync now). Columns with * are a must. Grey columns are locked: nobody types there.",
      "The Problem column says what to fix. Do not delete a row after Brahmastra acted on it. Deleting it undoes nothing."]: rm.append([l])
    rm["A1"].font = Font(bold=True, size=14)
    for row in rm.iter_rows(min_row=2):
        if row[0].value and str(row[0].value).isupper(): row[0].font = Font(bold=True, color=navy)
    wb.active = 1; buf = io.BytesIO(); wb.save(buf); open(os.path.join(HERE, "ledger_submission_two.xlsx"), "wb").write(buf.getvalue())
    return base64.b64encode(buf.getvalue()).decode(), layout
tb, tl = two_sheets()
js = ("/* LEDGER_TPL_START (made by tools/ledger/ledger_template.py: do not edit by hand) */\n"
      f"const LEDGER_LAYOUT = {json.dumps({'posting': pl, 'submission': sl, 'fax': fl}, separators=(',', ':'))};\n"
      f"const LEDGER_TWO = {json.dumps(tl, separators=(',', ':'))};\n"
      f"const LEDGER_LISTS = {json.dumps({'posting': {'next': POST_NEXT, 'reasons': POST_REASONS, 'modes': PAY_TYPES, 'pstatus': PAY_STATUS}, 'submission': {'next': SUB_NEXT, 'reasons': SUB_REASONS, 'modes': SUB_MODES, 'types': SUB_TYPES, 'status': SUB_STATUS, 'resp': RESPONSIBILITY, 'kinds': CLAIM_KINDS}, 'fax': {'types': FAX_TYPES}, 'sup': SUP}, separators=(',', ':'))};\n"
      f'const LEDGER_TPL_B64 = {{ posting: "{pb}", two: "{tb}", fax: "{fb}", submission: "{sb}" }};\n/* LEDGER_TPL_END */')
w = os.path.join(ROOT, "worker.js"); src = open(w).read()
if "/* LEDGER_TPL_START" in src: src = re.sub(r"/\* LEDGER_TPL_START.*?/\* LEDGER_TPL_END \*/", lambda m: js, src, flags=re.S)
else:
    anchor = "const MONTHS_LONG = "
    src = src.replace(anchor, js + "\n" + anchor, 1)
open(w, "w").write(src)
print("posting", len(pb), "submission", len(sb), "fax", len(fb), "cols", len(pl), len(sl), len(fl))
