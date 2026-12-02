import { tool } from "langchain";
import * as z from "zod";
import {
  getBudgetStatus,
  getCategoryExpenses,
  getExpenseBreakdown,
  getTotalExpenses,
} from "./expenses.js";

function logTool(name, input, output) {
  console.log(`[tool] ${name} executed: input=${JSON.stringify(input)} → ${JSON.stringify(output)}`);
}

/** Wraps a plain function as a logged tool returning JSON. Errors become a structured result. */
function jsonTool(fn, config) {
  return tool(async (input) => {
    let output;
    try {
      output = fn(input);
    } catch (err) {
      output = { error: err.message };
    }
    logTool(config.name, input, output);
    return JSON.stringify(output);
  }, config);
}

/** The four required read-only tools, bound to one expense store. */
export function createReadTools(store) {
  const getTotalExpensesTool = jsonTool(() => getTotalExpenses(store.list()), {
    name: "get_total_expenses",
    description: "Returns the total amount spent this month across all categories (INR) and the number of transactions.",
    schema: z.object({}),
  });

  const getCategoryExpensesTool = jsonTool(({ category }) => getCategoryExpenses(store.list(), category), {
    name: "get_category_expenses",
    description:
      "Returns the total spent in ONE category (INR), its transaction count and its share of total spending. " +
      "Returns found=false with the list of recorded categories when no expenses exist for that category.",
    schema: z.object({
      category: z
        .string()
        .trim()
        .min(1)
        .max(40)
        .describe('A single spending category in lowercase, for example "food", "travel" or "rent".'),
    }),
  });

  const getExpenseBreakdownTool = jsonTool(() => getExpenseBreakdown(store.list()), {
    name: "get_expense_breakdown",
    description:
      "Returns spending grouped by category, sorted from highest to lowest, with each category's total, share of spending, " +
      "and the highest and lowest categories. Use it to compare categories or to ground saving suggestions.",
    schema: z.object({}),
  });

  const getBudgetStatusTool = jsonTool(
    ({ proposedAmount }) => getBudgetStatus(store.list(), store.budget, proposedAmount),
    {
      name: "get_budget_status",
      description:
        "Returns the monthly budget, total spent, remaining balance and percent of budget used. " +
        "Optionally pass proposedAmount to calculate whether an extra purchase fits in the budget, the balance after it, " +
        "and by how much it would exceed the budget.",
      schema: z.object({
        proposedAmount: z
          .number()
          .positive()
          .optional()
          .describe("Optional extra amount in INR the user is considering spending."),
      }),
    }
  );

  return [getTotalExpensesTool, getCategoryExpensesTool, getExpenseBreakdownTool, getBudgetStatusTool];
}

/**
 * Bonus write tool. It is only given to the agent for requests where the
 * client explicitly set authorizeChanges=true (enforced in app code, not by
 * the prompt), so the model cannot modify data without authorization.
 */
export function createAddExpenseTool(store) {
  return jsonTool(
    ({ category, amount }) => {
      const expense = store.add({ category, amount });
      const total = getTotalExpenses(store.list());
      const budget = getBudgetStatus(store.list(), store.budget);
      return {
        added: true,
        expense,
        newTotalSpent: total.totalSpent,
        newRemaining: budget.remaining,
        formatted: { newTotalSpent: total.formatted, newRemaining: budget.formatted.remaining },
        note: "Stored in server memory only. Changes reset when the server restarts.",
      };
    },
    {
      name: "add_expense",
      description:
        "Records a NEW expense in the in-memory data. Only use it when the user explicitly asks to add or record an expense " +
        "and gives both the category and the amount.",
      schema: z.object({
        category: z.string().trim().min(1).max(40).describe('Expense category in lowercase, e.g. "food".'),
        amount: z.number().positive().max(10_000_000).describe("Expense amount in INR; must be a positive number."),
      }),
    }
  );
}
