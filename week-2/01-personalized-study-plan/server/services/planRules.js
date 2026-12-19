// Pure, deterministic plan rules. No database, no model, no Express.
// Everything here is unit-tested independently of Gemini (test/planRules.test.js).

export const MAX_PLAN_DAYS = 30;
export const MAX_PLAN_CHARS = 50000; // matches StudyPlan.generatedPlan maxlength
const DAY_MS = 24 * 60 * 60 * 1000;

const OBJECT_ID = /^[a-f\d]{24}$/i;
const UUID = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
// Exactly the format produced by Date#toISOString(), e.g. 2026-12-19T10:20:30.123Z
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

export const isObjectId = (value) => typeof value === "string" && OBJECT_ID.test(value);
export const isUuid = (value) => typeof value === "string" && UUID.test(value);
export const isIsoTimestamp = (value) =>
  typeof value === "string" && ISO.test(value) && !Number.isNaN(Date.parse(value));

/** Milliseconds of 00:00 UTC on the calendar day containing `date`. */
export function utcDayStart(date) {
  const d = new Date(date);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/**
 * Inclusive UTC calendar days from today to the deadline.
 * Deadline today -> 1, deadline tomorrow -> 2, deadline yesterday -> 0.
 */
export function inclusiveUtcDays(deadline, now = new Date()) {
  return Math.round((utcDayStart(deadline) - utcDayStart(now)) / DAY_MS) + 1;
}

/** Total study hours, rounded to 2 decimals to avoid floating-point noise (1.1 * 3). */
export function totalHours(days, hoursPerDay) {
  return Math.round(days * hoursPerDay * 100) / 100;
}

/**
 * Validate the study window of a goal fetched from MongoDB.
 * Returns { ok: true, days, availableHours } or { ok: false, status: 400, error }.
 */
export function evaluateStudyWindow(goal, now = new Date()) {
  const deadline = new Date(goal?.deadline);
  const hoursPerDay = Number(goal?.hoursPerDay);
  if (Number.isNaN(deadline.getTime())) {
    return { ok: false, status: 400, error: "Study goal has no valid deadline" };
  }
  if (!Number.isFinite(hoursPerDay) || hoursPerDay <= 0 || hoursPerDay > 24) {
    return { ok: false, status: 400, error: "Study goal has no valid hoursPerDay" };
  }
  const days = inclusiveUtcDays(deadline, now);
  if (days < 1) {
    return { ok: false, status: 400, error: "Study goal deadline has already passed" };
  }
  if (days > MAX_PLAN_DAYS) {
    return {
      ok: false,
      status: 400,
      error: `AI plans support at most ${MAX_PLAN_DAYS} days (this goal needs ${days})`,
    };
  }
  return { ok: true, days, availableHours: totalHours(days, hoursPerDay) };
}

/** Validate POST /api/plans/preview body. Returns an error string or null. */
export function validatePreviewBody(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return "Request body must be a JSON object";
  if (!isObjectId(body.goalId)) return "A valid goal ID is required";
  return null;
}

/** Validate POST /api/plans/confirm body. Returns an error string or null. */
export function validateConfirmBody(body) {
  const base = validatePreviewBody(body);
  if (base) return base;
  const { goalVersion, generatedPlan, previewId, days } = body;
  if (!isIsoTimestamp(goalVersion)) return "goalVersion must be the ISO timestamp returned by preview";
  if (typeof generatedPlan !== "string" || !generatedPlan.trim()) return "generatedPlan must be non-blank text";
  if (generatedPlan.length > MAX_PLAN_CHARS) return `generatedPlan must be at most ${MAX_PLAN_CHARS} characters`;
  if (previewId !== undefined && !isUuid(previewId)) return "previewId must be the UUID returned by preview";
  if (days !== undefined && !(Number.isInteger(days) && days >= 1 && days <= MAX_PLAN_DAYS)) {
    return `days must be an integer from 1 to ${MAX_PLAN_DAYS}`;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Post-generation budget check. The prompt ASKS for exact day counts and time
// allocations; this code CHECKS them, because the model does not always comply.

const DURATION = /(\d+(?:\.\d+)?)\s*(minutes?|mins?|hours?|hrs?|h)\b/i;
const MIN_RANGE = /(\d+)\s*(?:min(?:utes?)?)?\s*(?:to|-|–)\s*(\d+)\s*min/i;
const CLOCK_RANGE = /(\d{1,2}):(\d{2})\s*(?:to|-|–)\s*(\d{1,2}):(\d{2})/;

/** Minutes allocated on one plan line (first duration only), or 0. */
export function lineMinutes(line) {
  let m = line.match(CLOCK_RANGE);
  if (m) return (Number(m[3]) * 60 + Number(m[4])) - (Number(m[1]) * 60 + Number(m[2]));
  m = line.match(MIN_RANGE);
  if (m) return Number(m[2]) - Number(m[1]);
  m = line.match(DURATION);
  if (!m) return 0;
  return /^h/i.test(m[2]) ? Number(m[1]) * 60 : Number(m[1]);
}

/**
 * Check generated plan text against the deterministic window.
 * @returns {{ ok: boolean, daySections: number, dayMinutes: number[], problems: string[] }}
 */
export function checkPlanBudget(text, days, hoursPerDay, toleranceMin = 5) {
  const sections = [];
  for (const raw of String(text).split("\n")) {
    const line = raw.trim().replace(/^[*#\s]+/, "");
    if (/^day\s+\d+\b/i.test(line)) {
      sections.push(0);
      continue;
    }
    if (!sections.length || /^total\b/i.test(line)) continue;
    sections[sections.length - 1] += lineMinutes(line);
  }
  const budget = hoursPerDay * 60;
  const problems = [];
  if (sections.length !== days) problems.push(`Plan has ${sections.length} day section(s); expected exactly ${days}.`);
  sections.forEach((minutes, i) => {
    if (minutes > 0 && Math.abs(minutes - budget) > toleranceMin) {
      problems.push(`Day ${i + 1} allocates ${minutes} min; the daily budget is ${budget} min.`);
    }
  });
  return { ok: problems.length === 0, daySections: sections.length, dayMinutes: sections, problems };
}
