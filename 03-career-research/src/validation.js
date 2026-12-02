const TEXT_FIELDS = { targetRole: 100, experienceLevel: 60, location: 100 };
const MAX_SKILLS = 50;
const MAX_SKILL_LENGTH = 60;
export const DEFAULT_WEEKS = 4;
export const MAX_WEEKS = 24;

/**
 * Validates the body of POST /career/analyze.
 * Returns { ok: true, value } or { ok: false, errors }.
 */
export function validateCareerRequest(body) {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, errors: ["Request body must be a JSON object."] };
  }

  const errors = [];
  const value = {};

  for (const [field, max] of Object.entries(TEXT_FIELDS)) {
    const raw = body[field];
    if (raw === undefined || raw === null) {
      errors.push(`${field} is required.`);
    } else if (typeof raw !== "string") {
      errors.push(`${field} must be a string.`);
    } else if (!raw.trim()) {
      errors.push(`${field} must not be empty.`);
    } else if (raw.trim().length > max) {
      errors.push(`${field} must be at most ${max} characters.`);
    } else {
      value[field] = raw.trim();
    }
  }

  // currentSkills: required array of strings; an empty array means a beginner.
  const skills = body.currentSkills;
  if (skills === undefined || skills === null) {
    errors.push("currentSkills is required (use [] if you have no skills yet).");
  } else if (!Array.isArray(skills)) {
    errors.push("currentSkills must be an array of strings.");
  } else if (skills.length > MAX_SKILLS) {
    errors.push(`currentSkills can contain at most ${MAX_SKILLS} items.`);
  } else {
    const bad = skills.findIndex(
      (s) => typeof s !== "string" || !s.trim() || s.trim().length > MAX_SKILL_LENGTH
    );
    if (bad !== -1) {
      errors.push(
        `currentSkills[${bad}] must be a non-empty string of at most ${MAX_SKILL_LENGTH} characters.`
      );
    } else {
      // Trim and remove case-insensitive duplicates, keeping the first spelling.
      const seen = new Set();
      value.currentSkills = skills
        .map((s) => s.trim())
        .filter((s) => {
          const key = s.toLowerCase();
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
    }
  }

  // Bonus: optional weeksAvailable adapts the roadmap length.
  const weeks = body.weeksAvailable;
  if (weeks === undefined || weeks === null) {
    value.weeksAvailable = DEFAULT_WEEKS;
  } else if (typeof weeks !== "number" || !Number.isInteger(weeks) || weeks < 1 || weeks > MAX_WEEKS) {
    errors.push(`weeksAvailable must be a whole number from 1 to ${MAX_WEEKS}.`);
  } else {
    value.weeksAvailable = weeks;
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value };
}
