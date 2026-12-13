import type {
  CategoryTotal,
  DuplicateGroup,
  FinancialInsight,
  MonthStats,
  Subscription,
  Transaction,
} from "./types";
import { categoryConfig, SPENDING_CATEGORIES } from "./categories";
import {
  addMonthsToKey,
  daysInMonthKey,
  monthKeyOf,
  monthLabel,
  parseISODate,
  roundCurrency,
} from "./utils";

export const MONTHLY_BUDGET = 2750;

export function isExpense(transaction: Transaction): boolean {
  return transaction.amount < 0 && transaction.category !== "Transfers";
}

export function getMonthTransactions(transactions: Transaction[], monthKey: string): Transaction[] {
  return transactions.filter((transaction) => monthKeyOf(transaction.date) === monthKey);
}

export function getMonthStats(
  transactions: Transaction[],
  monthKey: string,
): MonthStats {
  const monthTransactions = getMonthTransactions(transactions, monthKey);
  const expenses = monthTransactions.filter(isExpense);
  const income = monthTransactions.filter((transaction) => transaction.amount > 0);
  const totalExpenses = roundCurrency(
    expenses.reduce((sum, transaction) => sum + Math.abs(transaction.amount), 0),
  );
  const totalIncome = roundCurrency(
    income.reduce((sum, transaction) => sum + transaction.amount, 0),
  );

  const totals = new Map<string, { total: number; count: number }>();
  for (const transaction of expenses) {
    const existing = totals.get(transaction.category) ?? { total: 0, count: 0 };
    existing.total += Math.abs(transaction.amount);
    existing.count += 1;
    totals.set(transaction.category, existing);
  }

  const categoryTotals: CategoryTotal[] = Array.from(totals.entries())
    .map(([category, value]) => ({
      category: category as CategoryTotal["category"],
      total: roundCurrency(value.total),
      share: totalExpenses ? (value.total / totalExpenses) * 100 : 0,
      count: value.count,
    }))
    .sort((a, b) => b.total - a.total);

  const topCategory = categoryTotals[0] ?? null;
  const topDiscretionary =
    categoryTotals.find((item) => item.category !== "Housing") ?? topCategory;
  const biggestExpense =
    expenses.length > 0
      ? expenses.reduce((largest, transaction) =>
          Math.abs(transaction.amount) > Math.abs(largest.amount) ? transaction : largest,
        )
      : null;

  const now = new Date();
  const isCurrentMonth = monthKey === monthKeyOf(now);
  const elapsedDays = isCurrentMonth
    ? now.getDate()
    : Math.min(
        daysInMonthKey(monthKey),
        Math.max(
          1,
          ...monthTransactions.map((transaction) => parseISODate(transaction.date).getDate()),
        ),
      );

  return {
    monthKey,
    expenses: totalExpenses,
    income: totalIncome,
    net: roundCurrency(totalIncome - totalExpenses),
    transactionCount: monthTransactions.length,
    categoryTotals,
    topCategory,
    topDiscretionary,
    biggestExpense,
    dailyAverage: roundCurrency(totalExpenses / Math.max(1, elapsedDays)),
    savingsRate: totalIncome ? ((totalIncome - totalExpenses) / totalIncome) * 100 : 0,
  };
}

export interface DailyPoint {
  day: number;
  label: string;
  spent: number;
  cumulative: number;
  budgetLine: number;
  weekly?: boolean;
}

export function buildDailySeries(transactions: Transaction[], monthKey: string, budget: number): DailyPoint[] {
  const days = daysInMonthKey(monthKey);
  const [year, month] = monthKey.split("-").map(Number);
  const monthTransactions = getMonthTransactions(transactions, monthKey);
  const today = new Date();
  const isCurrentMonth = monthKey === monthKeyOf(today);

  const spentByDay = new Map<number, number>();
  for (const transaction of monthTransactions.filter(isExpense)) {
    const day = parseISODate(transaction.date).getDate();
    spentByDay.set(day, (spentByDay.get(day) ?? 0) + Math.abs(transaction.amount));
  }

  const maxDay = isCurrentMonth ? today.getDate() : days;
  const points: DailyPoint[] = [];
  let cumulative = 0;

  for (let day = 1; day <= maxDay; day += 1) {
    const spent = roundCurrency(spentByDay.get(day) ?? 0);
    cumulative = roundCurrency(cumulative + spent);
    points.push({
      day,
      label: new Intl.DateTimeFormat("en-IE", { day: "numeric", month: "short" }).format(
        new Date(year, month - 1, day),
      ),
      spent,
      cumulative,
      budgetLine: roundCurrency((budget / days) * day),
    });
  }

  return points;
}

export function buildWeeklySeries(
  transactions: Transaction[],
  monthKey: string,
  budget: number,
): DailyPoint[] {
  const days = daysInMonthKey(monthKey);
  const monthTransactions = getMonthTransactions(transactions, monthKey);
  const today = new Date();
  const isCurrentMonth = monthKey === monthKeyOf(today);
  const maxDay = isCurrentMonth ? today.getDate() : days;

  const buckets = new Map<number, number>();
  for (const transaction of monthTransactions.filter(isExpense)) {
    const day = parseISODate(transaction.date).getDate();
    const bucket = Math.ceil(day / 7);
    buckets.set(bucket, (buckets.get(bucket) ?? 0) + Math.abs(transaction.amount));
  }

  const points: DailyPoint[] = [];
  let cumulative = 0;
  const bucketCount = Math.ceil(maxDay / 7);

  for (let bucket = 1; bucket <= bucketCount; bucket += 1) {
    const startDay = (bucket - 1) * 7 + 1;
    const endDay = Math.min(bucket * 7, maxDay);
    const spent = roundCurrency(buckets.get(bucket) ?? 0);
    cumulative = roundCurrency(cumulative + spent);
    const bucketDays = endDay - startDay + 1;
    points.push({
      day: bucket,
      label: `Week ${bucket}`,
      spent,
      cumulative,
      budgetLine: roundCurrency((budget / days) * bucketDays),
    });
  }

  return points;
}

export function getSubscriptions(transactions: Transaction[]): Subscription[] {
  const groups = new Map<
    string,
    { merchant: string; bank: Subscription["bank"]; amounts: number[]; dates: string[] }
  >();

  for (const transaction of transactions) {
    if (transaction.category !== "Subscriptions" || transaction.amount >= 0) continue;
    const key = transaction.merchant.toLowerCase().trim();
    const existing = groups.get(key) ?? {
      merchant: transaction.merchant,
      bank: transaction.bank,
      amounts: [],
      dates: [],
    };
    existing.amounts.push(Math.abs(transaction.amount));
    existing.dates.push(transaction.date);
    groups.set(key, existing);
  }

  const subscriptions: Subscription[] = [];

  for (const group of groups.values()) {
    if (group.amounts.length < 2) continue;
    const sortedDates = group.dates.sort();
    const intervals: number[] = [];
    for (let index = 1; index < sortedDates.length; index += 1) {
      intervals.push(
        Math.round(
          (parseISODate(sortedDates[index]).getTime() -
            parseISODate(sortedDates[index - 1]).getTime()) /
            86_400_000,
        ),
      );
    }
    intervals.sort((a, b) => a - b);
    const medianInterval = intervals[Math.floor(intervals.length / 2)] ?? 30;
    if (medianInterval < 18) continue;

    const amount = roundCurrency(
      group.amounts.reduce((sum, value) => sum + value, 0) / group.amounts.length,
    );
    const lastCharge = sortedDates[sortedDates.length - 1];
    const nextChargeDate = parseISODate(lastCharge);
    nextChargeDate.setDate(nextChargeDate.getDate() + medianInterval);
    const spread = Math.max(...group.amounts) - Math.min(...group.amounts);

    subscriptions.push({
      id: `sub-${group.merchant.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      merchant: group.merchant,
      bank: group.bank,
      amount,
      annualAmount: roundCurrency(amount * 12),
      lastCharge,
      nextCharge: `${nextChargeDate.getFullYear()}-${`${nextChargeDate.getMonth() + 1}`.padStart(2, "0")}-${`${nextChargeDate.getDate()}`.padStart(2, "0")}`,
      occurrences: group.amounts.length,
      priceStable: spread <= amount * 0.15,
    });
  }

  return subscriptions.sort((a, b) => b.annualAmount - a.annualAmount);
}

export function detectDuplicates(
  transactions: Transaction[],
  monthKey?: string,
): DuplicateGroup[] {
  const pool = monthKey
    ? getMonthTransactions(transactions, monthKey)
    : transactions;
  const groups = new Map<
    string,
    { merchant: string; amount: number; dates: string[] }
  >();

  for (const transaction of pool) {
    if (transaction.amount > -5) continue;
    if (transaction.category === "Transfers" || transaction.category === "Income") continue;
    const key = `${transaction.merchant.toLowerCase().trim()}|${transaction.amount.toFixed(2)}`;
    const existing = groups.get(key) ?? {
      merchant: transaction.merchant,
      amount: Math.abs(transaction.amount),
      dates: [],
    };
    existing.dates.push(transaction.date);
    groups.set(key, existing);
  }

  const duplicates: DuplicateGroup[] = [];
  for (const group of groups.values()) {
    if (group.dates.length < 2) continue;
    const sorted = [...group.dates].sort();
    let foundPair = false;
    for (let index = 1; index < sorted.length; index += 1) {
      const difference =
        (parseISODate(sorted[index]).getTime() - parseISODate(sorted[index - 1]).getTime()) /
        86_400_000;
      if (difference <= 3) {
        foundPair = true;
        break;
      }
    }
    if (!foundPair) continue;
    duplicates.push({
      id: `dupe-${group.merchant.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${group.amount}`,
      merchant: group.merchant,
      amount: group.amount,
      dates: sorted,
      total: roundCurrency(group.amount * sorted.length),
    });
  }

  return duplicates.sort((a, b) => b.total - a.total);
}

const COFFEE_MERCHANT_PATTERN =
  /starbucks|pret\b|bewley|fumbally|kaph|clement|pekoe|insomnia|costa coffee/;
const COFFEE_ITEM_PATTERN = /\bcoffee\b|\blatte\b|flat white|\bespresso\b|\bcappuccino\b/;

export function isCoffeePurchase(transaction: Transaction): boolean {
  if (!isExpense(transaction)) return false;
  const merchant = transaction.merchant.toLowerCase();
  const description = transaction.description.toLowerCase();
  return (
    COFFEE_MERCHANT_PATTERN.test(merchant) ||
    COFFEE_ITEM_PATTERN.test(description) ||
    COFFEE_ITEM_PATTERN.test(merchant)
  );
}

export function getCoffeeSpend(transactions: Transaction[], monthKey?: string): number {
  const pool = monthKey ? getMonthTransactions(transactions, monthKey) : transactions;
  return roundCurrency(
    pool
      .filter(isCoffeePurchase)
      .reduce((sum, transaction) => sum + Math.abs(transaction.amount), 0),
  );
}

export function getPotentialSavings(
  transactions: Transaction[],
  monthKey: string,
): { total: number; duplicates: number; diningTrim: number; subscriptionTrim: number } {
  const stats = getMonthStats(transactions, monthKey);
  const duplicates = roundCurrency(
    detectDuplicates(transactions, monthKey).reduce((sum, group) => sum + group.total, 0),
  );
  const dining = stats.categoryTotals.find((item) => item.category === "Dining")?.total ?? 0;
  const subscriptions = getSubscriptions(transactions).reduce(
    (sum, subscription) => sum + subscription.amount,
    0,
  );
  const diningTrim = roundCurrency(dining * 0.15);
  const subscriptionTrim = roundCurrency(subscriptions * 0.2);

  return {
    total: roundCurrency(duplicates + diningTrim + subscriptionTrim),
    duplicates,
    diningTrim,
    subscriptionTrim,
  };
}

export function buildInsights(
  transactions: Transaction[],
  monthKey: string,
  budget = MONTHLY_BUDGET,
): FinancialInsight[] {
  const insights: FinancialInsight[] = [];
  const stats = getMonthStats(transactions, monthKey);
  const label = monthLabel(monthKey);
  const previousKey = addMonthsToKey(monthKey, -1);
  const previousStats = getMonthStats(transactions, previousKey);
  const subscriptions = getSubscriptions(transactions);
  const duplicates = detectDuplicates(transactions, monthKey);
  const savings = getPotentialSavings(transactions, monthKey);

  const dining = stats.categoryTotals.find((item) => item.category === "Dining")?.total ?? 0;
  const previousDining =
    previousStats.categoryTotals.find((item) => item.category === "Dining")?.total ?? 0;

  if (dining > 20 && previousDining > 20) {
    const change = ((dining - previousDining) / previousDining) * 100;
    if (change > 12) {
      insights.push({
        id: "dining-anomaly",
        tone: "warning",
        title: `Dining is ${Math.round(change)}% above your usual`,
        description: `You spent ${new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(dining)} on cafés and restaurants in ${label}, versus ${new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(previousDining)} the month before. Two fewer dinners out would help close the gap.`,
        amount: dining,
      });
    }
  }

  if (stats.expenses > 0) {
    if (stats.expenses > budget) {
      const over = roundCurrency(stats.expenses - budget);
      insights.push({
        id: "budget-status",
        tone: "warning",
        title: `${new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(over)} over your ${new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(budget)} budget`,
        description: `Spending in ${label} landed at ${Math.round((stats.expenses / budget) * 100)}% of your budget. ${savings.total >= over ? `Coin's estimated ${new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(savings.total)}/month of savings would clear it` : "A 15% dining trim and one subscription review would make a dent"} — start with the duplicate charge and flexible spending.`,
        amount: over,
      });
    } else {
      insights.push({
        id: "budget-status",
        tone: "opportunity",
        title: `You kept ${new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(budget - stats.expenses)} of breathing room`,
        description: `${label} came in under your ${new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(budget)} budget. Move the surplus into your savings vault while it is still visible.`,
        amount: budget - stats.expenses,
      });
    }
  }

  if (duplicates.length > 0) {
    const total = roundCurrency(duplicates.reduce((sum, group) => sum + group.total, 0));
    const first = duplicates[0];
    insights.push({
      id: "duplicates",
      tone: "warning",
      title:
        duplicates.length === 1
          ? `Possible duplicate: ${first.merchant}`
          : `${duplicates.length} possible duplicate charges`,
      description: `We spotted the same amount at ${first.merchant} charged twice within 48 hours. That is ${new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(total)} you may be able to recover.`,
      amount: total,
    });
  }

  if (subscriptions.length > 0) {
    const monthly = roundCurrency(
      subscriptions.reduce((sum, subscription) => sum + subscription.amount, 0),
    );
    const annual = roundCurrency(monthly * 12);
    insights.push({
      id: "subscription-load",
      tone: "opportunity",
      title: `${subscriptions.length} subscriptions cost you ${new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(annual)} a year`,
      description: `That is ${new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(monthly)} every month. The biggest are ${subscriptions
        .slice(0, 2)
        .map((subscription) => subscription.merchant)
        .join(" and ")}. Reviewing just one could free up real cash.`,
      amount: annual,
    });
  }

  if (stats.expenses > 0) {
    const coffee = getCoffeeSpend(transactions, monthKey);
    if (coffee > 15) {
      insights.push({
        id: "coffee-habit",
        tone: "info",
        title: `Your coffee habit is ${new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(coffee)} this month`,
        description: `Small tap payments are easy to miss. Making coffee at home two mornings a week could save roughly ${new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format((coffee / 30) * 2 * 4)} a month without changing much else.`,
        amount: coffee,
      });
    }

    if (stats.topCategory) {
      insights.push({
        id: "top-category",
        tone: "info",
        title: `${categoryConfig(stats.topCategory.category).label} takes ${Math.round(stats.topCategory.share)}% of your spending`,
        description: `${new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(stats.topCategory.total)} across ${stats.topCategory.count} transactions in ${label}. This is the first place to look if you want a bigger shift.`,
        amount: stats.topCategory.total,
      });
    }
  }

  if (insights.length === 0) {
    insights.push({
      id: "empty",
      tone: "info",
      title: "No spending to review yet",          description: `${label} is quiet. Import a statement or switch months to give Coin something to work with.`,
    });
  }

  if (savings.total > 0 && !insights.some((insight) => insight.id === "potential-savings")) {
    insights.push({
      id: "potential-savings",
      tone: "opportunity",        title: `Coin spotted ${new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(savings.total)}/month of wriggle room`,
        description: `A cautious trim of dining, subscriptions and duplicate charges could add up to ${new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(savings.total * 12)} a year. Ask Coin how to start.`,
      amount: savings.total,
    });
  }

  const order = { warning: 0, opportunity: 1, info: 2 };
  return insights.sort((a, b) => order[a.tone] - order[b.tone]).slice(0, 5);
}

export function getComparison(
  transactions: Transaction[],
  monthKey: string,
): {
  current: MonthStats;
  previous: MonthStats;
  spendingChange: number | null;
  incomeChange: number | null;
  averageMonthlySpend: number;
} {
  const current = getMonthStats(transactions, monthKey);
  const previous = getMonthStats(transactions, addMonthsToKey(monthKey, -1));
  const previousTwo = getMonthStats(transactions, addMonthsToKey(monthKey, -2));
  const monthsWithSpend = [previous, previousTwo].filter((stats) => stats.expenses > 0);
  const averageMonthlySpend = monthsWithSpend.length
    ? roundCurrency(
        monthsWithSpend.reduce((sum, stats) => sum + stats.expenses, 0) / monthsWithSpend.length,
      )
    : 0;

  return {
    current,
    previous,
    spendingChange:
      previous.expenses > 0
        ? ((current.expenses - previous.expenses) / previous.expenses) * 100
        : null,
    incomeChange:
      previous.income > 0 ? ((current.income - previous.income) / previous.income) * 100 : null,
    averageMonthlySpend,
  };
}

export function getTopMerchants(
  transactions: Transaction[],
  monthKey: string,
  limit = 4,
): { merchant: string; total: number; count: number }[] {
  const totals = new Map<string, { total: number; count: number }>();
  for (const transaction of getMonthTransactions(transactions, monthKey).filter(isExpense)) {
    const existing = totals.get(transaction.merchant) ?? { total: 0, count: 0 };
    existing.total += Math.abs(transaction.amount);
    existing.count += 1;
    totals.set(transaction.merchant, existing);
  }
  return Array.from(totals.entries())
    .map(([merchant, value]) => ({ merchant, total: roundCurrency(value.total), count: value.count }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}

export function getBudgetUsage(stats: MonthStats, budget = MONTHLY_BUDGET) {
  const used = stats.expenses;
  const percentage = budget > 0 ? (used / budget) * 100 : 0;
  const remaining = roundCurrency(budget - used);
  const over = remaining < 0;
  return { used, budget, percentage, remaining, over };
}

export function categoryBreakdown(stats: MonthStats, limit = 6) {
  if (stats.categoryTotals.length <= limit) return stats.categoryTotals;
  const visible = stats.categoryTotals.slice(0, limit);
  const rest = stats.categoryTotals.slice(limit);
  const restTotal = rest.reduce((sum, item) => sum + item.total, 0);
  if (restTotal > 0) {
    visible.push({
      category: "Other",
      total: roundCurrency(restTotal),
      share: stats.expenses ? (restTotal / stats.expenses) * 100 : 0,
      count: rest.reduce((sum, item) => sum + item.count, 0),
    });
  }
  return visible;
}

export function categoryLabel(category: CategoryTotal["category"]) {
  return categoryConfig(category).label;
}

export { SPENDING_CATEGORIES };
