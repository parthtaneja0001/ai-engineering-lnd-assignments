import { STUDY_PLANNER_SYSTEM_PROMPT, buildStudyPlannerPrompt } from "../prompts/GoalPrompt.js";
import { MAX_PLAN_CHARS, checkPlanBudget } from "./planRules.js";

/** Thrown for any model/provider problem: call failure, empty or oversized output. */
export class PlannerError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = "PlannerError";
    this.cause = cause;
  }
}

/** Extract text from a LangChain AIMessage (`.text`, string content or content blocks). */
export function extractText(message) {
  if (!message) return "";
  if (typeof message.text === "string" && message.text.trim()) return message.text.trim();
  const { content } = message;
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === "string" ? part : part?.type === "text" || part?.text ? part.text ?? "" : ""))
      .join("")
      .trim();
  }
  return "";
}

async function invokeForText(llm, messages, goal, window, attempt) {
  let result;
  try {
    console.log(`[planner] invoking model for goal ${goal._id} (${window.days} days, ${window.availableHours} h, attempt ${attempt})`);
    result = await llm.invoke(messages);
  } catch (err) {
    throw new PlannerError("Model call failed", err);
  }
  const text = extractText(result);
  if (!text) throw new PlannerError("Model returned an empty plan");
  if (text.length > MAX_PLAN_CHARS) throw new PlannerError("Model returned an oversized plan");
  return text;
}

/**
 * Generate a plan with the given LangChain chat model. Never touches MongoDB.
 * The output is checked in code (day sections, per-day minutes). If it breaks the
 * budget, the model gets ONE corrective retry; whatever remains is reported in
 * `budgetCheck` so the student can see and edit it before confirming.
 * @returns {Promise<{ generatedPlan: string, budgetCheck: object }>}
 * @throws {PlannerError} model failure or empty/oversized output
 */
export async function generateStudyPlan(llm, goal, window, now = new Date()) {
  const messages = [
    { role: "system", content: STUDY_PLANNER_SYSTEM_PROMPT },
    { role: "user", content: buildStudyPlannerPrompt(goal, window, now) },
  ];
  let text = await invokeForText(llm, messages, goal, window, 1);
  let check = checkPlanBudget(text, window.days, goal.hoursPerDay);
  if (!check.ok) {
    console.log(`[planner] budget check failed: ${check.problems.join(" ")} Retrying once.`);
    let retry;
    try {
      retry = await invokeForText(llm, [
        ...messages,
        { role: "assistant", content: text },
        {
          role: "user",
          content: `Your plan breaks these hard limits:\n- ${check.problems.join("\n- ")}\n` +
            `Rewrite the whole plan with exactly ${window.days} day section(s), each allocating exactly ${goal.hoursPerDay * 60} minutes in total. Same format as before.`,
        },
      ], goal, window, 2);
    } catch (err) {
      // The first draft is still usable; keep it and report its problems.
      console.log(`[planner] corrective retry failed (${err.message}); keeping first draft.`);
    }
    if (retry) {
      const retryCheck = checkPlanBudget(retry, window.days, goal.hoursPerDay);
      if (retryCheck.problems.length <= check.problems.length) {
        text = retry;
        check = retryCheck;
      }
    }
  }
  return { generatedPlan: text, budgetCheck: { ok: check.ok, dayMinutes: check.dayMinutes, problems: check.problems } };
}
