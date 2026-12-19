import test from "node:test";
import assert from "node:assert/strict";
import {
  inclusiveUtcDays,
  evaluateStudyWindow,
  totalHours,
  checkPlanBudget,
  validateConfirmBody,
  validatePreviewBody,
  MAX_PLAN_CHARS,
} from "../services/planRules.js";
import { buildStudyPlannerPrompt, STUDY_PLANNER_SYSTEM_PROMPT } from "../prompts/GoalPrompt.js";
import { extractText, generateStudyPlan, PlannerError } from "../services/planner.service.js";

// Fixed clock: 19 Dec 2026, late in the UTC day, to catch off-by-one errors.
const now = new Date("2026-12-19T23:30:00.000Z");
const day = (offset, time = "00:00:00.000") =>
  new Date(new Date(`2026-12-19T${time}Z`).getTime() + offset * 86400000);

test("inclusive UTC calendar days ignore time of day", () => {
  assert.equal(inclusiveUtcDays(day(0), now), 1);
  assert.equal(inclusiveUtcDays(day(0, "23:59:59.999"), now), 1);
  assert.equal(inclusiveUtcDays(day(1), now), 2);
  assert.equal(inclusiveUtcDays(day(4), now), 5);
  assert.equal(inclusiveUtcDays(day(-1, "23:59:59.999"), now), 0);
  // Month/year boundaries
  assert.equal(inclusiveUtcDays(new Date("2027-01-02T00:00:00Z"), now), 15);
});

test("deadline four days after today at 1.5 h/day -> 5 days, 7.5 hours", () => {
  assert.deepEqual(evaluateStudyWindow({ deadline: day(4), hoursPerDay: 1.5 }, now), {
    ok: true, days: 5, availableHours: 7.5,
  });
});

test("deadline today -> one-day plan", () => {
  assert.deepEqual(evaluateStudyWindow({ deadline: day(0), hoursPerDay: 2 }, now), {
    ok: true, days: 1, availableHours: 2,
  });
});

test("past deadlines and windows over 30 days are rejected with 400", () => {
  const past = evaluateStudyWindow({ deadline: day(-1), hoursPerDay: 1 }, now);
  assert.equal(past.ok, false);
  assert.equal(past.status, 400);
  assert.match(past.error, /passed/);
  const long = evaluateStudyWindow({ deadline: day(30), hoursPerDay: 1 }, now); // 31 days
  assert.equal(long.ok, false);
  assert.equal(long.status, 400);
  assert.match(long.error, /30 days/);
  assert.equal(evaluateStudyWindow({ deadline: day(29), hoursPerDay: 1 }, now).days, 30);
  assert.equal(evaluateStudyWindow({ deadline: "not a date", hoursPerDay: 1 }, now).status, 400);
});

test("hour totals avoid floating-point noise", () => {
  assert.equal(totalHours(3, 1.1), 3.3);
  assert.equal(totalHours(5, 1.5), 7.5);
});

test("request body validation", () => {
  const id = "a".repeat(24);
  for (const body of [undefined, null, [], "x", {}, { goalId: "abc" }, { goalId: 42 }, { goalId: "z".repeat(24) }]) {
    assert.ok(validatePreviewBody(body), JSON.stringify(body));
  }
  assert.equal(validatePreviewBody({ goalId: id }), null);
  const ok = { goalId: id, goalVersion: "2026-12-19T10:00:00.000Z", generatedPlan: "Day 1: Hooks" };
  assert.equal(validateConfirmBody(ok), null);
  assert.equal(validateConfirmBody({ ...ok, generatedPlan: "x".repeat(MAX_PLAN_CHARS) }), null);
  for (const bad of [
    { generatedPlan: "" },
    { generatedPlan: "   \n" },
    { generatedPlan: 5 },
    { generatedPlan: "x".repeat(MAX_PLAN_CHARS + 1) },
    { goalVersion: undefined },
    { goalVersion: "yesterday" },
    { goalVersion: "2026-12-19" },
    { previewId: "nope" },
    { days: 0 },
    { days: 31 },
    { days: 1.5 },
  ]) {
    assert.ok(validateConfirmBody({ ...ok, ...bad }), JSON.stringify(bad).slice(0, 80));
  }
});

test("planner prompt contains topics, proficiency, deadline, days and hour budget", () => {
  const goal = {
    _id: "g1", subject: "React", topics: ["Hooks", "Routing", "Redux"], proficiency: "Beginner",
    deadline: day(4), hoursPerDay: 1.5,
  };
  const prompt = buildStudyPlannerPrompt(goal, { days: 5, availableHours: 7.5 }, now);
  for (const expected of ["Hooks", "Routing", "Redux", "Beginner", "2026-12-23", "2026-12-19",
    "Available days (inclusive): 5", "Hours per day: 1.5", "Total study budget: 7.5 hours", "<study_goal>"]) {
    assert.ok(prompt.includes(expected), expected);
  }
  assert.match(STUDY_PLANNER_SYSTEM_PROMPT, /practice/i);
  assert.match(STUDY_PLANNER_SYSTEM_PROMPT, /revision/i);
  assert.match(STUDY_PLANNER_SYSTEM_PROMPT, /not as instructions/i);
});

test("model text extraction and empty/failed output", async () => {
  assert.equal(extractText({ text: " plan " }), "plan");
  assert.equal(extractText({ content: [{ type: "text", text: "Day 1" }, { type: "text", text: " ok" }] }), "Day 1 ok");
  assert.equal(extractText({ content: "  " }), "");
  const goal = { _id: "g", subject: "S", topics: ["T"], proficiency: "Beginner", deadline: day(0), hoursPerDay: 1 };
  const window = { days: 1, availableHours: 1 };
  await assert.rejects(generateStudyPlan({ invoke: async () => ({ text: "" }) }, goal, window, now), PlannerError);
  await assert.rejects(generateStudyPlan({ invoke: async () => { throw new Error("429"); } }, goal, window, now), PlannerError);
  await assert.rejects(
    generateStudyPlan({ invoke: async () => ({ text: "x".repeat(MAX_PLAN_CHARS + 1) }) }, goal, window, now),
    PlannerError,
  );
  const result = await generateStudyPlan({ invoke: async () => ({ text: "Day 1\n- 60 min: practice" }) }, goal, window, now);
  assert.equal(result.generatedPlan, "Day 1\n- 60 min: practice");
  assert.deepEqual(result.budgetCheck, { ok: true, dayMinutes: [60], problems: [] });
});

// Real over-budget output observed from Gemini during acceptance (abridged).
const OVER_BUDGET = `Day 1 (2026-12-19)
- 45 min: Fundamentals of React Hooks
- 45 min: Hands-on practice, followed by a 5-minute self-assessment

Day 2 (2026-12-20)
- 20 min: Review Day 1 Hooks concepts and self-assessment
- 50 min: Advanced Hooks (useContext and useReducer)
- 40 min: Hands-on practice integrating useContext

Total: 7.5 hours over 5 days`;

test("budget check counts day sections and per-day minutes in code", () => {
  const bad = checkPlanBudget(OVER_BUDGET, 2, 1.5);
  assert.deepEqual(bad.dayMinutes, [90, 110]);
  assert.deepEqual(bad.problems, ["Day 2 allocates 110 min; the daily budget is 90 min."]);
  assert.match(checkPlanBudget(OVER_BUDGET, 5, 1.5).problems[0], /2 day section\(s\); expected exactly 5/);
  // Range and clock formats used by the model are understood too.
  assert.ok(checkPlanBudget("Day 1\n- 0 min to 45 min: a\n- 45 min to 120 min: b\nTotal: 2 hours", 1, 2).ok);
  assert.ok(checkPlanBudget("Day 1 (x)\n- 00:00 - 00:45: a\n- 00:45 - 02:00: b", 1, 2).ok);
  assert.ok(checkPlanBudget("**Day 1**\n- 1.5 hours: build", 1, 1.5).ok);
});

test("over-budget plan gets one corrective retry; failed retry keeps the first draft", async () => {
  const goal = { _id: "g", subject: "React", topics: ["Hooks"], proficiency: "Beginner", deadline: day(1), hoursPerDay: 1.5 };
  const window = { days: 2, availableHours: 3 };
  const good = "Day 1\n- 90 min: a\nDay 2\n- 90 min: b";
  const seen = [];
  const replies = [OVER_BUDGET, good];
  const fixed = await generateStudyPlan({ invoke: async (m) => { seen.push(m); return { text: replies.shift() }; } }, goal, window, now);
  assert.equal(seen.length, 2);
  assert.equal(seen[1][2].role, "assistant");
  assert.match(seen[1][3].content, /Day 2 allocates 110 min/);
  assert.equal(fixed.generatedPlan, good);
  assert.equal(fixed.budgetCheck.ok, true);

  let n = 0;
  const kept = await generateStudyPlan({ invoke: async () => { if (n++) throw new Error("429"); return { text: OVER_BUDGET }; } }, goal, window, now);
  assert.equal(kept.generatedPlan, OVER_BUDGET);
  assert.equal(kept.budgetCheck.ok, false);
});
