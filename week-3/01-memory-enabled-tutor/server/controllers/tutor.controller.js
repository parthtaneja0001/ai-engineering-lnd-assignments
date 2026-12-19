import { validateChatRequest, isValidConversationId } from "../validators/tutor.validator.js";
import { ProviderError, ConversationBusyError } from "../services/tutor.service.js";
import { createFaultyModel } from "../services/llm.service.js";

const FAULT_KINDS = new Set(["provider-error", "empty-reply"]);

export function createTutorController({ tutor, faultInjection = false }) {
  async function chat(req, res) {
    // 1. Validate BEFORE touching memory or the model.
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
      // Debug headers (no content): which stage ran and how many earlier messages the model saw.
      res.set("X-Memory-Mode", tutor.mode);
      res.set("X-History-Messages", String(historyCount));
      return res.status(200).json({ conversationId, response });
    } catch (err) {
      if (err instanceof ConversationBusyError) {
        return res.status(409).json({ error: "A reply for this conversation is still pending. Try again shortly." });
      }
      if (err instanceof ProviderError) {
        console.error(`[tutor] provider error: ${err.cause?.name ?? "Error"}: ${err.message}`);
        return res.status(502).json({ error: "The AI tutor could not answer right now. Please try again." });
      }
      throw err;
    }
  }

  function clear(req, res) {
    const { id } = req.params;
    if (!isValidConversationId(id)) {
      return res.status(400).json({ error: "Invalid conversation ID: use 1-100 letters, digits, hyphens or underscores." });
    }
    tutor.clear(id);
    return res.status(204).end(); // idempotent: clearing an unknown ID is also 204
  }

  return { chat, clear };
}
