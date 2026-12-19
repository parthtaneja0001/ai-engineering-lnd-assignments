# Acceptance results — Server started with GEMINI_MODEL=nonexistent-model (real provider error)

Server: http://localhost:4201 · Phase: `provider-failure` · Run at: 2026-12-19T14:11:22.114Z
Seeded user: learner@studypilot.example · Goals: react=React (deadline 2026-12-23, 1.5 h/day); today=TypeScript Sprint (deadline 2026-12-19, 2 h/day); past=Node.js Streams (deadline 2026-12-18, 1 h/day); tooLong=Data Structures (deadline 2027-01-18, 1 h/day)

"StudyPlan count" is `StudyPlan.countDocuments({ owner: <seeded user> })` read directly from MongoDB before and after each request.

## Summary

| # | Step | Expected | Actual | StudyPlan count | Result |
| --- | --- | --- | --- | --- | --- |
| 1 | Log in as the seeded learner | 200 | 200 | 0 → 0 | PASS |
| 2 | Preview with a provider failure | 502 | 502 | 0 → 0 | PASS |
| 3 | Legacy generate with a provider failure | 502 | 502 | 0 → 0 | PASS |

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

**Response:** HTTP 200 (expected 200), 320 ms  
**StudyPlan count (MongoDB):** 0 → 0  
**Result:** PASS
```json
{
  "id": "6b26908a5a4849e70d2ac9aa",
  "email": "learner@studypilot.example"
}
```

## 2. Preview with a provider failure

**Acceptance row:** Empty model answer / model failure  
**Expected behaviour:** HTTP 502 with a generic message; no StudyPlan saved.

**Request:** `POST /api/plans/preview`
```json
{
  "goalId": "6b26908a5a4849e70d2ac9ac"
}
```

**Response:** HTTP 502 (expected 502), 385 ms  
**StudyPlan count (MongoDB):** 0 → 0  
**Result:** PASS
```json
{
  "error": "The AI planner could not produce a plan. Please try again."
}
```

## 3. Legacy generate with a provider failure

**Acceptance row:** Empty model answer / model failure  
**Expected behaviour:** HTTP 502; the one-step endpoint also saves nothing.

**Request:** `POST /api/plans/generate`
```json
{
  "goalId": "6b26908a5a4849e70d2ac9ac"
}
```

**Response:** HTTP 502 (expected 502), 280 ms  
**StudyPlan count (MongoDB):** 0 → 0  
**Result:** PASS
```json
{
  "error": "The AI planner could not produce a plan. Please try again."
}
```
