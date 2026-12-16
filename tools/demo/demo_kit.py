"""Synthetic test files for the demo client (owner, 16 Dec 2026). No real patients: every name is "Test Patient NN".
Run: python3 tools/demo/demo_kit.py <dir>, then node tools/demo/embed.mjs <dir> (writes the DEMO_KIT block in worker.js)."""
import openpyxl, datetime as dt, random, os, sys
from openpyxl.styles import Font, PatternFill
OUT = sys.argv[1]; random.seed(7)
T = dt.date(2026, 12, 16); d = lambda n: T - dt.timedelta(days=n)
CLIENT, CODE = "Demo Test Dental", "DEMO"; LOCS = ["Main Office", "North Clinic"]
PAYERS = ["Delta Dental", "Aetna Dental", "Cigna Dental", "MetLife Dental", "Guardian Dental", "United Concordia"]
CDT = ["D0120", "D0150", "D1110", "D0274", "D2391", "D2740", "D4341", "D7140"]
def save(wb, name): wb.save(os.path.join(OUT, name)); print("made", name)
def head(ws, hs):
    for i, h in enumerate(hs, 1): c = ws.cell(1, i, h); c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor="1F4E78")
# 1. AR inventory: 40 claims, every kind
H = ["Claim #", "Account #", "Patient Name", "Payer", "DOS", "CPT", "Provider", "Billed Amount", "Balance", "Status", "Sub Status",
     "Action", "Comments", "Date Worked", "Follow Up Date", "Aging Bucket", "Location"]
BASE = ([("fresh", "", "", "", "")] * 14 +
  [("worked", "No response", "", "Call payer", "Called payer, claim in process. Call back in 15 days.")] * 6 +
  [("worked", "Denied", "CO-16 Missing information", "Need to Resubmit", "Denied for missing info. Corrected claim needed.")] * 4 +
  [("worked", "Denied", "CO-197 Authorization absent", "Appeal", "Auth missing. Appeal with records.")] * 3 +
  [("worked", "In process", "Paid per payer, not posted", "Need to post", "Payer says paid on EFT. Not posted in PM.")] * 4 +
  [("worked", "Rejected", "Invalid member ID", "Need to Resubmit", "Clearinghouse rejection, fix member ID.")] * 3 +
  [("worked", "In process", "", "Follow up", "Claim in process with payer.")] * 3 +
  [("fresh", "", "", "", "")] * 3)   # the last 3 of each 40: old DOS, TFL soon
N = int(os.environ.get("DEMO_CLAIMS", "200"))
kinds = [BASE[i % 40] for i in range(N)]
claims = []
inv = openpyxl.Workbook(); ws = inv.active; ws.title = "Inventory"; head(ws, H)
for i, (k, st, sub, act, com) in enumerate(kinds, 1):
    dos = d(random.randint(20, 150)) if (i - 1) % 40 < 37 else d(random.randint(330, 350))
    billed = random.choice([95, 140, 185, 260, 420, 980, 1250]); bal = billed
    worked = d(random.randint(10, 25)) if k == "worked" else None
    fu = (worked + dt.timedelta(days=15)) if worked else None
    age = (T - dos).days; bucket = "0-30" if age <= 30 else "31-60" if age <= 60 else "61-90" if age <= 90 else "91-120" if age <= 120 else "120+"
    row = [f"DEMO-{1000+i}", f"DT{5000+i}", f"Test Patient {i:02d}", PAYERS[i % len(PAYERS)], dos, CDT[i % len(CDT)], "Dr. Demo Provider",
           billed, bal, st, sub, act, com, worked, fu, bucket, LOCS[i % 2]]
    ws.append(row); claims.append(dict(zip(H, row)))
for r in ws.iter_rows(min_row=2):
    for c in r:
        if isinstance(c.value, dt.date): c.number_format = "mm/dd/yyyy"
save(inv, "2 AR inventory - Demo Test Dental.xlsx")
# 2. Posting ledger: one row for each next step
P = ["Claim # / Invoice", "Account # / MRN", "Patient name", "DOS", "Location", "Payer", "CPT", "Billed", "Check / EFT #", "Check / EFT date",
     "Payment type", "Posted date", "Allowed", "Paid", "Adjustment", "Adjustment code (CARC)", "Deductible", "Co-insurance", "Co-pay",
     "Patient resp", "Write-off", "Balance left", "Next step", "Reason", "Denial code (CARC / RARC)", "Comment", "Posted by (Emp ID)", "Date worked"]
pw = openpyxl.Workbook(); ws = pw.active; ws.title = "Ledger"; head(ws, P)
def prow(c, n, nxt, paid, adj, ded=0, reason="", code="", com=""):
    b = c["Billed Amount"]; pr = ded; left = round(b - paid - adj - pr, 2)
    return [c["Claim #"], c["Account #"], c["Patient Name"], c["DOS"], c["Location"], c["Payer"], c["CPT"], b, f"EFT{770000+n}", d(3), "EFT", d(1),
            round(paid + pr, 2), paid, adj, "CO-45" if adj else "", ded, 0, 0, pr, 0, left if nxt != "Posted - closed" else 0, nxt, reason, code, com, "", d(1)]
C = claims
def prows(o):
    C2 = C[o:]
    out = [prow(C2[27], o + 1, "Posted - closed", round(C2[27]["Billed Amount"] * .6, 2), round(C2[27]["Billed Amount"] * .3, 2), round(C2[27]["Billed Amount"] * .1, 2), com="Paid in full, patient resp moved."),
        prow(C2[28], o + 2, "Posted - balance left", round(C2[28]["Billed Amount"] * .5, 2), 0, reason="Underpayment", com="Paid less than allowed."),
        prow(C2[29], o + 3, "Need AR assistance", 0, 0, reason="Amount mismatch", com="EOB amount does not match claim, AR to check."),
        prow(C2[30], o + 4, "Need client assistance", 0, 0, reason="Need EOB / ERA from the client", com="No EOB on file, client to send."),
        prow(C2[20], o + 5, "Denial", 0, 0, reason="Claim denied", code="CO-16", com="Denied on EOB for missing info."),
        prow(C2[21], o + 6, "Poster to check", round(C2[21]["Billed Amount"] * .7, 2), 0, reason="Other", com="Not sure which line the payment is for."),
        prow(C2[22], o + 7, "Credit / overpayment", round(C2[22]["Billed Amount"] * 1.1, 2), 0, reason="Duplicate payment", com="Paid twice.")] + ([["DEMO-9999", "DT9999", "Test Patient 99", d(40), "Main Office", "Delta Dental", "D1110", 140, "EFT779999", d(3), "EFT", d(1), 140, 140, 0, "", 0, 0, 0, 0, 0, 0,
         "Posted - closed", "", "", "Claim not in Brahmastra: recorded only.", "", d(1)]] if o == 0 else [])
    return out
rows = prows(0)
for r in rows: ws.append(r)
for r in ws.iter_rows(min_row=2):
    for c in r:
        if isinstance(c.value, dt.date): c.number_format = "mm/dd/yyyy"
save(pw, "3 Posting ledger rows - Demo Test Dental.xlsx")
# 3. Submission ledger: one row for each next step
S = ["Claim # / Invoice", "Account # / MRN", "Patient name", "DOS", "Location", "Payer", "Payer ID", "CPT", "Billed", "Submission date", "Submission type",
     "Mode", "Clearinghouse batch #", "Payer claim # (ICN)", "Status", "Next step", "Reason", "Rejection code", "Follow up after (days)", "Comment",
     "Submitted by (Emp ID)", "Date worked"]
sw = openpyxl.Workbook(); ws = sw.active; ws.title = "Ledger"; head(ws, S)
def srow(c, n, typ, st, nxt, reason="", code="", com=""):
    return [c["Claim #"], c["Account #"], c["Patient Name"], c["DOS"], c["Location"], c["Payer"], f"PID{100+n}", c["CPT"], c["Billed Amount"], d(1), typ,
            "Electronic", f"B{88000+n}", f"ICN{550000+n}" if st.startswith("Accepted") else "", st, nxt, reason, code, 15 if nxt.startswith("Submitted") else "", com, "", d(1)]
def srows(o):
    C2 = C[o:]
    return [srow(C2[0], o + 1, "Fresh claim", "Accepted by payer", "Submitted - AR follow up", com="Sent and accepted."),
          srow(C2[16], o + 2, "Corrected claim", "Accepted by clearinghouse", "Submitted - AR follow up", com="Corrected claim sent."),
          srow(C2[1], o + 3, "Fresh claim", "Not submitted", "Need AR assistance", "Wrong information from AR", com="Member ID in note is wrong."),
          srow(C2[2], o + 4, "Fresh claim", "Not submitted", "Need client assistance", "Need corrected demographics / insurance", com="Client to send new insurance card."),
          srow(C2[31], o + 5, "Resubmission", "Rejected by clearinghouse", "Rejected - fix and resubmit", "Subscriber / member ID invalid", "A7", "Rejected again, member ID."),
          srow(C2[3], o + 6, "Fresh claim", "Submitted", "Submission to check", "Other", com="Not sure of payer address."),
          srow(C2[4], o + 7, "Secondary claim", "On hold", "On hold", "Not ready to submit", com="Waiting for primary EOB.")]
for r in srows(0): ws.append(r)
for r in ws.iter_rows(min_row=2):
    for c in r:
        if isinstance(c.value, dt.date): c.number_format = "mm/dd/yyyy"
save(sw, "4 Submission ledger rows - Demo Test Dental.xlsx")
# 4. EV appointment sheet for today (the default format)
A = ["Appointment Date", "Time", "Location", "Patient Name", "Birth Date", "Primary Insurance", "Secondary Insurance", "Form Type", "Status",
     "Patient Type", "Verifier's EMP ID", "DOW", "Urgent", "Notes", "Auditor EMP ID", "Audit Comments", "Audit Date"]
aw = openpyxl.Workbook(); ws = aw.active; ws.title = "Sheet1"; head(ws, A)
forms = ["Full Breakdown", "Short Form", "Recently Verified", "Terminated", "N/A"]
for i in range(1, 16):
    st = "Not Eligible" if i in (4, 9) else "Eligible"
    ws.append([T, dt.time(8 + i // 2, 30 * (i % 2)) if i < 16 else dt.time(9, 0), LOCS[i % 2], f"Test EV Patient {i:02d}", dt.date(1960 + i * 3, (i - 1) % 12 + 1, 10), PAYERS[i % 6], "" if i % 3 else PAYERS[(i + 2) % 6],
               "Terminated" if st == "Not Eligible" else forms[i % 3], st, "New" if i % 4 == 0 else "Recall", "", d(1) if i <= 8 else None,
               "Yes" if i == 5 else "No", "Coverage ended" if st == "Not Eligible" else "", "", "", None])
for r in ws.iter_rows(min_row=2):
    for c in r:
        if isinstance(c.value, dt.time): c.number_format = "h:mm AM/PM"
        elif isinstance(c.value, dt.date): c.number_format = "mm/dd/yyyy"
# 5. The month's ledger rows (owner, 16 Dec 2026: "at least give 200 claims"): the same next steps on later claims
for name, hd, rowsf, blocks in [("6 Posting month rows", P, prows, range(1, 6)), ("7 Submission month rows", S, srows, range(1, 5))]:
    wb = openpyxl.Workbook(); w = wb.active; w.title = "Ledger"; head(w, hd)
    for bl in blocks:
        if 40 * bl + 40 <= len(C):
            for r in rowsf(40 * bl): w.append(r)
    for r in w.iter_rows(min_row=2):
        for c in r:
            if isinstance(c.value, dt.date): c.number_format = "mm/dd/yyyy"
    save(wb, name + " - Demo Test Dental.xlsx")
save(aw, "5 EV appointment sheet - Demo Test Dental Appointment 12-16-2026.xlsx")
