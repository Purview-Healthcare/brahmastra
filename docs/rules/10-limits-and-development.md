## Limits and notes

- Demo mode is for trying the app; it is one browser, one tab, no sharing.
- The Worker has no rate limiting on sign-in; keep the allowed domains and
  strong passwords. Put the Worker behind Cloudflare Access if you want SSO.
- Uploads go to the server in chunks of 250 claims; very large files just take
  a little longer.
- Typed text is never cut without a word. Each box takes up to a set length (an escalation's description, comment,
  root cause and actions 2,000 characters; a claim note or feedback 4,000; a desk comment 2,000; a Team status
  comment 500; names 120 to 160; a work entry's Denial 200, REF and CLM# 80, a typed Source 40 and the pre call
  check's own words 300; a desk's check / EFT number or batch ID and Inventory Status 80, Bucket, Claim Type, Type and
  Adjustment reason 60, Payment type 40; a first or last name 60; a team task's name 160; a client's short code 12). The longer boxes count the characters as the text nears the limit, and text over
  it is refused with a message naming the box, so nothing is saved until it is shortened. A file name over its limit
  (200 characters) is shortened before its ending, so a .pdf stays a .pdf.
- Timely filing is modelled with the common 90-day window; the appeal filing
  limit prompt starts at 360 days. Both live in `index.html` (`urgencyOf`).
- Not carried over from the previous Brahmastra: the departmental TAT boards,
  OneDrive / Microsoft sign-in, and the feedback widget.

## Development on this PC

`dev/serve.ps1` serves the folder on http://localhost:8787 and
`.claude/launch.json` lets Claude Code start it. The Worker runs in the page in
demo mode, so changes to `worker.js` are tested the same way; the production
Worker is the same file.

The app's code is `app/app.jsx`. After changing it, build once (Node 20+):

```
cd tools
npm install          # once
node build.mjs       # writes app/app.js and stamps index.html with its version
npm run check        # build current, lint, API checks, every page for every role
```

Commit `app/app.jsx`, `app/app.js` and `index.html` together. GitHub runs the
same checks on every push (Actions › Checks); a red check means something would
break for people. The browser pass needs Chromium: `npx playwright install
chromium` once (or set `CHROME_PATH` to an installed Chrome).

#### No text runs over the next column (owner, 15 Dec 2026)
- On every page, for every kind of user, no text spills out of its table cell, card, box, badge or button onto the next one. Long text wraps or is cut with "…". The browser crawl checks every page it opens and fails on "text spills out". (Check: crawl.cjs.)
