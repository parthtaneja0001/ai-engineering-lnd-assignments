import { tool } from "langchain";
import * as z from "zod";
import { TavilySearch } from "@langchain/tavily";
import { calculateBundle, checkStock, filterProducts, searchProduct } from "./catalog.js";

/** Wraps a plain function as a logged tool returning JSON; errors become a structured result. */
function jsonTool(fn, config) {
  return tool(async (input) => {
    let output;
    try {
      output = fn(input);
    } catch (err) {
      output = { error: err.message };
    }
    console.log(`[tool] ${config.name} executed: input=${JSON.stringify(input)} → ${JSON.stringify(output).slice(0, 400)}`);
    return JSON.stringify(output);
  }, config);
}

const productName = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .describe('Product name as the user wrote it, e.g. "MacBook Air" or "Dell Inspiron".');

export const searchProductTool = jsonTool(({ productName: name }) => searchProduct(name), {
  name: "search_product",
  description:
    "Exact lookup of ONE product in OUR STORE catalogue by name. Returns its store price (INR), RAM, stock and availability. " +
    "Use for questions about a specific store product's price or details.",
  schema: z.object({ productName }),
});

export const filterProductsTool = jsonTool((input) => filterProducts(input), {
  name: "filter_products",
  description:
    "Filters OUR STORE catalogue by category with an optional inclusive maximum price and optional minimum RAM. " +
    "Returns every matching product with price and stock (including out-of-stock ones, flagged inStock=false). " +
    'Categories: "laptop", "accessories", or "all".',
  schema: z.object({
    category: z.string().trim().min(1).max(40).describe('"laptop", "accessories" or "all".'),
    maxPrice: z.number().nonnegative().optional().describe("Optional inclusive maximum store price in INR."),
    minRamGB: z.number().positive().max(256).optional().describe("Optional minimum RAM in GB, e.g. 16."),
  }),
});

export const checkStockTool = jsonTool(({ productName: name }) => checkStock(name), {
  name: "check_stock",
  description: "Checks whether ONE product is currently in stock in OUR STORE and how many units are available.",
  schema: z.object({ productName }),
});

export const bundlePriceTool = jsonTool((input) => calculateBundle(input), {
  name: "calculate_bundle_price",
  description:
    "Calculates the exact combined store price of several selected products with quantities, checks stock, " +
    "and optionally compares the total with a budget. Use it whenever the user wants more than one item together.",
  schema: z.object({
    items: z
      .array(
        z.object({
          productName,
          quantity: z.number().int().min(1).max(20).optional().describe("Units of this product; default 1."),
        })
      )
      .min(1)
      .max(10)
      .describe("Selected products."),
    budget: z.number().nonnegative().optional().describe("Optional total budget in INR to compare against."),
  }),
});

export const customTools = [searchProductTool, filterProductsTool, checkStockTool, bundlePriceTool];

/** External web search for market prices and specifications. Cannot see store stock. */
export function createSearchTool({ apiKey }) {
  return new TavilySearch({
    tavilyApiKey: apiKey,
    maxResults: 5,
    topic: "general",
    searchDepth: "basic",
  });
}
