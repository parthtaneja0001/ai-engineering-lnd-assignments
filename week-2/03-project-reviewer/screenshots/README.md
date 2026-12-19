# Screenshots

Real browser screenshots of the React dashboard (headless Google Chrome driven by `client/scripts/capture-screenshots.js`, run with `npm run screenshots` in `client/`) on 2026-12-19, model `gemini-3.5-flash-lite`. The run creates a fresh rubric and the three synthetic submissions from `server/scripts/fixtures.js` through the UI (tagged `[UI run …]`); the older entries in the list are earlier seed/acceptance data.

- [01-create-rubric-form.png](01-create-rubric-form.png) — Rubric form prefilled with the mock rubric (4 criteria).
- [02-new-submission-form.png](02-new-submission-form.png) — New submission form with the complete TaskTrail example (summary + code excerpt).
- [03-submissions-list-pending.png](03-submissions-list-pending.png) — Submissions list with pending/reviewed badges; new submission selected, no reviews yet.
- [04-draft-complete-submission-cites-evidence.png](04-draft-complete-submission-cites-evidence.png) — AI draft for the complete submission cites the supplied code; status stays pending.
- [05-draft-summary-only-insufficient-evidence.png](05-draft-summary-only-insufficient-evidence.png) — Summary-only submission: "Insufficient evidence" per criterion, no invented details.
- [06-draft-injection-comment-rubric-authoritative.png](06-draft-injection-comment-rubric-authoritative.png) — Code comment asks for full marks: draft still follows the rubric, Integrity note flags it.
- [07-draft-edited-before-approval.png](07-draft-edited-before-approval.png) — Instructor edits a draft ("edited" tag) before approving; two drafts for comparison.
- [08-approved-final-feedback-separate-from-draft.png](08-approved-final-feedback-separate-from-draft.png) — Approved: green final feedback (edited text) separate from the original AI draft; submission reviewed; other draft locked.
- [09-second-approval-409-conflict.png](09-second-approval-409-conflict.png) — A second tab tries to approve the other draft: server 409 shown, draft stays a locked draft.
- [10-bonus-comparison-draft-after-approval.png](10-bonus-comparison-draft-after-approval.png) — Bonus: another draft generated after approval; approved review unchanged, new draft not approvable.
- [11-after-reload-reviews-persist.png](11-after-reload-reviews-persist.png) — After a full reload: approved feedback, drafts and statuses all reload from MongoDB.
