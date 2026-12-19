## Real provider failure (GEMINI_MODEL=nonexistent-model)

Run at: 2026-12-19T14:04:08.161Z against `http://localhost:4301`

| Case | Expected | Observed | Result |
| --- | --- | --- | --- |
| 1. Chat with an invalid model name | 502 generic message; provider details are only in the server log. | HTTP 502 | PASS |
| 2. Health shows nothing stored | conversations 0, messages 0: the failed turn was not stored. | HTTP 200, content check (messages === 0): yes | PASS |

2/2 cases matched the expected HTTP status and history count. Content checks are informational (model wording varies).

### 1. Chat with an invalid model name

**Expected:** 502 generic message; provider details are only in the server log.

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat-x",
  "prompt": "Explain a for loop."
}
```

**Response:** HTTP 502 (expected 502), 444 ms
```json
{
  "error": "The AI tutor could not answer right now. Please try again."
}
```

### 2. Health shows nothing stored

**Expected:** conversations 0, messages 0: the failed turn was not stored.

**Request:** `GET /health`

**Response:** HTTP 200 (expected 200), 7 ms - content check (messages === 0): **yes**
```json
{
  "status": "ok",
  "memoryMode": "map",
  "conversations": 0,
  "messages": 0
}
```
