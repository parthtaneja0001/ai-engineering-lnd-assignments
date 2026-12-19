import { randomUUID } from "node:crypto";
import StudyGoal from "../models/StudyGoal.js";
import StudyPlan from "../models/StudyPlan.js";
import { llm as defaultLlm } from "../services/llm.service.js";
import { generateStudyPlan, PlannerError } from "../services/planner.service.js";
import { evaluateStudyWindow, validateConfirmBody, validatePreviewBody } from "../services/planRules.js";

// Generation (preview) and persistence (confirm) are deliberately separate:
//   preview  = validate -> fetch goal -> JS date rules -> model    (no DB write)
//   confirm  = validate -> fetch goal -> version + date rules -> DB (no model)

const modelFor = (req) => req.app.locals.llm ?? defaultLlm;
const nowFor = (req) => req.app.locals.now?.() ?? new Date();

class DbError extends Error {
  constructor(cause) {
    super("Database error");
    this.name = "DbError";
    this.cause = cause;
  }
}

/** Run a MongoDB operation, tagging any failure as a database error (-> 500). */
async function db(operation) {
  try {
    return await operation();
  } catch (err) {
    throw new DbError(err);
  }
}

function fail(res, err, context) {
  if (err instanceof PlannerError) {
    console.error(`[${context}] model failure: ${err.message}${err.cause ? ` (${err.cause.name})` : ""}`);
    return res.status(502).json({ error: "The AI planner could not produce a plan. Please try again." });
  }
  console.error(`[${context}] database error: ${err.cause?.name ?? err.name}`);
  return res.status(500).json({ error: "A database error occurred. Please try again." });
}

/** Shared: fetch the owner's goal and evaluate the study window. Sends 404/400 itself. */
async function loadPlannableGoal(req, res) {
  const goal = await db(() => StudyGoal.findOne({ _id: req.body.goalId, owner: req.owner }));
  if (!goal) {
    res.status(404).json({ error: "Study goal not found" });
    return null;
  }
  const window = evaluateStudyWindow(goal, nowFor(req));
  if (!window.ok) {
    res.status(window.status).json({ error: window.error });
    return null;
  }
  return { goal, window };
}

/** POST /api/plans/preview { goalId } -> 200 draft, never writes to MongoDB. */
export async function previewPlan(req, res) {
  const invalid = validatePreviewBody(req.body);
  if (invalid) return res.status(400).json({ error: invalid });
  try {
    const loaded = await loadPlannableGoal(req, res);
    if (!loaded) return;
    const { goal, window } = loaded;
    const { generatedPlan, budgetCheck } = await generateStudyPlan(modelFor(req), goal, window, nowFor(req));
    return res.json({
      goalId: goal.id,
      days: window.days,
      availableHours: window.availableHours,
      goalVersion: goal.updatedAt.toISOString(),
      previewId: randomUUID(),
      generatedPlan,
      budgetCheck,
    });
  } catch (err) {
    return fail(res, err, "preview");
  }
}

/**
 * POST /api/plans/confirm { goalId, goalVersion, generatedPlan, previewId?, days? }
 * Saves the student-approved draft. Never calls the model.
 */
export async function confirmPlan(req, res) {
  const invalid = validateConfirmBody(req.body);
  if (invalid) return res.status(400).json({ error: invalid });
  const { goalId, goalVersion, generatedPlan, previewId, days } = req.body;
  try {
    // Bonus idempotency: the same previewId confirmed twice returns the first plan.
    if (previewId) {
      const replay = await replayed(req, res, previewId);
      if (replay) return;
    }
    const loaded = await loadPlannableGoal(req, res);
    if (!loaded) return;
    const { goal, window } = loaded;
    if (goal.updatedAt.toISOString() !== goalVersion) {
      return res.status(409).json({
        error: "This goal changed after the preview. Generate a new preview before saving.",
        currentGoalVersion: goal.updatedAt.toISOString(),
      });
    }
    if (days !== undefined && days !== window.days) {
      return res.status(409).json({
        error: `The preview was for ${days} day(s) but ${window.days} remain. Generate a new preview before saving.`,
      });
    }
    let plan;
    try {
      plan = await StudyPlan.create({
        owner: req.owner,
        goalId: goal._id,
        title: `AI Study Plan: ${goal.subject}`.slice(0, 120),
        generatedPlan,
        source: "ai",
        previewId,
        tasks: [],
      });
    } catch (err) {
      // Concurrent duplicate confirm lost the race on the unique index: return the winner.
      if (err?.code === 11000 && previewId && (await replayed(req, res, previewId))) return;
      throw new DbError(err);
    }
    return res.status(201).json(plan);
  } catch (err) {
    return fail(res, err, "confirm");
  }

  async function replayed(req, res, id) {
    const existing = await db(() => StudyPlan.findOne({ owner: req.owner, previewId: id }));
    if (!existing) return false;
    if (existing.goalId.toString() !== goalId || existing.generatedPlan !== generatedPlan) {
      res.status(409).json({ error: "This preview was already saved with different content. Generate a new preview." });
    } else {
      res.set("Idempotent-Replay", "true").status(200).json(existing);
    }
    return true;
  }
}

/**
 * Legacy POST /api/plans/generate { goalId } -> 201 saved plan (one step, no review).
 * Kept for backward compatibility with older StudyPilot clients, but rebuilt from the
 * same validation + planner pieces so it gets the same 400/404/502/500 behaviour.
 */
export async function generatePlan(req, res) {
  const invalid = validatePreviewBody(req.body);
  if (invalid) return res.status(400).json({ error: invalid });
  try {
    const loaded = await loadPlannableGoal(req, res);
    if (!loaded) return;
    const { goal, window } = loaded;
    const { generatedPlan } = await generateStudyPlan(modelFor(req), goal, window, nowFor(req));
    const plan = await db(() =>
      StudyPlan.create({
        owner: req.owner,
        goalId: goal._id,
        title: `AI Study Plan: ${goal.subject}`.slice(0, 120),
        generatedPlan,
        source: "ai",
        tasks: [],
      }),
    );
    return res.status(201).json(plan);
  } catch (err) {
    return fail(res, err, "generate");
  }
}
