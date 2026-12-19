# Week 3 / Assignment 03 — Persistent AI Conversation History

The coding tutor from Assignments 01/02 with the in-RAM Map replaced by **MongoDB** (Mongoose `Conversation` + `Message` models), plus two read-only history endpoints. Conversations survive a backend restart and can be reopened by ID. The React client (bonus) loads the chat list and transcripts from those endpoints, so chats reopen after a browser refresh. No auth.

## Setup and run
```bash
# API - port 4303, database w3_tutor_memory
cd week-3/03-persistent-conversation-memory/server
npm install
cp .env.example .env            # set GEMINI_API_KEY; MONGO_URI defaults to mongodb://127.0.0.1:27017/w3_tutor_memory
npm test                        # 15 tests: stub model + throwaway MongoDB database (dropped afterwards)
npm start

# UI - port 5313 (proxies /api -> 4303)
cd ../client && npm install && npm run dev      # npm test (5 tests), npm run build
```

| Env var | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | — | required; never logged |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | model |
| `PORT` | `4303` | HTTP port |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/w3_tutor_memory` | database (credentials are masked in logs) |
| `MONGO_SERVER_SELECTION_TIMEOUT_MS` | `3000` | how long a DB operation waits for MongoDB before failing → 500 |
| `TRACE_PREVIEW` | `true` | 60-char content previews in the model-input trace (synthetic data only) |
| `FAULT_INJECTION` | `false` | classroom-only `x-fault-inject: provider-error \| empty-reply` header |
| `TEST_MONGO_URI` | `mongodb://127.0.0.1:27017` | tests create and drop `w3_tutor_memory_test_<pid>_<time>` |

## Layout
```
server/
  index.js  app.js  config/{env,db}.js
  models/Conversation.js  models/Message.js
  services/history.service.js   MongoDB history store (replaces the Map), DatabaseError
  services/tutor.service.js     context assembly + model call + awaited save; ProviderError
  services/llm.service.js  services/trace.service.js  prompts/tutorPrompt.js  validators/tutor.validator.js
  controllers/{tutor,conversations,errors}.js   routes/{tutor,conversations}.routes.js
  test/app.test.js  test/helpers.js  test/uuid.test.js
  scripts/cases.js  scripts/run-acceptance.js  scripts/db-outage-proxy.js
client/   React 19 + Vite (02's UI + GET-route loading): src/App.jsx  src/chatState.js  src/api.js  scripts/capture-screenshots.js
outputs/  acceptance-results.md  acceptance-terminal.txt  server-log.txt  ui-network-log.md  suites/
screenshots/  01..06 PNGs
```

## Data model
| Collection | Fields | Notes |
| --- | --- | --- |
| `conversations` | `_id` (String = conversation ID, same pattern as validation), `title` (first prompt, ≤100 chars), `createdAt`, `updatedAt` | `createdAt`/`title` set only on insert (`$setOnInsert`); `updatedAt` set on every successful turn. Index `{ updatedAt: -1 }` for the list |
| `messages` | `_id` (ObjectId), `conversationId` (String), `role` (`user`/`assistant`), `content`, `createdAt`, `updatedAt` | Compound index **`{ conversationId: 1, createdAt: 1, _id: 1 }`**. `conversationId` is a plain string reference — **not** an enforced foreign key |

Example synthetic records (from `outputs/acceptance-results.md`):
```json
{ "_id": "e4e35a9c-94d3-4bcd-8814-8fd8b45b180d", "title": "I am learning closures. My preferred language is JavaScript.",
  "createdAt": "2026-12-19T14:14:11.554Z", "updatedAt": "2026-12-19T14:14:32.358Z" }
```
| _id | role | createdAt | content |
| --- | --- | --- | --- |
| …b569 | user | 14:14:11.583Z | I am learning closures. My preferred language is JavaScript. |
| …b56a | assistant | 14:14:11.583Z | Welcome! Closures are one of those "aha!" moments… |
| …b56e | user | 14:14:17.283Z | Which programming language did I say I prefer? … |
| …b56f | assistant | 14:14:17.283Z | You said you prefer JavaScript. |

The user/assistant pair of a turn is inserted together and usually has the **same `createdAt`** — the `_id` tie-breaker is what keeps the user message first.

## How history is retrieved and turned into model messages
1. Validate `conversationId`/`prompt` → 400 (no DB, no model).
2. `Message.find({ conversationId }, { _id: 0, role: 1, content: 1 }).sort({ createdAt: 1, _id: 1 }).lean()` — only this conversation, plain objects, only the two fields, chronological (served by the compound index). Mapped to `{ role, content }`.
3. `[{ role: "system", content: TUTOR_SYSTEM_PROMPT }, ...history, { role: "user", content: prompt }]` → `llm.invoke()`. The current prompt is not stored yet, so it appears once. A trace of this array is logged:
   ```
   [trace] mode=mongodb conversation=e4e35a9c-… model input: 6 messages (system + 4 history + current)
     [0] system     1019 chars  "(tutor system prompt)"
     [1] user         60 chars  "I am learning closures. My preferred language is JavaScript."
     [2] assistant   910 chars  "Welcome! Closures are one of those "aha!" moments in JavaSc…"
     [3] user         76 chars  "Which programming language did I say I prefer? Answer in on…"
     [4] assistant    31 chars  "You said you prefer JavaScript."
     [5] user         68 chars  "Remind me: which language do I prefer and which topic am I …"  <- current prompt
   ```
   (this is the first request after a server restart — the history came from MongoDB, not RAM).
4. Only after a non-empty reply, **awaited** before responding:
   1. `Conversation.updateOne({ _id }, { $setOnInsert: { title: prompt.slice(0, 100), createdAt: now }, $set: { updatedAt: now } }, { upsert: true })`
   2. `Message.insertMany([user, assistant], { ordered: true })`

**Not atomic.** These are two separate writes (a standalone local mongod has no multi-document transactions). If step 4.1 succeeds and 4.2 fails, the conversation exists with a fresh `updatedAt` but without that turn (or, with an ordered insert failing midway, with only the user message); the client gets 500, not 200, and the next turn simply continues from what was stored. If the model succeeds but either write fails, the reply is discarded (500). Persisting into the parent document (as StudyPilot does) or a replica-set transaction would make a turn atomic.

## API contract
### `POST /api/tutor/chat` (unchanged)
`{ "conversationId": "chat-1", "prompt": "..." }` → 200 `{ "conversationId": "chat-1", "response": "..." }` (+ debug header `X-History-Messages`).

### `GET /api/conversations`
```json
[
  { "id": "1b572b62-…", "title": "My preferred language is Python.", "updatedAt": "2026-12-19T14:14:29.069Z" },
  { "id": "e4e35a9c-…", "title": "I am learning closures. My preferred language is JavaScript.", "updatedAt": "2026-12-19T14:14:17.274Z" }
]
```
Sorted by `updatedAt` descending (ties by `_id`), at most 100 rows, `lean()` + projection. No model call.

### `GET /api/conversations/:id/messages`
```json
{ "conversationId": "e4e35a9c-…", "messages": [ { "role": "user", "content": "…" }, { "role": "assistant", "content": "…" } ] }
```
Chronological. 400 invalid ID, 404 unknown conversation. No model call.

### `DELETE /api/tutor/conversations/:id` (carried over from 01)
Deletes the conversation's messages, then its metadata → 204 (idempotent). 400 invalid ID.

| Status | When |
| --- | --- |
| 200 / 204 | success |
| 400 | invalid `conversationId` / `prompt` / JSON — checked before any DB query or model call |
| 404 | `GET …/:id/messages` for a conversation that does not exist |
| 409 | a turn for the same ID is already in flight in this process |
| 502 | `ProviderError`: model threw or returned empty text — nothing written |
| 500 | `DatabaseError`: any MongoDB failure (read, upsert, insert, list, delete) — generic message, no false success |

Provider and database errors are separate classes (`ProviderError` in `tutor.service.js`, `DatabaseError` in `history.service.js`) mapped in `controllers/errors.js`. Schemas use `bufferCommands: false`, so a lost database fails after `MONGO_SERVER_SELECTION_TIMEOUT_MS` instead of hanging.

## Acceptance tests
Real Gemini model, local MongoDB; evidence in `outputs/acceptance-results.md` (requests, responses, **MongoDB counts read directly, not through the API**, document snapshots), `outputs/acceptance-terminal.txt`, `outputs/server-log.txt`. **22/22 cases passed.**

| Suite | How it was run |
| --- | --- |
| `main` | `FAULT_INJECTION=true npm start`, then `npm run acceptance -- main` (fresh UUIDs A, B, C per run) |
| `restart` | server stopped and started again (`npm start`), then `npm run acceptance -- restart` |
| `db-down` | server on 4303 stopped; `npm run acceptance -- db-down` starts its own server connected through a local TCP proxy (`scripts/db-outage-proxy.js`, port 27399 → 27017), checks it works, then **closes the proxy** — a real "database unreachable" without stopping the shared mongod |

| Spec scenario | Expected | Observed |
| --- | --- | --- |
| Fresh ID, successful first turn | 1 conversation, 2 messages | main #1: 200, history 0, DB A = 1/2 |
| Second turn, same ID | same metadata, 4 messages | main #2: history 2, recalls JavaScript; DB A = 1/4, title and createdAt unchanged, updatedAt advanced |
| Restart backend and reuse ID | stored history informs response | restart #1: history 4 loaded from MongoDB; "You prefer JavaScript, and you are learning about closures."; DB A = 1/6 |
| Different ID | no first-conversation messages | main #3–#4: B history 0 then 2, answers Python, no JavaScript |
| List conversations | correct titles, latest first | main #5: B before A with first-prompt titles, keys `id,title,updatedAt`; restart #2: A first after its new turn |
| Read existing / unknown | ordered messages / 404 | main #6: user/assistant/user/assistant; main #7: 404; main #8 invalid ID: 400 |
| Provider failure | no new turn written | main #9–#10: injected provider error and empty reply → 502, DB A still 1/4 |
| Database unavailable | controlled 500, no false success | db-down #3–#5: list, chat, messages → 500 with generic message; log shows `MongoServerSelectionError`, no model trace for the chat; DB A unchanged (1/6) |
| Invalid input (extra) | 400 | main #11–#12: missing ID, blank prompt → 400, nothing created |
| Delete (extra) | 204, others untouched | main #13–#14: C created (1/2) then deleted (0/0); A and B unchanged |

Offline tests (`npm test`, 15 passing, real MongoDB throwaway DB + stub model): 1/2 then 1/4 documents with title (100-char truncation) / createdAt kept and updatedAt advanced; a **new app instance** (simulated restart) feeds stored history to the model; isolation; `_id` tie-breaker with equal `createdAt`; compound index exists; list shape/order; messages 200/404/400 with no model call; 400 before any store access; 502 writes nothing (first and later turns, updatedAt unchanged); DB read failure → 500 without model call; DB write failure after generation → 500; delete; 409; real `mongoose.disconnect()` → 500 on all routes.

### UI (bonus) — chats reopen after refresh
`client/scripts/capture-screenshots.js` drove the UI in local Chrome (playwright-core): **4/4 checks passed**, `outputs/ui-network-log.md`, `screenshots/01…06`.
- `01` saved chats listed from `GET /api/conversations` on load
- `02` new chat, two turns → `03` after a browser refresh the chat is listed again → `04` clicking it fetches `GET /api/conversations/:id/messages` (4 messages) → `05` follow-up with the same UUID, server loaded 4 earlier messages → `06` Delete chat (DELETE → 204), gone after another refresh.
The list request appears twice per page load in the network log because React 19 StrictMode runs effects twice in development; the effect ignores the stale result.

## UI state vs database vs what the LLM receives
- **UI state** (React `chats`): a display cache. After a refresh it is rebuilt from the GET routes; it is never sent to the model.
- **MongoDB**: the durable record of every *successful* turn. Persisted data alone gives the model no memory.
- **Model input**: built per request by the server — system prompt + this conversation's messages read from MongoDB + the current prompt. This is the only "memory" the LLM ever sees.

## What the model does vs what JavaScript/MongoDB enforce
Model: writes replies and resolves follow-ups from the messages it is given. JavaScript: validation, which history is loaded (per ID), message order, system prompt separation, store-after-success, 400/404/409/500/502 mapping, title/upsert rules. MongoDB: durability, the compound index for ordered per-conversation reads, `_id` uniqueness of conversations (an upsert race creates at most one conversation document).

## Limitations
- **IDs are not authentication/authorization.** Anyone who knows or guesses an ID can list, read, continue or delete that conversation; `GET /api/conversations` lists everything. Fine only for a local, single-user classroom app with synthetic data.
- **Non-atomic turn write** (see above); no transactions on a standalone mongod.
- **Concurrent turns:** the 409 guard is per process. Two server instances (or a turn racing a DELETE) can interleave: both read the same history and both append, so turns can be stored out of conversational order; a DELETE during a pending turn is followed by that turn re-creating the conversation.
- **Unbounded growth:** every turn re-sends the whole conversation to the model (cost, latency, eventually the context window) and the collections grow forever; no sliding window, summarization or retention policy this week. The list endpoint is capped at 100 rows without pagination.
- RAM is no longer the store, but each server still keeps the in-flight set in RAM.
