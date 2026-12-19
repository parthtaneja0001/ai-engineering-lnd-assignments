// Acceptance scenarios. Steps run in order and share a context (ctx) so later
// steps can use IDs / previews returned by earlier ones.
// ctx: { goals: { react, today, past, tooLong }, previews: {}, saved: {}, outsiderEmail }
import { SEED_USER } from "./seed.js";

export const DEFAULT_PORT = 4201;

const eq = (label, actual, expected) =>
  actual === expected ? [] : [`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`];

const confirmBody = (p, extra = {}) => ({
  goalId: p.goalId, goalVersion: p.goalVersion, generatedPlan: p.generatedPlan, previewId: p.previewId, days: p.days, ...extra,
});

const MAIN = [
  {
    name: "Sign up with the seeded email (already registered)",
    row: "Auth (StudyPilot cookies + X-StudyPilot header)",
    expected: "HTTP 409: email already registered, so the client signs in instead.",
    method: "POST", path: "/auth/signup", body: () => SEED_USER, expectStatus: 409,
  },
  {
    name: "Log in as the seeded learner",
    row: "Auth (StudyPilot cookies + X-StudyPilot header)",
    expected: "HTTP 200 and an HttpOnly session cookie.",
    method: "POST", path: "/auth/login", body: () => SEED_USER, expectStatus: 200,
  },
  {
    name: "Preview: React goal, deadline today+4, 1.5 h/day",
    row: "Goal four days after today, 1.5 hours/day",
    expected: "HTTP 200, days 5, availableHours 7.5, goalVersion = goal.updatedAt; a 5-day plan with practice + revision. No StudyPlan written.",
    method: "POST", path: "/plans/preview", body: (ctx) => ({ goalId: ctx.goals.react.id }), expectStatus: 200, model: true,
    verify: (res, ctx) => [
      ...eq("days", res.data.days, 5),
      ...eq("availableHours", res.data.availableHours, 7.5),
      ...eq("goalVersion", res.data.goalVersion, ctx.goals.react.updatedAt.toISOString()),
      ...eq("plan count change", ctx.delta, 0),
    ],
    after: (res, ctx) => { ctx.previews.first = res.data; },
  },
  {
    name: "Regenerate (second preview of the same goal)",
    row: "Preview and regenerate",
    expected: "HTTP 200 with a new draft (new previewId); StudyPlan count unchanged.",
    method: "POST", path: "/plans/preview", body: (ctx) => ({ goalId: ctx.goals.react.id }), expectStatus: 200, model: true,
    verify: (res, ctx) => [
      ...eq("plan count change", ctx.delta, 0),
      ...(res.data.previewId !== ctx.previews.first.previewId ? [] : ["previewId should differ"]),
    ],
    after: (res, ctx) => { ctx.previews.regenerated = res.data; },
  },
  {
    name: "Preview: deadline today (2 h/day)",
    row: "Deadline today",
    expected: "HTTP 200, days 1, availableHours 2; a one-day plan.",
    method: "POST", path: "/plans/preview", body: (ctx) => ({ goalId: ctx.goals.today.id }), expectStatus: 200, model: true,
    verify: (res, ctx) => [...eq("days", res.data.days, 1), ...eq("availableHours", res.data.availableHours, 2), ...eq("plan count change", ctx.delta, 0)],
  },
  {
    name: "Preview: past deadline (yesterday)",
    row: "Past deadline or over 30 days",
    expected: "HTTP 400 before any model call (no [planner] line in the server log for this goal).",
    method: "POST", path: "/plans/preview", body: (ctx) => ({ goalId: ctx.goals.past.id }), expectStatus: 400,
  },
  {
    name: "Preview: deadline today+30 (31 inclusive days)",
    row: "Past deadline or over 30 days",
    expected: "HTTP 400 (max 30 days) before any model call.",
    method: "POST", path: "/plans/preview", body: (ctx) => ({ goalId: ctx.goals.tooLong.id }), expectStatus: 400,
  },
  {
    name: "Preview: invalid goal ID",
    row: "Invalid ID / unknown ID",
    expected: "HTTP 400 (validated before any DB lookup).",
    method: "POST", path: "/plans/preview", body: () => ({ goalId: "not-an-id" }), expectStatus: 400,
  },
  {
    name: "Preview: unknown (well-formed) goal ID",
    row: "Invalid ID / unknown ID",
    expected: "HTTP 404.",
    method: "POST", path: "/plans/preview", body: () => ({ goalId: "64b000000000000000000000" }), expectStatus: 404,
  },
  {
    name: "Confirm the regenerated preview",
    row: "Confirm preview",
    expected: "HTTP 201: one StudyPlan with source \"ai\", the same goalId and the approved text. No model call.",
    method: "POST", path: "/plans/confirm", body: (ctx) => confirmBody(ctx.previews.regenerated), expectStatus: 201,
    verify: (res, ctx) => [
      ...eq("goalId", res.data.goalId, ctx.goals.react.id),
      ...eq("source", res.data.source, "ai"),
      ...eq("generatedPlan matches preview", res.data.generatedPlan, ctx.previews.regenerated.generatedPlan),
      ...eq("plan count change", ctx.delta, 1),
    ],
    after: (res, ctx) => { ctx.saved.first = res.data; },
    dbEvidence: (ctx) => ctx.saved.first._id,
  },
  {
    name: "Bonus: confirm the same preview again (double click / retry)",
    row: "Bonus: idempotent confirm",
    expected: "HTTP 200 with the SAME plan _id (Idempotent-Replay: true); count unchanged.",
    method: "POST", path: "/plans/confirm", body: (ctx) => confirmBody(ctx.previews.regenerated), expectStatus: 200,
    verify: (res, ctx) => [...eq("_id", res.data._id, ctx.saved.first._id), ...eq("plan count change", ctx.delta, 0)],
  },
  {
    name: "Confirm with blank text",
    row: "Confirm validation",
    expected: "HTTP 400; nothing saved.",
    method: "POST", path: "/plans/confirm", body: (ctx) => confirmBody(ctx.previews.first, { generatedPlan: "   ", previewId: undefined }), expectStatus: 400,
  },
  {
    name: "Confirm with 50,001 characters",
    row: "Confirm validation",
    expected: "HTTP 400 (limit is 50,000); nothing saved.",
    method: "POST", path: "/plans/confirm", body: (ctx) => confirmBody(ctx.previews.first, { generatedPlan: "x".repeat(50001), previewId: undefined }), expectStatus: 400,
  },
  {
    name: "Preview React again (before editing the goal)",
    row: "Goal edited after preview",
    expected: "HTTP 200; this preview's goalVersion will go stale in the next step.",
    method: "POST", path: "/plans/preview", body: (ctx) => ({ goalId: ctx.goals.react.id }), expectStatus: 200, model: true,
    after: (res, ctx) => { ctx.previews.beforeEdit = res.data; },
  },
  {
    name: "Edit the goal (hoursPerDay 1.5 -> 2)",
    row: "Goal edited after preview",
    expected: "HTTP 200; goal.updatedAt changes.",
    method: "PATCH", path: (ctx) => `/goals/${ctx.goals.react.id}`, body: () => ({ hoursPerDay: 2 }), expectStatus: 200,
  },
  {
    name: "Confirm the stale preview",
    row: "Goal edited after preview",
    expected: "HTTP 409 asking for a new preview; nothing saved.",
    method: "POST", path: "/plans/confirm", body: (ctx) => confirmBody(ctx.previews.beforeEdit), expectStatus: 409,
    verify: (res, ctx) => eq("plan count change", ctx.delta, 0),
  },
  {
    name: "Fresh preview after the edit",
    row: "Goal edited after preview",
    expected: "HTTP 200 with days 5 and availableHours 10 (5 x 2 h) and a new goalVersion.",
    method: "POST", path: "/plans/preview", body: (ctx) => ({ goalId: ctx.goals.react.id }), expectStatus: 200, model: true,
    verify: (res, ctx) => [
      ...eq("availableHours", res.data.availableHours, 10),
      ...(res.data.goalVersion !== ctx.previews.beforeEdit.goalVersion ? [] : ["goalVersion should change"]),
    ],
  },
  {
    name: "Another account previews the learner's goal",
    row: "Invalid ID / unknown ID (ownership)",
    expected: "HTTP 404: goals are scoped to their owner.",
    who: "outsider",
    method: "POST", path: "/plans/preview", body: (ctx) => ({ goalId: ctx.goals.react.id }), expectStatus: 404,
  },
  {
    name: "Legacy POST /api/plans/generate (backward compatible)",
    row: "Backward compatibility",
    expected: "HTTP 201: generates and saves in one step (old StudyPilot behaviour, same validation/502 handling).",
    method: "POST", path: "/plans/generate", body: (ctx) => ({ goalId: ctx.goals.today.id }), expectStatus: 201, model: true,
    verify: (res, ctx) => [...eq("source", res.data.source, "ai"), ...eq("plan count change", ctx.delta, 1)],
  },
];

const LOGIN = MAIN[1];
const failurePhase = (label) => [
  LOGIN,
  {
    name: `Preview with ${label}`,
    row: "Empty model answer / model failure",
    expected: "HTTP 502 with a generic message; no StudyPlan saved.",
    method: "POST", path: "/plans/preview", body: (ctx) => ({ goalId: ctx.goals.react.id }), expectStatus: 502,
    verify: (res, ctx) => eq("plan count change", ctx.delta, 0),
  },
  {
    name: `Legacy generate with ${label}`,
    row: "Empty model answer / model failure",
    expected: "HTTP 502; the one-step endpoint also saves nothing.",
    method: "POST", path: "/plans/generate", body: (ctx) => ({ goalId: ctx.goals.react.id }), expectStatus: 502,
    verify: (res, ctx) => eq("plan count change", ctx.delta, 0),
  },
];

export const PHASES = {
  main: { title: "Real Gemini model", steps: MAIN },
  "empty-output": { title: "Server started with PLANNER_FAULT=empty (model returns blank text)", steps: failurePhase("an empty model answer") },
  "provider-failure": { title: "Server started with GEMINI_MODEL=nonexistent-model (real provider error)", steps: failurePhase("a provider failure") },
};
