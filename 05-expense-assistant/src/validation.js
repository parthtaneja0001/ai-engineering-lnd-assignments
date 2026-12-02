export const MAX_PROMPT_LENGTH = 1000;

/**
 * Validates { prompt, authorizeChanges? } request bodies.
 * authorizeChanges must be the boolean true to allow the add_expense tool.
 */
export function validateExpenseRequest(body) {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, errors: ["Request body must be a JSON object."] };
  }
  const errors = [];
  const { prompt, authorizeChanges } = body;
  let trimmed;

  if (prompt === undefined || prompt === null) errors.push("prompt is required.");
  else if (typeof prompt !== "string") errors.push("prompt must be a string.");
  else if (!prompt.trim()) errors.push("prompt must not be empty.");
  else if (prompt.trim().length > MAX_PROMPT_LENGTH) errors.push(`prompt must be at most ${MAX_PROMPT_LENGTH} characters.`);
  else trimmed = prompt.trim();

  if (authorizeChanges !== undefined && typeof authorizeChanges !== "boolean") {
    errors.push("authorizeChanges must be a boolean when provided.");
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { prompt: trimmed, authorizeChanges: authorizeChanges === true } };
}
