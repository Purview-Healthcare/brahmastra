## How it works

### Roles

- **Team lead**: Live status, Dashboard, Inventory, Allocate, Claims, Team, Clients, SAAG,
  Reports, and a day list of their own.
- **Biller**: My day (the allocations, one claim at a time, and **My stack** once a month
  is locked) and My work (their history).
- **Admin** (`ADMIN_EMAILS` in `wrangler.toml`, signs in with an email code):
  everything a team lead has, plus the **Roster** screen.

### Roster (Purview Shastra)

The roster comes only from Purview Shastra (below); there is no file upload. People are
matched by Emp ID (then email, then name) and their department, projects, manager, status
and date of joining are kept. A name alone is used only for an account with no Emp ID and
no other email, and only when no one else in Shastra has that name, so a new joiner never
takes over the account of a namesake or of someone who left. People are changed in Shastra,
not in Brahmastra: a team lead can correct a team member's details on Team until the next
roster load, but only the admin can make someone a team lead or change an SME's designation.
Two Shastra rows with the same Emp ID (or the same email) are both skipped until Shastra is
fixed: neither takes an account, nobody they point to is switched off meanwhile, and the sync
result (and, the first time, the audit trail) names them.
Who someone reports to is Shastra's "reports to" name (an Emp ID or email there is used as it
is). A name that two people in Shastra have is never guessed: whoever reports to it keeps the
team lead or manager they had (someone new gets none), the sync's warnings name each of them,
and the Roster page (and, the first time, the audit trail) says two people share that name, so
it must be fixed in Shastra.

- Agents become billers; SMEs, Team Leads and Sr Team Leads become team leads
  for their own projects; Assistant Managers, Managers and Sr Managers become
  team leads for their projects and every project of the people below them;
  the Vice President sees every project (an Assistant Vice President too, under that
  title; RACI's fixed Informed place is the Vice President's). CEO, Director, HR, IT, Administration,
  QA, MIS and Tech Support get no access, and nor does anyone only on PCC,
  Credentialing or Reporting (not worked in Brahmastra; they are switched off).
  Eligibility Verification is worked in Brahmastra: someone only on EV comes in and
  sees the EV screens (docs/rules/11-eligibility-verification.md), never the AR,
  Posting or Submission ones.
- **One bar for every team lead and up since 23 Dec 2026** (rules 02, *Same in every scope*). The lines below on the bar are how it was
  built up; what they say about who counts what still holds.
- The top bar stays one row: **RACI** first, then SLA (Drishti and the scorecard, one
  click away all day), Sasha's Third Eye, Live status, Dashboard and Claims sit
  in front, the rest is grouped under **Work** (Needs attention, Posting & submission,
  Inventory & allocation, Escalation tracker) and **Manage** (Team, Note templates, Clients &
  locations, SAAG reference, TFL / AFL, Roster for admins, Audit trail for admins and the VP). Client 360 is not on
  the menu: it opens from **Dashboard › Client 360 report › Open Client 360**, a client's name or link, or Ctrl+K. The Live
  status tab counts its two lists, the open escalations (Escalation tracker) plus the claims flagged by billers waiting for
  an answer, red once one of them is past its time; the attention and hand-off counts show on the group button while it is closed.
- The view follows the Shastra department and "also in" departments: anyone on AR
  gets the AR screens; Posting and / or Submission people (team leads too) get
  only their desk: dashboard, hand-offs, the claims sent to them, no SAAG,
  inventory or allocation. The server holds them to it whatever the screen: no AR
  Inventory report, claims pool, Needs attention, My day, Live status (nor its
  not-logged-in alert, Out today, Rebalance or Reallocate equally), Team status,
  coaching cards, AR entries or Client 360 report, and no excluding or
  reprioritising claims; Search, Claims
  and the claim profile give them the claims sent to their own desk (and every
  claim of a client they are set responsible for), the Past TAT list, its
  reminder emails and the bell's Past TAT lines their own desk's tasks only (never AR's Needs attention). Someone Shastra moves off AR gives
  their AR claims back to the pool, as when someone leaves; someone Shastra moves to another client (another
  project) gives back the claims of the client they no longer work. So does someone a team lead takes off a client's
  team, someone whose responsibility for a client goes to another person, and the people of a roster project that is
  matched to another client (a client left with no roster project loses the project's people from its team too),
  unless the client is still theirs another way.

**AR backup has the team lead's view (2.133.3, owner).** A biller set on a client as the AR follow-up accountable person, AR
backup or AR backup 2 (AR set to a person) has the team lead's view and powers while signed in: Needs attention, Inventory &
allocation, giving out and managing claims, everything a team lead does. They keep My day and My work (first under Work) for
their own claims, and their label says "Biller · AR backup (team lead view)". Shastra and Brahmastra's people list still say
biller, so allocation still gives them claims. Taken off the client's AR people, they are a biller again on their next click.
The team lead's view is **only for the clients the team lead made them AR person or backup on** (owner, 10 Dec 2026): Claims,
Needs attention, allocation and every other team lead page show those clients only. Their other clients stay biller work
(My day, My work, My clients), as for any biller.

**A backup has the same access as the lead (2.157.0, owner, 15 Dec 2026).** Whatever their designation, a backup of any
department has the same access as that department's lead on the client. AR: the team lead's view and powers above also hold
on a claim opened by itself (open it, work it though it is another biller's, its history, edit entries, Needs attention answers,
files, the ledger review), not only on pages that name the client; on another client's claim they stay a biller. Payment
posting, Submission and Rejections: the person, backup 1 and backup 2 all see the desk's whole queue for the client, its count,
and may assign, close and open its claims, whichever of them the hand-off itself names.
Whatever the Shastra designation (2.182.0, owner, 17 Dec 2026): a Payment posting, Submission or EV person set as AR
person or backup gets the AR team lead's view too, and keeps their own desk's hand-offs.
The same for a team lead or SME (an "Acting SME" too) of a desk or EV set as AR person or backup (2.185.0, owner, 17 Dec 2026).
Eligibility Verification (2.211.0, owner, 22 Dec 2026): the client's EV supervisor and both EV backups have the Eligibility
Verification page on their menu (under Work for a team lead or SME), whatever their department, while EV is in the client's
scope. It opens on their EV client, and they upload, set targets and remove files there as the supervisor does.
So do the people Consulted on that client's RACI (the managers over it), when they are a team lead or up and may edit the client.
