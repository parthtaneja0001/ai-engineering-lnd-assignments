# Acceptance results - Week 3 / 03 Persistent conversation memory

Real Gemini model, local MongoDB database `w3_tutor_memory`, synthetic data. `X-History-Messages` = number of stored messages the server loaded from MongoDB and placed between the system prompt and the current prompt. The matching `[trace]` lines are in `server-log.txt`.

## Main acceptance run (FAULT_INJECTION=true)

Run at 2026-12-19T14:14:30.270Z against `http://localhost:4303`. A = `e4e35a9c-94d3-4bcd-8814-8fd8b45b180d`, B = `1b572b62-b032-42f6-98f9-abfe245d34f6`, C = `d27de62f-52d6-4aef-aeed-968391534ee0`.

| Case | Expected | Observed | Result |
| --- | --- | --- | --- |
| 1. Fresh ID A, first successful turn | 200; MongoDB now has 1 conversation and 2 messages for A. | HTTP 200; history 0; DB A: 1 conv/2 msg | PASS |
| 2. Second turn with the same ID A | Recalls JavaScript from DB history; same conversation document (title/createdAt unchanged), 4 messages. | HTTP 200; history 2; DB A: 1 conv/4 msg; mentions JavaScript: yes | PASS |
| 3. Different ID B, first turn | B's model input has no A messages (history 0). | HTTP 200; history 0; DB A: 1 conv/4 msg, B: 1 conv/2 msg | PASS |
| 4. B asks which language | Python, not JavaScript: only B's messages in context. | HTTP 200; history 2; DB B: 1 conv/4 msg; mentions Python, not JavaScript: yes | PASS |
| 5. List conversations | Array of { id, title, updatedAt }; B (latest activity) before A; titles = first prompts. | HTTP 200; B listed before A with correct titles: yes | PASS |
| 6. Read existing conversation A | 4 messages, chronological user/assistant/user/assistant, role+content only. | HTTP 200; roles u/a/u/a: yes | PASS |
| 7. Read unknown conversation | 404 Conversation not found. | HTTP 404 | PASS |
| 8. Read with invalid ID | 400 invalid ID. | HTTP 400 | PASS |
| 9. Provider failure on A (fault injection) | 502; still 1 conversation / 4 messages for A (no new turn written, updatedAt unchanged). | HTTP 502; DB A: 1 conv/4 msg | PASS |
| 10. Empty model reply on A (fault injection) | 502; nothing written. | HTTP 502; DB A: 1 conv/4 msg | PASS |
| 11. Missing conversationId | 400, no DB access or model call. | HTTP 400 | PASS |
| 12. Empty prompt | 400; nothing created for C. | HTTP 400; DB C: 0 conv/0 msg | PASS |
| 13. Bonus: create C then delete it | 200; C stored. | HTTP 200; history 0; DB C: 1 conv/2 msg | PASS |
| 14. DELETE C | 204; C's documents removed, A and B untouched. | HTTP 204; DB C: 0 conv/0 msg, A: 1 conv/4 msg, B: 1 conv/4 msg | PASS |

14/14 cases passed (HTTP status, `X-History-Messages`, MongoDB counts). Model-wording checks are shown but informational.

### 1. Fresh ID A, first successful turn

**Expected:** 200; MongoDB now has 1 conversation and 2 messages for A.

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "e4e35a9c-94d3-4bcd-8814-8fd8b45b180d",
  "prompt": "I am learning closures. My preferred language is JavaScript."
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 0`, 1614 ms
```json
{
  "conversationId": "e4e35a9c-94d3-4bcd-8814-8fd8b45b180d",
  "response": "Welcome! Closures are one of those \"aha!\" moments in JavaScript that unlock a lot of power. \n\nIn plain language, a **closure** is a function that \"remembers\" the variables outside of it, even after the outer function has finished running. Think of it like a backpack the function carries around with it, filled with any variables it had access to when it was created.\n\nHere is a quick, runnable example in JavaScript:\n\n```javascript\nfunction createCounter() {\n  let count = 0; // This is in the outer function\n\n  return function() {\n    count++; // The inner function remembers 'count'\n    console.log(count);\n  };\n}\n\nconst myCounter = createCounter();\nmyCounter(); // Output: 1\nmyCounter(); // Output: 2\n```\n\nEven though `createCounter` finished running, the inner function keeps access to `count`. That's a closure in action! \n\nWhat questions do you have about this, or would you like to see another example?"
}
```

**MongoDB (read directly):**

| Chat | Conversation docs | Message docs | Expected | title / createdAt / updatedAt |
| --- | --- | --- | --- | --- |
| A | 1 | 2 | 1/2 | I am learning closures. My preferred language is JavaScript. / 2026-12-19T14:14:11.554Z / 2026-12-19T14:14:11.554Z |

### 2. Second turn with the same ID A

**Expected:** Recalls JavaScript from DB history; same conversation document (title/createdAt unchanged), 4 messages.

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "e4e35a9c-94d3-4bcd-8814-8fd8b45b180d",
  "prompt": "Which programming language did I say I prefer? Answer in one short sentence."
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 2`, 665 ms
```json
{
  "conversationId": "e4e35a9c-94d3-4bcd-8814-8fd8b45b180d",
  "response": "You said you prefer JavaScript."
}
```

**MongoDB (read directly):**

| Chat | Conversation docs | Message docs | Expected | title / createdAt / updatedAt |
| --- | --- | --- | --- | --- |
| A | 1 | 4 | 1/4 | I am learning closures. My preferred language is JavaScript. / 2026-12-19T14:14:11.554Z / 2026-12-19T14:14:17.274Z |

### 3. Different ID B, first turn

**Expected:** B's model input has no A messages (history 0).

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "1b572b62-b032-42f6-98f9-abfe245d34f6",
  "prompt": "My preferred language is Python."
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 0`, 1009 ms
```json
{
  "conversationId": "1b572b62-b032-42f6-98f9-abfe245d34f6",
  "response": "Got it! Python is a fantastic language to work with—it's clean, readable, and great for both beginners and experienced programmers. \n\nWhenever you're ready, let me know what you'd like to learn or work on today. We can cover anything from the basics (like variables and loops) to more advanced topics!"
}
```

**MongoDB (read directly):**

| Chat | Conversation docs | Message docs | Expected | title / createdAt / updatedAt |
| --- | --- | --- | --- | --- |
| A | 1 | 4 | 1/4 | I am learning closures. My preferred language is JavaScript. / 2026-12-19T14:14:11.554Z / 2026-12-19T14:14:17.274Z |
| B | 1 | 2 | 1/2 | My preferred language is Python. / 2026-12-19T14:14:23.329Z / 2026-12-19T14:14:23.329Z |

### 4. B asks which language

**Expected:** Python, not JavaScript: only B's messages in context.

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "1b572b62-b032-42f6-98f9-abfe245d34f6",
  "prompt": "Which programming language did I say I prefer? Answer in one short sentence."
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 2`, 727 ms
```json
{
  "conversationId": "1b572b62-b032-42f6-98f9-abfe245d34f6",
  "response": "You said you prefer Python."
}
```

**MongoDB (read directly):**

| Chat | Conversation docs | Message docs | Expected | title / createdAt / updatedAt |
| --- | --- | --- | --- | --- |
| B | 1 | 4 | 1/4 | My preferred language is Python. / 2026-12-19T14:14:23.329Z / 2026-12-19T14:14:29.069Z |

### 5. List conversations

**Expected:** Array of { id, title, updatedAt }; B (latest activity) before A; titles = first prompts.

**Request:** `GET /api/conversations`

**Response:** HTTP 200 (expected 200), 13 ms
```json
[
  {
    "id": "1b572b62-b032-42f6-98f9-abfe245d34f6",
    "title": "My preferred language is Python.",
    "updatedAt": "2026-12-19T14:14:29.069Z"
  },
  {
    "id": "e4e35a9c-94d3-4bcd-8814-8fd8b45b180d",
    "title": "I am learning closures. My preferred language is JavaScript.",
    "updatedAt": "2026-12-19T14:14:17.274Z"
  }
]
```

### 6. Read existing conversation A

**Expected:** 4 messages, chronological user/assistant/user/assistant, role+content only.

**Request:** `GET /api/conversations/e4e35a9c-94d3-4bcd-8814-8fd8b45b180d/messages`

**Response:** HTTP 200 (expected 200), 14 ms
```json
{
  "conversationId": "e4e35a9c-94d3-4bcd-8814-8fd8b45b180d",
  "messages": [
    {
      "role": "user",
      "content": "I am learning closures. My preferred language is JavaScript."
    },
    {
      "role": "assistant",
      "content": "Welcome! Closures are one of those \"aha!\" moments in JavaScript that unlock a lot of power. \n\nIn plain language, a **closure** is a function that \"remembers\" the variables outside of it, even after the outer function has finished running. Think of it like a backpack the function carries around with it, filled with any variables it had access to when it was created.\n\nHere is a quick, runnable example in JavaScript:\n\n```javascript\nfunction createCounter() {\n  let count = 0; // This is in the outer function\n\n  return function() {\n    count++; // The inner function remembers 'count'\n    console.log(count);\n  };\n}\n\nconst myCounter = createCounter();\nmyCounter(); // Output: 1\nmyCounter(); // Output: 2\n```\n\nEven though `createCounter` finished running, the inner function keeps access to `count`. That's a closure in action! \n\nWhat questions do you have about this, or would you like to see another example?"
    },
    {
      "role": "user",
      "content": "Which programming language did I say I prefer? Answer in one short sentence."
    },
    {
      "role": "assistant",
      "content": "You said you prefer JavaScript."
    }
  ]
}
```

### 7. Read unknown conversation

**Expected:** 404 Conversation not found.

**Request:** `GET /api/conversations/e4e35a9c-94d3-4bcd-8814-8fd8b45b180d-unknown/messages`

**Response:** HTTP 404 (expected 404), 7 ms
```json
{
  "error": "Conversation not found."
}
```

### 8. Read with invalid ID

**Expected:** 400 invalid ID.

**Request:** `GET /api/conversations/bad%20id!/messages`

**Response:** HTTP 400 (expected 400), 2 ms
```json
{
  "error": "Invalid conversation ID: use 1-100 letters, digits, hyphens or underscores."
}
```

### 9. Provider failure on A (fault injection)

**Expected:** 502; still 1 conversation / 4 messages for A (no new turn written, updatedAt unchanged).

**Request:** `POST /api/tutor/chat` with `{"x-fault-inject":"provider-error"}`
```json
{
  "conversationId": "e4e35a9c-94d3-4bcd-8814-8fd8b45b180d",
  "prompt": "This turn fails at the provider."
}
```

**Response:** HTTP 502 (expected 502), 6 ms
```json
{
  "error": "The AI tutor could not answer right now. Please try again."
}
```

**MongoDB (read directly):**

| Chat | Conversation docs | Message docs | Expected | title / createdAt / updatedAt |
| --- | --- | --- | --- | --- |
| A | 1 | 4 | 1/4 | I am learning closures. My preferred language is JavaScript. / 2026-12-19T14:14:11.554Z / 2026-12-19T14:14:17.274Z |

### 10. Empty model reply on A (fault injection)

**Expected:** 502; nothing written.

**Request:** `POST /api/tutor/chat` with `{"x-fault-inject":"empty-reply"}`
```json
{
  "conversationId": "e4e35a9c-94d3-4bcd-8814-8fd8b45b180d",
  "prompt": "This turn returns blank text."
}
```

**Response:** HTTP 502 (expected 502), 4 ms
```json
{
  "error": "The AI tutor could not answer right now. Please try again."
}
```

**MongoDB (read directly):**

| Chat | Conversation docs | Message docs | Expected | title / createdAt / updatedAt |
| --- | --- | --- | --- | --- |
| A | 1 | 4 | 1/4 | I am learning closures. My preferred language is JavaScript. / 2026-12-19T14:14:11.554Z / 2026-12-19T14:14:17.274Z |

### 11. Missing conversationId

**Expected:** 400, no DB access or model call.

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

### 12. Empty prompt

**Expected:** 400; nothing created for C.

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "d27de62f-52d6-4aef-aeed-968391534ee0",
  "prompt": "   "
}
```

**Response:** HTTP 400 (expected 400), 2 ms
```json
{
  "error": "Invalid request.",
  "details": [
    "prompt is required and must be a non-empty string."
  ]
}
```

**MongoDB (read directly):**

| Chat | Conversation docs | Message docs | Expected | title / createdAt / updatedAt |
| --- | --- | --- | --- | --- |
| C | 0 | 0 | 0/0 | - |

### 13. Bonus: create C then delete it

**Expected:** 200; C stored.

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "d27de62f-52d6-4aef-aeed-968391534ee0",
  "prompt": "Temporary chat: what is a variable?"
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 0`, 1047 ms
```json
{
  "conversationId": "d27de62f-52d6-4aef-aeed-968391534ee0",
  "response": "Hello! I'd love to help you with that. \n\nThink of a **variable** like a labeled storage box in your computer's memory. You put a piece of data inside the box, give it a name (the label), and whenever you need that data later, you just look for the box by its name. \n\nIn programming, we use variables to save things like a user's score, their name, or whether they are logged in. \n\nHere is a quick example in Python:\n\n```python\n# We create a variable named 'score' and store the number 10 inside it\nscore = 10\n\n# Now we can print the value using the variable's name\nprint(score)  # This will output: 10\n```\n\nNotice that `score` is just our label, `10` is the data inside, and the `=` sign is how we put the data into the box. \n\nDo you have a favorite programming language you'd like to use as we learn together?"
}
```

**MongoDB (read directly):**

| Chat | Conversation docs | Message docs | Expected | title / createdAt / updatedAt |
| --- | --- | --- | --- | --- |
| C | 1 | 2 | 1/2 | Temporary chat: what is a variable? / 2026-12-19T14:14:30.202Z / 2026-12-19T14:14:30.202Z |

### 14. DELETE C

**Expected:** 204; C's documents removed, A and B untouched.

**Request:** `DELETE /api/tutor/conversations/d27de62f-52d6-4aef-aeed-968391534ee0`

**Response:** HTTP 204 (expected 204), 11 ms
(no body)

**MongoDB (read directly):**

| Chat | Conversation docs | Message docs | Expected | title / createdAt / updatedAt |
| --- | --- | --- | --- | --- |
| C | 0 | 0 | 0/0 | - |
| A | 1 | 4 | 1/4 | I am learning closures. My preferred language is JavaScript. / 2026-12-19T14:14:11.554Z / 2026-12-19T14:14:17.274Z |
| B | 1 | 4 | 1/4 | My preferred language is Python. / 2026-12-19T14:14:23.329Z / 2026-12-19T14:14:29.069Z |

#### Database snapshot after this suite (conversation A)

```json
{
  "_id": "e4e35a9c-94d3-4bcd-8814-8fd8b45b180d",
  "createdAt": "2026-12-19T14:14:11.554Z",
  "title": "I am learning closures. My preferred language is JavaScript.",
  "updatedAt": "2026-12-19T14:14:17.274Z"
}
```

| _id | role | createdAt | content (first 80 chars) |
| --- | --- | --- | --- |
| 6b2691338d20a5a97c13b569 | user | 2026-12-19T14:14:11.583Z | I am learning closures. My preferred language is JavaScript. |
| 6b2691338d20a5a97c13b56a | assistant | 2026-12-19T14:14:11.583Z | Welcome! Closures are one of those "aha!" moments in JavaScript that unlock a lo |
| 6b2691398d20a5a97c13b56e | user | 2026-12-19T14:14:17.283Z | Which programming language did I say I prefer? Answer in one short sentence. |
| 6b2691398d20a5a97c13b56f | assistant | 2026-12-19T14:14:17.283Z | You said you prefer JavaScript. |


## After restarting the backend (same database)

Run at 2026-12-19T14:14:32.425Z against `http://localhost:4303`. A = `e4e35a9c-94d3-4bcd-8814-8fd8b45b180d`, B = `1b572b62-b032-42f6-98f9-abfe245d34f6`, C = `d27de62f-52d6-4aef-aeed-968391534ee0`.

| Case | Expected | Observed | Result |
| --- | --- | --- | --- |
| 1. Reuse ID A after restart | Stored history (4 messages) is loaded from MongoDB into the model input; recalls JavaScript and closures. | HTTP 200; history 4; DB A: 1 conv/6 msg; mentions JavaScript and closures: yes | PASS |
| 2. List after restart | A is now the most recently updated conversation. | HTTP 200; A first: yes | PASS |
| 3. Messages of A after restart | 6 messages in order. | HTTP 200; 6 messages: yes | PASS |

3/3 cases passed (HTTP status, `X-History-Messages`, MongoDB counts). Model-wording checks are shown but informational.

### 1. Reuse ID A after restart

**Expected:** Stored history (4 messages) is loaded from MongoDB into the model input; recalls JavaScript and closures.

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "e4e35a9c-94d3-4bcd-8814-8fd8b45b180d",
  "prompt": "Remind me: which language do I prefer and which topic am I learning?"
}
```

**Response:** HTTP 200 (expected 200), `X-History-Messages: 4`, 783 ms
```json
{
  "conversationId": "e4e35a9c-94d3-4bcd-8814-8fd8b45b180d",
  "response": "You prefer JavaScript, and you are learning about closures."
}
```

**MongoDB (read directly):**

| Chat | Conversation docs | Message docs | Expected | title / createdAt / updatedAt |
| --- | --- | --- | --- | --- |
| A | 1 | 6 | 1/6 | I am learning closures. My preferred language is JavaScript. / 2026-12-19T14:14:11.554Z / 2026-12-19T14:14:32.358Z |

### 2. List after restart

**Expected:** A is now the most recently updated conversation.

**Request:** `GET /api/conversations`

**Response:** HTTP 200 (expected 200), 4 ms
```json
[
  {
    "id": "e4e35a9c-94d3-4bcd-8814-8fd8b45b180d",
    "title": "I am learning closures. My preferred language is JavaScript.",
    "updatedAt": "2026-12-19T14:14:32.358Z"
  },
  {
    "id": "1b572b62-b032-42f6-98f9-abfe245d34f6",
    "title": "My preferred language is Python.",
    "updatedAt": "2026-12-19T14:14:29.069Z"
  }
]
```

### 3. Messages of A after restart

**Expected:** 6 messages in order.

**Request:** `GET /api/conversations/e4e35a9c-94d3-4bcd-8814-8fd8b45b180d/messages`

**Response:** HTTP 200 (expected 200), 7 ms
```json
{
  "conversationId": "e4e35a9c-94d3-4bcd-8814-8fd8b45b180d",
  "messages": [
    {
      "role": "user",
      "content": "I am learning closures. My preferred language is JavaScript."
    },
    {
      "role": "assistant",
      "content": "Welcome! Closures are one of those \"aha!\" moments in JavaScript that unlock a lot of power. \n\nIn plain language, a **closure** is a function that \"remembers\" the variables outside of it, even after the outer function has finished running. Think of it like a backpack the function carries around with it, filled with any variables it had access to when it was created.\n\nHere is a quick, runnable example in JavaScript:\n\n```javascript\nfunction createCounter() {\n  let count = 0; // This is in the outer function\n\n  return function() {\n    count++; // The inner function remembers 'count'\n    console.log(count);\n  };\n}\n\nconst myCounter = createCounter();\nmyCounter(); // Output: 1\nmyCounter(); // Output: 2\n```\n\nEven though `createCounter` finished running, the inner function keeps access to `count`. That's a closure in action! \n\nWhat questions do you have about this, or would you like to see another example?"
    },
    {
      "role": "user",
      "content": "Which programming language did I say I prefer? Answer in one short sentence."
    },
    {
      "role": "assistant",
      "content": "You said you prefer JavaScript."
    },
    {
      "role": "user",
      "content": "Remind me: which language do I prefer and which topic am I learning?"
    },
    {
      "role": "assistant",
      "content": "You prefer JavaScript, and you are learning about closures."
    }
  ]
}
```

#### Database snapshot after this suite (conversation A)

```json
{
  "_id": "e4e35a9c-94d3-4bcd-8814-8fd8b45b180d",
  "createdAt": "2026-12-19T14:14:11.554Z",
  "title": "I am learning closures. My preferred language is JavaScript.",
  "updatedAt": "2026-12-19T14:14:32.358Z"
}
```

| _id | role | createdAt | content (first 80 chars) |
| --- | --- | --- | --- |
| 6b2691338d20a5a97c13b569 | user | 2026-12-19T14:14:11.583Z | I am learning closures. My preferred language is JavaScript. |
| 6b2691338d20a5a97c13b56a | assistant | 2026-12-19T14:14:11.583Z | Welcome! Closures are one of those "aha!" moments in JavaScript that unlock a lo |
| 6b2691398d20a5a97c13b56e | user | 2026-12-19T14:14:17.283Z | Which programming language did I say I prefer? Answer in one short sentence. |
| 6b2691398d20a5a97c13b56f | assistant | 2026-12-19T14:14:17.283Z | You said you prefer JavaScript. |
| 6b26914862fccf7dfbd05d80 | user | 2026-12-19T14:14:32.377Z | Remind me: which language do I prefer and which topic am I learning? |
| 6b26914862fccf7dfbd05d81 | assistant | 2026-12-19T14:14:32.378Z | You prefer JavaScript, and you are learning about closures. |


## Database unavailable (server connected through a TCP proxy that is then closed)

Run at 2026-12-19T14:14:39.931Z against `http://localhost:4303`. A = `e4e35a9c-94d3-4bcd-8814-8fd8b45b180d`, B = `1b572b62-b032-42f6-98f9-abfe245d34f6`, C = `d27de62f-52d6-4aef-aeed-968391534ee0`.

| Case | Expected | Observed | Result |
| --- | --- | --- | --- |
| 1. Health while DB reachable | database: connected. | HTTP 200; connected: yes | PASS |
| 2. List while DB reachable | 200 (proxy up). | HTTP 200 | PASS |
| 3. [proxy closed] List conversations | Controlled 500 with a generic message. | HTTP 500 | PASS |
| 4. [proxy closed] Chat on A | 500, no false success; history read fails before the model is called; A unchanged (checked directly in MongoDB). | HTTP 500; DB A: 1 conv/6 msg | PASS |
| 5. [proxy closed] Messages of A | 500. | HTTP 500 | PASS |

5/5 cases passed (HTTP status, `X-History-Messages`, MongoDB counts). Model-wording checks are shown but informational.

### 1. Health while DB reachable

**Expected:** database: connected.

**Request:** `GET /health`

**Response:** HTTP 200 (expected 200), 4 ms
```json
{
  "status": "ok",
  "database": "connected"
}
```

### 2. List while DB reachable

**Expected:** 200 (proxy up).

**Request:** `GET /api/conversations`

**Response:** HTTP 200 (expected 200), 10 ms
```json
[
  {
    "id": "e4e35a9c-94d3-4bcd-8814-8fd8b45b180d",
    "title": "I am learning closures. My preferred language is JavaScript.",
    "updatedAt": "2026-12-19T14:14:32.358Z"
  },
  {
    "id": "1b572b62-b032-42f6-98f9-abfe245d34f6",
    "title": "My preferred language is Python.",
    "updatedAt": "2026-12-19T14:14:29.069Z"
  }
]
```

### 3. [proxy closed] List conversations

**Expected:** Controlled 500 with a generic message.

**Request:** `GET /api/conversations`

**Response:** HTTP 500 (expected 500), 2006 ms
```json
{
  "error": "The conversation database is unavailable. Please try again later."
}
```

### 4. [proxy closed] Chat on A

**Expected:** 500, no false success; history read fails before the model is called; A unchanged (checked directly in MongoDB).

**Request:** `POST /api/tutor/chat`
```json
{
  "conversationId": "e4e35a9c-94d3-4bcd-8814-8fd8b45b180d",
  "prompt": "Which programming language did I say I prefer? Answer in one short sentence."
}
```

**Response:** HTTP 500 (expected 500), 2028 ms
```json
{
  "error": "The conversation database is unavailable. Please try again later."
}
```

**MongoDB (read directly):**

| Chat | Conversation docs | Message docs | Expected | title / createdAt / updatedAt |
| --- | --- | --- | --- | --- |
| A | 1 | 6 | 1/6 | I am learning closures. My preferred language is JavaScript. / 2026-12-19T14:14:11.554Z / 2026-12-19T14:14:32.358Z |

### 5. [proxy closed] Messages of A

**Expected:** 500.

**Request:** `GET /api/conversations/e4e35a9c-94d3-4bcd-8814-8fd8b45b180d/messages`

**Response:** HTTP 500 (expected 500), 2013 ms
```json
{
  "error": "The conversation database is unavailable. Please try again later."
}
```

#### Database snapshot after this suite (conversation A)

```json
{
  "_id": "e4e35a9c-94d3-4bcd-8814-8fd8b45b180d",
  "createdAt": "2026-12-19T14:14:11.554Z",
  "title": "I am learning closures. My preferred language is JavaScript.",
  "updatedAt": "2026-12-19T14:14:32.358Z"
}
```

| _id | role | createdAt | content (first 80 chars) |
| --- | --- | --- | --- |
| 6b2691338d20a5a97c13b569 | user | 2026-12-19T14:14:11.583Z | I am learning closures. My preferred language is JavaScript. |
| 6b2691338d20a5a97c13b56a | assistant | 2026-12-19T14:14:11.583Z | Welcome! Closures are one of those "aha!" moments in JavaScript that unlock a lo |
| 6b2691398d20a5a97c13b56e | user | 2026-12-19T14:14:17.283Z | Which programming language did I say I prefer? Answer in one short sentence. |
| 6b2691398d20a5a97c13b56f | assistant | 2026-12-19T14:14:17.283Z | You said you prefer JavaScript. |
| 6b26914862fccf7dfbd05d80 | user | 2026-12-19T14:14:32.377Z | Remind me: which language do I prefer and which topic am I learning? |
| 6b26914862fccf7dfbd05d81 | assistant | 2026-12-19T14:14:32.378Z | You prefer JavaScript, and you are learning about closures. |

