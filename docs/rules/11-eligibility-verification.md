# Eligibility Verification (the dental EV team)

The EV team's own screens, under **Work › Eligibility Verification**. Someone only on EV sees nothing else: the
server allows them the EV screens, Settings and Feedback and refuses the AR, Posting and Submission work. Admins
and anyone on EV reach it from the Work menu. Each person sees the clients their roster projects put them on, and
a manager also every project of the people below them, the same span as everywhere else in Brahmastra.

One client and one month at the top, with filters for the location, the team and one verifier, and a button for
each form type. Picking a form type changes **every card on the page**, not one table.

**The appointment sheet carries the employee ID**, so the name, the status (Production, OJT, Training) and the
team come from Purview Shastra, never from how a name was typed. Time on the floor, break and idle come from
Shastra's floor feed, the same one Team status reads.

- **Production.** Five numbers at the top (verifications counted, average a day against target, QA score, sample,
  rows with data issues), then:
  - **Verifier performance**: employee ID, name, status, team, time on, break, idle, production, days, a day,
    target, achieved, audited and QA score, sortable and downloadable.
  - **Form types by verifier**: user, where the work was (each location with its count), a column for every form
    type, the days present, then **Total incl. RV** and **Avg / day incl. RV**, **Total excl. RV** and
    **Avg / day excl. RV**, and **Urgent (FYI)** last. Recently verified work is counted but kept out of the
    "excl. RV" pair, because it is not a fresh verification. A click on a form-type heading filters the page.
  - **Insights** written by Brahmastra from the month (who is under target, best and quietest day, the biggest
    form type, repeat errors, how many audits are still needed), then average a day against target, the insurance
    mix, weekly production and the appointment statuses.
- **Quality.** Team QA score, audits, sample, audits with an error, audits under 95%, QA insights, QA by verifier,
  QA by auditor with the score spread, the error-by-verifier grid, and the sampling plan (5% of each person's work,
  and how many audits are still to do).
- **Daily & conso.** Every counted row, production and QA, downloadable.
- **Data issues.** Nothing is ever thrown away. A row with no date, no employee ID, an employee ID Shastra does not
  know, or the same work twice is kept exactly as it came, left out of the counts and listed here with what is
  wrong, so it can be put right at source and the file uploaded again.
- **Files & targets.** The month's production and QA files, from OneDrive or the computer, with how many rows each
  carries and how many of them wait under Data issues; and the targets: one default a client
  (`clients.targets_json.ev`, 25 a day when it is not set) and a verifier's own target on top of it. A target is
  only ever changed **with the reason for it**, nobody changes their own, and every change is kept: when, the
  month, the verifier, from, to, why and who did it.

Columns are matched by their names, so a sheet does not have to be rewritten: employee ID, date, verifier,
patient, insurance, form type, status, patient type, location, urgent and the Est. Plan Entry Time for production;
employee ID, date, verifier, auditor, patient, score, result, error and comments for QA. Sending the same file and
sheet again replaces the rows it held, so a corrected file never doubles the month.

