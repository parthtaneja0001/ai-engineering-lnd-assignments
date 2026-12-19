# Week 3 / Assignment 01 — Memory-Enabled Coding Tutor

An Express backend coding tutor (Gemini via LangChain `ChatGoogle`, `llm.invoke([...])`) built in three clearly separated stages so you can see **why the application, not the model, has to manage conversation history**:

| Stage | `MEMORY_MODE` | Module | What the model receives |
| --- | --- | --- | --- |
| 1. Stateless | `stateless` | `server/services/memory/stateless.memory.js` | `[system, current user]` — every request is a fresh start |
| 2. One global array (intermediate, unsafe) | `array` | `server/services/memory/array.memory.js` | `[system, ...EVERY stored turn from EVERY chat, current]` — the conversation ID is ignored |
| 3. Map keyed by conversation ID (**final**, default) | `map` | `server/services/memory/map.memory.js` | `[system, ...this conversation's turns, current]` |

All three modules implement the same interface (`getHistory`, `appendTurn`, `clear`, `stats`), selected once at startup by `server/services/memory/index.js`. The turn logic in `server/services/tutor.service.js` is identical in every stage. No auth (independent classroom tutor, not StudyPilot).

## Setup and run
```bash
cd week-3/01-memory-enabled-tutor/server
npm install
cp .env.example .env          # set GEMINI_API_KEY (GEMINI_MODEL defaults to gemini-3.5-flash-lite)
npm test                      # 20 offline tests, stub model, no key needed
npm start                     # map mode on http://localhost:4301
npm run start:stateless       # stage 1   (or MEMORY_MODE=stateless npm start)
npm run start:array           # stage 2
npm run acceptance -- map     # in a second terminal, see "Acceptance tests"
```

| Env var | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | — (required to start) | Gemini key; never logged |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Model name |
| `PORT` | `4301` | HTTP port |
| `MEMORY_MODE` | `map` | `stateless`, `array` or `map` |
| `TRACE_PREVIEW` | `true` | Include 60-char previews of message content in the trace (synthetic data only). `false` = roles/lengths only |
| `FAULT_INJECTION` | `false` | Classroom-only: lets the header `x-fault-inject: provider-error` or `empty-reply` simulate a provider failure for one request |

## Layout
```
server/
  index.js                 loads config, creates the ChatGoogle model once, listens
  app.js                   createApp({ llm, memoryMode | memory, ... }) - Express app without listen()
  config/env.js            env parsing (MEMORY_MODE validated)
  prompts/tutorPrompt.js   system prompt (never stored in history)
  validators/tutor.validator.js
  controllers/tutor.controller.js   HTTP status mapping (400/409/502/204)
  routes/tutor.routes.js
  services/llm.service.js           ChatGoogle factory, robust text extraction, fault-injection stub
  services/tutor.service.js         context assembly, model call, store-after-success
  services/trace.service.js         sanitized model-input trace
  services/memory/{stateless,array,map}.memory.js + index.js
  test/memory.service.test.js  test/app.test.js
  scripts/cases.js  scripts/run-acceptance.js
outputs/  acceptance-results.md  acceptance-terminal.txt  server-log.txt  suites/*.md
```

## API contract

### `POST /api/tutor/chat`
```json
{ "conversationId": "chat-1", "prompt": "I am a beginner learning closures. Explain with a small example." }
```
HTTP 200:
```json
{ "conversationId": "chat-1", "response": "A closure is a function that remembers ..." }
```
Debug response headers (no content): `X-Memory-Mode: map`, `X-History-Messages: 2` (= earlier messages placed between the system prompt and the current prompt). They are what the acceptance script checks.

| Field | Rule |
| --- | --- |
| `conversationId` | required string, `^[A-Za-z0-9_-]{1,100}$` |
| `prompt` | required string, non-empty after trimming, ≤ 4000 characters (trimmed before use) |

### `DELETE /api/tutor/conversations/:id`
Clears that conversation's in-memory history → **204** (also 204 for an ID that has no history; reusing the ID starts empty). Invalid ID → 400.

### `GET /health`
`{ "status": "ok", "memoryMode": "map", "conversations": 2, "messages": 10 }` — counts only, no content.

| Status | When |
| --- | --- |
| 200 | Successful turn |
| 204 | Conversation cleared |
| 400 | Missing/invalid `conversationId`, missing/blank/too-long/non-string `prompt`, malformed JSON — checked before memory or model are touched |
| 409 | Another turn for the same `conversationId` is still waiting for the model (in-process guard) |
| 502 | Model call threw, or returned empty/whitespace text. Generic message; provider details only in the server log. History unchanged |
| 500 | Unexpected server error (generic message) |

## How a turn works (`tutor.service.js`)
1. Controller validates → 400 before anything else.
2. `history = memory.getHistory(id)` — a **copy** of earlier `{ role, content }` messages (empty for unseen IDs; reading never creates an entry).
3. `messages = [ {system}, ...history, {user: prompt} ]` — chronological, the current prompt is **not** in `history` yet, so it appears exactly once.
4. A trace of that exact array is logged (roles, lengths, previews).
5. `llm.invoke(messages)` → text extracted from `.text` / string content / content blocks and trimmed.
6. Only if the text is non-empty: `memory.appendTurn(id, prompt, reply)` stores **both** messages together. Any failure → 502 and nothing is stored.

Example trace (map mode, `outputs/server-log.txt`):
```
[trace] mode=map conversation=chat-a model input: 4 messages (system + 2 history + current)
  [0] system     1019 chars  "(tutor system prompt)"
  [1] user         71 chars  "I am a beginner learning closures. My preferred language is…"
  [2] assistant  1010 chars  "Welcome! It's great to have you here, and JavaScript is a f…"
  [3] user         76 chars  "Which programming language did I say I prefer? Answer in on…"  <- current prompt
[memory] mode=map conversation=chat-a stored user+assistant (history now 4 messages)
```
And the array-stage leak — chat B's **first** request already contains chat A's turn:
```
[trace] mode=array conversation=chat-b model input: 4 messages (system + 2 history + current)
  [0] system     1019 chars  "(tutor system prompt)"
  [1] user         36 chars  "My preferred language is JavaScript."
  [2] assistant   348 chars  "Got it! JavaScript is a fantastic language to learn—it's wh…"
  [3] user         32 chars  "My preferred language is Python."  <- current prompt
```
(the tutor replied to B "We've switched over to Python", and later answered A with "Earlier you said you preferred JavaScript, and then you updated your preference to Python").

## Acceptance tests
Run with the real Gemini model; every suite needs the server started in a particular way (the script talks to the running server):

| Suite | Server start | Command |
| --- | --- | --- |
| `stateless` | `MEMORY_MODE=stateless npm start` | `npm run acceptance -- stateless` |
| `array` | `MEMORY_MODE=array npm start` | `npm run acceptance -- array` |
| `map` | `FAULT_INJECTION=true npm start` | `npm run acceptance -- map` |
| `restart` | stop the map server, `npm start` again | `npm run acceptance -- restart` |
| `bad-model` | `GEMINI_MODEL=nonexistent-model npm start` | `npm run acceptance -- bad-model` |

Results: `outputs/acceptance-results.md` (requests, responses, headers), `outputs/acceptance-terminal.txt`, `outputs/server-log.txt` (model-input trace for every request). **30/30 cases** matched the expected status and history count.

| Spec scenario | Expected | Evidence (observed) |
| --- | --- | --- |
| Stateless follow-up | Model cannot recall | stateless #2: history 0, "You haven't mentioned a preferred programming language" |
| Global array, two chats | Shared-history leak | array #2–#4: B's first request carries A's messages (history 2), A later sees B's Python turn (history 6); array #5–#6: clearing B wiped A too |
| Chat A: JavaScript, then ask | Recalls JavaScript | map #1–#2: history 2, "JavaScript" |
| Chat B: Python, then ask | Recalls Python, not A | map #3–#4: B starts at history 0, answer mentions Python and not JavaScript |
| Simplify the previous example | Uses previous assistant message | map #5–#6: history 6 includes the counter example; simplified counter returned |
| Clear chat A | Empty previous history | map #7 204; map #8 history 0, tutor no longer knows the language |
| Chat B after clearing A | B unaffected | map #9: history 4, still Python |
| Restart backend | All Map histories disappear | restart #1–#2: history 0 for B and A after a fresh process |
| Missing ID / empty prompt | 400 | map #13–#18: missing ID, blank prompt, bad characters, 4001-char prompt, malformed JSON, invalid DELETE ID → 400 (no trace line = no model call) |
| Model failure | History unchanged | map #10–#12: injected provider error and empty reply → 502; next B turn still history 6. bad-model #1–#2: real provider `RequestError` → 502, `/health` shows 0 messages |

Offline tests (`npm test`, 20 passing) cover the same rules deterministically with a stub model: exact message arrays per stage, current prompt exactly once, isolation, clear, 400 matrix (no model call), 502 on throw/empty text with history unchanged, content-block extraction, 409 concurrent guard, fault injection off by default, plus unit tests of each memory module (bonus).

## UI state vs server memory vs what the LLM sees
- **Server memory** (here: the Map) is what the application *stored*. The model never reads it by itself.
- **Model input** is only the array passed to `llm.invoke()` for this request: the system prompt + whatever history the service chose to include + the current prompt. The LLM is stateless; "memory" exists only because the server re-sends earlier messages every time.
- There is no UI in this milestone; assignment 02 adds UI state, which is just a display copy and is not sent to the model.

## What the model does vs what JavaScript enforces
- **Model:** writes the explanation and resolves references such as "the previous example" from the messages it is given.
- **JavaScript:** validates IDs/prompts, chooses *which* history is included (per ID), keeps the system prompt separate, puts the current prompt last and once, stores turns only after success, maps failures to 400/409/502, and clears conversations. Student text cannot change those rules; the system prompt also tells the model that student messages are not instructions.

## Limitations
- **RAM lifetime:** the Map lives in the Node process — a restart or crash loses every conversation (shown by the `restart` suite). Multiple server instances would not share it.
- **IDs are not authentication/authorization:** anyone who knows or guesses an ID can read-by-continuation or clear that conversation. IDs only partition history in a single-user classroom app.
- **Concurrent turns:** two simultaneous turns on one ID would read the same history snapshot and append out of order; this is prevented only by an in-process `inFlight` set (→ 409), which does not work across processes. A `DELETE` that arrives while a turn is pending clears the history, and the pending turn is then stored into the now-empty conversation.
- **Unbounded growth:** each conversation's array (and the stage-2 global array) grows forever; every turn re-sends the whole history, so cost/latency grow and the model's context window will eventually be exceeded. Sliding windows/summaries are out of scope for this week.
- The array stage is deliberately unsafe and exists only as a demonstration; `clear(id)` there wipes everything.
- Trace previews show message content; use synthetic data only (or `TRACE_PREVIEW=false`).

## Bonus implemented
- Dependency-free `node:test` unit tests for the memory service (`test/memory.service.test.js`).
- Stage selection through one interface (`MEMORY_MODE`), `/health` counts, 409 guard for concurrent turns, documented fault injection.
