/**
 * Deterministic business logic. All arithmetic happens here in JavaScript,
 * never in the language model. Functions take the expense records as input
 * and never mutate them.
 */
import { CURRENCY, MONTHLY_BUDGET, STARTER_EXPENSES } from "./data.js";

const round2 = (n) => Math.round(n * 100) / 100;
const pct = (part, whole) => (whole === 0 ? 0 : Math.round((part / whole) * 1000) / 10);
const inrFormatter = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
export const formatINR = (n) => `${CURRENCY} ${inrFormatter.format(n)}`;

/** Common alternative names mapped to recorded category names. */
const CATEGORY_ALIASES = {
  foods: "food",
  meal: "food",
  meals: "food",
  dining: "food",
  travelling: "travel",
  traveling: "travel",
  trip: "travel",
  trips: "travel",
  shop: "shopping",
  utility: "utilities",
};

export function normalizeCategory(category) {
  const key = String(category ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  return CATEGORY_ALIASES[key] ?? key;
}

/** Total spent across all records. */
export function getTotalExpenses(records) {
  const total = round2(records.reduce((sum, e) => sum + e.amount, 0));
  return { currency: CURRENCY, totalSpent: total, formatted: formatINR(total), transactionCount: records.length };
}

/** Sums amounts per category (accumulating amounts, not counting records). */
function groupByCategory(records) {
  const groups = new Map();
  for (const e of records) {
    const g = groups.get(e.category) ?? { category: e.category, total: 0, transactionCount: 0 };
    g.total = round2(g.total + e.amount);
    g.transactionCount += 1;
    groups.set(e.category, g);
  }
  return groups;
}

export function listCategories(records) {
  return [...groupByCategory(records).keys()].sort();
}

/** Spending for one category, or a not-found result listing recorded categories. */
export function getCategoryExpenses(records, category) {
  const normalized = normalizeCategory(category);
  const group = groupByCategory(records).get(normalized);
  if (!group) {
    return {
      found: false,
      requestedCategory: String(category ?? ""),
      message: `No expenses are recorded in the category "${String(category ?? "").trim()}".`,
      recordedCategories: listCategories(records),
    };
  }
  const { totalSpent } = getTotalExpenses(records);
  return {
    found: true,
    currency: CURRENCY,
    category: group.category,
    total: group.total,
    formatted: formatINR(group.total),
    transactionCount: group.transactionCount,
    shareOfTotalSpendingPercent: pct(group.total, totalSpent),
  };
}

/** Spending grouped by category, sorted from highest to lowest, with ties reported. */
export function getExpenseBreakdown(records) {
  const { totalSpent } = getTotalExpenses(records);
  const categories = [...groupByCategory(records).values()]
    .sort((a, b) => b.total - a.total || a.category.localeCompare(b.category))
    .map((g) => ({
      category: g.category,
      total: g.total,
      formatted: formatINR(g.total),
      transactionCount: g.transactionCount,
      shareOfTotalSpendingPercent: pct(g.total, totalSpent),
    }));
  const max = categories[0]?.total;
  const min = categories.at(-1)?.total;
  return {
    currency: CURRENCY,
    totalSpent,
    formattedTotal: formatINR(totalSpent),
    categories,
    highestCategories: categories.filter((c) => c.total === max).map((c) => c.category),
    lowestCategories: categories.filter((c) => c.total === min).map((c) => c.category),
  };
}

/**
 * Budget, total and remaining balance. With an optional proposedAmount it
 * also calculates whether that extra spend fits and by how much it exceeds.
 */
export function getBudgetStatus(records, budget = MONTHLY_BUDGET, proposedAmount) {
  const { totalSpent } = getTotalExpenses(records);
  const remaining = round2(budget - totalSpent);
  const result = {
    currency: CURRENCY,
    monthlyBudget: budget,
    totalSpent,
    remaining,
    formatted: {
      monthlyBudget: formatINR(budget),
      totalSpent: formatINR(totalSpent),
      remaining: formatINR(remaining),
    },
    percentOfBudgetUsed: pct(totalSpent, budget),
    overBudget: remaining < 0,
  };

  if (proposedAmount !== undefined && proposedAmount !== null) {
    if (typeof proposedAmount !== "number" || !Number.isFinite(proposedAmount) || proposedAmount <= 0) {
      throw new RangeError("proposedAmount must be a positive finite number.");
    }
    const remainingAfter = round2(remaining - proposedAmount);
    result.proposedPurchase = {
      amount: proposedAmount,
      formattedAmount: formatINR(proposedAmount),
      remainingAfterPurchase: remainingAfter,
      formattedRemainingAfterPurchase: formatINR(remainingAfter),
      fitsWithinBudget: remainingAfter >= 0,
      exceedsBudgetBy: remainingAfter < 0 ? round2(-remainingAfter) : 0,
      formattedExceedsBudgetBy: formatINR(remainingAfter < 0 ? round2(-remainingAfter) : 0),
    };
  }
  return result;
}

/**
 * In-memory expense store. Read-only operations return copies; only add()
 * changes data, and changes are lost when the server restarts.
 */
export function createExpenseStore({ initial = STARTER_EXPENSES, budget = MONTHLY_BUDGET } = {}) {
  const records = initial.map((e) => ({ ...e }));

  return {
    budget,
    list: () => records.map((e) => ({ ...e })),
    add({ category, amount }) {
      const normalized = normalizeCategory(category);
      if (!/^[a-z][a-z &-]{0,39}$/.test(normalized)) {
        throw new RangeError("category must be 1-40 letters (spaces, & and - allowed).");
      }
      if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
        throw new RangeError("amount must be a positive finite number.");
      }
      const expense = {
        id: records.reduce((max, e) => Math.max(max, e.id), 0) + 1,
        category: normalized,
        amount: round2(amount),
      };
      records.push(expense);
      return { ...expense };
    },
  };
}
