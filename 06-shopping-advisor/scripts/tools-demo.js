/**
 * Calls each custom tool directly (no AI) to verify the business rules.
 * Run: npm run tools:demo
 */
import { bundlePriceTool, checkStockTool, filterProductsTool, searchProductTool } from "../src/tools.js";

await searchProductTool.invoke({ productName: "MacBook Air" });
await searchProductTool.invoke({ productName: "iPhone 15" });
await filterProductsTool.invoke({ category: "laptop", maxPrice: 60000 });
await filterProductsTool.invoke({ category: "laptop", maxPrice: 60000, minRamGB: 16 });
await filterProductsTool.invoke({ category: "accessories", minRamGB: 8 });
await checkStockTool.invoke({ productName: "Dell Inspiron" });
await bundlePriceTool.invoke({ items: [{ productName: "ASUS Vivobook" }, { productName: "Logitech Mouse" }], budget: 60000 });
try {
  await filterProductsTool.invoke({ category: "laptop", maxPrice: -1 });
} catch (err) {
  console.log(`[demo] Negative maxPrice rejected by Zod schema: ${err.name}`);
}
