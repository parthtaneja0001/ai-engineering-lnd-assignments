# Browser network log (Week 3 / 02)

Captured with playwright-core + local Google Chrome on 2026-12-19T14:09:21.188Z. Chat A = `74432836-9679-4b2f-9f49-9b6e6cd2b1e6`, chat B = `ac8e6b9c-ab6f-4d50-b21d-7a301f780c8c`.

| # | Request | conversationId | Prompt | Status | X-History-Messages |
| --- | --- | --- | --- | --- | --- |
| 1 | `POST /api/tutor/chat` | `74432836-9679-4b2f-9f49-9b6e6cd2b1e6` | My preferred language is JavaScript. | 200 | 0 |
| 2 | `POST /api/tutor/chat` | `74432836-9679-4b2f-9f49-9b6e6cd2b1e6` | Which programming language did I say I prefer? One sentence. | 200 | 2 |
| 3 | `POST /api/tutor/chat` | `ac8e6b9c-ab6f-4d50-b21d-7a301f780c8c` | In my other chat I told you my preferred language. Which one was it? | 200 | 0 |
| 4 | `POST /api/tutor/chat` | `74432836-9679-4b2f-9f49-9b6e6cd2b1e6` | Show a tiny closure example in my preferred language. | 200 | 4 |
| 5 | `POST /api/tutor/chat` (x-fault-inject: provider-error) | `74432836-9679-4b2f-9f49-9b6e6cd2b1e6` | This request will fail on purpose. | 502 |  |
| 6 | `DELETE /api/tutor/conversations/ac8e6b9c-ab6f-4d50-b21d-7a301f780c8c` | `ac8e6b9c-ab6f-4d50-b21d-7a301f780c8c` |  | 204 |  |

## Checks

- PASS: Empty input shows a validation message and sends nothing
- PASS: New chat B has a new ID and a blank transcript
- PASS: While loading: Send, New chat and the other chat are disabled
- PASS: Forced click on chat A during loading did not switch chats
- PASS: Switching back to A restores A's 4-message transcript
- PASS: 502: error visible, no new assistant bubble, question returned to the input
- PASS: Delete chat (bonus) removed B locally and called DELETE for B's ID
- PASS: Refresh: local chat list is gone (one fresh empty chat with a new ID)
- PASS: Every request from chat A carried the same UUID
- PASS: Chat B's request got no earlier messages from the server (history 0)
