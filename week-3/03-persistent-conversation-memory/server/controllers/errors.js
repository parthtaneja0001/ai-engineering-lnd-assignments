import { DatabaseError } from "../services/history.service.js";
import { ProviderError, ConversationBusyError } from "../services/tutor.service.js";

/** Maps service errors to controlled HTTP responses. Provider and database errors stay distinct. */
export function sendServiceError(res, err, context) {
  if (err instanceof DatabaseError) {
    console.error(`[${context}] database error: ${err.message} (${err.cause?.name ?? "Error"})`);
    return res.status(500).json({ error: "The conversation database is unavailable. Please try again later." });
  }
  if (err instanceof ProviderError) {
    console.error(`[${context}] provider error: ${err.cause?.name ?? "Error"}: ${err.message}`);
    return res.status(502).json({ error: "The AI tutor could not answer right now. Please try again." });
  }
  if (err instanceof ConversationBusyError) {
    return res.status(409).json({ error: "A reply for this conversation is still pending. Try again shortly." });
  }
  return null; // not ours: let Express's error handler respond
}
