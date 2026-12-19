import { TUTOR_SYSTEM_PROMPT } from "../prompts/tutorPrompt.js";
import { extractText } from "./llm.service.js";
import { formatTrace } from "./trace.service.js";

/** The model call failed or returned nothing usable (-> HTTP 502). */
export class ProviderError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = "ProviderError";
    this.cause = cause;
  }
}

/** Another turn for the same conversation is still running (-> HTTP 409). */
export class ConversationBusyError extends Error {
  constructor() {
    super("A reply for this conversation is still being generated.");
    this.name = "ConversationBusyError";
  }
}

/**
 * Assembles the model input in chronological order:
 *   [system, ...previous user/assistant messages, current user prompt]
 * The current prompt is NOT in history yet, so it appears exactly once.
 */
export function buildModelMessages(systemPrompt, history, prompt) {
  return [
    { role: "system", content: systemPrompt },
    ...history.map(({ role, content }) => ({ role, content })),
    { role: "user", content: prompt },
  ];
}

/**
 * Tutor service: owns the conversation turn. History storage is delegated to the
 * injected memory store (stateless / array / map), so the same code runs in every stage.
 */
export function createTutorService({
  llm,
  memory,
  systemPrompt = TUTOR_SYSTEM_PROMPT,
  tracePreview = true,
  log = console.log,
}) {
  const inFlight = new Set(); // conversation IDs with a pending model call

  async function chat({ conversationId, prompt }, { model = llm } = {}) {
    if (inFlight.has(conversationId)) throw new ConversationBusyError();
    inFlight.add(conversationId);
    try {
      const history = memory.getHistory(conversationId); // copy; does not include the current prompt
      const messages = buildModelMessages(systemPrompt, history, prompt);
      log(formatTrace({ mode: memory.mode, conversationId, messages, historyCount: history.length, withPreview: tracePreview }));

      let text;
      try {
        text = extractText(await model.invoke(messages));
      } catch (err) {
        throw new ProviderError("Model call failed", err);
      }
      if (!text) throw new ProviderError("Model returned an empty reply");

      // Only a successful, non-empty turn is stored - both messages together.
      memory.appendTurn(conversationId, prompt, text);
      log(
        memory.mode === "stateless"
          ? `[memory] mode=stateless conversation=${conversationId} nothing stored (no memory in this stage)`
          : `[memory] mode=${memory.mode} conversation=${conversationId} stored user+assistant ` +
              `(history now ${memory.getHistory(conversationId).length} messages)`
      );
      return { response: text, historyCount: history.length };
    } catch (err) {
      if (err instanceof ProviderError) {
        log(
          `[memory] mode=${memory.mode} conversation=${conversationId} provider failure ` +
            `(${err.cause?.name ?? err.message}) -> history unchanged ` +
            `(${memory.getHistory(conversationId).length} messages)`
        );
      }
      throw err;
    } finally {
      inFlight.delete(conversationId);
    }
  }

  function clear(conversationId) {
    const removed = memory.clear(conversationId);
    log(`[memory] mode=${memory.mode} conversation=${conversationId} cleared (had history: ${removed})`);
    return removed;
  }

  return { chat, clear, mode: memory.mode, stats: () => memory.stats() };
}
