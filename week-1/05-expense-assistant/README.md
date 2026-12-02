# Assignment 05 — AI Smart Expense Assistant

A multi-tool LangChain agent that answers natural-language questions about spending. **All arithmetic is done in JavaScript** inside four custom Zod tools. Gemini only chooses tools and explains the results. Bonus: an `add_expense` tool protected by explicit authorization enforced in application code.

## Tech
Node.js 22+, Express 5, `langchain` (`createAgent`, `tool`), `@langchain/google` (`ChatGoogle`), `zod`, dotenv. No web search.

## Setup and run
```bash
cd 05-expense-assistant
npm install
cp .env.example .env        # add GEMINI_API_KEY and GEMINI_MODEL
npm start                   # http://localhost:3005
```

| Command | Purpose |
| --- | --- |
| `npm start` / `npm run dev` | Start the server |
| `npm run tools:demo` | Run every tool directly (no AI) and print the numbers |
| `npm test` | Offline tests (no key needed) |
| `npm run acceptance` | All acceptance prompts against a **freshly started** server → `outputs/acceptance-results.md` |

## Tools
| Tool | Input (Zod) | Output (JSON, computed in JS) |
| --- | --- | --- |
| `get_total_expenses` | `{}` | total spent, formatted, transaction count |
| `get_category_expenses` | `{ category: string }` | category total, count, share %, or `found:false` + recorded categories |
| `get_expense_breakdown` | `{}` | per-category totals sorted high→low, shares, highest/lowest (ties reported) |
| `get_budget_status` | `{ proposedAmount?: positive number }` | budget, total, remaining, % used; with `proposedAmount`: balance after it, `fitsWithinBudget`, `exceedsBudgetBy` |
| `add_expense` *(bonus)* | `{ category: string, amount: positive number }` | new expense, new total and remaining, note that it resets on restart |

`get_budget_status` was extended with an optional `proposedAmount` (as the guide allows), so "Can I spend another INR 8,000?" is answered with JavaScript arithmetic, never by the model.

Reference values (verified by tests and `npm run tools:demo`):

| Category | Amount (INR) |
| --- | ---: |
| Food | 2,200 |
| Travel | 1,800 |
| Shopping | 5,500 |
| Entertainment | 2,200 |
| Utilities | 1,800 |
| **Total** | **13,500** |
| **Remaining** | **6,500** |

## Endpoint

### `POST /expenses/chat`
```json
{ "prompt": "Where am I spending the most money and how much budget is left?" }
```
| Field | Rules |
| --- | --- |
| `prompt` | required non-empty string, ≤1000 chars |
| `authorizeChanges` | **bonus**, optional boolean. Only `true` allows `add_expense` for this request |

HTTP 200:
```json
{ "response": "Shopping is your highest spending category at INR 5,500 (40.7% of spending). You have spent INR 13,500 of your INR 20,000 budget, leaving INR 6,500. Suggestion: reducing discretionary shopping would free up the most money." }
```
| Status | When |
| --- | --- |
| 400 | Missing/blank/non-string prompt, non-boolean `authorizeChanges`, malformed JSON |
| 502 | Agent/model failure or empty final answer |

## Design
- **Deterministic business logic** (`src/expenses.js`): `reduce`/grouping functions over the records. They are pure, never mutate the starter array, and the same data always gives the same numbers. Unknown categories (e.g. "rent") consistently return `found:false` with the recorded categories.
- **Four independent tools** registered with one agent. The prompt requires every number to come from a tool result and forbids model arithmetic. Combined questions lead to several tool calls; there is no keyword routing.
- **Grounded suggestions**: advice must be based on `get_expense_breakdown` (actual categories and shares) and labelled as a suggestion, separate from facts.
- **Bonus authorization is enforced in code, not by the prompt.** The app builds two agents over the same in-memory store: a read-only agent (4 tools) and a write-enabled agent (5 tools). The write agent is used **only** when the request body contains `"authorizeChanges": true`. Without it, `add_expense` does not exist for the model; a test proves that even if the model tries to call it, the data is unchanged. Amounts must be positive and finite (Zod + JS checks). Data is in memory, so **changes reset on restart**.
- **Tool logs**: every execution prints `[tool] <name> executed: input=... → output`, plus the full agent trace.

### Acceptance prompts (`scripts/cases.js`)
| Prompt | Expected |
| --- | --- |
| How much have I spent? | INR 13,500 |
| How much did I spend on food? | INR 2,200 |
| Which category is highest? | Shopping |
| How much budget remains? | INR 6,500 |
| Can I spend another INR 8,000? | Exceeds budget by INR 1,500 |
| How can I reduce expenses? | Suggestions grounded in the breakdown |
| How much did I spend on rent? | No recorded category |
| Combined: highest + remaining | Multiple tools |
| Bonus: add expense without authorization | Refused, explains `authorizeChanges` |
| Bonus: add expense with authorization | Added; new total INR 13,800 |
| Empty prompt | HTTP 400 |

Note: the authorized add changes in-memory data, so restart the server before running the acceptance suite again.

## Testing
`npm test` — 12 offline tests: reference totals, the 8,000 over-budget case and exact-budget edge, unknown category and aliases, empty data, no mutation, Zod validation, add_expense validation, the real agent loop with multiple tool calls, the authorization boundary (both ways), and HTTP 200/400/502.

## Structure
```
src/server.js  app.js  config.js  validation.js  data.js  expenses.js  tools.js  agent.js  agent-utils.js
scripts/tools-demo.js  scripts/cases.js  scripts/run-acceptance.js
tests/expenses.test.js  tests/helpers/scripted-model.js
```
