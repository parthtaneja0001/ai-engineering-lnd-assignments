/**
 * Deterministic store business logic: lookups, filtering, stock and bundle
 * pricing are computed in JavaScript. The model only explains the results.
 */
import { CURRENCY, products as CATALOG } from "./data.js";

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
export const formatINR = (n) => `${CURRENCY} ${inr.format(n)}`;

/** "16GB" → 16, "8 GB" → 8, missing/invalid → null. */
export function parseRamGB(ram) {
  if (typeof ram !== "string") return null;
  const match = ram.trim().match(/^(\d+(?:\.\d+)?)\s*gb$/i);
  return match ? Number(match[1]) : null;
}

export function normalizeText(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Words that describe a request rather than identify a product. */
const STOPWORDS = new Set([
  "the", "a", "an", "of", "for", "price", "cost", "laptop", "laptops", "notebook", "store", "your", "buy", "is", "in", "stock",
]);

/** Public view of a product, with explicit availability. */
export function describeProduct(p) {
  const ramGB = parseRamGB(p.ram);
  return {
    id: p.id,
    name: p.name,
    category: p.category,
    storePrice: p.price,
    formattedStorePrice: formatINR(p.price),
    ram: p.ram ?? null,
    ramGB,
    stock: p.stock,
    inStock: p.stock > 0,
    availability: p.stock > 0 ? `In stock (${p.stock} units)` : "Out of stock - not available to buy now",
  };
}

/**
 * Finds one product by name: exact (case/punctuation-insensitive) match first,
 * then products whose name contains every identifying word of the query.
 * Returns { status: "found" | "ambiguous" | "not_found", ... }.
 */
export function findProduct(productName, catalog = CATALOG) {
  const query = normalizeText(productName);
  if (!query) return { status: "not_found", matches: [] };

  const exact = catalog.filter((p) => normalizeText(p.name) === query);
  if (exact.length === 1) return { status: "found", product: exact[0] };

  const tokens = query.split(" ").filter((t) => !STOPWORDS.has(t));
  if (tokens.length === 0) return { status: "not_found", matches: [] };

  const matches = catalog.filter((p) => {
    const nameTokens = normalizeText(p.name).split(" ");
    const joined = nameTokens.join("");
    return tokens.every((t) => nameTokens.includes(t) || joined.includes(t));
  });
  if (matches.length === 1) return { status: "found", product: matches[0] };
  if (matches.length > 1) return { status: "ambiguous", matches };
  return { status: "not_found", matches: [] };
}

/** search_product: full store details for one product. */
export function searchProduct(productName, catalog = CATALOG) {
  const result = findProduct(productName, catalog);
  if (result.status === "found") return { found: true, source: "store catalogue", product: describeProduct(result.product) };
  if (result.status === "ambiguous") {
    return {
      found: false,
      ambiguous: true,
      message: `"${productName}" matches several products. Ask the user which one they mean.`,
      candidates: result.matches.map((p) => p.name),
    };
  }
  return {
    found: false,
    message: `No product named "${productName}" exists in the store catalogue.`,
    catalogueProducts: catalog.map((p) => p.name),
  };
}

/** check_stock: availability only. */
export function checkStock(productName, catalog = CATALOG) {
  const result = findProduct(productName, catalog);
  if (result.status !== "found") return searchProduct(productName, catalog);
  const p = describeProduct(result.product);
  return {
    found: true,
    source: "store catalogue",
    name: p.name,
    stock: p.stock,
    inStock: p.inStock,
    availability: p.availability,
  };
}

const CATEGORY_ALIASES = {
  laptop: "laptop",
  laptops: "laptop",
  notebook: "laptop",
  notebooks: "laptop",
  accessory: "accessories",
  accessories: "accessories",
  all: "all",
  any: "all",
};

/**
 * filter_products: category (or "all"), inclusive maxPrice, optional minimum
 * RAM. Out-of-stock matches are returned with stock metadata so they can be
 * disclosed, but are flagged as not purchasable.
 */
export function filterProducts({ category, maxPrice, minRamGB } = {}, catalog = CATALOG) {
  const key = normalizeText(category);
  const normalized = CATEGORY_ALIASES[key] ?? key;
  const knownCategories = [...new Set(catalog.map((p) => p.category))];
  if (normalized !== "all" && !knownCategories.includes(normalized)) {
    return {
      found: false,
      message: `The store has no category "${category}".`,
      knownCategories,
    };
  }
  if (maxPrice !== undefined && (typeof maxPrice !== "number" || !Number.isFinite(maxPrice) || maxPrice < 0)) {
    throw new RangeError("maxPrice must be a non-negative finite number.");
  }
  if (minRamGB !== undefined && (typeof minRamGB !== "number" || !Number.isFinite(minRamGB) || minRamGB <= 0)) {
    throw new RangeError("minRamGB must be a positive finite number.");
  }

  const matches = catalog
    .filter((p) => normalized === "all" || p.category === normalized)
    .filter((p) => maxPrice === undefined || p.price <= maxPrice) // inclusive budget
    .filter((p) => {
      if (minRamGB === undefined) return true;
      const ram = parseRamGB(p.ram);
      return ram !== null && ram >= minRamGB; // products without RAM info cannot satisfy a RAM filter
    })
    .sort((a, b) => a.price - b.price)
    .map(describeProduct);

  return {
    found: true,
    source: "store catalogue",
    criteria: {
      category: normalized,
      maxPrice: maxPrice ?? null,
      minRamGB: minRamGB ?? null,
    },
    matchCount: matches.length,
    inStockCount: matches.filter((p) => p.inStock).length,
    outOfStockCount: matches.filter((p) => !p.inStock).length,
    products: matches,
    note: "Products with inStock=false match the criteria but cannot be purchased right now.",
  };
}

/**
 * Bonus: combined price of selected products and quantities, checked against
 * an optional budget and current stock.
 */
export function calculateBundle({ items, budget } = {}, catalog = CATALOG) {
  if (!Array.isArray(items) || items.length === 0) throw new RangeError("items must be a non-empty array.");
  if (budget !== undefined && (typeof budget !== "number" || !Number.isFinite(budget) || budget < 0)) {
    throw new RangeError("budget must be a non-negative finite number.");
  }

  const problems = [];
  const lines = [];
  for (const { productName, quantity = 1 } of items) {
    if (!Number.isInteger(quantity) || quantity < 1) {
      problems.push(`Invalid quantity for "${productName}".`);
      continue;
    }
    const found = findProduct(productName, catalog);
    if (found.status === "ambiguous") {
      problems.push(`"${productName}" is ambiguous: ${found.matches.map((p) => p.name).join(", ")}.`);
      continue;
    }
    if (found.status === "not_found") {
      problems.push(`"${productName}" is not in the store catalogue.`);
      continue;
    }
    const p = found.product;
    const lineTotal = p.price * quantity;
    lines.push({
      name: p.name,
      unitPrice: p.price,
      quantity,
      lineTotal,
      formattedLineTotal: formatINR(lineTotal),
      stock: p.stock,
      enoughStock: p.stock >= quantity,
    });
  }
  if (problems.length > 0) return { ok: false, problems };

  const total = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const result = {
    ok: true,
    source: "store catalogue",
    lines,
    total,
    formattedTotal: formatINR(total),
    allItemsAvailable: lines.every((l) => l.enoughStock),
    unavailableItems: lines.filter((l) => !l.enoughStock).map((l) => l.name),
  };
  if (budget !== undefined) {
    result.budget = budget;
    result.withinBudget = total <= budget;
    result.remainingBudget = Math.max(budget - total, 0);
    result.exceedsBudgetBy = Math.max(total - budget, 0);
    result.formatted = {
      budget: formatINR(budget),
      remainingBudget: formatINR(result.remainingBudget),
      exceedsBudgetBy: formatINR(result.exceedsBudgetBy),
    };
  }
  return result;
}
