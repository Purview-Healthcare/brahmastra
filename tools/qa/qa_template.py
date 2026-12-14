"""Builds the blank AR QA tracker Brahmastra will make per client (Brahmastra Reports / <Team lead> / <Client> / QA tracker).
Columns are the ones Sasha's Third Eye reads (Audit Data, Error Parameters, Validation). Errors are the owner's AR QA sheet
(2.139.0): change ERRORS only. Formula columns are locked. Run: python3 tools/qa/qa_template.py
No patient data: the template is empty."""
import openpyxl, os
from openpyxl.styles import Font, PatternFill, Alignment, Protection
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter as L

HERE = os.path.dirname(os.path.abspath(__file__))
ROWS = 600  # formatted rows with formulas (a month's audits for one client)
# (error type, category header, criticality, weightage, description): placeholders, replaced by the real Error Parameters
# (error type, category header, criticality, weightage, description): the owner's AR QA sheet (Error Parameters), 2.139.0.
# Keep in step with QA_ERRORS_DEFAULT in worker.js (the Audit tab writes its audits into these columns).
_E = [("Actions", "Adjustments_Incorrect", "F", 0.08, "Incorrectly Moved For Adjustment/Write Off"),
      ("Actions", "Appeal Handling Error", "F", 0.08, "Appeal not prepared, not sent, sent to the wrong destination or by the wrong mode, or sent with incorrect / incomplete content or attachments."),
      ("Actions", "Insurance_Billing", "F", 0.08, "Claim billed, rebilled or corrected to the wrong payer, out of COB sequence, by the wrong mode, with wrong / missing claim data, or did not billed the claim."),
      ("Actions", "Patient_Billing", "F", 0.08, "Balance moved to or from patient responsibility incorrectly, at the wrong amount, or not moved when due."),
      ("Actions", "Adjustments_Missed", "F", 0.04, "Missed to take adjustment"),
      ("Actions", "Internal_Tasking", "M", 0.03, "Internal task or exception not raised, raised unnecessarily, or raised with incomplete/incorrect detail to supervisor / internal team."),
      ("Actions", "External_Tasking", "F", 0.03, "External task or exception not raised, raised unnecessarily, or raised with incomplete/incorrect detail to client."),
      ("Actions", "Follow_Up_process", "F", 0.04, "Claim not worked towards resolution/ Unnecessary multiple touch"),
      ("Analysis", "Insurance_Analysis", "F", 0.08, "Eligibility, benefits, insurance ID / card, payer ID or mailing address not verified or verified incorrectly."),
      ("Analysis", "Claim_Analysis", "M", 0.04, "Account, DOS, EOB, previous notes, rejection history, portal or claim-level detail not reviewed before acting."),
      ("Call_Analysis", "Call Necessity Error", "M", 0.04, "Call placed when it was not required, not placed when it was required, or placed when the payer website would have answered it."),
      ("Call_Analysis", "Call Optimization Error", "M", 0.04, "Call executed inefficiently - wrong number dialled, not ready with required info, time wasted on hold, alternate number not tried."),
      ("Call_Analysis", "Call Probing", "M", 0.03, "Required questions not asked on the call, or asked incorrectly, leaving the claim status or denial reason incomplete."),
      ("Compliance", "PHI", "F", 0.05, "Another patient's information, medical records, or EOB shared."),
      ("Integrity_Issue", "Data_Integrity", "F", 0.08, "Production claimed for work not performed, changed the notes, or notes posted without actually working the claim."),
      ("Notes_Documentation", "Appeal_Documentation", "M", 0.03, "Incorrect or inappropriate language used in the appeal packet."),
      ("Notes_Documentation", "Notes_Documentation", "M", 0.03, "Notes not posted, incomplete, duplicated, unclear or inappropriate; source of information, batch date, contact number or reference detail wrong or missing."),
      ("Notes_Documentation", "PMS/EHR_Documentation", "M", 0.02, "Patient or insurance details not updated in EHR, or updated incorrectly."),
      ("Process_Specific", "Client_Update", "F", 0.08, "Client directive not followed"),
      ("SAAG", "SAAG", "NF", 0.02, "Incorrect Status/ Max Action code taken")]
_CRIT = {"F": "Fatal Error", "M": "Major Error", "NF": "Non - Fatal Error"}
ERRORS = [(t, f"{n} ({c})", _CRIT[c], w, d) for t, n, c, w, d in _E]
G = {"claim": ("1F4E78", "Claim and biller"), "audit": ("1F4E78", "Audit"), "err": ("9C2F2F", "Errors (Yes / No, one column per error)"),
     "score": ("6B3FA0", "Score (locked: formulas)"), "fb": ("1F4E78", "Feedback, rebuttal and rework")}
# (header, width, kind, list) kind: text|date|money|lock ; list: Lists column letter
COLS = [("claim", [("Sr. No", 7, "lock", ""), ("Associate Name", 20, "text", "A"), ("Emp. ID", 10, "lock", ""), ("Team Lead", 16, "lock", ""),
                   ("Project", 12, "text", ""), ("Practice", 14, "text", ""), ("Location", 14, "text", ""), ("IG Claim ID#/Charge ID#", 18, "text", ""),
                   ("DOS", 11, "date", ""), ("Payer", 16, "text", ""), ("CPT", 9, "text", ""), ("Billed Amount($)", 12, "money", ""),
                   ("Balance Amount($)", 12, "money", ""), ("Age", 7, "lock", ""), ("Bucket", 15, "lock", "")]),
        ("audit", [("Date Worked", 11, "date", ""), ("Audit Date", 11, "date", ""), ("Week", 14, "lock", ""), ("Auditor Name", 18, "text", "A"),
                   ("Auditor Emp ID", 10, "lock", ""), ("Audit Category", 14, "text", "B"), ("VOIP#", 12, "text", ""), ("QA Status", 12, "text", "C")]),
        ("err", [(e[1], 13, "text", "D") for e in ERRORS]),
        ("score", [("Fatal Error Count", 9, "lock", ""), ("Major Error Count", 9, "lock", ""), ("Non - Fatal Error Count", 10, "lock", ""),
                   ("Defects / Error Count", 9, "lock", ""), ("Total Deduction", 10, "lock", ""), ("Final Audit Score %", 10, "lock", "")]),
        ("fb", [("Findings", 36, "text", ""), ("Feedback Status", 14, "text", "E"), ("Feedback Date", 11, "date", ""), ("Rebuttal Status", 13, "text", "F"),
                ("Rebuttal Comment", 30, "text", ""), ("Re-Audit By - Ops", 18, "text", "A"), ("Re-Audit Verdict - QA", 13, "text", "G"),
                ("Rework Needed - QA", 11, "text", "D"), ("Rework Complete - QA", 11, "text", "D")])]
LISTS = {"A": ("Names (from Validation)", []), "B": ("Audit Category", ["Data Audit", "Call Audit"]),
         "C": ("QA Status", ["Error", "No Error", "FYI"]), "D": ("Yes / No", ["Yes", "No"]), "E": ("Feedback Status", ["Yes", "No", "Not Required"]),
         "F": ("Rebuttal Status", ["Yes", "No", "Not Required"]), "G": ("Re-Audit Verdict", ["Agree", "Disagree"])}
WHITE = Font(bold=True, color="FFFFFF"); LOCKFILL = PatternFill("solid", fgColor="ECE4F6")

def protect(ws):
    p = ws.protection; p.sheet = True; p.autoFilter = False; p.sort = False; p.formatColumns = False; p.formatRows = False; p.insertRows = False

wb = openpyxl.Workbook(); ws = wb.active; ws.title = "Audit Data"
flat = [(g, *it) for g, items in COLS for it in items]; idx = {h: i + 1 for i, (g, h, *_r) in enumerate(flat)}
C = lambda h: L(idx[h])
c = 1
for g, items in COLS:
    color, label = G[g]; s = c
    for (h, w, k, lst) in items:
        cell = ws.cell(2, c, h); cell.font = WHITE; cell.alignment = Alignment(wrap_text=True, vertical="center", horizontal="center")
        cell.fill = PatternFill("solid", fgColor="6B3FA0" if k == "lock" else color); ws.column_dimensions[L(c)].width = w; c += 1
    ws.merge_cells(start_row=1, start_column=s, end_row=1, end_column=c - 1)
    b = ws.cell(1, s, label); b.font = Font(bold=True, color=color); b.alignment = Alignment(horizontal="center")
    for k in range(s, c): ws.cell(1, k).fill = PatternFill("solid", fgColor="DDEBF7")

errs = [C(e[1]) for e in ERRORS]
def span(crit): return [C(e[1]) for e in ERRORS if e[2] == crit]
for r in range(3, 3 + ROWS):
    has = f'${C("Associate Name")}{r}=""'
    look = lambda name, col: f'=IF({name}{r}="","",IFERROR(INDEX(Validation!${col}:${col},MATCH({name}{r},Validation!$A:$A,0)),""))'
    dw, dos, age = C("Date Worked"), C("DOS"), C("Age")
    cnt = lambda cols: "+".join(f'({x}{r}="Yes")' for x in cols) or "0"
    f = {"Sr. No": f'=IF({has},"",ROW()-2)',
         "Emp. ID": look(C("Associate Name"), "B"), "Team Lead": look(C("Associate Name"), "C"),
         "Auditor Emp ID": look(C("Auditor Name"), "B"),
         "Age": f'=IF(OR({dos}{r}="",{dw}{r}=""),"",{dw}{r}-{dos}{r})',
         "Bucket": f'=IF({age}{r}="","",IF({age}{r}<=30,"A: 0-30 Days",IF({age}{r}<=60,"B: 31-60 Days",IF({age}{r}<=90,"C: 61-90 Days",'
                   f'IF({age}{r}<=120,"D: 91-120 Days",IF({age}{r}<=180,"E: 121-180 Days",IF({age}{r}<=360,"F: 181-360 Days","G: 360 plus")))))))',
         "Week": f'=IF({dw}{r}="","","WE-"&TEXT({dw}{r}+7-WEEKDAY({dw}{r}),"mm/dd/yyyy"))',
         "Fatal Error Count": f'=IF({has},"",{cnt(span("Fatal Error"))})',
         "Major Error Count": f'=IF({has},"",{cnt(span("Major Error"))})',
         "Non - Fatal Error Count": f'=IF({has},"",{cnt(span("Non - Fatal Error"))})',
         "Defects / Error Count": f'=IF({has},"",{cnt(errs)})',
         "Total Deduction": f'=IF({has},"",' + "+".join(f"({x}{r}=\"Yes\")*'Error Parameters'!$E${i + 2}" for i, x in enumerate(errs)) + ")",
         "Final Audit Score %": f'=IF({has},"",IF({C("Fatal Error Count")}{r}>0,0,MAX(0,1-{C("Total Deduction")}{r})))'}
    for i, (g, h, w, k, lst) in enumerate(flat, 1):
        cell = ws.cell(r, i)
        if k == "lock": cell.value = f.get(h); cell.fill = LOCKFILL; cell.protection = Protection(locked=True)
        else: cell.protection = Protection(locked=False)
        if k == "date" or h == "Feedback Date": cell.number_format = "mm/dd/yyyy"
        if k == "money": cell.number_format = '"$"#,##0.00'
        if h in ("Total Deduction", "Final Audit Score %"): cell.number_format = "0%"

lt = wb.create_sheet("Lists")
for letter, (h, vals) in LISTS.items():
    lt[f"{letter}1"] = h; lt[f"{letter}1"].font = Font(bold=True); lt.column_dimensions[letter].width = 24
    for n, v in enumerate(vals, 2): lt[f"{letter}{n}"] = v
lt.sheet_state = "hidden"; protect(lt)
last = 2 + ROWS + 4000
for i, (g, h, w, k, lst) in enumerate(flat, 1):
    rng = f"{L(i)}3:{L(i)}{last}"
    if lst:
        n = 1 + len(LISTS[lst][1])
        dv = DataValidation(type="list", formula1="=Validation!$A$2:$A$601" if lst == "A" else f"=Lists!${lst}$2:${lst}${n}", allow_blank=True, showErrorMessage=True, errorTitle="Pick from the list", error="Pick a value from the list.")
    elif k == "date" or h == "Feedback Date":
        dv = DataValidation(type="date", operator="between", formula1="DATE(2000,1,1)", formula2="DATE(2100,12,31)", allow_blank=True, showErrorMessage=True, errorTitle="A date", error="Type a date, like 12/31/2026.")
    elif k == "money":
        dv = DataValidation(type="decimal", operator="between", formula1="-1000000", formula2="1000000", allow_blank=True, showErrorMessage=True, errorTitle="An amount", error="Type a number, like 125.50.")
    else: continue
    ws.add_data_validation(dv); dv.add(rng)
ws.freeze_panes = "C3"; ws.row_dimensions[2].height = 45; ws.auto_filter.ref = f"A2:{L(len(flat))}{2 + ROWS}"; protect(ws)

ep = wb.create_sheet("Error Parameters")
for j, (h, w) in enumerate([("Error Type", 20), ("Error Category", 26), ("Error Description", 44), ("Error Criticality", 18), ("Weightage", 11)], 1):
    cell = ep.cell(1, j, h); cell.font = WHITE; cell.fill = PatternFill("solid", fgColor="1F4E78"); ep.column_dimensions[L(j)].width = w
for n, (t, cat, crit, wt, desc) in enumerate(ERRORS, 2):
    for j, v in enumerate([t, cat, desc, crit, wt], 1):
        cell = ep.cell(n, j, v); cell.protection = Protection(locked=j in (2, 4))
        if j in (2, 4): cell.fill = LOCKFILL
    ep.cell(n, 5).number_format = "0%"
ep.cell(len(ERRORS) + 3, 1, "Error Category and Criticality are locked: they match the Audit Data columns. Weightage and the description can change.").font = Font(italic=True, color="666666")
protect(ep)

va = wb.create_sheet("Validation")
for j, (h, w) in enumerate([("Name", 22), ("Emp ID", 10), ("Team Lead", 18), ("Status", 14), ("DOJ", 11), ("Role", 12)], 1):
    cell = va.cell(1, j, h); cell.font = WHITE; cell.fill = PatternFill("solid", fgColor="1F4E78"); va.column_dimensions[L(j)].width = w
for n in range(2, 602):
    for j in range(1, 7): va.cell(n, j).protection = Protection(locked=False)
    va.cell(n, 5).number_format = "mm/dd/yyyy"
for col, vals in (("D", '"Production,OJT,Observation,Inactive"'), ("F", '"Biller,Auditor,Team Lead,SME"')):
    dv = DataValidation(type="list", formula1=vals, allow_blank=True); va.add_data_validation(dv); dv.add(f"{col}2:{col}601")
protect(va)

rm = wb.create_sheet("Read me", 0); rm.column_dimensions["A"].width = 120
for l in ["QA tracker (AR)", "", "HOW IT WORKS",
          "Validation tab: one line per biller and auditor (Name, Emp ID, Team Lead). The name dropdowns on Audit Data come from here.",
          "Audit Data tab: one line per audited claim. Pick the biller and the auditor; Emp ID, Team Lead and Auditor Emp ID fill by themselves.",
          "Errors: pick Yes on each error found, No otherwise. The (F), (M) and (NF) after the name mean Fatal, Major and Non - Fatal.",
          "Purple columns are formulas and are locked: Sr. No, Emp. ID, Team Lead, Age, Bucket, Week, Auditor Emp ID, the error counts, Total Deduction, Final Audit Score %.",
          "Score: any Fatal error makes the score 0%. Otherwise the score is 100% minus the Weightage of each error found (Error Parameters tab).",
          "Week is the week ending Saturday of the Date Worked. Age is Date Worked minus DOS.", "",
          "THIRD EYE", "Sasha's Third Eye reads this file as it is: upload it in the QA Sheet box. Do not rename the column headings."]:
    rm.append([l])
rm["A1"].font = Font(bold=True, size=14)
for row in rm.iter_rows(min_row=2):
    if row[0].value and str(row[0].value).isupper(): row[0].font = Font(bold=True, color="1F4E78")
wb.active = 1
out = os.path.join(HERE, "qa_ar.xlsx"); wb.save(out); print(out, len(flat), "columns")

# embed in worker.js (between the QA_TPL markers): the template (the reader finds the error columns by their (F) / (M) / (NF) ending)
import base64, json, re
ROOT = os.path.dirname(os.path.dirname(HERE))
b64 = base64.b64encode(open(out, "rb").read()).decode()
js = ("/* QA_TPL_START (made by tools/qa/qa_template.py: do not edit by hand) */\n"
      f'const QA_TPL_B64 = "{b64}";\n/* QA_TPL_END */')
w = os.path.join(ROOT, "worker.js"); src = open(w).read()
if "/* QA_TPL_START" in src: src = re.sub(r"/\* QA_TPL_START.*?/\* QA_TPL_END \*/", lambda m: js, src, flags=re.S)
else: src = src.replace("/* LEDGER_TPL_END */", "/* LEDGER_TPL_END */\n" + js, 1)
open(w, "w").write(src)
print("embedded", len(b64))
