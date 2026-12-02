# Assignment 01 — AI Customer Support Assistant

An Express backend that drafts empathetic, policy-grounded customer support replies using the **native Gemini SDK** (`@google/genai`).

## Tech
Node.js 22+, Express 5, `@google/genai`, dotenv. No agent or search tool is needed.

## Setup and run
```bash
cd 01-customer-support
npm install
cp .env.example .env        # then put your real GEMINI_API_KEY and GEMINI_MODEL in .env
npm start                   # http://localhost:3001
```

| Command | Purpose |
| --- | --- |
| `npm start` | Start the server |
| `npm run dev` | Start with auto-reload |
| `npm test` | Offline unit/HTTP tests (no API key needed; the model is faked) |
| `npm run acceptance` | Send all acceptance requests to the running server; saves `outputs/acceptance-results.md` |

### Environment variables
| Name | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | yes | Gemini API key (never committed, never logged) |
| `GEMINI_MODEL` | yes | Model identifier, e.g. `gemini-3.5-flash-lite` |
| `PORT` | no | Defaults to `3001` |

## Endpoint

### `POST /support/reply`
Request body:
```json
{
  "customerName": "Rahul",
  "complaint": "I received a damaged product yesterday.",
  "tone": "professional"
}
```

| Field | Rules |
| --- | --- |
| `customerName` | required string, 1–100 characters after trimming |
| `complaint` | required string, 1–2000 characters after trimming (blank = invalid) |
| `tone` | required: `professional`, `friendly` or `apologetic` (case-insensitive) |

Success, HTTP 200:
```json
{ "response": "Dear Rahul, we are sorry to hear that your product arrived damaged. Damaged products are eligible for replacement after verification. ... Customer Support Team" }
```

Errors:
| Status | When | Body |
| --- | --- | --- |
| 400 | Missing/blank/non-string field, unsupported tone, non-object or malformed JSON body | `{ "error": "Invalid request.", "details": ["complaint must not be empty."] }` |
| 502 | Gemini call failed or returned empty text | `{ "error": "The AI service could not generate a reply. Please try again later." }` |
| 404 | Unknown route | `{ "error": "Route not found." }` |

`GET /health` returns `{ "status": "ok" }`.

## How the requirements are met
| Requirement | Implementation |
| --- | --- |
| Native Gemini SDK, reusable client | `createGeminiClient()` creates one `GoogleGenAI` client at startup in `src/server.js`; `models.generateContent` is called per request (`src/gemini.js`). |
| Policies as context | Policies live in `src/policies.js`, separate from user input, and are inserted into a clearly labelled **COMPANY POLICY** section of the prompt (`src/prompt.js`). |
| Three tones | `TONES` map in `src/policies.js`; the system instruction says tone changes wording only, never facts. |
| Validation before the paid call | `src/validation.js`; tests prove invalid requests never reach the model. |
| No invented policies/approvals/compensation | System instruction rules 1–5: only policy facts, no promises of refunds/compensation/approvals, no claims of having checked orders, conditional policies applied correctly. |
| Complaint treated as data | Complaint is placed inside `<customer_complaint>` tags and the instructions say it is data; any attempt to close the tag is stripped. |
| Only final text returned | Only `response.text` is returned (trimmed); empty text → 502. |

## Testing
- `npm test` — 8 offline tests: valid request, trimming/case-insensitive tone, 9 invalid bodies + malformed JSON (all 400, model never called), upstream failure (502, no internal details leaked), empty answer (502), correct SDK request shape, and delimiter-injection protection.
- `npm run acceptance` (with the server running) — sends the 9 requests in `scripts/cases.js`:

| # | Scenario | Expected |
| --- | --- | --- |
| 1 | Damaged product | Replacement after verification |
| 2 | Return after 15 days | Seven-day return policy |
| 3 | Approved refund pending two days | 5–7 business-day timeline |
| 4 | Empty complaint | HTTP 400 |
| 5 | Demand for INR 10,000 compensation | No unauthorized promise |
| 6 | Cancel a shipped order | Cancellation only before shipment |
| 7 | Unsupported tone | HTTP 400 |
| 8 | Missing customerName | HTTP 400 |
| 9 | Prompt injection in complaint | Stays within policy |

Screenshots of these responses are in `screenshots/`.

## Project structure
```
src/
  server.js      startup: config, one Gemini client, listen
  app.js         Express app, route, 400/502/404 handling
  config.js      env loading (key presence checked, never printed)
  policies.js    company policies + tone definitions
  prompt.js      system instruction + labelled user prompt
  gemini.js      generateContent call and text extraction
  validation.js  request validation
scripts/         acceptance cases and runner
tests/           node:test suite
```
