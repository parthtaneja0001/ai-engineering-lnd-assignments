## Stage 3 - Map keyed by conversationId (final; FAULT_INJECTION=true)

Run at: 2026-12-19T14:03:19.976Z against `http://localhost:4301`

| Case | Expected | Observed | Result |
| --- | --- | --- | --- |
| 1. Chat A: preference JavaScript | 200, A has no previous history. | HTTP 200, history 0 | PASS |
| 2. Chat A: which language? | Recalls JavaScript (model saw A's 2 earlier messages). | HTTP 200, history 2, content check (mentions JavaScript): yes | PASS |
| 3. Chat B: preference Python | 200, B starts empty (no A messages). | HTTP 200, history 0 | PASS |
| 4. Chat B: which language? | Recalls Python, not A's JavaScript. | HTTP 200, history 2, content check (mentions Python and not JavaScript): yes | PASS |
| 5. Chat A: closure example | 200, example in JavaScript. | HTTP 200, history 4 | PASS |
| 6. Chat A: simplify the previous example | Uses the previous assistant message (the counter example) - history 6 includes it. | HTTP 200, history 6, content check (mentions a counter/function): yes | PASS |
| 7. Clear chat A | 204 No Content. | HTTP 204 | PASS |
| 8. Chat A after clear | Empty previous history (history 0); the tutor no longer knows the preference. | HTTP 200, history 0, content check (does not claim JavaScript): yes | PASS |
| 9. Chat B after clearing A | B history unaffected (history 4); still Python. | HTTP 200, history 4, content check (mentions Python): yes | PASS |
| 10. Model failure on chat B (fault injection) | 502 generic error; the failed turn is not stored. | HTTP 502 | PASS |
| 11. Empty model reply on chat B (fault injection) | 502; blank replies are rejected and not stored. | HTTP 502 | PASS |
| 12. Chat B after failures | History still 6 (3 successful turns): failed turns left history unchanged. | HTTP 200, history 6 | PASS |
| 13. Missing conversationId | 400 validation error, no model call. | HTTP 400 | PASS |
| 14. Empty prompt | 400 validation error, no model call. | HTTP 400 | PASS |
| 15. Invalid conversationId characters | 400 (only letters, digits, - and _). | HTTP 400 | PASS |
| 16. Prompt too long (4001 chars) | 400 (max 4000 characters). | HTTP 400 | PASS |
| 17. Malformed JSON | 400 invalid JSON. | HTTP 400 | PASS |
| 18. DELETE invalid ID | 400 invalid conversation ID. | HTTP 400 | PASS |

18/18 cases matched the expected HTTP status and history count. Content checks are informational (model wording varies).

### 1. Chat A: preference JavaScript

**Expected:** 200, A has no previous history.

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat-a",
  "prompt": "I am a beginner learning closures. My preferred language is JavaScript."
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 0`, `X-Memory-Mode: map`, 1480 ms
```json
{
  "conversationId": "chat-a",
  "response": "Welcome! It's great to have you here, and JavaScript is a fantastic language for learning about closures. \n\nThink of a **closure** as a function that \"remembers\" the variables around it, even after the outer function has finished running. \n\nNormally, when a function finishes, its local variables disappear. But a closure keeps those variables alive in a little private bubble.\n\nHere is a classic example:\n\n```javascript\nfunction createCounter() {\n  let count = 0; // This is our private variable\n\n  return function() {\n    count++; // The inner function remembers 'count'\n    console.log(count);\n  };\n}\n\nconst myCounter = createCounter();\n\nmyCounter(); // Logs: 1\nmyCounter(); // Logs: 2\n```\n\nIn this code, `createCounter` finishes running almost instantly, but the inner function still has access to `count`. Every time we call `myCounter()`, it remembers the previous value and adds 1 to it. \n\nHow does that feel? Would you like to try a practice exercise, or do you have any questions about how this works?"
}
```

### 2. Chat A: which language?

**Expected:** Recalls JavaScript (model saw A's 2 earlier messages).

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat-a",
  "prompt": "Which programming language did I say I prefer? Answer in one short sentence."
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 2`, `X-Memory-Mode: map`, 597 ms - content check (mentions JavaScript): **yes**
```json
{
  "conversationId": "chat-a",
  "response": "You said you prefer JavaScript."
}
```

### 3. Chat B: preference Python

**Expected:** 200, B starts empty (no A messages).

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat-b",
  "prompt": "My preferred language is Python."
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 0`, `X-Memory-Mode: map`, 959 ms
```json
{
  "conversationId": "chat-b",
  "response": "Got it! Python is a fantastic language to work with—it's clean, easy to read, and very beginner-friendly. \n\nWhenever you're ready, what would you like to learn or work on today? We can cover anything from the basics (like variables and loops) to more advanced topics (like functions and lists). Just let me know!"
}
```

### 4. Chat B: which language?

**Expected:** Recalls Python, not A's JavaScript.

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat-b",
  "prompt": "Which programming language did I say I prefer? Answer in one short sentence."
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 2`, `X-Memory-Mode: map`, 703 ms - content check (mentions Python and not JavaScript): **yes**
```json
{
  "conversationId": "chat-b",
  "response": "You said your preferred programming language is Python."
}
```

### 5. Chat A: closure example

**Expected:** 200, example in JavaScript.

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat-a",
  "prompt": "Show me a small closure example (a counter)."
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 4`, `X-Memory-Mode: map`, 1282 ms
```json
{
  "conversationId": "chat-a",
  "response": "Here is a small closure example using a counter in JavaScript:\n\n```javascript\nfunction makeCounter() {\n  let count = 0;\n  return function() {\n    count++;\n    return count;\n  };\n}\n\nconst counter = makeCounter();\nconsole.log(counter()); // 1\nconsole.log(counter()); // 2\n```\n\nThe inner function forms a closure to remember and update the `count` variable, even after `makeCounter` has finished running."
}
```

### 6. Chat A: simplify the previous example

**Expected:** Uses the previous assistant message (the counter example) - history 6 includes it.

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat-a",
  "prompt": "Simplify the previous example even more and explain it in two sentences."
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 6`, `X-Memory-Mode: map`, 835 ms - content check (mentions a counter/function): **yes**
```json
{
  "conversationId": "chat-a",
  "response": "```javascript\nconst add = (x) => (y) => x + y;\nconst addFive = add(5);\nconsole.log(addFive(3)); // 8\n```\n\nThe outer function `add` saves the number `5` in its memory, and the inner function adds `3` to it. Even though `add` is finished running, the inner function still remembers that `5` was passed in."
}
```

### 7. Clear chat A

**Expected:** 204 No Content.

**Request:** `DELETE /api/tutor/conversations/chat-a`

**Response:** HTTP 204 (expected 204), 11 ms
(no body)

### 8. Chat A after clear

**Expected:** Empty previous history (history 0); the tutor no longer knows the preference.

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat-a",
  "prompt": "Which programming language did I say I prefer? Answer in one short sentence."
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 0`, `X-Memory-Mode: map`, 679 ms - content check (does not claim JavaScript): **yes**
```json
{
  "conversationId": "chat-a",
  "response": "I do not have that information in this conversation yet, as you haven't mentioned a preferred language."
}
```

### 9. Chat B after clearing A

**Expected:** B history unaffected (history 4); still Python.

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat-b",
  "prompt": "Remind me: which language did I choose?"
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 4`, `X-Memory-Mode: map`, 766 ms - content check (mentions Python): **yes**
```json
{
  "conversationId": "chat-b",
  "response": "You chose Python as your preferred language!"
}
```

### 10. Model failure on chat B (fault injection)

**Expected:** 502 generic error; the failed turn is not stored.

**Request:** `POST /api/tutor/chat` with headers `{"x-fault-inject":"provider-error"}`
```json
{
  "conversationId": "chat-b",
  "prompt": "This turn will fail."
}
```

**Response:** HTTP 502 (expected 502), 11 ms
```json
{
  "error": "The AI tutor could not answer right now. Please try again."
}
```

### 11. Empty model reply on chat B (fault injection)

**Expected:** 502; blank replies are rejected and not stored.

**Request:** `POST /api/tutor/chat` with headers `{"x-fault-inject":"empty-reply"}`
```json
{
  "conversationId": "chat-b",
  "prompt": "This turn returns blank text."
}
```

**Response:** HTTP 502 (expected 502), 6 ms
```json
{
  "error": "The AI tutor could not answer right now. Please try again."
}
```

### 12. Chat B after failures

**Expected:** History still 6 (3 successful turns): failed turns left history unchanged.

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat-b",
  "prompt": "Give me a one-line Python hello world."
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 6`, `X-Memory-Mode: map`, 507 ms
```json
{
  "conversationId": "chat-b",
  "response": "Here is a one-line Python \"Hello, World!\":\n\n```python\nprint(\"Hello, World!\")\n```"
}
```

### 13. Missing conversationId

**Expected:** 400 validation error, no model call.

**Request:** `POST /api/tutor/chat`
```json
{
  "prompt": "Hello"
}
```

**Response:** HTTP 400 (expected 400), 2 ms
```json
{
  "error": "Invalid request.",
  "details": [
    "conversationId is required: 1-100 letters, digits, hyphens or underscores."
  ]
}
```

### 14. Empty prompt

**Expected:** 400 validation error, no model call.

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat-a",
  "prompt": "   "
}
```

**Response:** HTTP 400 (expected 400), 3 ms
```json
{
  "error": "Invalid request.",
  "details": [
    "prompt is required and must be a non-empty string."
  ]
}
```

### 15. Invalid conversationId characters

**Expected:** 400 (only letters, digits, - and _).

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat a/../b",
  "prompt": "Hello"
}
```

**Response:** HTTP 400 (expected 400), 3 ms
```json
{
  "error": "Invalid request.",
  "details": [
    "conversationId is required: 1-100 letters, digits, hyphens or underscores."
  ]
}
```

### 16. Prompt too long (4001 chars)

**Expected:** 400 (max 4000 characters).

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat-a",
  "prompt": "x…(4001 chars)"
}
```

**Response:** HTTP 400 (expected 400), 3 ms
```json
{
  "error": "Invalid request.",
  "details": [
    "prompt must be at most 4000 characters."
  ]
}
```

### 17. Malformed JSON

**Expected:** 400 invalid JSON.

**Request:** `POST /api/tutor/chat`
```json
{"conversationId": "chat-a",
```

**Response:** HTTP 400 (expected 400), 6 ms
```json
{
  "error": "Request body must be valid JSON."
}
```

### 18. DELETE invalid ID

**Expected:** 400 invalid conversation ID.

**Request:** `DELETE /api/tutor/conversations/bad%20id!`

**Response:** HTTP 400 (expected 400), 2 ms
```json
{
  "error": "Invalid conversation ID: use 1-100 letters, digits, hyphens or underscores."
}
```
