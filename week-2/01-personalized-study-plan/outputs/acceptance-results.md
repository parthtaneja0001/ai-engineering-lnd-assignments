# Acceptance results — Real Gemini model

Server: http://localhost:4201 · Phase: `main` · Run at: 2026-12-19T14:10:35.839Z
Seeded user: learner@studypilot.example · Goals: react=React (deadline 2026-12-23, 1.5 h/day); today=TypeScript Sprint (deadline 2026-12-19, 2 h/day); past=Node.js Streams (deadline 2026-12-18, 1 h/day); tooLong=Data Structures (deadline 2027-01-18, 1 h/day)

"StudyPlan count" is `StudyPlan.countDocuments({ owner: <seeded user> })` read directly from MongoDB before and after each request.

## Summary

| # | Step | Expected | Actual | StudyPlan count | Result |
| --- | --- | --- | --- | --- | --- |
| 1 | Sign up with the seeded email (already registered) | 409 | 409 | 0 → 0 | PASS |
| 2 | Log in as the seeded learner | 200 | 200 | 0 → 0 | PASS |
| 3 | Preview: React goal, deadline today+4, 1.5 h/day | 200 | 200 | 0 → 0 | PASS |
| 4 | Regenerate (second preview of the same goal) | 200 | 200 | 0 → 0 | PASS |
| 5 | Preview: deadline today (2 h/day) | 200 | 200 | 0 → 0 | PASS |
| 6 | Preview: past deadline (yesterday) | 400 | 400 | 0 → 0 | PASS |
| 7 | Preview: deadline today+30 (31 inclusive days) | 400 | 400 | 0 → 0 | PASS |
| 8 | Preview: invalid goal ID | 400 | 400 | 0 → 0 | PASS |
| 9 | Preview: unknown (well-formed) goal ID | 404 | 404 | 0 → 0 | PASS |
| 10 | Confirm the regenerated preview | 201 | 201 | 0 → 1 | PASS |
| 11 | Bonus: confirm the same preview again (double click / retry) | 200 | 200 | 1 → 1 | PASS |
| 12 | Confirm with blank text | 400 | 400 | 1 → 1 | PASS |
| 13 | Confirm with 50,001 characters | 400 | 400 | 1 → 1 | PASS |
| 14 | Preview React again (before editing the goal) | 200 | 200 | 1 → 1 | PASS |
| 15 | Edit the goal (hoursPerDay 1.5 -> 2) | 200 | 200 | 1 → 1 | PASS |
| 16 | Confirm the stale preview | 409 | 409 | 1 → 1 | PASS |
| 17 | Fresh preview after the edit | 200 | 200 | 1 → 1 | PASS |
| 18 | Another account previews the learner's goal | 404 | 404 | 1 → 1 | PASS |
| 19 | Legacy POST /api/plans/generate (backward compatible) | 201 | 201 | 1 → 2 | PASS |

**19/19 steps passed.** Plan text is model output: check time allocations manually; wording is not graded.

## 1. Sign up with the seeded email (already registered)

**Acceptance row:** Auth (StudyPilot cookies + X-StudyPilot header)  
**Expected behaviour:** HTTP 409: email already registered, so the client signs in instead.

**Request:** `POST /api/auth/signup`
```json
{
  "email": "learner@studypilot.example",
  "password": "synthetic-pass-2026"
}
```

**Response:** HTTP 409 (expected 409), 520 ms  
**StudyPlan count (MongoDB):** 0 → 0  
**Result:** PASS
```json
{
  "error": "Email already registered. Sign in instead."
}
```

## 2. Log in as the seeded learner

**Acceptance row:** Auth (StudyPilot cookies + X-StudyPilot header)  
**Expected behaviour:** HTTP 200 and an HttpOnly session cookie.

**Request:** `POST /api/auth/login`
```json
{
  "email": "learner@studypilot.example",
  "password": "synthetic-pass-2026"
}
```

**Response:** HTTP 200 (expected 200), 307 ms  
**StudyPlan count (MongoDB):** 0 → 0  
**Result:** PASS
```json
{
  "id": "6b26905b433fddd21220a9b6",
  "email": "learner@studypilot.example"
}
```

## 3. Preview: React goal, deadline today+4, 1.5 h/day

**Acceptance row:** Goal four days after today, 1.5 hours/day  
**Expected behaviour:** HTTP 200, days 5, availableHours 7.5, goalVersion = goal.updatedAt; a 5-day plan with practice + revision. No StudyPlan written.

**Request:** `POST /api/plans/preview`
```json
{
  "goalId": "6b26905b433fddd21220a9b8"
}
```

**Response:** HTTP 200 (expected 200), 1874 ms  
**StudyPlan count (MongoDB):** 0 → 0  
**Result:** PASS
```json
{
  "goalId": "6b26905b433fddd21220a9b8",
  "days": 5,
  "availableHours": 7.5,
  "goalVersion": "2026-12-19T14:10:35.833Z",
  "previewId": "dd8b1dad-19ad-49c0-881a-1565e431931b",
  "generatedPlan": "<1335 chars, shown below>",
  "budgetCheck": {
    "ok": true,
    "dayMinutes": [
      90,
      90,
      90,
      90,
      90
    ],
    "problems": []
  }
}
```

Day sections in plan text: 5 (server days: 5). Code budget check: OK — minutes per day [90, 90, 90, 90, 90]  
**generatedPlan:**
```text
Day 1 (2026-12-19)
- 45 min: Core React Hooks fundamentals (useState and useEffect concepts)
- 30 min: Hands-on practice building a simple stateful counter and effect-based logger
- 15 min: Daily revision of today's concepts and self-assessment

Day 2 (2026-12-20)
- 45 min: Advanced React Hooks (useContext, useRef, and custom hooks basics)
- 30 min: Hands-on practice creating a theme toggler using Context and a focus ref
- 15 min: Revision of all Hooks covered so far and self-assessment

Day 3 (2026-12-21)
- 45 min: Introduction to React Router (setup, BrowserRouter, Routes, Link, and dynamic routes)
- 30 min: Hands-on practice adding multi-page navigation to a small app
- 15 min: Review of routing logic, hooks integration, and self-assessment

Day 4 (2026-12-22)
- 45 min: State management with Redux Toolkit (store setup, slices, useDispatch, and useSelector)
- 30 min: Hands-on practice connecting a Redux store to manage global shopping cart state
- 15 min: Comprehensive revision of Hooks, Routing, and Redux data flow

Day 5 (2026-12-23)
- 45 min: Overall final revision, troubleshooting integration points between Router, Redux, and Hooks
- 30 min: Final hands-on build of a mini project combining routing, global state, and custom hooks
- 15 min: Final self-assessment and summary review

Total: 7.5 hours over 5 days
```

## 4. Regenerate (second preview of the same goal)

**Acceptance row:** Preview and regenerate  
**Expected behaviour:** HTTP 200 with a new draft (new previewId); StudyPlan count unchanged.

**Request:** `POST /api/plans/preview`
```json
{
  "goalId": "6b26905b433fddd21220a9b8"
}
```

**Response:** HTTP 200 (expected 200), 1703 ms  
**StudyPlan count (MongoDB):** 0 → 0  
**Result:** PASS
```json
{
  "goalId": "6b26905b433fddd21220a9b8",
  "days": 5,
  "availableHours": 7.5,
  "goalVersion": "2026-12-19T14:10:35.833Z",
  "previewId": "730e76f9-c31b-4622-a8e2-c44c6227b1da",
  "generatedPlan": "<1404 chars, shown below>",
  "budgetCheck": {
    "ok": true,
    "dayMinutes": [
      90,
      90,
      90,
      90,
      90
    ],
    "problems": []
  }
}
```

Day sections in plan text: 5 (server days: 5). Code budget check: OK — minutes per day [90, 90, 90, 90, 90]  
**generatedPlan:**
```text
Day 1 (2026-12-19)
- 45 min: Core React Hooks fundamentals (useState and useEffect, understanding component lifecycle and state management).
- 30 min: Hands-on coding exercise building a simple counter and data-fetching component.
- 15 min: Self-assessment quiz on Hooks behavior and daily review.

Day 2 (2026-12-20)
- 30 min: Advanced/Custom Hooks (useContext, useRef, and building custom hooks for reusable logic).
- 40 min: Hands-on practice creating a themed app using useContext and a custom useLocalStorage hook.
- 20 min: Revision of Day 1 concepts and self-assessment.

Day 3 (2026-12-21)
- 45 min: React Routing (React Router v6 setup, dynamic routes, and navigating between pages).
- 30 min: Hands-on practice adding multi-page navigation to a small project.
- 15 min: Quick review of Hooks and self-assessment on routing.

Day 4 (2026-12-22)
- 45 min: Redux Toolkit basics (Store setup, slices, useDispatch, and useSelector).
- 30 min: Hands-on exercise integrating Redux Toolkit into a multi-page app for global state management.
- 15 min: Self-assessment and targeted practice on weak areas.

Day 5 (2026-12-23)
- 45 min: Comprehensive overall revision of Hooks, Routing, and Redux data flow.
- 30 min: Final integrated mini-build connecting router, global state, and custom hooks.
- 15 min: Final self-assessment and Q&A review of complete React fundamentals.

Total: 7.5 hours over 5 days
```

## 5. Preview: deadline today (2 h/day)

**Acceptance row:** Deadline today  
**Expected behaviour:** HTTP 200, days 1, availableHours 2; a one-day plan.

**Request:** `POST /api/plans/preview`
```json
{
  "goalId": "6b26905b433fddd21220a9ba"
}
```

**Response:** HTTP 200 (expected 200), 1243 ms  
**StudyPlan count (MongoDB):** 0 → 0  
**Result:** PASS
```json
{
  "goalId": "6b26905b433fddd21220a9ba",
  "days": 1,
  "availableHours": 2,
  "goalVersion": "2026-12-19T14:10:35.836Z",
  "previewId": "fbe8fe48-d679-418b-bd9d-19ddde2119e7",
  "generatedPlan": "<443 chars, shown below>",
  "budgetCheck": {
    "ok": true,
    "dayMinutes": [
      120
    ],
    "problems": []
  }
}
```

Day sections in plan text: 1 (server days: 1). Code budget check: OK — minutes per day [120]  
**generatedPlan:**
```text
Day 1 (2026-12-19)
- 00:00 - 00:45 (45 min): Intermediate Types (Advanced types, conditional types, utility types)
- 00:45 - 01:30 (45 min): Generics (Type constraints, generic interfaces, and advanced generic patterns)
- 01:30 - 01:50 (20 min): Hands-on practice (Refactoring code with complex generics and conditional types)
- 01:50 - 02:00 (10 min): Final revision and self-assessment of TypeScript core concepts

Total: 2 hours over 1 days
```

## 6. Preview: past deadline (yesterday)

**Acceptance row:** Past deadline or over 30 days  
**Expected behaviour:** HTTP 400 before any model call (no [planner] line in the server log for this goal).

**Request:** `POST /api/plans/preview`
```json
{
  "goalId": "6b26905b433fddd21220a9bc"
}
```

**Response:** HTTP 400 (expected 400), 15 ms  
**StudyPlan count (MongoDB):** 0 → 0  
**Result:** PASS
```json
{
  "error": "Study goal deadline has already passed"
}
```

## 7. Preview: deadline today+30 (31 inclusive days)

**Acceptance row:** Past deadline or over 30 days  
**Expected behaviour:** HTTP 400 (max 30 days) before any model call.

**Request:** `POST /api/plans/preview`
```json
{
  "goalId": "6b26905b433fddd21220a9be"
}
```

**Response:** HTTP 400 (expected 400), 14 ms  
**StudyPlan count (MongoDB):** 0 → 0  
**Result:** PASS
```json
{
  "error": "AI plans support at most 30 days (this goal needs 31)"
}
```

## 8. Preview: invalid goal ID

**Acceptance row:** Invalid ID / unknown ID  
**Expected behaviour:** HTTP 400 (validated before any DB lookup).

**Request:** `POST /api/plans/preview`
```json
{
  "goalId": "not-an-id"
}
```

**Response:** HTTP 400 (expected 400), 9 ms  
**StudyPlan count (MongoDB):** 0 → 0  
**Result:** PASS
```json
{
  "error": "A valid goal ID is required"
}
```

## 9. Preview: unknown (well-formed) goal ID

**Acceptance row:** Invalid ID / unknown ID  
**Expected behaviour:** HTTP 404.

**Request:** `POST /api/plans/preview`
```json
{
  "goalId": "64b000000000000000000000"
}
```

**Response:** HTTP 404 (expected 404), 9 ms  
**StudyPlan count (MongoDB):** 0 → 0  
**Result:** PASS
```json
{
  "error": "Study goal not found"
}
```

## 10. Confirm the regenerated preview

**Acceptance row:** Confirm preview  
**Expected behaviour:** HTTP 201: one StudyPlan with source "ai", the same goalId and the approved text. No model call.

**Request:** `POST /api/plans/confirm`
```json
{
  "goalId": "6b26905b433fddd21220a9b8",
  "goalVersion": "2026-12-19T14:10:35.833Z",
  "generatedPlan": "Day 1 (2026-12-19)\n- 45 min: Core React Hooks fundamentals (useState and useEffect, understanding component lifecycle an… [1404 chars]",
  "previewId": "730e76f9-c31b-4622-a8e2-c44c6227b1da",
  "days": 5
}
```

**Response:** HTTP 201 (expected 201), 24 ms  
**StudyPlan count (MongoDB):** 0 → 1  
**Result:** PASS
```json
{
  "owner": "6b26905b433fddd21220a9b6",
  "goalId": "6b26905b433fddd21220a9b8",
  "title": "AI Study Plan: React",
  "generatedPlan": "<1404 chars, shown below>",
  "source": "ai",
  "previewId": "730e76f9-c31b-4622-a8e2-c44c6227b1da",
  "tasks": [],
  "_id": "6b26906b62c5884dfb5caf79",
  "createdAt": "2026-12-19T14:10:51.674Z",
  "updatedAt": "2026-12-19T14:10:51.674Z",
  "__v": 0
}
```

**generatedPlan:**
```text
Day 1 (2026-12-19)
- 45 min: Core React Hooks fundamentals (useState and useEffect, understanding component lifecycle and state management).
- 30 min: Hands-on coding exercise building a simple counter and data-fetching component.
- 15 min: Self-assessment quiz on Hooks behavior and daily review.

Day 2 (2026-12-20)
- 30 min: Advanced/Custom Hooks (useContext, useRef, and building custom hooks for reusable logic).
- 40 min: Hands-on practice creating a themed app using useContext and a custom useLocalStorage hook.
- 20 min: Revision of Day 1 concepts and self-assessment.

Day 3 (2026-12-21)
- 45 min: React Routing (React Router v6 setup, dynamic routes, and navigating between pages).
- 30 min: Hands-on practice adding multi-page navigation to a small project.
- 15 min: Quick review of Hooks and self-assessment on routing.

Day 4 (2026-12-22)
- 45 min: Redux Toolkit basics (Store setup, slices, useDispatch, and useSelector).
- 30 min: Hands-on exercise integrating Redux Toolkit into a multi-page app for global state management.
- 15 min: Self-assessment and targeted practice on weak areas.

Day 5 (2026-12-23)
- 45 min: Comprehensive overall revision of Hooks, Routing, and Redux data flow.
- 30 min: Final integrated mini-build connecting router, global state, and custom hooks.
- 15 min: Final self-assessment and Q&A review of complete React fundamentals.

Total: 7.5 hours over 5 days
```

**Saved MongoDB document (sanitized):**
```json
{
  "_id": "6b26906b62c5884dfb5caf79",
  "owner": "6b26905b433fddd21220a9b6",
  "goalId": "6b26905b433fddd21220a9b8",
  "title": "AI Study Plan: React",
  "source": "ai",
  "previewId": "730e76f9-c31b-4622-a8e2-c44c6227b1da",
  "generatedPlanLength": 1404,
  "generatedPlanStart": "Day 1 (2026-12-19)\n- 45 min: Core React Hooks fundamentals (useState and useEffect, understanding component lifecycle and state management).\n- 30 min: Hands-on …",
  "tasks": [],
  "createdAt": "2026-12-19T14:10:51.674Z"
}
```

## 11. Bonus: confirm the same preview again (double click / retry)

**Acceptance row:** Bonus: idempotent confirm  
**Expected behaviour:** HTTP 200 with the SAME plan _id (Idempotent-Replay: true); count unchanged.

**Request:** `POST /api/plans/confirm`
```json
{
  "goalId": "6b26905b433fddd21220a9b8",
  "goalVersion": "2026-12-19T14:10:35.833Z",
  "generatedPlan": "Day 1 (2026-12-19)\n- 45 min: Core React Hooks fundamentals (useState and useEffect, understanding component lifecycle an… [1404 chars]",
  "previewId": "730e76f9-c31b-4622-a8e2-c44c6227b1da",
  "days": 5
}
```

**Response:** HTTP 200 (expected 200), 9 ms · Idempotent-Replay: true  
**StudyPlan count (MongoDB):** 1 → 1  
**Result:** PASS
```json
{
  "_id": "6b26906b62c5884dfb5caf79",
  "owner": "6b26905b433fddd21220a9b6",
  "goalId": "6b26905b433fddd21220a9b8",
  "title": "AI Study Plan: React",
  "generatedPlan": "<1404 chars, shown below>",
  "source": "ai",
  "previewId": "730e76f9-c31b-4622-a8e2-c44c6227b1da",
  "tasks": [],
  "createdAt": "2026-12-19T14:10:51.674Z",
  "updatedAt": "2026-12-19T14:10:51.674Z",
  "__v": 0
}
```

**generatedPlan:**
```text
Day 1 (2026-12-19)
- 45 min: Core React Hooks fundamentals (useState and useEffect, understanding component lifecycle and state management).
- 30 min: Hands-on coding exercise building a simple counter and data-fetching component.
- 15 min: Self-assessment quiz on Hooks behavior and daily review.

Day 2 (2026-12-20)
- 30 min: Advanced/Custom Hooks (useContext, useRef, and building custom hooks for reusable logic).
- 40 min: Hands-on practice creating a themed app using useContext and a custom useLocalStorage hook.
- 20 min: Revision of Day 1 concepts and self-assessment.

Day 3 (2026-12-21)
- 45 min: React Routing (React Router v6 setup, dynamic routes, and navigating between pages).
- 30 min: Hands-on practice adding multi-page navigation to a small project.
- 15 min: Quick review of Hooks and self-assessment on routing.

Day 4 (2026-12-22)
- 45 min: Redux Toolkit basics (Store setup, slices, useDispatch, and useSelector).
- 30 min: Hands-on exercise integrating Redux Toolkit into a multi-page app for global state management.
- 15 min: Self-assessment and targeted practice on weak areas.

Day 5 (2026-12-23)
- 45 min: Comprehensive overall revision of Hooks, Routing, and Redux data flow.
- 30 min: Final integrated mini-build connecting router, global state, and custom hooks.
- 15 min: Final self-assessment and Q&A review of complete React fundamentals.

Total: 7.5 hours over 5 days
```

## 12. Confirm with blank text

**Acceptance row:** Confirm validation  
**Expected behaviour:** HTTP 400; nothing saved.

**Request:** `POST /api/plans/confirm`
```json
{
  "goalId": "6b26905b433fddd21220a9b8",
  "goalVersion": "2026-12-19T14:10:35.833Z",
  "generatedPlan": "   ",
  "days": 5
}
```

**Response:** HTTP 400 (expected 400), 10 ms  
**StudyPlan count (MongoDB):** 1 → 1  
**Result:** PASS
```json
{
  "error": "generatedPlan must be non-blank text"
}
```

## 13. Confirm with 50,001 characters

**Acceptance row:** Confirm validation  
**Expected behaviour:** HTTP 400 (limit is 50,000); nothing saved.

**Request:** `POST /api/plans/confirm`
```json
{
  "goalId": "6b26905b433fddd21220a9b8",
  "goalVersion": "2026-12-19T14:10:35.833Z",
  "generatedPlan": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx… [50001 chars]",
  "days": 5
}
```

**Response:** HTTP 400 (expected 400), 6 ms  
**StudyPlan count (MongoDB):** 1 → 1  
**Result:** PASS
```json
{
  "error": "generatedPlan must be at most 50000 characters"
}
```

## 14. Preview React again (before editing the goal)

**Acceptance row:** Goal edited after preview  
**Expected behaviour:** HTTP 200; this preview's goalVersion will go stale in the next step.

**Request:** `POST /api/plans/preview`
```json
{
  "goalId": "6b26905b433fddd21220a9b8"
}
```

**Response:** HTTP 200 (expected 200), 1701 ms  
**StudyPlan count (MongoDB):** 1 → 1  
**Result:** PASS
```json
{
  "goalId": "6b26905b433fddd21220a9b8",
  "days": 5,
  "availableHours": 7.5,
  "goalVersion": "2026-12-19T14:10:35.833Z",
  "previewId": "7b4d6382-1860-4ff7-b892-86931d5aa15f",
  "generatedPlan": "<1462 chars, shown below>",
  "budgetCheck": {
    "ok": true,
    "dayMinutes": [
      90,
      90,
      90,
      90,
      90
    ],
    "problems": []
  }
}
```

Day sections in plan text: 5 (server days: 5). Code budget check: OK — minutes per day [90, 90, 90, 90, 90]  
**generatedPlan:**
```text
Day 1 (2026-12-19)
- 30 min: Introduction to React Hooks - Understanding useState and useEffect fundamentals.
- 45 min: Hands-on practice - Build a simple counter and data fetching component.
- 10 min: Revision of today's core concepts.
- 5 min: Self-assessment on basic hook usage.

Day 2 (2026-12-20)
- 30 min: Advanced Hooks - Exploring useContext, useReducer, and custom hooks.
- 45 min: Hands-on practice - Refactor Day 1 state management to use useReducer and Context.
- 10 min: Revision of useState, useEffect, and new hooks.
- 5 min: Self-assessment on advanced hook patterns.

Day 3 (2026-12-21)
- 30 min: React Routing - Setting up React Router, nested routes, and navigation.
- 45 min: Hands-on practice - Create a multi-page layout with dynamic route parameters.
- 10 min: Revision of Hooks from previous days.
- 5 min: Self-assessment on routing implementation.

Day 4 (2026-12-22)
- 30 min: State Management with Redux - Introduction to Redux Toolkit, store, and slices.
- 45 min: Hands-on practice - Integrate Redux state into a shopping cart or task list app.
- 10 min: Revision of Routing and Hooks.
- 5 min: Self-assessment on Redux data flow.

Day 5 (2026-12-23)
- 30 min: Comprehensive overall revision linking Hooks, Routing, and Redux together.
- 50 min: Final capstone integration practice - Connect all three topics in a mini project.
- 10 min: Final self-assessment and review of areas needing future focus.

Total: 7.5 hours over 5 days
```

## 15. Edit the goal (hoursPerDay 1.5 -> 2)

**Acceptance row:** Goal edited after preview  
**Expected behaviour:** HTTP 200; goal.updatedAt changes.

**Request:** `PATCH /api/goals/6b26905b433fddd21220a9b8`
```json
{
  "hoursPerDay": 2
}
```

**Response:** HTTP 200 (expected 200), 28 ms  
**StudyPlan count (MongoDB):** 1 → 1  
**Result:** PASS
```json
{
  "_id": "6b26905b433fddd21220a9b8",
  "owner": "6b26905b433fddd21220a9b6",
  "subject": "React",
  "topics": [
    "Hooks",
    "Routing",
    "Redux"
  ],
  "deadline": "2026-12-23T00:00:00.000Z",
  "hoursPerDay": 2,
  "proficiency": "Beginner",
  "status": "active",
  "createdAt": "2026-12-19T14:10:35.833Z",
  "updatedAt": "2026-12-19T14:10:58.455Z",
  "__v": 0
}
```

## 16. Confirm the stale preview

**Acceptance row:** Goal edited after preview  
**Expected behaviour:** HTTP 409 asking for a new preview; nothing saved.

**Request:** `POST /api/plans/confirm`
```json
{
  "goalId": "6b26905b433fddd21220a9b8",
  "goalVersion": "2026-12-19T14:10:35.833Z",
  "generatedPlan": "Day 1 (2026-12-19)\n- 30 min: Introduction to React Hooks - Understanding useState and useEffect fundamentals.\n- 45 min: … [1462 chars]",
  "previewId": "7b4d6382-1860-4ff7-b892-86931d5aa15f",
  "days": 5
}
```

**Response:** HTTP 409 (expected 409), 9 ms  
**StudyPlan count (MongoDB):** 1 → 1  
**Result:** PASS
```json
{
  "error": "This goal changed after the preview. Generate a new preview before saving.",
  "currentGoalVersion": "2026-12-19T14:10:58.455Z"
}
```

## 17. Fresh preview after the edit

**Acceptance row:** Goal edited after preview  
**Expected behaviour:** HTTP 200 with days 5 and availableHours 10 (5 x 2 h) and a new goalVersion.

**Request:** `POST /api/plans/preview`
```json
{
  "goalId": "6b26905b433fddd21220a9b8"
}
```

**Response:** HTTP 200 (expected 200), 1697 ms  
**StudyPlan count (MongoDB):** 1 → 1  
**Result:** PASS
```json
{
  "goalId": "6b26905b433fddd21220a9b8",
  "days": 5,
  "availableHours": 10,
  "goalVersion": "2026-12-19T14:10:58.455Z",
  "previewId": "5b25bdef-d683-4226-84ab-284b1d99fe04",
  "generatedPlan": "<1436 chars, shown below>",
  "budgetCheck": {
    "ok": true,
    "dayMinutes": [
      120,
      120,
      120,
      120,
      120
    ],
    "problems": []
  }
}
```

Day sections in plan text: 5 (server days: 5). Code budget check: OK — minutes per day [120, 120, 120, 120, 120]  
**generatedPlan:**
```text
Day 1 (2026-12-19)
- 45 min: Core React Hooks (useState and useEffect fundamentals)
- 45 min: Hands-on practice (building a simple counter and data fetcher)
- 20 min: Revision of basic hook syntax and component lifecycle
- 10 min: Short self-assessment quiz on state management basics

Day 2 (2026-12-20)
- 45 min: Advanced Hooks (useContext and useReducer for complex state)
- 45 min: Hands-on practice (refactoring Day 1 app to use context and reducer)
- 20 min: Revision of Day 1 topics and hook rules
- 10 min: Short self-assessment on custom and advanced hooks

Day 3 (2026-12-21)
- 45 min: React Router fundamentals (setup, Routes, Route, and Link navigation)
- 45 min: Hands-on practice (adding multi-page navigation to the practice app)
- 20 min: Revision of hooks and routing integration
- 10 min: Short self-assessment on route parameters and navigation

Day 4 (2026-12-22)
- 45 min: Redux Toolkit basics (store, slices, and useSelector/useDispatch)
- 45 min: Hands-on practice (integrating Redux store into the application)
- 20 min: Revision of routing and state flow
- 10 min: Short self-assessment on Redux data flow

Day 5 (2026-12-23)
- 40 min: Final integration (connecting hooks, routing, and Redux together)
- 50 min: Comprehensive overall revision of React Hooks, Routing, and Redux
- 20 min: Final debugging and code cleanup challenge
- 10 min: Final self-assessment and readiness check

Total: 10 hours over 5 days
```

## 18. Another account previews the learner's goal

**Acceptance row:** Invalid ID / unknown ID (ownership)  
**Expected behaviour:** HTTP 404: goals are scoped to their owner.

**Request:** `POST /api/plans/preview`
```json
{
  "goalId": "6b26905b433fddd21220a9b8"
}
```

**Response:** HTTP 404 (expected 404), 3 ms  
**StudyPlan count (MongoDB):** 1 → 1  
**Result:** PASS
```json
{
  "error": "Study goal not found"
}
```

## 19. Legacy POST /api/plans/generate (backward compatible)

**Acceptance row:** Backward compatibility  
**Expected behaviour:** HTTP 201: generates and saves in one step (old StudyPilot behaviour, same validation/502 handling).

**Request:** `POST /api/plans/generate`
```json
{
  "goalId": "6b26905b433fddd21220a9ba"
}
```

**Response:** HTTP 201 (expected 201), 1023 ms  
**StudyPlan count (MongoDB):** 1 → 2  
**Result:** PASS
```json
{
  "owner": "6b26905b433fddd21220a9b6",
  "goalId": "6b26905b433fddd21220a9ba",
  "title": "AI Study Plan: TypeScript Sprint",
  "generatedPlan": "<482 chars, shown below>",
  "source": "ai",
  "tasks": [],
  "_id": "6b26907f62c5884dfb5caf98",
  "createdAt": "2026-12-19T14:11:11.551Z",
  "updatedAt": "2026-12-19T14:11:11.551Z",
  "__v": 0
}
```

**generatedPlan:**
```text
Day 1 (2026-12-19)
- 00:00 - 00:45 (45 min): Intermediate TypeScript Types (conditional types, mapped types, template literal types)
- 00:45 - 01:15 (30 min): Advanced Generics (constraints, default type parameters, conditional inference with infer)
- 01:15 - 01:50 (35 min): Hands-on practice: build a type-safe API client wrapper using complex generics and mapped types
- 01:50 - 02:00 (10 min): Final revision of core concepts and self-assessment quiz

Total: 2 hours over 1 days
```
