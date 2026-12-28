# Purview Brahmastra

Claim allocation and follow-up console for the AR team.

A **team lead** sets up clients and their locations, uploads inventory
(fresh, or previously worked), and hands claims out to billers using the
Revenue Doctor's prioritisation rules. A **biller** sees the day's
allocations in priority order, opens one claim at a time, records the SAAG
entry (Status › Sub-status › Action, with the bucket) and the standard note,
and moves on. Every entry is kept on the claim's profile, can be edited at any
time by its author or a team lead, and can be exported as one cell per note.

## Files

| File | What it is |
|---|---|
| `index.html` | The page: settings, styles, and the script tags. Host it anywhere static: GitHub Pages, Cloudflare Pages. |
| `app/app.jsx` | The app's code (React with JSX). **Edit this**, then run `node tools/build.mjs`. |
| `app/app.js` | Built from `app/app.jsx` by `tools/build.mjs`; what browsers load, so they no longer compile the app on every visit. Never edit it by hand. |
| `tools/` | The build and the checks (`npm run check` there): build up to date, lint, the API checks in `tools/tests`, and a browser pass over every page for every role in `tools/browser`. They run on GitHub for every push (`.github/workflows/checks.yml`). |
| `worker.js` | The API: a Cloudflare Worker on a D1 (SQLite) database. One file, no build step. |
| `lib/saag.js` | The SAAG matrix (8 statuses, 96 sub-statuses, 50 actions, their Effective Matrix), generated from the SAAG Claim Entry Tool workbook. |
| `lib/denial-library.js` | The denial library from Purview Gurukul (72 denial scenarios: meaning, questions for the payer, next steps). Drives the "Suggested next steps" panel. |
| `lib/local-backend.js` | Demo mode only: runs `worker.js` inside the browser on SQLite-in-WebAssembly so the app works with no server. It refuses what Cloudflare's D1 refuses, with D1's own messages, so the demo and the API checks fail where the live app would. |
| `lib/msal-browser.js`, `lib/msal-redirect-bridge.js` | Microsoft's MSAL 5.22 (as shipped in the previous Brahmastra) for the OneDrive picker. |
| `dev/build-saag.ps1` | Regenerates `lib/saag.js` from a new copy of the workbook. |
| `dev/build-denial-library.ps1` | Refreshes `lib/denial-library.js` from Gurukul's `index.html`. |
| `dev/serve.ps1` | A tiny local web server (PowerShell, no Node needed) for trying the app on a PC. |
| `wrangler.toml` | Tells Cloudflare how to deploy the Worker: its name, the D1 database binding and the plain variables. Used by Cloudflare Workers Builds on every push. |

Claim files are never committed (see `.gitignore`).

## Try it in two minutes (demo mode)

Demo mode is on whenever `API_BASE` in `index.html` is empty. The API runs
inside your browser and the data stays on that one device (IndexedDB). Use a
single browser tab for the demo.

1. Open the app through a web address (GitHub Pages, Cloudflare Pages, or
   locally: `powershell -ExecutionPolicy Bypass -File dev\serve.ps1` then
   http://localhost:8787/). Opening the file directly from disk does not work,
   because browsers block the module loads.
2. Sign in as `supervisor@purview-healthcare.com` / `brahmastra-demo`, or press
   **Load sample data** to get three billers (Aisha, Rohan, Priya, same
   password), two clients with locations, fresh and previously-worked
   inventory, and a first allocation.
3. Sign out and sign in as `aisha@purview-healthcare.com` / `brahmastra-demo`
   to see a biller's day.

**Reset demo data** on the sign-in screen wipes the demo database.

## Go live

### 1. The API (Cloudflare Worker `brahmastra-api`)

The Worker is deployed by **Cloudflare Workers Builds** straight from this
repository: the Worker's **Settings → Builds** is connected to
`Purview-Healthcare/brahmastra` (branch `main`, deploy command
`npx wrangler deploy`). Every push to `main` therefore updates both the site
(GitHub Pages) and the API (Cloudflare) within a couple of minutes; the build
log is under the Worker's **Deployments** tab.

`wrangler.toml` carries everything the build needs: the Worker name, the D1
database binding `DB` → `brahmastra` (its `database_id`), and the plain
variables `BOOTSTRAP_EMAIL` and `ALLOWED_DOMAINS` (`*purview*` = any email
domain that contains "purview"). Secrets are not in the repository; add them
once under **Worker → Settings → Variables and secrets** (they survive every
deploy):

- `PEPPER` (secret, **required** since 2.121.0): any long random text, mixed into every password hash and
  sign-in code. Accounts created before it was set keep working (their hash
  is upgraded at their next sign-in), but do not change it once set (passwords made with the old one no longer
  match: people then reset with Forgot it?). With `DEMO` off and no `PEPPER` (or the default one written in
  `worker.js`), every sign-in operation answers "Sign-in is off: the server's PEPPER secret is not set" until it is
  set; people already signed in keep working.
- `PASSWORD_PBKDF2` (plain variable, optional): `on` keeps passwords as PBKDF2 of 100,000 rounds (see Security below)
  from each person's next sign-in. Leave it off on the Workers **Free** plan: one PBKDF2 takes about 20 ms of
  processor time and the Free plan allows 10 ms a request. On since 28 Dec 2026, in `wrangler.toml` (the owner confirmed the
  Paid plan); a value set in the dashboard is replaced by that one at each deploy.
- `BOOTSTRAP_PASSWORD` (secret, optional): the first team lead's first
  password. Without it no team lead account is made on an empty database; the
  admins in `ADMIN_EMAILS` sign in with an emailed code and add people.

`https://brahmastra-api.<your-account>.workers.dev/health` answers
`{"ok":true,...}` once the Worker is live. The tables are created on the first
request, and later versions add any new columns on their own.

To set it up again from nothing: **Workers & Pages → D1 → Create database**
(`brahmastra`, copy its id into `wrangler.toml`), **Create → Worker**
(`brahmastra-api`), then **Settings → Builds → Connect** to this repository.
Without Workers Builds you can also paste `worker.js` into the dashboard
editor and add the D1 binding by hand, or run `npx wrangler deploy` locally.

### 2. Point the app at it

In `index.html`, near the top:

```js
window.BRAHMASTRA_CONFIG = {
  API_BASE: "https://brahmastra-api.<your-account>.workers.dev",
  ALLOWED_DOMAINS: ["purview-healthcare.com", "purviewservices.com"],
};
```

Commit and push; GitHub Pages (or Cloudflare Pages) serves it. The site needs
`index.html` and the `lib/` folder.

### 3. First sign-in

Sign in as the admin (**Access Admin**, a code to the admin mailbox) or with the
bootstrap team lead, connect Purview Shastra (**Straight from Purview Shastra**
below) so everyone comes in from the roster, then add **Clients** and upload
**Inventory**. Nobody is added by hand on the Team screen: people find their name
on the sign-in screen and choose their own password the first time.

## The rules, part by part

The rest of the owner's decided rules are in `docs/rules/`, one file a topic, in this order (the checks read README and
these files together, in this order: nothing was dropped when they were split out in 2.129.0):

- [Roles and the roster (Purview Shastra)](docs/rules/01-roles-and-roster.md)
- [Client 360, Live status, Dashboard, Stack report, SLA](docs/rules/02-dashboard-and-sla.md)
- [Client profile, search and bell, Monday digest, Feedback, Crossover access, RACI](docs/rules/03-client-profile-search-digest-raci.md)
- [Payment Posting, Submission and Rejections desks](docs/rules/04-desks-posting-submission-rejections.md)
- [Team tasks, Escalation tracker, Monday digest, Shastra WFM resources](docs/rules/05-tasks-escalations-digest-wfm.md)
- [Accounts and sign-in, Microsoft 365 codes](docs/rules/06-accounts-and-sign-in.md)
- [Settings and themes, OneDrive folders, QA tracker, Drishti and Third Eye](docs/rules/07-settings-onedrive-qa-embeds.md)
- [Locations, inventory uploads, prioritisation, allocation, help bot](docs/rules/08-inventory-allocation-help.md)
- [The biller's day, the claim profile, SAAG, reports](docs/rules/09-biller-day-claim-reports.md)
- [Limits and notes, development on this PC](docs/rules/10-limits-and-development.md)
- [Eligibility Verification (the dental EV team)](docs/rules/11-eligibility-verification.md)
