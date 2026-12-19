/**
 * Map keyed by conversationId (copied from Week 3 / Assignment 01, final stage).
 *
 * Each conversation has its own array of { role, content } messages, so histories
 * are isolated. Unseen IDs simply have an empty history; reading never creates an
 * entry (only a successful turn does). The Map lives in process RAM: it is lost
 * on restart and grows until conversations are cleared.
 */
export function createMapMemory() {
  const conversations = new Map(); // conversationId -> [{ role, content }, ...]

  return {
    mode: "map",
    getHistory(conversationId) {
      const messages = conversations.get(conversationId) ?? [];
      // Return copies so callers cannot mutate stored history by accident.
      return messages.map(({ role, content }) => ({ role, content }));
    },
    appendTurn(conversationId, userContent, assistantContent) {
      if (!conversations.has(conversationId)) conversations.set(conversationId, []);
      conversations
        .get(conversationId)
        .push({ role: "user", content: userContent }, { role: "assistant", content: assistantContent });
    },
    clear(conversationId) {
      return conversations.delete(conversationId);
    },
    stats() {
      let messages = 0;
      for (const list of conversations.values()) messages += list.length;
      return { conversations: conversations.size, messages };
    },
  };
}
