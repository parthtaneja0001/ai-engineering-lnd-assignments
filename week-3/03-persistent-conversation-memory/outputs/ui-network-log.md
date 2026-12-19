# Browser network log (Week 3 / 03)

Captured with playwright-core + local Google Chrome on 2026-12-19T14:16:29.948Z. UI chat ID = `82c69911-0348-455e-9c1c-b2c333bfede2`.

| # | Request | conversationId | Prompt | Status | X-History-Messages | Result |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `GET /api/conversations` |  |  | 200 |  | 2 conversations |
| 2 | `GET /api/conversations` |  |  | 200 |  | 2 conversations |
| 3 | `POST /api/tutor/chat` | `82c69911-0348-455e-9c1c-b2c333bfede2` | UI demo: my preferred language is TypeScript. | 200 | 0 |  |
| 4 | `POST /api/tutor/chat` | `82c69911-0348-455e-9c1c-b2c333bfede2` | Which language did I say I prefer? One sentence. | 200 | 2 |  |
| 5 | `GET /api/conversations` |  |  | 200 |  | 3 conversations |
| 6 | `GET /api/conversations` |  |  | 200 |  | 3 conversations |
| 7 | `GET /api/conversations/82c69911-0348-455e-9c1c-b2c333bfede2/messages` |  |  | 200 |  | 4 messages |
| 8 | `POST /api/tutor/chat` | `82c69911-0348-455e-9c1c-b2c333bfede2` | Give a one-line example in that language. | 200 | 4 |  |
| 9 | `DELETE /api/tutor/conversations/82c69911-0348-455e-9c1c-b2c333bfede2` |  |  | 204 |  |  |
| 10 | `GET /api/conversations` |  |  | 200 |  | 2 conversations |
| 11 | `GET /api/conversations` |  |  | 200 |  | 2 conversations |

## Checks

- PASS: After refresh the chat is listed again (from GET /api/conversations)
- PASS: Selecting it loads the stored transcript (4 messages) and reuses the same ID
- PASS: Follow-up after refresh uses the same ID and the server loaded 4 earlier messages
- PASS: Delete chat (bonus) removed it from MongoDB: gone after another refresh
