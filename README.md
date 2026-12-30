# PaperTrail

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

## What I learned with `node:sqlite`

Node’s built-in SQLite module was new to me. I learned how it handles storage by running the tests and the app locally. The confusing part was how the [API test](tests.ts) could put PT-1003 on hold while the same order still showed up as Received on a fresh dashboard.

The difference is the path passed to [`DatabaseSync`](app.ts). The [server](server.ts) opens `papertrail.sqlite` by default, so edits survive a restart. The test uses `:memory:`, so its changes disappear when the connection closes.

## Local setup and AI use

I used ChatGPT and Codex to generate the implementation, tests, documentation and captioned walkthrough. I ran the tests locally and opened both pages on Windows. My first install failed because I ran `npm ci` one directory above the extracted project. Moving into the folder with the lockfile fixed it.

Codex ran the [five automated tests](tests.ts) and exercised the app in Chromium.

One AI-generated test initially classified PT-1010 as at risk. Its seven working days were December 31, January 1 and January 4–8. That made it late on January 11. Codex corrected the test expectation.

## Time spent and next steps

I spent about **5 hours** on PaperTrail.

I’d add a follow-up date for holds and a way for staff to review possible duplicates. The dashboard refreshes after an edit or reload, so another operator’s changes can take time to appear.

## Hosted demo

[Deploy on Render](https://render.com/deploy?repo=https://github.com/5hashankyadav/PaperTrail) using the free web service in [render.yaml](render.yaml). Set a unique, random ASCII password for `REVIEWER_PASSWORD` in Render and share it privately with reviewers. Never commit it. Use HTTPS.

- Open `/` with username `reviewer` and the configured password. The staff API requires the same credentials. Local development without the variable is restricted to loopback.
- Open `/track` for customer lookup without the staff password. Use fictional data only. The sample email addresses are public in this repository.
- The free instance can sleep. Its SQLite changes are temporary and can disappear after restarts, sleep or redeployment. Use a persistent disk for durable storage.

This shared password is for the demo only. A real deployment needs individual staff accounts, verified audit identities and rate limits on customer lookups.
