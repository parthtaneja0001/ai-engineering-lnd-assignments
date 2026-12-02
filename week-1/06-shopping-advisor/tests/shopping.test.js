import { test } from "node:test";
import assert from "node:assert/strict";
import { tool } from "langchain";
import * as z from "zod";
import {
  calculateBundle,
  checkStock,
  filterProducts,
  parseRamGB,
  searchProduct,
} from "../src/catalog.js";
import { products } from "../src/data.js";
import {
  bundlePriceTool,
  checkStockTool,
  createSearchTool,
  customTools,
  filterProductsTool,
  searchProductTool,
} from "../src/tools.js";
import { createChatModel, createShoppingAdvisor, createShoppingAgent, SEARCH_FAILURE_NOTICE } from "../src/agent.js";
import { createApp } from "../src/app.js";
import { ScriptedChatModel, callTools, finalAnswer } from "./helpers/scripted-model.js";

const names = (r) => r.products.map((p) => p.name);

test("RAM strings are parsed safely", () => {
  assert.equal(parseRamGB("16GB"), 16);
  assert.equal(parseRamGB("8 gb"), 8);
  assert.equal(parseRamGB(undefined), null);
  assert.equal(parseRamGB("lots"), null);
});

test("search_product: exact, case-insensitive, partial, unknown and ambiguous", () => {
  assert.equal(searchProduct("MacBook Air").product.storePrice, 90000);
  assert.equal(searchProduct("macbook air").product.name, "MacBook Air");
  assert.equal(searchProduct("Macbook").product.name, "MacBook Air");
  assert.equal(searchProduct("asus vivobook laptop").product.name, "ASUS Vivobook");
  assert.equal(searchProduct("iPhone 15").found, false);
  const fake = [
    { id: 1, name: "Pro Mouse", category: "accessories", price: 1, stock: 1 },
    { id: 2, name: "Pro Keyboard", category: "accessories", price: 2, stock: 1 },
  ];
  const ambiguous = searchProduct("pro", fake);
  assert.equal(ambiguous.ambiguous, true);
  assert.deepEqual(ambiguous.candidates, ["Pro Mouse", "Pro Keyboard"]);
});

test("filter_products: maxPrice is inclusive and stock is disclosed", () => {
  const r = filterProducts({ category: "laptop", maxPrice: 60000 });
  assert.deepEqual(names(r), ["Lenovo IdeaPad", "ASUS Vivobook", "Dell Inspiron"]);
  assert.equal(r.outOfStockCount, 1);
  assert.equal(r.products.find((p) => p.name === "Dell Inspiron").inStock, false);
  assert.deepEqual(names(filterProducts({ category: "laptop", maxPrice: 59999 })), ["Lenovo IdeaPad", "ASUS Vivobook"]);
});

test("filter_products: RAM filter, accessories without RAM, aliases and unknown categories", () => {
  const r = filterProducts({ category: "Laptops", maxPrice: 60000, minRamGB: 16 });
  assert.deepEqual(names(r), ["ASUS Vivobook", "Dell Inspiron"]);
  assert.deepEqual(r.products.filter((p) => p.inStock).map((p) => p.name), ["ASUS Vivobook"]);
  assert.equal(filterProducts({ category: "accessories", minRamGB: 8 }).matchCount, 0);
  assert.equal(filterProducts({ category: "accessory" }).matchCount, 2);
  assert.equal(filterProducts({ category: "all", maxPrice: 3500 }).matchCount, 2);
  assert.equal(filterProducts({ category: "laptop", minRamGB: 32 }).matchCount, 0);
  assert.equal(filterProducts({ category: "phones" }).found, false);
  assert.throws(() => filterProducts({ category: "laptop", maxPrice: -1 }), RangeError);
});

test("check_stock reports out-of-stock Dell Inspiron", () => {
  const r = checkStock("Dell Inspiron");
  assert.equal(r.inStock, false);
  assert.equal(r.stock, 0);
  assert.equal(checkStock("ASUS Vivobook").inStock, true);
});

test("bonus bundle: totals, budget comparison and stock checks", () => {
  const ok = calculateBundle({
    items: [{ productName: "ASUS Vivobook" }, { productName: "Logitech Mouse" }, { productName: "Mechanical Keyboard" }],
    budget: 60000,
  });
  assert.equal(ok.total, 60000);
  assert.equal(ok.withinBudget, true);
  const over = calculateBundle({ items: [{ productName: "MacBook Air" }], budget: 60000 });
  assert.equal(over.exceedsBudgetBy, 30000);
  const stock = calculateBundle({ items: [{ productName: "Dell Inspiron" }, { productName: "MacBook Air", quantity: 4 }] });
  assert.deepEqual(stock.unavailableItems, ["Dell Inspiron", "MacBook Air"]);
  assert.equal(calculateBundle({ items: [{ productName: "iPhone" }] }).ok, false);
});

test("starter catalogue is never mutated", () => {
  const before = JSON.stringify(products);
  filterProducts({ category: "all" });
  calculateBundle({ items: [{ productName: "Logitech Mouse", quantity: 3 }] });
  assert.equal(JSON.stringify(products), before);
});

test("tool schemas validate arguments", async () => {
  await assert.rejects(searchProductTool.invoke({ productName: 5 }));
  await assert.rejects(filterProductsTool.invoke({ category: "laptop", maxPrice: -5 }));
  await assert.rejects(filterProductsTool.invoke({ category: "laptop", minRamGB: 0 }));
  await assert.rejects(bundlePriceTool.invoke({ items: [] }));
  await assert.rejects(bundlePriceTool.invoke({ items: [{ productName: "Logitech Mouse", quantity: 1.5 }] }));
  const ok = JSON.parse(await checkStockTool.invoke({ productName: "Dell Inspiron" }));
  assert.equal(ok.inStock, false);
});

test("real Tavily tool and Gemini model construct; tool names are distinct", () => {
  const search = createSearchTool({ apiKey: "test" });
  assert.equal(search.name, "tavily_search");
  const allNames = [...customTools, search].map((t) => t.name);
  assert.equal(new Set(allNames).size, allNames.length);
  assert.equal(typeof createChatModel({ apiKey: "k", model: "gemini-2.5-flash" }).invoke, "function");
});

function fakeSearch(response, log) {
  return tool(
    async ({ query }) => {
      log.push(query);
      return response;
    },
    { name: "tavily_search", description: "web search", schema: z.object({ query: z.string() }) }
  );
}

test("internal query uses store tools only, no web search", async () => {
  const searches = [];
  const model = new ScriptedChatModel([
    callTools({ name: "search_product", args: { productName: "MacBook Air" } }),
    finalAnswer("The MacBook Air costs INR 90,000 in our store and is in stock."),
  ]);
  const agent = createShoppingAgent({ llm: model, tools: [...customTools, fakeSearch({ results: [] }, searches)] });
  const answer = await createShoppingAdvisor({ agent })("Price of MacBook Air?");
  assert.equal(answer, "The MacBook Air costs INR 90,000 in our store and is in stock.");
  assert.equal(searches.length, 0);
});

test("comparison uses internal tool + Tavily; fabricated links removed", async () => {
  const searches = [];
  const results = { results: [{ title: "ASUS Vivobook 16 price", url: "https://www.example-shop.in/asus-vivobook-16", content: "Rs 52,990" }] };
  const model = new ScriptedChatModel([
    callTools(
      { name: "search_product", args: { productName: "ASUS Vivobook" } },
      { name: "tavily_search", args: { query: "ASUS Vivobook 16GB price India" } }
    ),
    finalAnswer(
      "Store price: INR 55,000. Online: about INR 52,990 (https://www.example-shop.in/asus-vivobook-16) and INR 50,000 (https://invented.example.com/deal). Exact model may differ."
    ),
  ]);
  const agent = createShoppingAgent({ llm: model, tools: [...customTools, fakeSearch(results, searches)] });
  const answer = await createShoppingAdvisor({ agent })("Compare ASUS Vivobook with online prices");
  assert.deepEqual(searches, ["ASUS Vivobook 16GB price India"]);
  assert.match(answer, /https:\/\/www\.example-shop\.in\/asus-vivobook-16/);
  assert.ok(!answer.includes("invented.example.com"));
});

test("failed external search is disclosed", async () => {
  const model = new ScriptedChatModel([
    callTools({ name: "tavily_search", args: { query: "q" } }),
    finalAnswer("I could not find online prices."),
  ]);
  const agent = createShoppingAgent({ llm: model, tools: [...customTools, fakeSearch({ error: "quota" }, [])] });
  const answer = await createShoppingAdvisor({ agent })("Compare online");
  assert.ok(answer.startsWith(SEARCH_FAILURE_NOTICE));
});

test("HTTP: 200 / 400 / 502 behaviour", async () => {
  let calls = 0;
  const server = createApp({
    chat: async (p) => {
      calls += 1;
      if (p === "fail") throw new Error("upstream");
      return "ok";
    },
  }).listen(0);
  await new Promise((r) => server.once("listening", r));
  const url = `http://localhost:${server.address().port}/shopping/chat`;
  const post = async (body) => {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body) });
    return { status: res.status, body: await res.json() };
  };
  assert.deepEqual((await post({ prompt: "hi" })).body, { response: "ok" });
  for (const bad of [{}, { prompt: "" }, { prompt: [] }, "{x"]) {
    assert.equal((await post(bad)).status, 400, JSON.stringify(bad));
  }
  assert.equal(calls, 1);
  assert.equal((await post({ prompt: "fail" })).status, 502);
  server.close();
});
