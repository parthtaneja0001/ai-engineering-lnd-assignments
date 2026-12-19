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
