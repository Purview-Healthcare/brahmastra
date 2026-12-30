"""Builds the default blank appointment sheet (one sheet a day) that Brahmastra copies for a client whose EV sheets
it makes itself (2.156.0): Brahmastra Clients / <Client> / Eligibility Verification / <YYYY> / <NN. Month> / <Client> Appointment <MM-DD-YYYY>.xlsx.
The headers are ones the EV reader knows (EV_PROD_COLS in worker.js): the verifier types their EMP ID, never a name.
No patient data: the template is empty. Run: python3 tools/apt/apt_template.py"""
import openpyxl, os, re, base64, io
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter as L

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
ROWS = 1000
# (header, width, kind, list): kind date = mm/dd/yyyy; read = Brahmastra reads it for production
COLS = [("Appointment Date", 16, "date", None), ("Time", 10, "time", None), ("Location", 16, "", None), ("Patient Name", 24, "", None),
        ("Birth Date", 12, "date", None), ("Primary Insurance", 24, "", None), ("Secondary Insurance", 22, "", None),
        ("Form Type", 18, "", ["Full Breakdown", "Short Form", "Recently Verified", "Terminated", "N/A"]),
        ("Status", 14, "", ["Eligible", "Not Eligible", "N/A"]), ("Patient Type", 13, "", ["New", "Recall"]),
        ("Verifier's EMP ID", 16, "", None), ("DOW", 12, "date", None), ("Urgent", 9, "", ["Yes", "No"]), ("Notes", 30, "", None),
        ("Auditor EMP ID", 15, "", None), ("Audit Comments", 28, "", None), ("Audit Date", 12, "date", None)]

wb = openpyxl.Workbook(); ws = wb.active; ws.title = "Sheet1"; li = wb.create_sheet("Lists"); li.sheet_state = "hidden"; n = 0
wb.properties.creator = "Brahmastra"; wb.properties.lastModifiedBy = "Brahmastra"
HEAD = PatternFill("solid", fgColor="1F4E78")
for i, (h, w, k, lst) in enumerate(COLS, 1):
    c = ws.cell(1, i, h); c.font = Font(bold=True, color="FFFFFF"); c.fill = HEAD; c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    ws.column_dimensions[L(i)].width = w
    rng = f"{L(i)}2:{L(i)}{ROWS + 1}"
    if lst:
        # 2.286.0 (owner, 30 Dec 2026): the choices sit on the hidden Lists tab, so a client's own choices can go in (Report columns)
        n += 1; li.cell(1, n, h).font = Font(bold=True); li.column_dimensions[L(n)].width = 24
        for r, v in enumerate(lst, 2): li.cell(r, n, v)
        dv = DataValidation(type="list", formula1=f"=Lists!${L(n)}$2:${L(n)}$200", allow_blank=True, showErrorMessage=True, errorTitle="Pick from the list", error="Pick a value from the list.")
        dv.add(rng); ws.add_data_validation(dv)
    if k in ("date", "time"):
        for r in range(2, ROWS + 2): ws.cell(r, i).number_format = "mm/dd/yyyy" if k == "date" else "h:mm AM/PM"
ws.row_dimensions[1].height = 30
ws.freeze_panes = "A2"; ws.auto_filter.ref = f"A1:{L(len(COLS))}1"

buf = io.BytesIO(); wb.save(buf); data = buf.getvalue()
b64 = base64.b64encode(data).decode()
js = ("/* APT_TPL_START (made by tools/apt/apt_template.py: do not edit by hand) */\n"
      f"const APT_TPL_HEADERS = {[c[0] for c in COLS]!r};\n".replace("'", '"').replace('"Verifier"s EMP ID"', '"Verifier\'s EMP ID"') +
      f'const APT_TPL_B64 = "{b64}";\n/* APT_TPL_END */')
w = os.path.join(ROOT, "worker.js"); src = open(w).read()
if "/* APT_TPL_START" in src: src = re.sub(r"/\* APT_TPL_START.*?/\* APT_TPL_END \*/", lambda m: js, src, flags=re.S)
else: src = src.replace("/* QA_TPL_END */", "/* QA_TPL_END */\n" + js, 1)
open(w, "w").write(src)
print("apt template:", len(data), "bytes,", len(COLS), "columns")
