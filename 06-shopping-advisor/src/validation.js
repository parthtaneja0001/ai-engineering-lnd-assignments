export const MAX_PROMPT_LENGTH = 1000;

/**
 * Validates { prompt } request bodies.
 * Returns { ok: true, value: { prompt } } or { ok: false, errors }.
 */
export function validatePromptRequest(body) {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, errors: ["Request body must be a JSON object."] };
  }
  const { prompt } = body;
  if (prompt === undefined || prompt === null) return { ok: false, errors: ["prompt is required."] };
  if (typeof prompt !== "string") return { ok: false, errors: ["prompt must be a string."] };
  const trimmed = prompt.trim();
  if (!trimmed) return { ok: false, errors: ["prompt must not be empty."] };
  if (trimmed.length > MAX_PROMPT_LENGTH) {
    return { ok: false, errors: [`prompt must be at most ${MAX_PROMPT_LENGTH} characters.`] };
  }
  return { ok: true, value: { prompt: trimmed } };
}
