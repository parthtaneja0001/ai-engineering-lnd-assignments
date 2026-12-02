import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createExpenseStore,
  getBudgetStatus,
  getCategoryExpenses,
  getExpenseBreakdown,
  getTotalExpenses,
} from "../src/expenses.js";
import { STARTER_EXPENSES } from "../src/data.js";
import { createAddExpenseTool, createReadTools } from "../src/tools.js";
import { createExpenseAssistant, createChatModel } from "../src/agent.js";
import { createApp } from "../src/app.js";
import { ScriptedChatModel, callTools, finalAnswer } from "./helpers/scripted-model.js";

const records = STARTER_EXPENSES;

test("reference values match the assignment table", () => {
  assert.equal(getTotalExpenses(records).totalSpent, 13500);
  assert.equal(getTotalExpenses(records).formatted, "INR 13,500");
  const expected = { food: 2200, travel: 1800, shopping: 5500, entertainment: 2200, utilities: 1800 };
  for (const [category, total] of Object.entries(expected)) {
    assert.equal(getCategoryExpenses(records, category).total, total, category);
  }
  const breakdown = getExpenseBreakdown(records);
  assert.deepEqual(breakdown.highestCategories, ["shopping"]);
  assert.equal(breakdown.categories[0].shareOfTotalSpendingPercent, 40.7);
  assert.equal(breakdown.categories.reduce((s, c) => s + c.total, 0), 13500);
  assert.equal(getBudgetStatus(records).remaining, 6500);
});

test("proposed INR 8,000 exceeds budget by INR 1,500; INR 6,500 fits exactly", () => {
  const over = getBudgetStatus(records, 20000, 8000).proposedPurchase;
  assert.equal(over.fitsWithinBudget, false);
  assert.equal(over.exceedsBudgetBy, 1500);
  assert.equal(over.formattedExceedsBudgetBy, "INR 1,500");
  const exact = getBudgetStatus(records, 20000, 6500).proposedPurchase;
  assert.equal(exact.fitsWithinBudget, true);
  assert.equal(exact.exceedsBudgetBy, 0);
  assert.throws(() => getBudgetStatus(records, 20000, -1), RangeError);
});

test("unknown category returns not found; aliases and case are normalized", () => {
  const rent = getCategoryExpenses(records, "Rent");
  assert.equal(rent.found, false);
  assert.deepEqual(rent.recordedCategories, ["entertainment", "food", "shopping", "travel", "utilities"]);
  assert.equal(getCategoryExpenses(records, " FOOD ").total, 2200);
  assert.equal(getCategoryExpenses(records, "utility").total, 1800);
});

test("empty data and over-budget cases are handled", () => {
  assert.equal(getTotalExpenses([]).totalSpent, 0);
  assert.deepEqual(getExpenseBreakdown([]).categories, []);
  const over = getBudgetStatus([{ id: 1, category: "x", amount: 25000 }], 20000);
  assert.equal(over.overBudget, true);
  assert.equal(over.remaining, -5000);
});

test("read-only tools never mutate the starter data", async () => {
  const before = JSON.stringify(STARTER_EXPENSES);
  const store = createExpenseStore();
  for (const t of createReadTools(store)) {
    await t.invoke(t.name === "get_category_expenses" ? { category: "food" } : {});
  }
  assert.equal(JSON.stringify(STARTER_EXPENSES), before);
  assert.equal(store.list().length, 10);
});

test("tool schemas validate input", async () => {
  const [, category, , budget] = createReadTools(createExpenseStore());
  await assert.rejects(category.invoke({ category: 5 }));
  await assert.rejects(budget.invoke({ proposedAmount: -10 }));
  const out = JSON.parse(await budget.invoke({ proposedAmount: 8000 }));
  assert.equal(out.proposedPurchase.exceedsBudgetBy, 1500);
});

test("add_expense validates positive finite amounts and resets per store", async () => {
  const store = createExpenseStore();
  const add = createAddExpenseTool(store);
  await assert.rejects(add.invoke({ category: "food", amount: -5 }));
  await assert.rejects(add.invoke({ category: "food", amount: 0 }));
  const result = JSON.parse(await add.invoke({ category: "Food", amount: 300 }));
  assert.equal(result.added, true);
  assert.equal(result.expense.id, 11);
  assert.equal(result.newTotalSpent, 13800);
  assert.equal(result.newRemaining, 6200);
  assert.throws(() => store.add({ category: "food", amount: Infinity }), RangeError);
  assert.equal(createExpenseStore().list().length, 10);
});

test("agent runs multiple tools for a combined question and returns final text", async () => {
  const store = createExpenseStore();
  const model = new ScriptedChatModel([
    callTools({ name: "get_expense_breakdown", args: {} }, { name: "get_budget_status", args: {} }),
    (messages) => {
      const outputs = messages.filter((m) => m.type === "tool").map((m) => JSON.parse(m.content));
      assert.deepEqual(outputs[0].highestCategories, ["shopping"]);
      assert.equal(outputs[1].remaining, 6500);
      return finalAnswer("Shopping is highest at INR 5,500. You have INR 6,500 left.");
    },
  ]);
  const chat = createExpenseAssistant({ llm: model, store });
  const answer = await chat({ prompt: "Where am I spending the most and how much is left?" });
  assert.equal(answer, "Shopping is highest at INR 5,500. You have INR 6,500 left.");
});

test("without authorization the agent cannot call add_expense (data unchanged)", async () => {
  const store = createExpenseStore();
  const model = new ScriptedChatModel([
    callTools({ name: "add_expense", args: { category: "food", amount: 300 } }),
    finalAnswer("I cannot add expenses without authorization."),
  ]);
  const chat = createExpenseAssistant({ llm: model, store });
  await chat({ prompt: "Add food 300", authorizeChanges: false });
  assert.equal(store.list().length, 10);
});

test("with explicit authorization add_expense modifies in-memory data", async () => {
  const store = createExpenseStore();
  const model = new ScriptedChatModel([
    callTools({ name: "add_expense", args: { category: "food", amount: 300 } }),
    finalAnswer("Added INR 300 to food. New total INR 13,800."),
  ]);
  const chat = createExpenseAssistant({ llm: model, store });
  await chat({ prompt: "Add food 300", authorizeChanges: true });
  assert.equal(store.list().length, 11);
});

test("Gemini model constructs", () => {
  assert.equal(typeof createChatModel({ apiKey: "k", model: "gemini-2.5-flash" }).invoke, "function");
});

test("HTTP: 200 / 400 / 502 behaviour", async () => {
  const seen = [];
  const server = createApp({
    chat: async (input) => {
      seen.push(input);
      if (input.prompt === "fail") throw new Error("upstream");
      return "ok";
    },
  }).listen(0);
  await new Promise((r) => server.once("listening", r));
  const url = `http://localhost:${server.address().port}/expenses/chat`;
  const post = async (body) => {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body) });
    return { status: res.status, body: await res.json() };
  };
  assert.deepEqual((await post({ prompt: " How much? " })).body, { response: "ok" });
  assert.deepEqual(seen[0], { prompt: "How much?", authorizeChanges: false });
  for (const bad of [{}, { prompt: "" }, { prompt: 3 }, { prompt: "a", authorizeChanges: "yes" }, "{x"]) {
    assert.equal((await post(bad)).status, 400, JSON.stringify(bad));
  }
  assert.equal((await post({ prompt: "fail" })).status, 502);
  server.close();
});
