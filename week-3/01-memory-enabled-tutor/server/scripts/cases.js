/**
 * Acceptance cases, grouped into suites. Each suite needs the server started in a
 * particular way (see README "Acceptance tests"):
 *   stateless  -> MEMORY_MODE=stateless npm start
 *   array      -> MEMORY_MODE=array npm start
 *   map        -> FAULT_INJECTION=true npm start        (main acceptance table)
 *   restart    -> stop the map server, start it again, run immediately
 *   bad-model  -> GEMINI_MODEL=nonexistent-model npm start   (real provider error)
 * All content is synthetic.
 */
export const DEFAULT_PORT = 4301;
export const SUITE_ORDER = ["stateless", "array", "map", "restart", "bad-model"];

const CHAT = "/api/tutor/chat";
const chat = (conversationId, prompt) => ({ method: "POST", path: CHAT, body: { conversationId, prompt } });
const del = (id) => ({ method: "DELETE", path: `/api/tutor/conversations/${id}` });
const ASK_LANG = "Which programming language did I say I prefer? Answer in one short sentence.";
const mentions = (word) => (body) => new RegExp(word, "i").test(body?.response ?? "");
const lacks = (word) => (body) => !new RegExp(word, "i").test(body?.response ?? "");

export const SUITES = {
  stateless: {
    title: "Stage 1 - stateless (MEMORY_MODE=stateless)",
    cases: [
      { name: "A: state a preference", ...chat("chat-a", "I am a beginner. My preferred language is JavaScript."), expectStatus: 200, expectHistory: 0, model: true,
        expected: "200. Model sees only [system, current]." },
      { name: "A: follow-up asks for the preference", ...chat("chat-a", ASK_LANG), expectStatus: 200, expectHistory: 0, model: true,
        expected: "200 but the tutor cannot know the language: model input is still [system, current] (history 0).",
        contentCheck: { describe: "does not claim JavaScript", fn: lacks("javascript is") } },
    ],
  },
  array: {
    title: "Stage 2 - one global array (MEMORY_MODE=array) - shared-history leak",
    cases: [
      { name: "A: preference JavaScript", ...chat("chat-a", "My preferred language is JavaScript."), expectStatus: 200, expectHistory: 0, model: true,
        expected: "200, array now holds A's turn." },
      { name: "B (new ID): preference Python", ...chat("chat-b", "My preferred language is Python."), expectStatus: 200, expectHistory: 2, model: true,
        expected: "History 2: chat B's FIRST request already carries chat A's messages (leak)." },
      { name: "B: which language?", ...chat("chat-b", ASK_LANG), expectStatus: 200, expectHistory: 4, model: true,
        expected: "History 4: model sees both A's JavaScript and B's Python turns; IDs are ignored." },
      { name: "A: which language?", ...chat("chat-a", ASK_LANG), expectStatus: 200, expectHistory: 6, model: true,
        expected: "History 6: A sees B's Python messages too; answer may be mixed up." },
      { name: "DELETE chat-b", ...del("chat-b"), expectStatus: 204,
        expected: "204, but the array cannot clear one chat: EVERYTHING is wiped." },
      { name: "A after clearing B", ...chat("chat-a", ASK_LANG), expectStatus: 200, expectHistory: 0, model: true,
        expected: "History 0: clearing B also destroyed A's history." },
    ],
  },
  map: {
    title: "Stage 3 - Map keyed by conversationId (final; FAULT_INJECTION=true)",
    cases: [
      { name: "Chat A: preference JavaScript", ...chat("chat-a", "I am a beginner learning closures. My preferred language is JavaScript."), expectStatus: 200, expectHistory: 0, model: true,
        expected: "200, A has no previous history." },
      { name: "Chat A: which language?", ...chat("chat-a", ASK_LANG), expectStatus: 200, expectHistory: 2, model: true,
        expected: "Recalls JavaScript (model saw A's 2 earlier messages).", contentCheck: { describe: "mentions JavaScript", fn: mentions("javascript") } },
      { name: "Chat B: preference Python", ...chat("chat-b", "My preferred language is Python."), expectStatus: 200, expectHistory: 0, model: true,
        expected: "200, B starts empty (no A messages)." },
      { name: "Chat B: which language?", ...chat("chat-b", ASK_LANG), expectStatus: 200, expectHistory: 2, model: true,
        expected: "Recalls Python, not A's JavaScript.", contentCheck: { describe: "mentions Python and not JavaScript", fn: (b) => mentions("python")(b) && lacks("javascript")(b) } },
      { name: "Chat A: closure example", ...chat("chat-a", "Show me a small closure example (a counter)."), expectStatus: 200, expectHistory: 4, model: true,
        expected: "200, example in JavaScript." },
      { name: "Chat A: simplify the previous example", ...chat("chat-a", "Simplify the previous example even more and explain it in two sentences."), expectStatus: 200, expectHistory: 6, model: true,
        expected: "Uses the previous assistant message (the counter example) - history 6 includes it.", contentCheck: { describe: "mentions a counter/function", fn: (b) => mentions("count|function")(b) } },
      { name: "Clear chat A", ...del("chat-a"), expectStatus: 204, expected: "204 No Content." },
      { name: "Chat A after clear", ...chat("chat-a", ASK_LANG), expectStatus: 200, expectHistory: 0, model: true,
        expected: "Empty previous history (history 0); the tutor no longer knows the preference.", contentCheck: { describe: "does not claim JavaScript", fn: lacks("javascript is|prefer javascript|said javascript") } },
      { name: "Chat B after clearing A", ...chat("chat-b", "Remind me: which language did I choose?"), expectStatus: 200, expectHistory: 4, model: true,
        expected: "B history unaffected (history 4); still Python.", contentCheck: { describe: "mentions Python", fn: mentions("python") } },
      { name: "Model failure on chat B (fault injection)", ...chat("chat-b", "This turn will fail."), headers: { "x-fault-inject": "provider-error" }, expectStatus: 502,
        expected: "502 generic error; the failed turn is not stored." },
      { name: "Empty model reply on chat B (fault injection)", ...chat("chat-b", "This turn returns blank text."), headers: { "x-fault-inject": "empty-reply" }, expectStatus: 502,
        expected: "502; blank replies are rejected and not stored." },
      { name: "Chat B after failures", ...chat("chat-b", "Give me a one-line Python hello world."), expectStatus: 200, expectHistory: 6, model: true,
        expected: "History still 6 (3 successful turns): failed turns left history unchanged." },
      { name: "Missing conversationId", method: "POST", path: CHAT, body: { prompt: "Hello" }, expectStatus: 400, expected: "400 validation error, no model call." },
      { name: "Empty prompt", ...chat("chat-a", "   "), expectStatus: 400, expected: "400 validation error, no model call." },
      { name: "Invalid conversationId characters", ...chat("chat a/../b", "Hello"), expectStatus: 400, expected: "400 (only letters, digits, - and _)." },
      { name: "Prompt too long (4001 chars)", ...chat("chat-a", "x".repeat(4001)), expectStatus: 400, expected: "400 (max 4000 characters)." },
      { name: "Malformed JSON", method: "POST", path: CHAT, rawBody: "{\"conversationId\": \"chat-a\",", expectStatus: 400, expected: "400 invalid JSON." },
      { name: "DELETE invalid ID", ...del("bad%20id!"), expectStatus: 400, expected: "400 invalid conversation ID." },
    ],
  },
  restart: {
    title: "Restart backend (map mode) - RAM history is gone",
    cases: [
      { name: "Chat B after restart", ...chat("chat-b", ASK_LANG), expectStatus: 200, expectHistory: 0, model: true,
        expected: "History 0: the Map was lost with the process; the tutor no longer knows Python." },
      { name: "Chat A after restart", ...chat("chat-a", ASK_LANG), expectStatus: 200, expectHistory: 0, model: true,
        expected: "History 0 for A as well." },
    ],
  },
  "bad-model": {
    title: "Real provider failure (GEMINI_MODEL=nonexistent-model)",
    cases: [
      { name: "Chat with an invalid model name", ...chat("chat-x", "Explain a for loop."), expectStatus: 502, noRetry: true,
        expected: "502 generic message; provider details are only in the server log." },
      { name: "Health shows nothing stored", method: "GET", path: "/health", expectStatus: 200,
        expected: "conversations 0, messages 0: the failed turn was not stored.", contentCheck: { describe: "messages === 0", fn: (b) => b?.messages === 0 } },
    ],
  },
};
