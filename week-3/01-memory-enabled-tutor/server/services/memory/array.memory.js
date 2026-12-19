/**
 * STAGE 2 - one global JavaScript array (intermediate exercise, UNSAFE on purpose).
 *
 * All turns from all callers are pushed into the SAME array, so the conversationId
 * is ignored. Chat B therefore sees chat A's messages (shared-history leak), and
 * clearing "one" conversation wipes everyone's history. The array also grows
 * without limit for the life of the process.
 */
export function createArrayMemory() {
  // One array for the whole process (the instance is created once at startup).
  const history = [];

  return {
    mode: "array",
    getHistory(_conversationId) {
      // conversationId is ignored -> every conversation shares one history.
      return history.map(({ role, content }) => ({ role, content }));
    },
    appendTurn(_conversationId, userContent, assistantContent) {
      history.push({ role: "user", content: userContent }, { role: "assistant", content: assistantContent });
    },
    clear(_conversationId) {
      // There is no way to clear only one conversation: everything goes.
      const hadMessages = history.length > 0;
      history.length = 0;
      return hadMessages;
    },
    stats() {
      return { conversations: history.length ? 1 : 0, messages: history.length };
    },
  };
}
