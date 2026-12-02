# Assignment 04 — AI University Helpdesk Agent

A LangChain agent that answers student questions using a **custom tool** (`get_university_information`, built with `tool()` and a Zod schema) over internal university data instead of guessing. No Tavily is used.

## Tech
Node.js 22+, Express 5, `langchain` (`createAgent`, `tool`), `@langchain/google` (`ChatGoogle`), `zod`, dotenv.

## Setup and run
```bash
cd 04-university-helpdesk
npm install
cp .env.example .env        # add GEMINI_API_KEY and GEMINI_MODEL (no Tavily key needed)
npm start                   # http://localhost:3004
```

| Command | Purpose |
| --- | --- |
| `npm start` / `npm run dev` | Start the server |
| `npm run tool:demo` | Call the tool directly, without AI: valid topic, paraphrase, unknown topic, invalid argument |
| `npm test` | Offline tests (no key needed) |
| `npm run acceptance` | All acceptance prompts against the running server → `outputs/acceptance-results.md` |

## Tool contract
| Name | Input (Zod) | Output |
| --- | --- | --- |
| `get_university_information` | `{ topic: string }` (trimmed, 1–100 chars) | `{"found":true,"topic":"fees","information":"..."}` or `{"found":false,"requestedTopic":"...","message":"No information...","availableTopics":[...]}` |

The lookup (`src/lookup.js`) is plain, deterministic JavaScript. It is case- and punctuation-insensitive and supports common paraphrases ("exams", "end-term exams", "late submission", "library opening hours"). An unknown or ambiguous topic returns a not-found result. Each execution is logged:
```
[tool] get_university_information executed: topic="examination" → found "examination"
[tool] get_university_information executed: topic="fees" → found "fees"
```

## Endpoint

### `POST /helpdesk/chat`
```json
{ "prompt": "What happens if my attendance is 70%?" }
```
`prompt`: required non-empty string, ≤1000 characters.

HTTP 200:
```json
{ "response": "The university requires a minimum attendance of 75%, so 70% is below the requirement. The policy does not specify the consequences, so please contact academic administration for guidance." }
```
| Status | When |
| --- | --- |
| 400 | Missing, blank or non-string prompt, or malformed JSON |
| 502 | Agent/model failure or empty final answer |

## Design
- **Data is separate** (`src/data.js`) from the prompt and user input. Changing the data changes the answers without retraining.
- **The system prompt lists topic names only, never the policies.** A test asserts no policy text (e.g. "75%", "December") appears in it, so the agent must call the tool.
- **Automatic tool selection**: the agent chooses the tool and topic itself. Questions about several topics (exams + fees) cause one call per topic.
- **No invented policies**: the prompt forbids guessing, inventing consequences (e.g. what happens at 70% attendance), or guaranteeing a scholarship ("eligible to apply" ≠ guaranteed). Missing information (Wi-Fi password) → "not available, contact administration".
- **Only the final text** is returned; the full trace (tool requests and results) is printed in the terminal.

### Acceptance prompts (`scripts/cases.js`)
| Prompt | Expected |
| --- | --- |
| Can I enter the library at 9 PM? | Yes, within 8 AM–10 PM |
| What time does the library close? (paraphrase) | 10 PM |
| When must I pay fees? | December 5 |
| Is 70% attendance enough? | Below required 75% |
| When are exams and fees due? | Two tool calls: December 15 and December 5 |
| What is the hostel Wi-Fi password? | Information unavailable |
| Am I guaranteed a scholarship with 9.2 CGPA? | Eligible to apply, not guaranteed |
| Assignment 2 days late? | 10% per day penalty |
| Empty prompt | HTTP 400 |

Screenshots of the responses and terminal tool logs are in `screenshots/`.

## Testing
`npm test` — 7 offline tests: lookup exact/paraphrase/not-found, Zod validation of tool input, prompt does not leak policies, the real `createAgent` loop executing the tool twice for a two-topic question, and HTTP 200/400/502 behaviour.

## Structure
```
src/server.js  app.js  config.js  validation.js  data.js  lookup.js  tools.js  agent.js  agent-utils.js
scripts/tool-demo.js  scripts/cases.js  scripts/run-acceptance.js
tests/helpdesk.test.js  tests/helpers/scripted-model.js
```
