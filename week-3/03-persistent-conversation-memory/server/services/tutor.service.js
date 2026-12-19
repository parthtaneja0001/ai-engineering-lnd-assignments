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

/** Another turn for the same conversation is still running in this process (-> HTTP 409). */
export class ConversationBusyError extends Error {
  constructor() {
    super("A reply for this conversation is still being generated.");
    this.name = "ConversationBusyError";
  }
}

/**
 * Assembles the model input in chronological order:
 *   [system, ...previous user/assistant messages from MongoDB, current user prompt]
 * The current prompt is not saved until generation succeeds, so it appears exactly once.
 */
export function buildModelMessages(systemPrompt, history, prompt) {
  return [
    { role: "system", content: systemPrompt },
    ...history.map(({ role, content }) => ({ role, content })),
    { role: "user", content: prompt },
  ];
}

/**
 * Tutor service backed by an async history store (MongoDB in production, a stub in
 * some tests). DatabaseError from the store propagates unchanged (-> 500); model
 * failures become ProviderError (-> 502). The two are never mixed.
 */
export function createTutorService({
  llm,
  store,
  systemPrompt = TUTOR_SYSTEM_PROMPT,
  tracePreview = true,
  log = console.log,
}) {
  const inFlight = new Set();

  async function chat({ conversationId, prompt }, { model = llm } = {}) {
    if (inFlight.has(conversationId)) throw new ConversationBusyError();
    inFlight.add(conversationId);
    try {
      // 1. async DB read of ONLY this conversation's history (DatabaseError -> 500, model not called)
      const history = await store.getHistory(conversationId);
      const messages = buildModelMessages(systemPrompt, history, prompt);
      log(formatTrace({ mode: "mongodb", conversationId, messages, historyCount: history.length, withPreview: tracePreview }));

      // 2. model call (ProviderError -> 502, nothing written)
      let text;
      try {
        text = extractText(await model.invoke(messages));
      } catch (err) {
        throw new ProviderError("Model call failed", err);
      }
      if (!text) throw new ProviderError("Model returned an empty reply");

      // 3. persist the successful turn; awaited so success is only reported after the writes
      await store.saveTurn(conversationId, prompt, text);
      log(`[db] conversation=${conversationId} saved user+assistant (history now ${history.length + 2} messages)`);
      return { response: text, historyCount: history.length };
    } catch (err) {
      if (err instanceof ProviderError) {
        log(`[db] conversation=${conversationId} provider failure (${err.cause?.name ?? err.message}) -> nothing written`);
      }
      throw err;
    } finally {
      inFlight.delete(conversationId);
    }
  }

  return { chat };
}
