/**
 * STAGE 1 - stateless.
 * Nothing is remembered: every model call sees only [system, current user message].
 * Follow-ups like "which language did I say?" cannot work.
 */
export function createStatelessMemory() {
  return {
    mode: "stateless",
    getHistory() {
      return [];
    },
    appendTurn() {
      // Intentionally does nothing: there is no memory in this stage.
    },
    clear() {
      return false;
    },
    stats() {
      return { conversations: 0, messages: 0 };
    },
  };
}
