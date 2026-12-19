## Restart backend (map mode) - RAM history is gone

Run at: 2026-12-19T14:04:00.822Z against `http://localhost:4301`

| Case | Expected | Observed | Result |
| --- | --- | --- | --- |
| 1. Chat B after restart | History 0: the Map was lost with the process; the tutor no longer knows Python. | HTTP 200, history 0 | PASS |
| 2. Chat A after restart | History 0 for A as well. | HTTP 200, history 0 | PASS |

2/2 cases matched the expected HTTP status and history count. Content checks are informational (model wording varies).

### 1. Chat B after restart

**Expected:** History 0: the Map was lost with the process; the tutor no longer knows Python.

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat-b",
  "prompt": "Which programming language did I say I prefer? Answer in one short sentence."
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 0`, `X-Memory-Mode: map`, 776 ms
```json
{
  "conversationId": "chat-b",
  "response": "I do not have that information in this conversation since you haven't mentioned a preferred language yet!"
}
```

### 2. Chat A after restart

**Expected:** History 0 for A as well.

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat-a",
  "prompt": "Which programming language did I say I prefer? Answer in one short sentence."
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 0`, `X-Memory-Mode: map`, 1020 ms
```json
{
  "conversationId": "chat-a",
  "response": "You have not mentioned a preferred programming language yet in our conversation!"
}
```
