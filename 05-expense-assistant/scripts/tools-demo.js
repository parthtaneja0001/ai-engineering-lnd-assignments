/**
 * Calls each business function / tool directly (no AI) and prints the results,
 * so the numbers can be compared with the reference table.
 * Run: npm run tools:demo
 */
import { createExpenseStore } from "../src/expenses.js";
import { createReadTools } from "../src/tools.js";

const store = createExpenseStore();
const [total, category, breakdown, budget] = createReadTools(store);

await total.invoke({});
await category.invoke({ category: "food" });
await category.invoke({ category: "rent" });
await breakdown.invoke({});
await budget.invoke({});
await budget.invoke({ proposedAmount: 8000 });
try {
  await budget.invoke({ proposedAmount: -5 });
} catch (err) {
  console.log(`[demo] Negative proposedAmount rejected by Zod schema: ${err.name}`);
}
