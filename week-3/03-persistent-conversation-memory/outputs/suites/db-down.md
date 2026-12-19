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
