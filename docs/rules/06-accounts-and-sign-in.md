### Accounts and sign-in

- **People come from Purview Shastra** (the roster, above): there is no sign-up,
  and team leads do not add or remove people. Only the admin can add someone by
  hand on the Team screen.
- **Signing in**: people find their name on the sign-in screen. The first time, a
  one-time code goes to their official email (or their team lead gives them one
  from the Team list when there is no usable email) and they choose a password;
  after that they sign in with their name and password. **Email code** (a code to
  their email each time) and **Email & password** work too.
- A team lead can give someone on their team a sign-in code when an email is
  slow, or reset their password, from the Team list (**Sign-in code**, **Reset
  password**). The code's pop-up says how to use it: someone with an email
  chooses **Email code**, enters it and presses **Send me a code** (it goes out at
  once: the team lead's code holds nothing back), then types this code or the
  emailed one; someone with no email types their name on **Sign in**, picks
  themselves (with a password already: **Forgot it?**) and enters the code. No
  code is given for an email that is not a Purview address (no sign-in screen
  takes one for it): the pop-up says why. Someone with no email in Purview
  Shastra is shown as having none, never with a made-up address.
- **Deleting accounts**: only the admin deletes an account, from the Team list
  (**Delete**); nobody deletes their own account. Claims on that person's desk go
  back to the pool and their open hand-offs go to the backup, as when someone is
  switched off; their notes stay in the claim history. The last active team
  lead cannot be deleted. People who leave are switched off by the roster sync.
- **Starting a client fresh**: only the admin, from Manage › Clients & locations (**Start fresh** on the client,
  then the client's name typed to confirm). It clears the client's inventory and the work on it: every claim with
  its notes and comments, files and history, its hand-offs, holds and escalations, its upload and allocation
  history, patient-detail uploads, inventory and AR snapshots, and the bell lines about it. Work counted from those
  claims leaves Team status and the Stack report (a locked month keeps what it locked). The client's setup stays:
  locations, team, responsible people, targets and TATs, shares, RACI, insurance limits, note templates, team tasks,
  month-end, the call log, the client report's texts and EV files; files already in OneDrive are not touched. It
  cannot be undone; the change history and the audit trail say who did it, when, and how much was cleared.
- Anyone signed in with a code can set or change a password from the menu
  without typing the old one.

Accounts are limited to email domains with "purview" in them (`*purview*` in
`ALLOWED_DOMAINS`; exact names and `*.suffix` patterns work too, and the
Worker's `ALLOWED_DOMAINS` variable can tighten it). Passwords are hashed in
the browser and hashed again on the server with a per-user salt and the
`PEPPER` secret. Codes are six digits, hashed on the server, valid for ten
minutes. Asking for a new code does not cancel one that is still valid: any of
them works, once, and signing in uses them all up. Codes to one email are paced,
never stopped: at most one per 45 seconds, and once ten went out in the last
hour, one per five minutes. Whoever asks gets a code within five minutes, and a
code someone else asked for in a person's name lands in the person's own
mailbox and works for them, so nobody can lock a person (or the admin) out by
asking for codes in their name, nor by typing a wrong code as well. Wrong
codes are counted for each email per caller (the network address Cloudflare
gives) and in all, on every screen that takes a code (Email code, Access Admin,
sign in by name): five wrong codes from one network in an hour stop that network
trying codes for that email for the hour, but the person's codes keep working
from anywhere else, so typing wrong codes in someone's name no longer locks them
out. A code ends only after ten wrong codes in all, from every network: twice one
network's five, so guessing stays hopeless (with the pace, at most about twenty
codes go to an email in any hour, and twelve an hour after that, so at most 210
tries in an hour and 120 an hour after against codes of 900,000 possible, and only
by someone using dozens of networks who also fills the person's mailbox with
codes). People on one office network
share one address: there, five wrong codes stop everyone in that office from
typing codes for that email for the hour (a password, or another network, still
works). Each wrong code and each wrong password is counted before it is checked, so codes or
passwords sent at the same moment are counted one by one: five wrong passwords lock the account
however fast they come, and no more than a network's five codes are ever weighed. No Cloudflare
setting is needed. Sessions last at least 24 hours after the last use and extend while in use.

**Security (2.121.0, the owner's batch).**

- **Wrong passwords per network.** In front of each account's lock, wrong passwords are counted per network address
  (Cloudflare's CF-Connecting-IP): once 50 were wrong from one address in the last hour, passwords from there are not
  checked (and lock no account) for the rest of the hour: "Too many wrong passwords were typed from this network...".
  A right password counts nothing. 50 leaves room for an office whose people all come from one address.
- **The lock clears by itself after an hour.** Five wrong passwords lock an account for an hour ("locked for an hour");
  then the count starts again. Forgot it? or the admin still opens it at once. A team lead's code or reset is refused
  only while the lock is on.
- **Sign-in answers never show whether an email has an account.** A password typed for an email with no account, a
  switched-off account or an account with no password yet gets exactly the answer a wrong password gets ("That email
  or password doesn't match. 4 tries left...", then locked for an hour), counted per email and per network. **Email
  code** for such an email answers as for a real one (no "no account" message): a code is kept for it, paced the same
  way, but never sent, so a code typed for it says "doesn't match" as for anyone. The email's own rule (no email, not
  a Purview address) is said only after the right password. Name searches on the sign-in screen (Sign in by name) are
  limited to 600 an hour per network address (the whole office signs in through one address, a few searches a
  person): "Too many name searches from this network...".
- **Send a test email**: the admin only, to their own address or a company address (`ALLOWED_DOMAINS`), at most five a
  day; the Team screen shows the box to the admin only.
- **Passwords and sessions.** With `PASSWORD_PBKDF2` on, passwords are kept as PBKDF2 (Web Crypto, SHA-256, 100,000
  rounds, the person's own salt, the `PEPPER`), "pbkdf2$100000$..."; a password kept the older way (one SHA-256 round,
  or made before `PEPPER` was set) still signs in and is kept the new way from that sign-in. Turned off again, PBKDF2
  passwords still sign in. Session tokens are kept as their SHA-256, so the sessions table holds no token that works; a
  session from before 2.121.0 keeps working and is kept as its hash at its next use.
- **CORS**: only the app's own address (the origin of `APP_URL`) and a page on this computer (localhost, 127.0.0.1) may
  call the API from a browser; without `APP_URL`, any page, as before.
- **SheetJS (reads and makes Excel files)** is kept in the app: `lib/xlsx-0.20.3.full.min.js` (owner, 29 Dec 2026, page 2.314.0). The one on
  cdnjs (0.18.5) has two known holes and newer ones are only on cdn.sheetjs.com. A new version: replace the file, its hash in index.html and tools/package.json.
- **The page's scripts** (React and ReactDOM from cdnjs, SheetJS) carry their `integrity` hash (SHA-512 of the exact files)
  and `crossorigin="anonymous"`, so a changed file is not run.
- **meta.info** gives the signed-out only whether codes are on; the allowed domains, the email provider and the sender
  mailbox only after sign-in.
- **Allocate's pool** is read up to 20,000 open claims, highest priority first; when a client has more, Allocate says so:
  "Showing the first 20,000 open claims (highest priority first): the pool has more."
- **Production rows OneDrive refused** (an AR entry, a desk's step) are kept and written by the hourly job, oldest first,
  to the month's file they belong to, each once (kept by the claim and the entry's time, or the hand-off and the step's
  time; a run takes a row before writing it, so two runs never write it twice). The client card's OneDrive line says
  how many rows are waiting. Before, such a row was lost.

**Email delivery** (needed for codes in production). Set these on the Worker:

| Variable | Value |
|---|---|
| `EMAIL_PROVIDER` | `resend`, `brevo`, `sendgrid`, `graph` or `webhook` |
| `EMAIL_FROM` | `Brahmastra <no-reply@purview-healthcare.com>` (a sender the provider allows) |
| `EMAIL_API_KEY` | the provider's API key (secret); for `webhook`, a shared secret |
| `MS_TENANT_ID`, `MS_CLIENT_ID`, `MS_CLIENT_SECRET`, `MS_SENDER` | for `graph` only: the app registration with the **Mail.Send** application permission (admin consent) and the mailbox to send from |
| `EMAIL_WEBHOOK_URL` | for `webhook` only: a URL that accepts `POST {secret, to, subject, text, html}`, for example a Google Apps Script web app like Gurukul's |

Without a provider, password sign-in still works and a team lead can hand out
codes from the Team screen. In demo mode no email is sent: the code is shown
on screen. The Team screen shows which provider is active and, for the admin, a **Send a
test email** button (to their own or a company address, five a day).

#### Sending codes through Microsoft 365 (Graph), step by step

You need a Microsoft 365 admin (Global Administrator, or Application
Administrator for the registration plus Exchange Administrator for the
mailbox policy) and a mailbox the codes will come from.

**A. App registration.** Use a separate registration for the mailer so the
browser-facing Brahmastra registration never holds a secret.

1. Entra admin center (entra.microsoft.com) → Identity → Applications → App
   registrations → **New registration**. Name `Brahmastra Mailer`, single
   tenant, no redirect URI → Register.
2. On Overview, copy the **Application (client) ID** and the **Directory
   (tenant) ID**.
3. Certificates & secrets → Client secrets → **New client secret**
   (description `brahmastra-api`, expiry up to 24 months) → Add → copy the
   secret **Value** immediately; it is shown once. Put a reminder in the
   calendar for the expiry.
4. API permissions → Add a permission → Microsoft Graph → **Application
   permissions** → Mail → **Mail.Send** → Add permissions. Then **Grant admin
   consent for (your tenant)** → Yes. The Status column must show a green
   check. The default delegated `User.Read` can be removed.

**B. Sending mailbox.** Decide `MS_SENDER`, for example
`no-reply@purview-healthcare.com`. It must be a real Exchange Online mailbox:
a licensed user, or a shared mailbox (Microsoft 365 admin center → Teams &
groups → Shared mailboxes → Add; shared mailboxes need no licence).

**C. Limit the app to that mailbox (strongly recommended).** An application
`Mail.Send` permission can send as any mailbox in the tenant. Restrict it with
an Exchange application access policy (Exchange Online PowerShell; replace
the ids):

```powershell
Connect-ExchangeOnline
New-DistributionGroup -Name "Brahmastra Mailer" -Type Security -PrimarySmtpAddress brahmastra-mailer@purview-healthcare.com
Add-DistributionGroupMember -Identity "Brahmastra Mailer" -Member no-reply@purview-healthcare.com
New-ApplicationAccessPolicy -AppId <client id of Brahmastra Mailer> -PolicyScopeGroupId brahmastra-mailer@purview-healthcare.com -AccessRight RestrictAccess -Description "Brahmastra may send only as no-reply"
Test-ApplicationAccessPolicy -Identity no-reply@purview-healthcare.com -AppId <client id of Brahmastra Mailer>
```

The policy can take up to 30 minutes to apply.

**D. Worker variables** (Cloudflare → Workers & Pages → brahmastra-api →
Settings → Variables and secrets):

| Name | Type | Value |
|---|---|---|
| `EMAIL_PROVIDER` | text | `graph` |
| `EMAIL_FROM` | text | `Brahmastra <no-reply@purview-healthcare.com>` |
| `MS_TENANT_ID` | text | the Directory (tenant) ID |
| `MS_CLIENT_ID` | text | the Application (client) ID of *Brahmastra Mailer* |
| `MS_CLIENT_SECRET` | **secret** | the client secret value |
| `MS_SENDER` | text | `no-reply@purview-healthcare.com` (the address in `EMAIL_FROM`) |

Save, and deploy if the editor asks.

### Security (owner, 12 Dec 2026, 2.135.0)

- **Sign-out:** a session ends after **30 minutes without use** and **12 hours after sign-in** in any case (dashboard
  variables SESSION_IDLE_MIN and SESSION_MAX_HOURS can change them); the page signs out after 30 minutes without use.
- **One tab:** the sign-in is kept for the browser tab only. Closing the tab ends it; a new tab signs in again.
  A link opened in a new tab (in an email, or a claim's Copy link) is kept: after the sign-in that page or claim opens (2.279.0). After
  Sign out the next person starts on their own start page.
- **Audit trail:** every sign-in (and how), wrong password and lock, opening a claim and its history, opening a file, and
  desk and file exports are recorded, with ids only: never a password, a code or a patient detail.
- **Downloads and removed files** (owner, 29 Dec 2026, "build a & b", 2.247.0 / 2.293.0): every CSV or Excel file made in Brahmastra is a
  line in the Audit trail: who, when, the file's name, how many rows, which client (or clients). An Excel file whose rows are not
  counted says lines, headings included. Removing a file from a claim is a line too: who, when, which claim (its id is kept, the page looks
  the number up); never the file's name, it can hold a patient's. It blocks nobody and waits for nothing. Filters: Downloads, Claim files
  removed. A new download in the page must use `downloadText` or `saveBook`. Not covered: Print / PDF, and files made inside Third Eye and Drishti.
- **OneDrive sign-in ends at sign-out** (same day): Sign out, the 30-minute sign-out and a session the server ended all forget Brahmastra's own
  Microsoft sign-in in that browser, so the next person signs in to OneDrive themselves. Third Eye's and Drishti's own Microsoft sign-ins
  stay (other app ids). Closing the tab without Sign out does not forget it.
- **Security headers** on every server answer (no type guessing, no framing, no referrer, HTTPS only).
- **No default first password:** on an empty database the first team lead is made only with the BOOTSTRAP_PASSWORD secret.
- **Page content policy** (2.135.1): the page runs scripts only from Brahmastra and the script library site
  (cdnjs.cloudflare.com), and sends data only to Brahmastra's server and Microsoft. Anything else is blocked by the browser.
- **Feedback screenshots and files are deleted after 90 days** (2.135.1) by the hourly job; the message, who sent it and when
  stay, and the Feedback inbox says the files were removed.
- **Stronger password storage** is the PASSWORD_PBKDF2 variable (needs the Workers Paid plan), on in `wrangler.toml` since 28 Dec
  2026 (owner: "it's a paid one go ahead"); each password is stored the stronger way at the person's next password sign-in.
- **Second sign-in check (owner, 30 Dec 2026, 2.273.0, security check point 4).** The admin and team leads (and everyone above) type a code sent
  to their email after their right password, once in 20 hours on each browser (SECOND_HOURS). Billers do not. No email, or it does not arrive:
  a sign-in code from whoever leads them works in the same box. Changing the password ends every browser's trust. If emails stop for everyone,
  the admin sets `SECOND_CHECK` to `off` in the Worker's variables. Email code and Forgot it? stay one step: the code is the proof.
- **The lock is for the network (point 7, 2.273.0).** Five wrong passwords lock the account for an hour on the network they came from; the person
  signs in from another as usual, and Email code works everywhere. 25 wrong ones in an hour from all networks together lock it everywhere.
  One IPv6 network (/64) counts as one address. This replaces "five wrong passwords lock the account" wherever it is said below.
- **The name search shows less (point 8, 2.273.0).** To anyone: the name, the designation (owner, 30 Dec 2026, 2.275.0) and a part of the email. An Emp ID finds its person only typed whole.
  Whether a password is set is not shown: everyone sees the password box and "First time here, or forgot it?".
- **Company domains come from Shastra (point 14, 2.273.0).** Of the addresses `ALLOWED_DOMAINS` lets in with a `*`, only the domains two or more
  working people have in the roster are taken (kept at every sync, shown on the Roster screen). Anyone else: Extra sign-in emails.
- **Added by hand with no projects (point 13, 2.273.0):** a team lead sees no client until one is picked, set on them or shared with them.
- **Audit trail (point 12, 2.273.0):** also a set or changed password, signing out, and opening a client's claim list (one line an hour, never what was
  searched). A line that cannot be kept, and 40 wrong passwords or 5 locks in an hour, are emailed to the admin (numbers only). Start fresh keeps
  the claims' history in `claim_events_kept`, off the screens.
- **Second check (owner, 30 Dec 2026, server 2.300.0 / page 2.348.0):** typing kept for a power cut is locked in the browser with a key the server gives at sign-in (auth.typingKey), held in memory only.
  A page printed or saved as a PDF, and the files Third Eye and Drishti print or save inside Brahmastra, are in the Audit trail. One person who opens 250 claims or takes 40 files in an hour: a bell line for the
  admin with the name, an email with none (unusualWatch). The Drishti sign-in Brahmastra made goes when the tab was closed without Sign out. The workflow test's made-up people are not on the sign-in page.
  Suite 290 asks every action of the server for another client's data; a new action or table is covered by itself.
- **The page's scripts (point 9, page 2.319.0)** all come from the app itself (`lib/`, see THIRD-PARTY.txt); the ones written in index.html are allowed
  by their hash, which `node tools/build.mjs` stamps. After any change to index.html, run it. This replaces what is said of cdnjs below.
- **New passwords are checked by the server (owner, 30 Dec 2026, 2.273.0, security check point 5).** 8 to 200 characters, wherever one is
  set: sign up, first password, change password, a temporary one from the admin. The page sends the new password with its hash, over
  https and only then (signing in still sends the hash only); the server checks the length and that the two match, and keeps and logs
  only the salted hash. A page opened before this version is told to reload. Older short passwords still sign in.
- **Current password tries are counted (point 6).** In Change password, a wrong current password counts as a wrong one at sign-in does:
  the tries left are shown, five in a row lock the account for an hour, each is in the audit trail.
- **The Microsoft sign-in lasts as long as the tab (point 2, page 2.319.0).** It is kept in the tab's own storage: a reload keeps it, a new
  tab or a closed one asks again, and Third Eye, Drishti and other pages on the same address do not find it in the shared storage. What an
  older version left there is removed on opening.
- **Show password** (2.135.2): every password box (sign-in, new password, change password) has an eye button to show or hide
  what was typed.
- **Snow after sign in (owner, 22 Dec 2026, page 2.228.0):** right after a person signs in, snowflakes fall for 8 seconds with a
  soft fade at the end, then stop. Only at sign in (not on a refresh), from 1 Dec to 6 Jan like Santa Sarthi, blue on Light and
  white on Navy and Gold. Clicks pass through it, and it is off for people whose computer asks for reduced motion.
- **New Year look (owner, 26 Dec 2026, page 2.277.0):** from 26 Dec to 1 Jan (India time; the owner wanted it live at once, so the countdown starts on 26 Dec) `lib/newyear.js` takes the place of the Christmas
  sign-in page. The idea: every end is a new start. The four numbers of 2026 are thin sparklers that all burn slowly; their ash falls
  softly and fills 2027 below them. It follows the real time: half on 26 Dec, full at midnight of 31 Dec in India, with no line
  under it (owner, 28 Dec 2026, page 2.283.0: "Every end is a new start" removed; no percent: the owner did not want "2027 is N% ready"). On every visit ash is falling and the last bit of today's level goes up while the person looks. Smooth and easy on the eyes:
  no flashes, no quick start, a plain countdown (the owner found the pops, confetti and spark countdown too flashy). The countdown numbers roll like an odometer (owner, 27 Dec 2026, page 2.278.0): the old digit slides up, the new one comes from below. At midnight 2026
  fades away, 2027 turns to gold and moves up, and "Happy New Year" fades in under it, the two in the middle of the page, and both shine (a band of light runs over them, small stars blink on the number) (owner, 27 Dec 2026). The box stands on the left on a computer; on a phone the numbers are under it.
  After sign in, for 8 seconds in place of the snow, fireworks open over the app (the first ones the owner saw and picked) and in the
  middle it says how many days are left: "6 days to go" on 26 Dec down to "1 day to go" on 31 Dec, only that line. On 1 Jan it says "Here is 2027" and "Cheers to the possibilities" (the owner's words).
  No name, no percent. The owner tried an arrow and a calm ash greeting and chose the fireworks.
  **Firecrackers under the box (owner, 28 Dec 2026, page 2.287.0):** a chakri, an anar, a string of red crackers and a rocket stand under the sign-in box with a "Light it" button. A click on
  one lights it, the button lights all four one after the other; the fuse burns, it goes off, and a fresh one comes back. No sound. **Big (owner, 30 Dec 2026, page 2.315.0: "crackers are so small", "small effect, difficult to notice"):** on a computer the box stands higher so the crackers get
  a big place; sparks and fireworks are drawn in front of the box and over the whole page, and clicks and typing go through them. They hide while there is no room under the box (a long
  list of names, a small phone) and are not shown with reduce motion.
  **Day of the year (owner, 30 Dec 2026, page 2.327.0: "364/365"):** one small gold line under 2027: "Day 364 of 365" on 30 Dec, "Day 365 of 365" on 31 Dec (India time). On 1 January "1st day of 2027" under
  "Happy New Year". A big "364/365" in the middle was "too messy not classy". dayOf() in lib/newyear.js.
  **Lantern sky (owner, 28 Dec 2026):** behind the page is a lake at night with paper lanterns that rise slowly, 26 Dec to 1 Jan, in every theme. They fade out behind words.
  **Wish lantern on 1 January (owner, 28 Dec 2026, server 2.243.0):** under the box a lantern stands with "Make a wish for 2027" (60 letters). "Let it go" sends it up to the others. The wish waits in that tab and is saved to
  the account of the person who signs in (wish.save, table ny_wishes; the last wish counts). Only its own person sees it: no page or op shows it to a lead or the admin. From 31 Dec 2027 to 7 Jan 2028
  it comes back once after sign in, with "Yes, it did" and "Still on its way" (wish.due, wish.answer). After the wish, or with "Light a cracker", the firecrackers stand there. With reduce motion
  the wish works too, only nothing moves.
  **Fortune on 1 January (owner, 28 Dec 2026):** from midnight in India the button says "Light it for your fortune". The lit cracker sends out a paper slip that floats up and opens with one good
  fortune for the year (FORTUNES, 40 of them, always positive, no promise about pay, posts or health). The browser keeps it, so the person gets the same one all day.
  Sarthi wears a party hat in place of Santa and holds a "Happy New Year 2027" flier open in both hands, with small twinkling lights round it (owner, 28 Dec 2026, page 2.288.0; it took the place of the sparkler). From 2 Jan the Christmas look is back until 6 Jan.
- **Christmas sign-in page (owner, 22 Dec 2026, page 2.229.0):** from 1 Dec to 6 Jan the sign-in page has a Christmas tree standing
  on snowy ground at the right, a messy pile of gifts (not in neat rows), small gifts on the box, and snow that falls slowly the
  whole time the page is open (page 2.237.0) and piles up where it lands, up to a set height. No garland (owner said no). It is behind the box and clicks pass through. On a phone the tree
  does not fit, so only the gifts on the box and the snow show. If `lib/christmas.js` can't load, the page is the usual one.
  Santa crosses the sky in a sleigh with two reindeer, about 8 seconds a pass. He keeps coming back while the page is open, about 1 second
  after he is out of sight and from the side where he left, on 6 different paths in a mixed order (page 2.239.0).
