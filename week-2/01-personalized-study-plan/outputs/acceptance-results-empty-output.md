# Acceptance results — Server started with PLANNER_FAULT=empty (model returns blank text)

Server: http://localhost:4201 · Phase: `empty-output` · Run at: 2026-12-19T14:11:16.685Z
Seeded user: learner@studypilot.example · Goals: react=React (deadline 2026-12-23, 1.5 h/day); today=TypeScript Sprint (deadline 2026-12-19, 2 h/day); past=Node.js Streams (deadline 2026-12-18, 1 h/day); tooLong=Data Structures (deadline 2027-01-18, 1 h/day)

"StudyPlan count" is `StudyPlan.countDocuments({ owner: <seeded user> })` read directly from MongoDB before and after each request.

## Summary

| # | Step | Expected | Actual | StudyPlan count | Result |
| --- | --- | --- | --- | --- | --- |
| 1 | Log in as the seeded learner | 200 | 200 | 0 → 0 | PASS |
| 2 | Preview with an empty model answer | 502 | 502 | 0 → 0 | PASS |
| 3 | Legacy generate with an empty model answer | 502 | 502 | 0 → 0 | PASS |

**3/3 steps passed.** Plan text is model output: check time allocations manually; wording is not graded.

## 1. Log in as the seeded learner

**Acceptance row:** Auth (StudyPilot cookies + X-StudyPilot header)  
**Expected behaviour:** HTTP 200 and an HttpOnly session cookie.

**Request:** `POST /api/auth/login`
```json
{
  "email": "learner@studypilot.example",
  "password": "synthetic-pass-2026"
}
```

**Response:** HTTP 200 (expected 200), 369 ms  
**StudyPlan count (MongoDB):** 0 → 0  
**Result:** PASS
```json
{
  "id": "6b2690846803005f7c3dcce6",
  "email": "learner@studypilot.example"
}
```

## 2. Preview with an empty model answer

**Acceptance row:** Empty model answer / model failure  
**Expected behaviour:** HTTP 502 with a generic message; no StudyPlan saved.

**Request:** `POST /api/plans/preview`
```json
{
  "goalId": "6b2690846803005f7c3dcce8"
}
```

**Response:** HTTP 502 (expected 502), 12 ms  
**StudyPlan count (MongoDB):** 0 → 0  
**Result:** PASS
```json
{
  "error": "The AI planner could not produce a plan. Please try again."
}
```

## 3. Legacy generate with an empty model answer

**Acceptance row:** Empty model answer / model failure  
**Expected behaviour:** HTTP 502; the one-step endpoint also saves nothing.

**Request:** `POST /api/plans/generate`
```json
{
  "goalId": "6b2690846803005f7c3dcce8"
}
```

**Response:** HTTP 502 (expected 502), 12 ms  
**StudyPlan count (MongoDB):** 0 → 0  
**Result:** PASS
```json
{
  "error": "The AI planner could not produce a plan. Please try again."
}
```
