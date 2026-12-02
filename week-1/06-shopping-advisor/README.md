# Assignment 06 — AI Shopping Advisor and Market Comparison Agent

A LangChain agent that combines **internal catalogue tools** (search, filter, stock, plus a bonus bundle calculator) with **Tavily** web search for external price comparisons. Store facts and external findings are always kept apart.

## Tech
Node.js 22+, Express 5, `langchain` (`createAgent`, `tool`), `@langchain/google` (`ChatGoogle`), `@langchain/tavily` (`TavilySearch`), `zod`, dotenv.

## Setup and run
```bash
cd 06-shopping-advisor
npm install
cp .env.example .env        # add GEMINI_API_KEY, GEMINI_MODEL, TAVILY_API_KEY
npm start                   # http://localhost:3006
```

| Command | Purpose |
| --- | --- |
| `npm start` / `npm run dev` | Start the server |
| `npm run tools:demo` | Run the custom tools directly (no AI) |
| `npm test` | Offline tests (no keys needed) |
| `npm run acceptance` | All acceptance prompts against the running server → `outputs/acceptance-results.md` |

## Tools
| Tool | Type | Input | Responsibility |
| --- | --- | --- | --- |
| `search_product` | Custom | `productName: string` | Exact/partial name lookup in the store; returns store price, RAM, stock. Reports ambiguous or unknown names. |
| `filter_products` | Custom | `category: string`, `maxPrice?: number ≥ 0`, `minRamGB?: number > 0` | Category/budget/RAM filter in JS. **`maxPrice` is inclusive.** Returns all matches with `inStock` flags and counts. |
| `check_stock` | Custom | `productName: string` | Availability and units in stock |
| `calculate_bundle_price` | Custom (**bonus**) | `items: [{ productName, quantity? }]`, `budget?` | Exact combined price, stock sufficiency, within budget / exceeds by |
| `tavily_search` | External | `query` | Current market prices and specifications (never store stock) |

Business rules (`src/catalog.js`):
- RAM is stored as a string ("16GB"). `parseRamGB` converts it safely; products without RAM (accessories) cannot satisfy a RAM filter.
- Product names are matched case- and punctuation-insensitively ("macbook" → MacBook Air).
- Out-of-stock products are returned with `inStock:false` so they can be disclosed, but the agent must not present them as purchasable.
- The catalogue is never mutated.

## Endpoint

### `POST /shopping/chat`
```json
{ "prompt": "I am a software engineering student looking for a laptop within 60000 with at least 16GB RAM. What should I buy from your store?" }
```
`prompt`: required non-empty string, ≤1000 characters.

HTTP 200:
```json
{ "response": "I recommend the ASUS Vivobook: store price INR 55,000, 16GB RAM, in stock (5 units). The Dell Inspiron (INR 60,000, 16GB) also matches your budget and RAM needs but is currently out of stock." }
```
| Status | When |
| --- | --- |
| 400 | Missing/blank/non-string prompt, malformed JSON |
| 502 | Agent/model failure or empty final answer |

## Evidence rules (system prompt + code)
| Claim type | Source |
| --- | --- |
| Store price / stock / RAM / recommendations | Custom tools only |
| Online prices / external specs | `tavily_search` only, and only when a comparison or market research is requested |
| General knowledge ("What is an operating system?") | Direct answer, no tools |

- Answers label **"Store price"** separately from **"Online prices found"** and warn that the catalogue has no exact model numbers, CPU or storage, so comparisons may not be like-for-like and listed prices are not confirmed current.
- **Links are checked in code**: every URL in the final answer must appear in the Tavily results for that request, otherwise it is removed. If the answer cites no retrieved URL, the real sources are appended.
- If Tavily fails, the response starts with an explicit note that no external prices were verified.
- Bundles use `calculate_bundle_price`, so totals are computed in JS.
- Tool executions and the full agent trace are logged, so you can confirm that internal queries do **not** trigger web search.

### Acceptance prompts (`scripts/cases.js`)
| Prompt | Expected |
| --- | --- |
| Price of MacBook Air? | INR 90,000 via `search_product` |
| Laptops under or equal to INR 60,000? | Lenovo, ASUS, Dell; Dell disclosed out of stock |
| Is Dell Inspiron available? | Out of stock |
| Available 16GB laptop within INR 60,000 | ASUS Vivobook |
| Compare ASUS Vivobook with online prices | Internal tool + Tavily; links; model uncertainty |
| Laptop and accessories within INR 60,000 | Multiple lookups + bundle total |
| What is an operating system? | Direct answer, no tools |
| Do you sell the iPhone 15? | Not in catalogue |
| Missing prompt | HTTP 400 |

Screenshots of responses and terminal tool logs are in `screenshots/`.

## Testing
`npm test` — 13 offline tests: RAM parsing, name lookup (exact/partial/unknown/ambiguous), inclusive `maxPrice` (60,000 included, 59,999 excludes Dell), RAM and category filters, stock, bundle totals/budget/stock, no mutation, Zod validation, real-tool construction, the agent loop for an internal-only query (no web search), comparison with fabricated-link removal, search-failure disclosure, and HTTP 200/400/502.

## Structure
```
src/server.js  app.js  config.js  validation.js  data.js  catalog.js  tools.js  agent.js  agent-utils.js
scripts/tools-demo.js  scripts/cases.js  scripts/run-acceptance.js
tests/shopping.test.js  tests/helpers/scripted-model.js
```
