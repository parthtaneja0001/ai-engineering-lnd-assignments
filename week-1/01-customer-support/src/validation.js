import { ALLOWED_TONES } from "./policies.js";

const LIMITS = { customerName: 100, complaint: 2000 };

function checkText(body, field, errors) {
  const value = body[field];
  if (value === undefined || value === null) {
    errors.push(`${field} is required.`);
    return undefined;
  }
  if (typeof value !== "string") {
    errors.push(`${field} must be a string.`);
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    errors.push(`${field} must not be empty.`);
    return undefined;
  }
  if (trimmed.length > LIMITS[field]) {
    errors.push(`${field} must be at most ${LIMITS[field]} characters.`);
    return undefined;
  }
  return trimmed;
}

/**
 * Validates the request body for POST /support/reply.
 * Returns { ok: true, value } or { ok: false, errors }.
 */
export function validateSupportRequest(body) {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, errors: ["Request body must be a JSON object."] };
  }

  const errors = [];
  const customerName = checkText(body, "customerName", errors);
  const complaint = checkText(body, "complaint", errors);

  let tone;
  if (body.tone === undefined || body.tone === null) {
    errors.push("tone is required.");
  } else if (typeof body.tone !== "string") {
    errors.push("tone must be a string.");
  } else {
    const normalized = body.tone.trim().toLowerCase();
    if (!ALLOWED_TONES.includes(normalized)) {
      errors.push(`tone must be one of: ${ALLOWED_TONES.join(", ")}.`);
    } else {
      tone = normalized;
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { customerName, complaint, tone } };
}
