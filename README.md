# AI Engineering — Week 1 Assignments

Six independent Express backends, each in its own folder with its own `package.json`, `.env.example`, `.gitignore`, README, tests and acceptance script.

| # | Assignment | Folder | Port | Key concepts |
| --- | --- | --- | --- | --- |
| 01 | AI Customer Support Assistant | [01-customer-support](01-customer-support/) | 3001 | Native Gemini SDK, policy context, tones |
| 02 | AI Interview Feedback System | [02-interview-evaluator](02-interview-evaluator/) | 3002 | LangChain `llm.invoke()`, rubric, injection resistance |
| 03 | AI Career Research Assistant | [03-career-research](03-career-research/) | 3003 | `createAgent` + Tavily, grounded sources |
| 04 | AI University Helpdesk Agent | [04-university-helpdesk](04-university-helpdesk/) | 3004 | Custom tool + Zod |
| 05 | AI Smart Expense Assistant | [05-expense-assistant](05-expense-assistant/) | 3005 | Four deterministic tools, multi-tool agent, guarded write tool |
| 06 | AI Shopping Advisor | [06-shopping-advisor](06-shopping-advisor/) | 3006 | Internal tools + Tavily, store vs external evidence |

## Requirements
- Node.js 22 or newer
- A Gemini API key (all assignments) and a Tavily API key (03 and 06)

## Quick start (any assignment)
```bash
cd 0X-<assignment>
npm install
cp .env.example .env    # fill in your keys and model name
npm test                # offline tests, no keys needed
npm start               # start the server
npm run acceptance      # in a second terminal: send all acceptance requests
```

## Shared conventions
- Keys come from environment variables only. `.env` is git-ignored; keys are never logged.
- Request fields are validated before any model call → **HTTP 400**. Failed or empty AI/agent responses → **HTTP 502** with a generic message. Success → **HTTP 200** `{ "response": "<non-empty string>" }`.
- Agents return only the final AI message text. Tool calls and results are printed in the terminal, never sent to the client.
- User text and web results are treated as data, not instructions.
- The model name is read from `GEMINI_MODEL`.

## Bonus challenges implemented
- 02: optional `referenceAnswer`
- 03: optional `weeksAvailable`
- 05: `add_expense` with positive-amount validation and explicit authorization (`authorizeChanges: true`) enforced in code
- 06: `calculate_bundle_price` for combined prices against a budget
