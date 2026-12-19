export const CONVERSATION_ID_PATTERN = /^[A-Za-z0-9_-]{1,100}$/;
export const MAX_PROMPT_CHARS = 4000;

export function isValidConversationId(id) {
  return typeof id === "string" && CONVERSATION_ID_PATTERN.test(id);
}

/** Validates POST /api/tutor/chat bodies. Returns { ok, value } or { ok: false, errors }. */
export function validateChatRequest(body) {
  const errors = [];
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, errors: ["Request body must be a JSON object."] };
  }
  const { conversationId, prompt } = body;
  if (!isValidConversationId(conversationId)) {
    errors.push("conversationId is required: 1-100 letters, digits, hyphens or underscores.");
  }
  if (typeof prompt !== "string" || prompt.trim() === "") {
    errors.push("prompt is required and must be a non-empty string.");
  } else if (prompt.trim().length > MAX_PROMPT_CHARS) {
    errors.push(`prompt must be at most ${MAX_PROMPT_CHARS} characters.`);
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { conversationId, prompt: prompt.trim() } };
}
