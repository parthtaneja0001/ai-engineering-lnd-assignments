# Acceptance results - Week 3 / 01 Memory-enabled tutor

Real Gemini model, synthetic data. `X-History-Messages` = number of earlier messages the server put between the system prompt and the current prompt. See `server-log.txt` for the matching `[trace]` of every model input.

## Stage 1 - stateless (MEMORY_MODE=stateless)

Run at: 2026-12-19T14:02:45.007Z against `http://localhost:4301`

| Case | Expected | Observed | Result |
| --- | --- | --- | --- |
| 1. A: state a preference | 200. Model sees only [system, current]. | HTTP 200, history 0 | PASS |
| 2. A: follow-up asks for the preference | 200 but the tutor cannot know the language: model input is still [system, current] (history 0). | HTTP 200, history 0, content check (does not claim JavaScript): yes | PASS |

2/2 cases matched the expected HTTP status and history count. Content checks are informational (model wording varies).

### 1. A: state a preference

**Expected:** 200. Model sees only [system, current].

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat-a",
  "prompt": "I am a beginner. My preferred language is JavaScript."
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 0`, `X-Memory-Mode: stateless`, 1098 ms
```json
{
  "conversationId": "chat-a",
  "response": "Welcome! It's great to meet you. JavaScript is a fantastic language to start with because you can run it right in your web browser, and it's used to build everything from simple interactive buttons to full websites and apps.\n\nSince you're just getting started, do you have a specific topic you'd like to dive into first—like variables, loops, or functions? Or would you prefer a quick, fun example to see how JavaScript works? Let me know!"
}
```

### 2. A: follow-up asks for the preference

**Expected:** 200 but the tutor cannot know the language: model input is still [system, current] (history 0).

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "chat-a",
  "prompt": "Which programming language did I say I prefer? Answer in one short sentence."
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 0`, `X-Memory-Mode: stateless`, 824 ms - content check (does not claim JavaScript): **yes**
```json
{
  "conversationId": "chat-a",
  "response": "I do not have that information in this conversation yet, as you haven't mentioned a preferred language."
}
```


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

