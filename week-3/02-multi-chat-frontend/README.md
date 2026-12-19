# Week 3 / Assignment 02 — Multi-Conversation AI Chat UI

A React 19 + Vite chat UI for the coding tutor with **New chat**, a chat list and switching between chats while the page is open. Each chat has its own `crypto.randomUUID()` conversation ID; the backend is the Map-backed tutor API from Assignment 01 (copied into `server/`, map mode only, port 4302). No MongoDB, no browser persistence, no auth.

## Setup and run
```bash
# terminal 1 - API (Map in RAM)
cd week-3/02-multi-chat-frontend/server
npm install
cp .env.example .env              # set GEMINI_API_KEY
npm test                          # 15 offline tests (stub model)
npm start                         # http://localhost:4302

# terminal 2 - UI
cd week-3/02-multi-chat-frontend/client
npm install
npm test                          # 5 offline tests of the chat-state helpers
npm run dev                       # http://localhost:5312 (proxies /api -> 4302)
npm run build                     # production build check
```
Server env vars are the same as Assignment 01 minus `MEMORY_MODE` (`GEMINI_API_KEY`, `GEMINI_MODEL` = `gemini-3.5-flash-lite`, `PORT` = 4302, `TRACE_PREVIEW`, `FAULT_INJECTION`). The client needs none (`VITE_API_URL` optional; `API_TARGET` changes the dev proxy target).

## Layout
```
server/   copy of 01's server, Map only: services/memory.service.js (Map), services/tutor.service.js, ...
          scripts/ui-flow-check.js   replays the UI's request sequence through the Vite proxy
client/
  src/App.jsx         state, New chat, switching, send, delete
  src/chatState.js    pure immutable helpers (makeChat, chatTitle, addPendingUserMessage, completeTurn, failTurn, ...)
  src/api.js          fetch helpers for POST /api/tutor/chat and DELETE /api/tutor/conversations/:id
  test/chatState.test.js
  scripts/capture-screenshots.js   drives the real UI in local Chrome (playwright-core), screenshots + network log
screenshots/  01..11 PNGs        outputs/  ui-network-log.md  ui-flow-results.md  server-log.txt  *-terminal.txt
```

## API contract (unchanged from Assignment 01)
`POST /api/tutor/chat` — request `{ "conversationId": "<UUID>", "prompt": "..." }` → 200 `{ "conversationId": "<same UUID>", "response": "..." }`. Debug header `X-History-Messages` (how many earlier messages the server sent to the model) is shown in the UI under each reply.

`DELETE /api/tutor/conversations/:id` → 204 (clears that ID's server history).

| Status | UI behaviour |
| --- | --- |
| 200 | Reply appended to the chat that sent the request |
| 400 | Error banner (the UI already blocks empty input, so this needs a hand-crafted request) |
| 409 | Error banner (same chat already waiting — cannot normally happen because the UI blocks sending) |
| 502 | Error banner "The AI tutor could not answer right now"; the pending user bubble is removed, the question is put back in the input; **no assistant bubble is created** |
| network error | "Cannot reach the tutor server. Is it running?" |

## React state design (`client/src/App.jsx`)
| State | Purpose |
| --- | --- |
| `chats` | keyed collection `{ [id]: { id, createdAt, messages, error } }` — the first chat is made in a **lazy `useState` initializer**, later chats only in the **New chat handler** (one UUID per chat, never per request) |
| `activeId` | selected chat; the visible transcript is derived: `chats[activeId].messages` |
| `prompt` | textarea value |
| `pendingId` / `deleting` | which chat is waiting; while set, Send, New chat, Delete and switching to other chats are **disabled** |

Title = first user message truncated to 40 characters (derived, no LLM). Sidebar shows title, message count and the first 8 characters of the UUID; the header shows the full `conversationId`.

`send()` captures `const originId = activeId` **before** `await`, sends `originId`, and uses functional, immutable updates keyed by `originId` (`completeTurn(prev, originId, ...)`), so even if switching were allowed the reply could only land in the chat that asked. The returned `conversationId` is also compared with `originId`.

## Acceptance tests
Evidence was produced against the running stack with the real Gemini model:
- `outputs/ui-network-log.md` + `screenshots/` — the real UI driven in local Google Chrome via `playwright-core` (`npm run screenshots`, server started with `FAULT_INJECTION=true`; the 502 step adds the `x-fault-inject` header to one browser request via `page.route`, so the server really answers 502). **10/10 checks passed.**
- `outputs/ui-flow-results.md` — `npm run ui-flow` in `server/` replays the UI's request sequence through the Vite proxy. **9/9 checks passed.**

| Scenario | Expected | Evidence |
| --- | --- | --- |
| New chat A, send two messages | Same UUID in both requests | network log #1–#2 (same `conversationId`, history 0 then 2); `03-chat-a-two-messages.png` |
| New chat B | New ID and blank transcript | `04-new-chat-b-blank.png`; check "New chat B has a new ID and a blank transcript" |
| Ask in B about A | No A history supplied | network log #3: B's UUID, `X-History-Messages: 0`; tutor: "I do not have access to your other chats…" (`06-chat-b-reply-without-a-history.png`) |
| Switch back to A | A transcript restored; follow-ups use A ID | `07-switch-back-to-a.png` (4 messages), network log #4: A's UUID, history 4; `08-chat-a-follow-up.png` |
| Switch during loading | Blocked | `05-pending-switch-blocked.png`: New chat, Delete, other chat and Send disabled; a forced click did not change the active ID |
| Backend returns 502 | Error visible, no fabricated reply | network log #5 (502); `09-backend-502-error.png`: error banner, no new Tutor bubble, question back in the input |
| Refresh page | Local list disappears | `11-after-refresh.png`: one new empty chat with a new UUID; footer says chats live only in this tab |
| Empty input (extra) | Not sent | `02-empty-input-error.png`; no request in the network log |
| Delete chat (bonus) | DELETE with selected ID, local record removed | network log #6 (`DELETE …/<B's UUID>` → 204); `10-after-delete-chat-b.png` |

Offline: `server` `npm test` 15 passing (API rules incl. UUID IDs, isolation, 502 leaves history unchanged); `client` `npm test` 5 passing (UUID per chat, title, reply goes to originating chat immutably, failed turn adds no assistant message, late updates for removed chats ignored). `npm run build` succeeds.

## UI state vs server RAM vs what the LLM receives
| Layer | Where | Lifetime | Sent to the LLM? |
| --- | --- | --- | --- |
| UI state (`chats`, `activeId`) | browser tab memory | until refresh/close | **No.** It is a display copy. The client only sends `{ conversationId, prompt }` |
| Server memory (Map) | Node process RAM, keyed by UUID | until server restart or DELETE | Only what the server copies out of it |
| Model input | built per request in `tutor.service.js` | one request | **Yes:** `[system, ...that ID's stored turns, current prompt]` |

So the transcript you see and the history the model sees are two separate copies that normally match. After a page refresh the UI forgets the UUIDs, but the server Map still holds those histories (orphaned, unreachable from the UI) until restart. After a server restart the UI may still show a transcript, but the model will no longer see it.

**Bonus — Delete chat:** the button calls `DELETE /api/tutor/conversations/<selected UUID>` first (clears **server** history the model would see) and, only on 204, removes the **local** record (what you see). A purely local removal would hide the chat but leave its history in server RAM; a purely server clear would leave a stale transcript on screen that the model no longer knows.

## What the model does vs what JavaScript enforces
The model only writes replies. JavaScript generates IDs, keeps chats separate, routes replies by the captured ID, blocks concurrent sends/switching, validates empty input (client) and IDs/prompts (server, 400), stores history only after a successful reply and turns provider failures into 502 without inventing a reply.

## Limitations
- No persistence: refresh loses the chat list; server restart loses all histories (RAM).
- UUIDs only partition history; they are not authentication or authorization — anyone with an ID can continue or clear that chat.
- Concurrency: the UI blocks a second send; the server additionally returns 409 for a second in-flight turn on the same ID, but only within one process. Two tabs are independent UIs over the same server.
- Context grows with every turn of a chat (whole history is re-sent); no windowing/summarization this week.
- Screenshot automation needs local Google Chrome (`playwright-core` uses `channel: "chrome"`, no browser download).
