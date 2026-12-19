# UI request-sequence check (Week 3 / 02)

Run at 2026-12-19T14:08:41.507Z against `http://localhost:5312` (Vite proxy -> server). Chat A = `27b9d082-b831-4a20-ad0a-f2153d82826c`, chat B = `d9cce8e7-6315-40c9-9d6a-c8d116a16d8e`.

| Step | Request | Status | X-History-Messages | Response (first 120 chars) |
| --- | --- | --- | --- | --- |
| A1 first message | `POST /api/tutor/chat` `{"conversationId":"27b9d082-b831-4a20-ad0a-f2153d82826c","prompt":"My preferred language is JavaScript."}` | 200 | 0 | Got it! JavaScript is a fantastic language to learn—you can use it for everything from building interactive websites to  |
| A2 second message | `POST /api/tutor/chat` `{"conversationId":"27b9d082-b831-4a20-ad0a-f2153d82826c","prompt":"Which programming language did I say I prefer? One sentence."}` | 200 | 2 | You said you prefer JavaScript. |
| B1 question about A | `POST /api/tutor/chat` `{"conversationId":"d9cce8e7-6315-40c9-9d6a-c8d116a16d8e","prompt":"In my other chat I told you my preferred language. Which one was it?"}` | 200 | 0 | I do not have access to your other chats, so I don't have that information in this conversation! Which programming langu |
| A3 after switching back | `POST /api/tutor/chat` `{"conversationId":"27b9d082-b831-4a20-ad0a-f2153d82826c","prompt":"Show a tiny closure example in my preferred language."}` | 200 | 4 | A closure happens when a function remembers and has access to variables in its outer scope, even after that outer functi |
| A4 provider failure (x-fault-inject) | `POST /api/tutor/chat` `{"conversationId":"27b9d082-b831-4a20-ad0a-f2153d82826c","prompt":"This one fails."}` | 502 |  | The AI tutor could not answer right now. Please try again. |
| Delete chat B (bonus) | `DELETE /api/tutor/conversations/d9cce8e7-6315-40c9-9d6a-c8d116a16d8e`  | 204 |  |  |
| B2 after server delete | `POST /api/tutor/chat` `{"conversationId":"d9cce8e7-6315-40c9-9d6a-c8d116a16d8e","prompt":"Did I ask you anything before?"}` | 200 | 0 | No, this is our very first message together! I don't have any earlier information from you in this conversation yet. Wha |
| Invalid ID | `POST /api/tutor/chat` `{"conversationId":"not a uuid!","prompt":"hi"}` | 400 |  | Invalid request. |
| Empty prompt | `POST /api/tutor/chat` `{"conversationId":"27b9d082-b831-4a20-ad0a-f2153d82826c","prompt":"  "}` | 400 |  | Invalid request. |

## Checks

- PASS: A1 and A2 sent the same UUID and got it back
- PASS: A2 used A's history (2 earlier messages) and recalls JavaScript
- PASS: New chat B has a different UUID
- PASS: B1 was sent with B's UUID and the server supplied NO earlier messages
- PASS: B1 reply does not claim JavaScript
- PASS: Follow-up after switching back uses A's UUID and A's 4 earlier messages
- PASS: Backend 502 returns only an error (no response field)
- PASS: DELETE returned 204 and B restarted with empty server history
- PASS: Invalid ID / empty prompt -> 400
