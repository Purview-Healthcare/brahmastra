"""Builds the blank monthly EV sheet Brahmastra fills from a raw PMS report (owner, 22 Dec 2026, NAEC): one sheet a month,
"<Client> EV - January 2027.xlsx" in Brahmastra Clients / <Client> / Eligibility Verification / <YYYY> / <NN. Month>.
The headers are the team's own EV form headers; the last four (Phone, PMS Status, PMS Note, Appt Time) come from the PMS report.
Columns are matched by these names in worker.js (EVM_HEADERS): do not rename them. No patient data: the template is empty.
Run: python3 tools/apt/ev_month_template.py"""
import openpyxl, os, re, base64, io, json
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import CellIsRule, FormulaRule
from openpyxl.utils import get_column_letter as L

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
LAST = 4000
VISITS = ["Comprehensive Exam - New Pt", "Comprehensive Exam - Existing Pt", "Comprehensive Exam", "92012 Intermediate Exam - Existing Pt",
  "Intermediate Exam", "Eye Exam with Contacts", "Contact Lens Follow Up", "Dilation", "Medical - New Pt", "Medical", "Medical - New & Established Self Pay",
  "99202 Office Visit - New Pt", "99203 Office Visit - New Pt", "Refraction", "Not mentioned"]
PAYERS = ["1199 Local Benefit Fund", "AARP Medicare Advantage (UHC)", "AARP Medicare Supplement (UHC)", "Aetna", "Aetna EyeMed", "Affinity Health Plan (Molina)", "BCBS NY", "Cigna",
  "Davis Vision", "Davis Vision (Fidelis)", "Emblem Health", "EyeMed", "Fidelis Care", "GHI (Emblem Health)", "General Vision Services (GVS)", "Globe Life Insurance NY",
  "Healthfirst", "Humana", "MVP Health Plan", "MagnaCare", "March Vision", "Medicaid NY", "Medicare", "Meritain Health", "MetroPlus Health", "Molina Healthcare",
  "NYC Employees PPO", "Oxford Health Plan", "Self Pay", "Spectera (UHC Vision)", "Superior Vision", "UHC", "VSP", "Vision Screening", "Welfare Fund", "Wellcare"]
STATUSES = ["Active", "Inactive", "Medical Inactive", "Member Not Eligible", "Self Pay", "Need Active Insurance Info", "Need Member ID / DOB", "Member Not Found", "Need Portal Access", "Need Assistance"]
YN = ["Yes", "No", "N/A"]
LISTS = [("Visit Type", VISITS), ("Yes / No", YN), ("Primary Insurance", PAYERS), ("Secondary Insurance", ["None"] + PAYERS), ("EV Status", STATUSES),
  ("Responsibility", ["MBC Responsibility", "Office Responsibility"]), ("Row Note", ["Added", "Recently Worked", "Cancelled"])]
# (header, width, list, date, who fills it: pms = Brahmastra from the report, ver = the verifier, end = the four PMS columns)
COLS = [("DOS", 12, None, 1, "pms"), ("Patient Name", 26, None, 0, "pms"), ("DOB", 12, None, 1, "pms"), ("Visit Type (Form Type)", 32, "Visit Type", 0, "pms"),
  ("Exam", 8, "Yes / No", 0, "ver"), ("Contact Lens Service", 11, "Yes / No", 0, "ver"), ("Lens", 8, "Yes / No", 0, "ver"), ("Frame", 8, "Yes / No", 0, "ver"), ("Contact Lens", 10, "Yes / No", 0, "ver"),
  ("Provider", 17, None, 0, "pms"), ("Primary Insurance", 27, "Primary Insurance", 0, "pms"), ("Auth for Exam and Contact Lens Services", 16, None, 0, "ver"),
  ("Auth for Frame, Lens, Contact Lens", 16, None, 0, "ver"), ("Secondary Insurance", 24, "Secondary Insurance", 0, "pms"), ("EV Status", 25, "EV Status", 0, "ver"), ("Notes", 55, None, 0, "ver"),
  ("Verifier's EMP ID", 13, None, 0, "ver"), ("Work Date", 12, None, 1, "ver"), ("Responsibility", 21, "Responsibility", 0, "ver"), ("Row Note", 15, "Row Note", 0, "ver"),
  ("Phone", 14, None, 0, "end"), ("PMS Status", 14, None, 0, "end"), ("PMS Note", 40, None, 0, "end"), ("Appt Time", 12, None, 0, "end")]
COLOR = {"pms": "0E6E6E", "ver": "0F2A44", "end": "5B4A9A"}
fill = lambda c: PatternFill("solid", fgColor=c)
HF = Font(name="Arial", size=10, bold=True, color="FFFFFF"); BF = Font(name="Arial", size=10)

wb = openpyxl.Workbook(); ws = wb.active; ws.title = "EV Log"; li = wb.create_sheet("Lists"); li.sheet_state = "hidden"
wb.properties.creator = "Brahmastra"; wb.properties.lastModifiedBy = "Brahmastra"
at = {}
for i, (name, vals) in enumerate(LISTS, 1):
    li.cell(1, i, name).font = HF; li.cell(1, i).fill = fill("0F2A44"); li.column_dimensions[L(i)].width = 34; at[name] = L(i)
    for r, v in enumerate(vals, 2): li.cell(r, i, v).font = BF
for i, (h, w, lst, date, who) in enumerate(COLS, 1):
    c = ws.cell(1, i, h); c.font = HF; c.fill = fill(COLOR[who]); c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    d = ws.column_dimensions[L(i)]; d.width = w; d.font = BF; rng = f"{L(i)}2:{L(i)}{LAST}"
    if date:
        d.number_format = "mm/dd/yyyy"
        dv = DataValidation(type="date", operator="between", formula1="DATE(1900,1,1)", formula2="DATE(2100,12,31)", allow_blank=True, showErrorMessage=True, errorTitle="Date", error="Type a date like 01/15/2027.")
        ws.add_data_validation(dv); dv.add(rng)
    if h == "Appt Time": d.number_format = "h:mm AM/PM"
    if lst:
        # the list may grow: a new payer goes at the bottom of its column on the hidden Lists tab (down to row 200)
        dv = DataValidation(type="list", formula1=f"Lists!${at[lst]}$2:${at[lst]}$200", allow_blank=True, showErrorMessage=True, errorTitle="Pick from the list", error="Pick a value from the list.")
        ws.add_data_validation(dv); dv.add(rng)
S = L([c[0] for c in COLS].index("EV Status") + 1); N = L([c[0] for c in COLS].index("Row Note") + 1); end = L(len(COLS)); sr = f"{S}2:{S}{LAST}"
ws.conditional_formatting.add(sr, CellIsRule(operator="equal", formula=['"Active"'], fill=PatternFill(bgColor="E3F4E8")))
for t in ("Inactive", "Medical Inactive", "Member Not Eligible"): ws.conditional_formatting.add(sr, CellIsRule(operator="equal", formula=[f'"{t}"'], fill=PatternFill(bgColor="FDE2E1")))
ws.conditional_formatting.add(sr, FormulaRule(formula=[f'OR(LEFT({S}2,4)="Need",{S}2="Member Not Found")'], fill=PatternFill(bgColor="FFF1CC")))
ws.conditional_formatting.add(f"A2:{end}{LAST}", FormulaRule(formula=[f'${N}2="Cancelled"'], font=Font(color="8A94A0", strike=True)))
ws.row_dimensions[1].height = 42; ws.freeze_panes = "C2"; ws.auto_filter.ref = f"A1:{end}{LAST}"

buf = io.BytesIO(); wb.save(buf); data = buf.getvalue()
out = os.environ.get("OUT")
if out: open(out, "wb").write(data)
js = ("/* EVM_TPL_START (made by tools/apt/ev_month_template.py: do not edit by hand) */\n"
      f"const EVM_HEADERS = {json.dumps([c[0] for c in COLS])};\n" f'const EVM_TPL_B64 = "{base64.b64encode(data).decode()}";\n/* EVM_TPL_END */')
w = os.path.join(ROOT, "worker.js"); src = open(w, encoding="utf8").read()
if "/* EVM_TPL_START" in src: src = re.sub(r"/\* EVM_TPL_START.*?/\* EVM_TPL_END \*/", lambda m: js, src, flags=re.S)
else: src = src.replace("/* APT_TPL_END */", "/* APT_TPL_END */\n" + js, 1)
open(w, "w", encoding="utf8").write(src)
print("monthly EV template:", len(data), "bytes,", len(COLS), "columns")
