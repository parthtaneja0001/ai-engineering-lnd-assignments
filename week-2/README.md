# AI Engineering — Week 2 Assignments

Three MERN applications that integrate Gemini (via LangChain `ChatGoogle`) into React + Express + MongoDB apps. Each folder has its own `server/` and `client/`, `.env.example`, `.gitignore`, README with API contracts, offline tests and a live acceptance script.

| # | Assignment | Folder | Server / client port | Key concepts |
| --- | --- | --- | --- | --- |
| 01 | Personalized AI Study Plan Generator | [01-personalized-study-plan](01-personalized-study-plan/) | 4201 / 5211 | StudyPilot extension, preview vs confirm, inclusive UTC day budget, stale-preview 409 |
| 02 | AI Interview Preparation Workspace | [02-interview-preparation](02-interview-preparation/) | 4202 / 5212 | Separate interviewer and evaluator prompts, saved profile context, feedback history |
| 03 | AI Project Submission Review Dashboard | [03-project-reviewer](03-project-reviewer/) | 4203 / 5213 | Rubric-grounded drafts, untrusted submission data, explicit human approval |

## Requirements
- Node.js 22 or newer
- MongoDB (local `mongodb://127.0.0.1:27017` is assumed)
- A Gemini API key

## Quick start (any assignment)
```bash
cd 0X-<assignment>/server
npm install
cp .env.example .env    # fill in GEMINI_API_KEY, GEMINI_MODEL, MONGO_URI (01 also needs JWT_SECRET)
npm run seed            # synthetic data
npm test                # offline tests (model stubbed, throwaway test database)
npm start
npm run acceptance      # in a second terminal: live acceptance run → outputs/

cd ../client && npm install && npm run dev
```

## Shared conventions
- Deterministic rules (IDs, lengths, dates, counts, state transitions) are validated in JavaScript **before** any model call.
- Model input is built from real MongoDB records; user and database text is passed as delimited data, never as instructions.
- Status codes: **400** malformed input, **404** missing record, **409** state conflict, **502** provider failure or empty model output, **500** database error. A failed model call never writes a document.
- Keys come from environment variables only; `.env` is git-ignored and keys are never logged.

## Bonus challenges implemented
- 01: idempotent confirm via `previewId` (replay returns the same plan, no duplicate)
- 02: rubric selector (conceptual vs coding) with distinct criteria, stored on each review
- 03: additional comparison drafts without overwriting an approved review
