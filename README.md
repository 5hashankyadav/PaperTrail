# PaperTrail

A React and TypeScript dashboard for document orders. Express serves the built Vite app and a SQLite API. Use locally with the fictional data only.

## Run

Use Node 24.22 or later in the Node 24 series, with npm. From the repository root run

```sh
npm ci
npm test
npm start
```

Open [operations](http://localhost:3000) or [customer tracking](http://localhost:3000/track). Try PT-1003 with mei.tanaka@example.com. Click any order reference to edit it or read its history. The initial dashboard has 12 orders, 4 late, 4 at risk and 2 on hold. Holds can overlap the risk counts.

Startup type-checks and builds the client. The server inserts missing references from orders.json without overwriting existing orders in papertrail.sqlite. Set DB_FILE to a new filename for a fresh demo. Tests use a separate in-memory database. Restart after editing source.

## Decisions

- Change today in rules.ts and restart to simulate another day. Sample expectations in tests.ts refer to the assigned Monday. Calendar arithmetic uses UTC and ISO dates. Counting starts after receipt, skips weekends and includes public holidays. A Saturday receipt starts counting on Monday.
- Due today through the second following working day counts as at risk. Delivered orders are complete regardless of deadline. Holds keep the clock running so delays stay visible. Resuming restarts stageSince. The business date is simulated, while history records the actual UTC time and sorts by event ID.
- Keep PT-1007 and PT-1008 separate until someone confirms duplication. Normalize emails at import and lookup. Preserve PT-1009's missing reason and show a warning. Require a reason on every new hold. History begins with changes made here.
- The API accepts an action, actor, version and optional reason. The server computes the destination. A version check rejects stale edits with HTTP 409. The update and audit insert commit together.
- Customer lookup sends both fields by POST, uses a generic mismatch response and returns only the stage. The React page maps it to a message without promising a delivery date or exposing notes.

## Morning 10

Start with open orders. Sort by the earlier of the service deadline and customer need, then by oldest stage entry and finally reference. Take ten before applying search or filters. The queue shows the date behind each choice. This keeps overdue orders visible and brings forward tight customer deadlines even when the service target looks safe. Held orders count because chasing a blocker can be useful work.

A long-running hold waiting for an embassy reply could occupy a slot every day despite having no useful next action. I’d ask the lead which orders she skips, how often she follows up and whether a reminder date would help. I’d also ask whether the two Priya references represent separate jobs.

## Learning and ownership

Candidate notes to complete before submitting

- Which tool was new to you? One candidate is Node's built-in node:sqlite if unfamiliar. Try changing an order, restarting the server and comparing the result with an in-memory test. Describe the resource you used, what confused you and how you resolved it.
- Codex generated the implementation, tests, documentation and captioned walkthrough. It ran HTTP tests and exercised the UI in Chromium. Its first test expected PT-1010 to be at risk. Counting Dec 31, Jan 1 and Jan 4–8 gives seven working days, so it corrected the expectation to late. Add what you personally verified or changed.
- Record your own approximate time spent and any remaining gaps.

## Limits and next steps

There is no login. Anyone with server access can call the operations endpoints, see customer data and change orders. Keep this demo private. Before deployment, require staff authentication and authorization, separate public access, rate-limit lookups and use verified identities for history. The queue refreshes after your own updates or a reload. Next I would add a follow-up date for holds and a review flow for possible duplicates.
