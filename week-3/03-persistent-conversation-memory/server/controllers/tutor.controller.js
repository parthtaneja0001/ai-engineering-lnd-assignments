import { validateChatRequest, isValidConversationId } from "../validators/tutor.validator.js";
import { createFaultyModel } from "../services/llm.service.js";
import { sendServiceError } from "./errors.js";

const FAULT_KINDS = new Set(["provider-error", "empty-reply"]);

export function createTutorController({ tutor, store, faultInjection = false }) {
  async function chat(req, res, next) {
    // Validate BEFORE any DB read or model call.
    const validation = validateChatRequest(req.body);
    if (!validation.ok) {
      return res.status(400).json({ error: "Invalid request.", details: validation.errors });
    }
    const { conversationId, prompt } = validation.value;

    // Classroom-only fault injection (disabled unless FAULT_INJECTION=true).
    const fault = req.get("x-fault-inject");
    const options = faultInjection && FAULT_KINDS.has(fault) ? { model: createFaultyModel(fault) } : {};

    try {
      const { response, historyCount } = await tutor.chat({ conversationId, prompt }, options);
      res.set("X-History-Messages", String(historyCount)); // debug: earlier messages sent to the model
      return res.status(200).json({ conversationId, response });
    } catch (err) {
      if (!sendServiceError(res, err, "tutor")) next(err);
    }
  }

  /** Deletes the conversation's messages and metadata from MongoDB. Idempotent -> 204. */
  async function remove(req, res, next) {
    const { id } = req.params;
    if (!isValidConversationId(id)) {
      return res.status(400).json({ error: "Invalid conversation ID: use 1-100 letters, digits, hyphens or underscores." });
    }
    try {
      const removed = await store.deleteConversation(id);
      console.log(`[db] conversation=${id} deleted (had data: ${removed})`);
      return res.status(204).end();
    } catch (err) {
      if (!sendServiceError(res, err, "tutor")) next(err);
    }
  }

  return { chat, remove };
}
