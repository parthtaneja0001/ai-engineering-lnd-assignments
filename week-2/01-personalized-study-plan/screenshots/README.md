# Screenshots

Real browser screenshots of the React UI (headless Google Chrome driven by `client/scripts/capture-screenshots.js`, run with `npm run screenshots` in `client/`) on 2026-12-19, model `gemini-3.5-flash-lite`. Data: `npm run seed` synthetic learner and goals.

- [01-login.png](01-login.png) — Sign-in form with the seeded synthetic account.
- [02-goals-list.png](02-goals-list.png) — Seeded goals: React (today + 4), TypeScript Sprint (today), Node.js Streams (past), Data Structures (31 days).
- [03-preview-react-5-days-7-5-hours.png](03-preview-react-5-days-7-5-hours.png) — React preview: 5 days incl. today, 7.5 h budget, day-wise draft; "No saved plans yet".
- [04-regenerate-new-draft-nothing-saved.png](04-regenerate-new-draft-nothing-saved.png) — Regenerate gives a new draft; still nothing saved.
- [05-confirm-saved-plan-in-list.png](05-confirm-saved-plan-in-list.png) — Confirm & save: success notice and the plan card tagged "AI draft · student approved".
- [06-deadline-today-one-day-preview.png](06-deadline-today-one-day-preview.png) — Deadline today: 1 study day, 2 h budget, one-day plan.
- [07-past-deadline-error.png](07-past-deadline-error.png) — Past deadline: 400 "Study goal deadline has already passed" (no model call).
- [08-over-30-days-error.png](08-over-30-days-error.png) — Deadline 31 days away: 400 error (no model call).
- [09-goal-edited-in-another-tab.png](09-goal-edited-in-another-tab.png) — Second tab edits the React goal to 2 h/day after the preview was generated.
- [10-stale-preview-409-preview-again.png](10-stale-preview-409-preview-again.png) — Confirm on the stale preview: server 409, panel asks to preview again, Confirm disabled.
- [11-fresh-preview-after-edit-10-hours.png](11-fresh-preview-after-edit-10-hours.png) — Fresh preview for the edited goal: 5 days, 10 h.
- [12-fresh-preview-confirmed-two-plans.png](12-fresh-preview-confirmed-two-plans.png) — The fresh preview saves; two AI plans in the list.
