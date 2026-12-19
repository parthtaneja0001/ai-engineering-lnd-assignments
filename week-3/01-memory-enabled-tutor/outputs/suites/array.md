## Stage 2 - one global array (MEMORY_MODE=array) - shared-history leak

Run at: 2026-12-19T14:02:56.867Z against `http://localhost:4301`

| Case | Expected | Observed | Result |
| --- | --- | --- | --- |
| 1. A: preference JavaScript | 200, array now holds A's turn. | HTTP 200, history 0 | PASS |
| 2. B (new ID): preference Python | History 2: chat B's FIRST request already carries chat A's messages (leak). | HTTP 200, history 2 | PASS |
| 3. B: which language? | History 4: model sees both A's JavaScript and B's Python turns; IDs are ignored. | HTTP 200, history 4 | PASS |
| 4. A: which language? | History 6: A sees B's Python messages too; answer may be mixed up. | HTTP 200, history 6 | PASS |
| 5. DELETE chat-b | 204, but the array cannot clear one chat: EVERYTHING is wiped. | HTTP 204 | PASS |
| 6. A after clearing B | History 0: clearing B also destroyed A's history. | HTTP 200, history 0 | PASS |

6/6 cases matched the expected HTTP status and history count. Content checks are informational (model wording varies).

### 1. A: preference JavaScript

**Expected:** 200, array now holds A's turn.

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat-a",
  "prompt": "My preferred language is JavaScript."
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 0`, `X-Memory-Mode: array`, 981 ms
```json
{
  "conversationId": "chat-a",
  "response": "Got it! JavaScript is a fantastic language to learn—it's what makes websites interactive, and it's used everywhere from the browser to the server. \n\nWhenever you're ready, let me know what you'd like to learn or practice today. We can start with the basics like variables, jump into functions, or tackle any specific coding puzzle you have in mind!"
}
```

### 2. B (new ID): preference Python

**Expected:** History 2: chat B's FIRST request already carries chat A's messages (leak).

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat-b",
  "prompt": "My preferred language is Python."
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 2`, `X-Memory-Mode: array`, 887 ms
```json
{
  "conversationId": "chat-b",
  "response": "No problem at all! We've switched over to Python. \n\nPython is a wonderful language for beginners because it reads a lot like plain English, making it super clean and easy to understand. \n\nWhat would you like to explore in Python today? We can look at variables, loops, functions, or anything else you're curious about!"
}
```

### 3. B: which language?

**Expected:** History 4: model sees both A's JavaScript and B's Python turns; IDs are ignored.

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat-b",
  "prompt": "Which programming language did I say I prefer? Answer in one short sentence."
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 4`, `X-Memory-Mode: array`, 623 ms
```json
{
  "conversationId": "chat-b",
  "response": "You said you prefer Python."
}
```

### 4. A: which language?

**Expected:** History 6: A sees B's Python messages too; answer may be mixed up.

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat-a",
  "prompt": "Which programming language did I say I prefer? Answer in one short sentence."
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 6`, `X-Memory-Mode: array`, 734 ms
```json
{
  "conversationId": "chat-a",
  "response": "Earlier you said you preferred JavaScript, and then you updated your preference to Python."
}
```

### 5. DELETE chat-b

**Expected:** 204, but the array cannot clear one chat: EVERYTHING is wiped.

**Request:** `DELETE /api/tutor/conversations/chat-b`

**Response:** HTTP 204 (expected 204), 9 ms
(no body)

### 6. A after clearing B

**Expected:** History 0: clearing B also destroyed A's history.

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat-a",
  "prompt": "Which programming language did I say I prefer? Answer in one short sentence."
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 0`, `X-Memory-Mode: array`, 484 ms
```json
{
  "conversationId": "chat-a",
  "response": "I do not have that information in this conversation yet, as you haven't mentioned a preferred language."
}
```
