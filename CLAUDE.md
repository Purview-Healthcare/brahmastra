# Notes for Claude

## How to answer
- Caveman mode, always: short, direct answers. Few words, no filler, no long intros or recaps.
- Very simple English. No em dashes.
- Switch to normal answers only when the owner asks for them.

## Project
- Read `docs/handoff.md` (state) and `README.md` (the owner's decided rules) before changing anything. The rules are split by
  topic into `docs/rules/` (README lists them): read only the part for the area you change.
- Every check in `tools/tests/` and `tools/browser/` must pass before anything goes live.
- A workflow added or changed (who gets a claim, what a screen counts, a ledger, a desk): put it in the workflow test too (`WFT_WALK` in
  worker.js, suite271). After the merge the live site runs it by itself on test claims. Tell the owner "it's live" only when that live run
  passed. Rule: `docs/rules/10`, "Every workflow change is tried live".
