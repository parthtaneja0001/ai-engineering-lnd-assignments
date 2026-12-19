/**
 * Acceptance suites (real Gemini model, synthetic data).
 *   main     -> server started with FAULT_INJECTION=true
 *   restart  -> stop the server, start it again (npm start), run immediately
 *   db-down  -> stop the server on 4303 first; the runner starts its own server
 *               through a TCP proxy and then cuts the proxy (DB unavailable)
 * IDs are generated per run (saved in outputs/suites/ids.json) so "fresh ID" is really fresh.
 */
export const DEFAULT_PORT = 4303;
export const SUITE_ORDER = ["main", "restart", "db-down"];

const CHAT = "/api/tutor/chat";
const ASK_LANG = "Which programming language did I say I prefer? Answer in one short sentence.";
const has = (re) => (b) => re.test(b?.response ?? "");
const not = (re) => (b) => !re.test(b?.response ?? "");

export function buildSuites({ A, B, C }) {
  const chat = (conversationId, prompt) => ({ method: "POST", path: CHAT, body: { conversationId, prompt } });
  return {
    main: {
      title: "Main acceptance run (FAULT_INJECTION=true)",
      cases: [
        { name: "Fresh ID A, first successful turn", ...chat(A, "I am learning closures. My preferred language is JavaScript."), expectStatus: 200, expectHistory: 0, model: true, db: true,
          expectDb: { [A]: [1, 2] }, expected: "200; MongoDB now has 1 conversation and 2 messages for A." },
        { name: "Second turn with the same ID A", ...chat(A, ASK_LANG), expectStatus: 200, expectHistory: 2, model: true, db: true,
          expectDb: { [A]: [1, 4] }, expected: "Recalls JavaScript from DB history; same conversation document (title/createdAt unchanged), 4 messages.",
          contentCheck: { describe: "mentions JavaScript", fn: has(/javascript/i) } },
        { name: "Different ID B, first turn", ...chat(B, "My preferred language is Python."), expectStatus: 200, expectHistory: 0, model: true, db: true,
          expectDb: { [A]: [1, 4], [B]: [1, 2] }, expected: "B's model input has no A messages (history 0)." },
        { name: "B asks which language", ...chat(B, ASK_LANG), expectStatus: 200, expectHistory: 2, model: true, db: true,
          expectDb: { [B]: [1, 4] }, expected: "Python, not JavaScript: only B's messages in context.",
          contentCheck: { describe: "mentions Python, not JavaScript", fn: (b) => has(/python/i)(b) && not(/javascript/i)(b) } },
        { name: "List conversations", method: "GET", path: "/api/conversations", expectStatus: 200,
          expected: "Array of { id, title, updatedAt }; B (latest activity) before A; titles = first prompts.",
          contentCheck: { describe: "B listed before A with correct titles", fn: (list) => {
            const ia = list.findIndex((c) => c.id === A); const ib = list.findIndex((c) => c.id === B);
            return ib >= 0 && ia > ib && list[ia].title.startsWith("I am learning closures") && list[ib].title === "My preferred language is Python." && Object.keys(list[ia]).join() === "id,title,updatedAt";
          } } },
        { name: "Read existing conversation A", method: "GET", path: `/api/conversations/${A}/messages`, expectStatus: 200,
          expected: "4 messages, chronological user/assistant/user/assistant, role+content only.",
          contentCheck: { describe: "roles u/a/u/a", fn: (b) => b?.messages?.map((m) => m.role).join() === "user,assistant,user,assistant" } },
        { name: "Read unknown conversation", method: "GET", path: `/api/conversations/${A}-unknown/messages`, expectStatus: 404, expected: "404 Conversation not found." },
        { name: "Read with invalid ID", method: "GET", path: "/api/conversations/bad%20id!/messages", expectStatus: 400, expected: "400 invalid ID." },
        { name: "Provider failure on A (fault injection)", ...chat(A, "This turn fails at the provider."), headers: { "x-fault-inject": "provider-error" }, expectStatus: 502, db: true,
          expectDb: { [A]: [1, 4] }, expected: "502; still 1 conversation / 4 messages for A (no new turn written, updatedAt unchanged)." },
        { name: "Empty model reply on A (fault injection)", ...chat(A, "This turn returns blank text."), headers: { "x-fault-inject": "empty-reply" }, expectStatus: 502, db: true,
          expectDb: { [A]: [1, 4] }, expected: "502; nothing written." },
        { name: "Missing conversationId", method: "POST", path: CHAT, body: { prompt: "Hello" }, expectStatus: 400, expected: "400, no DB access or model call." },
        { name: "Empty prompt", ...chat(C, "   "), expectStatus: 400, db: true, expectDb: { [C]: [0, 0] }, expected: "400; nothing created for C." },
        { name: "Bonus: create C then delete it", ...chat(C, "Temporary chat: what is a variable?"), expectStatus: 200, expectHistory: 0, model: true, db: true,
          expectDb: { [C]: [1, 2] }, expected: "200; C stored." },
        { name: "DELETE C", method: "DELETE", path: `/api/tutor/conversations/${C}`, expectStatus: 204, db: true,
          expectDb: { [C]: [0, 0], [A]: [1, 4], [B]: [1, 4] }, expected: "204; C's documents removed, A and B untouched." },
      ],
    },
    restart: {
      title: "After restarting the backend (same database)",
      cases: [
        { name: "Reuse ID A after restart", ...chat(A, "Remind me: which language do I prefer and which topic am I learning?"), expectStatus: 200, expectHistory: 4, model: true, db: true,
          expectDb: { [A]: [1, 6] }, expected: "Stored history (4 messages) is loaded from MongoDB into the model input; recalls JavaScript and closures.",
          contentCheck: { describe: "mentions JavaScript and closures", fn: (b) => has(/javascript/i)(b) && has(/closure/i)(b) } },
        { name: "List after restart", method: "GET", path: "/api/conversations", expectStatus: 200,
          expected: "A is now the most recently updated conversation.", contentCheck: { describe: "A first", fn: (list) => list[0]?.id === A } },
        { name: "Messages of A after restart", method: "GET", path: `/api/conversations/${A}/messages`, expectStatus: 200,
          expected: "6 messages in order.", contentCheck: { describe: "6 messages", fn: (b) => b?.messages?.length === 6 } },
      ],
    },
    "db-down": {
      title: "Database unavailable (server connected through a TCP proxy that is then closed)",
      cases: [
        { name: "Health while DB reachable", method: "GET", path: "/health", expectStatus: 200, expected: "database: connected.",
          contentCheck: { describe: "connected", fn: (b) => b?.database === "connected" } },
        { name: "List while DB reachable", method: "GET", path: "/api/conversations", expectStatus: 200, expected: "200 (proxy up)." },
        { name: "[proxy closed] List conversations", method: "GET", path: "/api/conversations", cutDbBefore: true, expectStatus: 500, expected: "Controlled 500 with a generic message." },
        { name: "[proxy closed] Chat on A", ...chat(A, ASK_LANG), expectStatus: 500, db: true, expectDb: { [A]: [1, 6] },
          expected: "500, no false success; history read fails before the model is called; A unchanged (checked directly in MongoDB)." },
        { name: "[proxy closed] Messages of A", method: "GET", path: `/api/conversations/${A}/messages`, expectStatus: 500, expected: "500." },
      ],
    },
  };
}
