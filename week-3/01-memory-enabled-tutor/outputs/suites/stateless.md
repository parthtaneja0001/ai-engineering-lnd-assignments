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
