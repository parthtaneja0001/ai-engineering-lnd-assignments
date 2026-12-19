import mongoose from "mongoose";
import { BadRequestError } from "../services/errors.js";
import { EXPERIENCE_LEVELS, LIMITS } from "../models/InterviewProfile.js";
import { RUBRICS, REVIEW_LIMITS } from "../models/AnswerReview.js";

function body(req) {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    throw new BadRequestError("Request body must be a JSON object.");
  }
  return req.body;
}

function requiredString(value, field, max) {
  if (typeof value !== "string" || !value.trim()) throw new BadRequestError(`${field} is required and must be a non-empty string.`);
  const trimmed = value.trim();
  if (trimmed.length > max) throw new BadRequestError(`${field} must be at most ${max} characters.`);
  return trimmed;
}

export function validateObjectId(value, field = "profileId") {
  if (typeof value !== "string" || !mongoose.isValidObjectId(value) || !/^[0-9a-f]{24}$/i.test(value)) {
    throw new BadRequestError(`${field} must be a valid 24-character id.`);
  }
  return value;
}

export function validateProfileInput(req) {
  const b = body(req);
  const role = requiredString(b.role, "role", LIMITS.role);
  if (role.length < 2) throw new BadRequestError("role must be at least 2 characters.");
  if (!EXPERIENCE_LEVELS.includes(b.experienceLevel)) {
    throw new BadRequestError(`experienceLevel must be one of: ${EXPERIENCE_LEVELS.join(", ")}.`);
  }
  if (!Array.isArray(b.topics)) throw new BadRequestError("topics must be a non-empty array of strings.");
  const topics = [...new Set(b.topics.map((t) => requiredString(t, "each topic", LIMITS.topic)))];
  if (topics.length === 0) throw new BadRequestError("topics must contain at least one topic.");
  if (topics.length > LIMITS.topics) throw new BadRequestError(`topics can contain at most ${LIMITS.topics} entries.`);
  return { role, experienceLevel: b.experienceLevel, topics };
}

export function validateGenerateInput(req) {
  const b = body(req);
  const profileId = validateObjectId(b.profileId);
  const { questionCount } = b;
  if (!Number.isInteger(questionCount) || questionCount < 1 || questionCount > 10) {
    throw new BadRequestError("questionCount must be an integer from 1 to 10.");
  }
  return { profileId, questionCount };
}

export function validateReviewInput(req) {
  const b = body(req);
  const profileId = validateObjectId(b.profileId);
  const question = requiredString(b.question, "question", REVIEW_LIMITS.question);
  const answer = requiredString(b.answer, "answer", REVIEW_LIMITS.answer);
  const rubric = b.rubric === undefined ? "conceptual" : b.rubric;
  if (!RUBRICS.includes(rubric)) throw new BadRequestError(`rubric must be one of: ${RUBRICS.join(", ")}.`);
  return { profileId, question, answer, rubric };
}
