# AI Engineering — Week 3 Assignments

One independent coding-tutor mini-project (no auth) built as three successive milestones. Each folder is self-contained (code is copied forward, not shared) so every milestone can be run and graded on its own. Each has its own `package.json`, `.env.example`, `.gitignore`, README, tests, and saved evidence in `outputs/`. UI milestones also have `screenshots/`.

| # | Assignment | Folder | Ports (server / client) | Storage | Key concepts |
| --- | --- | --- | --- | --- | --- |
| 01 | Memory-Enabled Coding Tutor | [01-memory-enabled-tutor](01-memory-enabled-tutor/) | 4301 / — | RAM | Stateless vs global array vs `Map` (`MEMORY_MODE`), context assembly, model-input trace |
| 02 | Multi-Conversation AI Chat UI | [02-multi-chat-frontend](02-multi-chat-frontend/) | 4302 / 5312 | RAM (server), React state (browser) | `crypto.randomUUID()`, keyed chat records, switching, reply routing by captured ID |
| 03 | Persistent AI Conversation History | [03-persistent-conversation-memory](03-persistent-conversation-memory/) | 4303 / 5313 | MongoDB `w3_tutor_memory` | Conversation/Message models, compound index, upsert, history GET routes, DB-down → 500 |

## Requirements
- Node.js 22 or newer
- A Gemini API key (all three)
- Local MongoDB at `mongodb://127.0.0.1:27017` (03 only, including its tests)
- Google Chrome (only for the optional screenshot scripts in 02/03, via `playwright-core`)

## Quick start (any milestone)
```bash
cd 0X-<milestone>/server
npm install
cp .env.example .env    # set GEMINI_API_KEY
npm test                # offline tests with a stub model
npm start
# 02 / 03 UI: cd ../client && npm install && npm run dev
```

## Shared conventions
- API: `POST /api/tutor/chat` `{ conversationId, prompt }` → `{ conversationId, response }`. `DELETE /api/tutor/conversations/:id` → 204.
- `conversationId`: 1–100 letters, digits, `-` or `_`. `prompt`: non-empty after trimming, ≤ 4000 characters. Invalid input → **400** before any memory/DB access or model call.
- Model input is always `[system, ...this conversation's earlier messages, current prompt]`. The current prompt appears exactly once, and a turn is stored only after a successful non-empty reply.
- Provider failure or empty reply → **502** with a generic message, and history is unchanged. Database failure (03) → **500**.
- Each request logs a sanitized trace of the model input (roles, lengths, short previews of synthetic content). Keys are never logged.
- IDs partition history but are **not** authentication or authorization. Concurrency and unbounded context growth are documented in each README.

## Bonus challenges implemented
- 01: `node:test` unit tests for each memory module. A 409 guard for concurrent turns on one ID.
- 02: Delete chat calls the server `DELETE` for the selected ID and then removes the local record. The real UI is driven in Chrome for screenshots and a network log.
- 03: The React client loads the chat list and transcripts from the GET routes, so chats reopen after a refresh. Also includes `DELETE` and a TCP-proxy database-outage test.
