const REQUIRED_FIELDS = {
  topic: 100,
  difficulty: 50,
  question: 1000,
  candidateAnswer: 5000,
};
const OPTIONAL_FIELDS = { referenceAnswer: 5000 };

function checkText(value, field, maxLength, errors) {
  if (typeof value !== "string") {
    errors.push(`${field} must be a string.`);
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    // Whitespace-only text carries no answer, so it is treated as empty.
    errors.push(`${field} must not be empty.`);
    return undefined;
  }
  if (trimmed.length > maxLength) {
    errors.push(`${field} must be at most ${maxLength} characters.`);
    return undefined;
  }
  return trimmed;
}

/**
 * Validates the body of POST /interview/evaluate.
 * Returns { ok: true, value } or { ok: false, errors }.
 */
export function validateEvaluationRequest(body) {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, errors: ["Request body must be a JSON object."] };
  }

  const errors = [];
  const value = {};

  for (const [field, max] of Object.entries(REQUIRED_FIELDS)) {
    if (body[field] === undefined || body[field] === null) {
      errors.push(`${field} is required.`);
      continue;
    }
    value[field] = checkText(body[field], field, max, errors);
  }

  // Bonus: optional reference answer. Omitted or null means "not provided".
  for (const [field, max] of Object.entries(OPTIONAL_FIELDS)) {
    if (body[field] === undefined || body[field] === null) continue;
    value[field] = checkText(body[field], field, max, errors);
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value };
}
