# PaperTrail

[Shashank](https://github.com/5hashankyadav) · Globeia engineering internship take-home

PaperTrail helps an operations team spot late document orders and decide which ten to work on this morning. Customers can look up their progress without seeing staff notes.

The app uses React and TypeScript, with Express serving the Vite build and a SQLite database accessed through Node’s built-in `node:sqlite` module.

## Run locally

Use Node.js 24.22 or a newer 24.x release with npm. After cloning, open a terminal in the folder containing `package.json` and `package-lock.json`.

```sh
npm ci
npm test
npm start
```

Leave the terminal open. The first start creates `papertrail.sqlite` and imports [the sample orders](orders.json). Restarting preserves changes. To try a fresh dataset, set `DB_FILE` to a new filename before starting.

## Try the two views

1. Open the [operations dashboard](http://localhost:3000). A fresh database shows **12 orders, 4 late, 4 at risk and 2 on hold**. Filter by **Late** and **On hold** together to find PT-1009. Open it to see its previous stage and the missing reason from the spreadsheet.
2. Open PT-1003, enter your name and put it on hold with a reason. In [customer tracking](http://localhost:3000/track), enter `PT-1003` and `mei.tanaka@example.com`. The customer sees a pause message. The reason and operator name stay in the operations view.
3. Resume PT-1003. It returns to **Received**. Its history keeps both changes and the original hold reason.

## Morning 10

I’d start with the earlier of the service due date and the date the customer needs the document. For example, Priya’s fingerprinting orders are due January 13, but she needs them January 12. The queue uses January 12 while the dashboard keeps the service deadline visible.

[The ranking function](rules.ts) excludes delivered orders, sorts by that earlier date and takes the first ten. Ties favor the longest wait in the current stage, then the order reference. Each row shows which date drove its position. A held order can still be worth a call.

One weak spot is an overdue order waiting on an embassy that won’t reply until Friday. It could take a slot every morning. Before adding a follow-up date, I’d ask the lead which orders she skipped yesterday and when she’d want to see them again.

## Rules and data decisions

- **Calendar.** Change `today` in [rules.ts](rules.ts) and restart to move the simulation from Monday, January 11, 2027. The sample tests assume that date. Day one is the first weekday after receipt. Holidays count if they fall on weekdays. Police certificates take 10 working days, apostilles 7 and fingerprinting 3.
- **Deadlines.** An open order is late after its due date and at risk from two working days before it through the due date. Holds keep the clock running. Delivered orders leave both groups.
- **Spreadsheet gaps.** PT-1007 and PT-1008 have distinct references, so both remain until someone confirms a duplicate. PT-1009 keeps its missing reason. Every new hold requires one. Email matching ignores case and surrounding whitespace.
- **History.** Resuming resets `stageSince` to the simulated date. The audit log uses actual UTC timestamps and records only changes made in the app.
- **Concurrent edits.** [The API](app.ts) determines the next stage from the stored order. If two operators open the same order and both click advance, the second request gets HTTP 409. Saving the change and its history entry in one SQLite transaction keeps them together.

## Local setup and AI use

I used ChatGPT and Codex to generate the implementation, tests, documentation and captioned walkthrough. I ran the tests locally and opened both pages on Windows. My first install failed because I ran `npm ci` one directory above the extracted project. Moving into the folder with the lockfile fixed it.

Codex ran the [five automated tests](tests.ts) and exercised the app in Chromium. The API test uses an in-memory SQLite database so it can change orders without affecting the demo.

One AI-generated test initially classified PT-1010 as at risk. Its seven working days were December 31, January 1 and January 4–8. That made it late on January 11. Codex corrected the test expectation.

## What I’d do next

I’d add a follow-up date for holds and a way for staff to review possible duplicates. The dashboard refreshes after an edit or reload, so another operator’s changes can take time to appear.

**Keep this demo local.** The tracking endpoint returns only the stage and gives the same error for a mismatched reference or email. The staff endpoints have no login, so anyone with server access can read and change orders. Before hosting it, I’d restrict those endpoints to authenticated staff, use verified identities in the audit log and rate-limit customer lookups.
