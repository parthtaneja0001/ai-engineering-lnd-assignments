import { isValidConversationId } from "../validators/tutor.validator.js";
import { sendServiceError } from "./errors.js";

/** Plain database-backed endpoints: no model calls here. */
export function createConversationsController({ store }) {
  async function list(_req, res, next) {
    try {
      return res.json(await store.listConversations());
    } catch (err) {
      if (!sendServiceError(res, err, "conversations")) next(err);
    }
  }

  async function messages(req, res, next) {
    const { id } = req.params;
    if (!isValidConversationId(id)) {
      return res.status(400).json({ error: "Invalid conversation ID: use 1-100 letters, digits, hyphens or underscores." });
    }
    try {
      if (!(await store.conversationExists(id))) {
        return res.status(404).json({ error: "Conversation not found." });
      }
      return res.json({ conversationId: id, messages: await store.getHistory(id) });
    } catch (err) {
      if (!sendServiceError(res, err, "conversations")) next(err);
    }
  }

  return { list, messages };
}
