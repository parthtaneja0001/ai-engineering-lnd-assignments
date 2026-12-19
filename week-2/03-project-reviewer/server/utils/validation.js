import mongoose from "mongoose";
import { LIMITS } from "./limits.js";
import { ValidationError } from "./errors.js";

export function assertObjectBody(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ValidationError("Request body must be a JSON object.");
  }
}

/** Valid 24-hex ObjectId string (rejects 12-char strings that mongoose would otherwise accept). */
export function assertObjectId(value, field) {
  if (typeof value !== "string" || !/^[a-f0-9]{24}$/i.test(value) || !mongoose.isValidObjectId(value)) {
    throw new ValidationError(`${field} must be a valid id.`);
  }
  return value;
}

export function requiredText(value, field, max) {
  if (typeof value !== "string" || !value.trim()) {
    throw new ValidationError(`${field} is required and must be a non-empty string.`);
  }
  const trimmed = value.trim();
  if (trimmed.length > max) throw new ValidationError(`${field} must be at most ${max} characters.`);
  return trimmed;
}

export function optionalText(value, field, max) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") throw new ValidationError(`${field} must be a string.`);
  if (value.length > max) throw new ValidationError(`${field} must be at most ${max} characters.`);
  // Keep code indentation; only drop leading/trailing blank lines.
  return value.replace(/^\s*\n/, "").trimEnd();
}

export function validateRubricInput(body) {
  assertObjectBody(body);
  const title = requiredText(body.title, "title", LIMITS.rubricTitle);
  const assignmentInstructions = requiredText(
    body.assignmentInstructions,
    "assignmentInstructions",
    LIMITS.assignmentInstructions
  );
  if (!Array.isArray(body.criteria) || body.criteria.length === 0) {
    throw new ValidationError("criteria must be a non-empty array of { name, description }.");
  }
  if (body.criteria.length > LIMITS.criteriaMax) {
    throw new ValidationError(`criteria may contain at most ${LIMITS.criteriaMax} items.`);
  }
  const seen = new Set();
  const criteria = body.criteria.map((c, i) => {
    if (!c || typeof c !== "object" || Array.isArray(c)) {
      throw new ValidationError(`criteria[${i}] must be an object with name and description.`);
    }
    const name = requiredText(c.name, `criteria[${i}].name`, LIMITS.criterionName);
    const description = requiredText(c.description, `criteria[${i}].description`, LIMITS.criterionDescription);
    const key = name.toLowerCase();
    if (seen.has(key)) throw new ValidationError(`criteria names must be unique ("${name}" is repeated).`);
    seen.add(key);
    return { name, description };
  });
  return { title, criteria, assignmentInstructions };
}

export function validateSubmissionInput(body) {
  assertObjectBody(body);
  const rubricId = assertObjectId(body.rubricId, "rubricId");
  const projectName = requiredText(body.projectName, "projectName", LIMITS.projectName);
  const summary = requiredText(body.summary, "summary", LIMITS.summary);
  const codeExcerpt = optionalText(body.codeExcerpt, "codeExcerpt", LIMITS.codeExcerpt);
  return { rubricId, projectName, summary, codeExcerpt };
}

export function validateApproveInput(body) {
  assertObjectBody(body);
  return { finalFeedback: requiredText(body.finalFeedback, "finalFeedback", LIMITS.finalFeedback) };
}
