import { loadConfig } from "./config.js";
import { createChatModel, createExpenseAssistant } from "./agent.js";
import { createExpenseStore } from "./expenses.js";
import { createApp } from "./app.js";

let config;
try {
  config = loadConfig();
} catch (err) {
  console.error(`[config] ${err.message}`);
  process.exit(1);
}

const llm = createChatModel({ apiKey: config.geminiApiKey, model: config.geminiModel });
// In-memory data: any added expense is lost when the server restarts.
const store = createExpenseStore();
const chat = createExpenseAssistant({ llm, store });

createApp({ chat }).listen(config.port, () => {
  console.log(`[expenses] Gemini API key loaded: yes (value hidden). Model: ${config.geminiModel}`);
  console.log("[expenses] Tools: get_total_expenses, get_category_expenses, get_expense_breakdown, get_budget_status (+ add_expense when authorized)");
  console.log(`[expenses] Listening on http://localhost:${config.port}`);
  console.log("[expenses] POST /expenses/chat");
});
