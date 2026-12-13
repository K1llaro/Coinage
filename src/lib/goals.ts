import type { Category, Goal, MonthStats } from "./types";
import { categoryConfig } from "./categories";
import { formatCurrency, monthLabel, roundCurrency } from "./utils";

export const GOAL_CATEGORIES: Category[] = [
  "Dining",
  "Shopping",
  "Subscriptions",
  "Entertainment",
  "Transport",
  "Other",
];

const TRIM_RATES: Partial<Record<Category, number>> = {
  Dining: 0.15,
  Shopping: 0.15,
  Subscriptions: 0.15,
  Entertainment: 0.15,
  Transport: 0.1,
  Groceries: 0.08,
  Health: 0.08,
  Other: 0.1,
};

const FLEXIBLE_CATEGORIES: Category[] = [
  "Dining",
  "Shopping",
  "Subscriptions",
  "Entertainment",
  "Transport",
  "Other",
];

const ESSENTIAL_CATEGORIES: Category[] = ["Housing", "Groceries", "Utilities", "Health"];

export type GoalStatus = "complete" | "paused" | "comfortable" | "close" | "steady" | "stretch";

export interface GoalAnalysis {
  remaining: number;
  progress: number;
  categorySpend: number;
  availableMonthly: number;
  suggestedCut: number;
  monthsNow: number | null;
  monthsWithCut: number | null;
  status: GoalStatus;
  verdict: string;
}

function roundToFive(value: number) {
  return Math.round(value / 5) * 5;
}

function categoryTotal(stats: MonthStats, category: Category) {
  return stats.categoryTotals.find((item) => item.category === category)?.total ?? 0;
}

export function analyzeGoal(
  goal: Goal,
  stats: MonthStats,
  options: { goalCount?: number } = {},
): GoalAnalysis {
  const target = Math.max(1, goal.targetAmount);
  const saved = Math.min(Math.max(0, goal.savedAmount), target);
  const remaining = roundCurrency(Math.max(0, target - saved));
  const progress = Math.min(100, Math.max(0, (saved / target) * 100));
  const monthSurplus = Math.max(0, stats.net);
  const goalCount = Math.max(1, options.goalCount ?? 1);
  const availableMonthly = roundCurrency(monthSurplus / goalCount);
  const categorySpend = categoryTotal(stats, goal.category);
  const rate = TRIM_RATES[goal.category] ?? 0.1;
  const maxCut = Math.floor(remaining / 5) * 5;
  const suggestedCut =
    remaining > 0 && maxCut >= 5 && categorySpend >= 10
      ? Math.min(Math.max(5, roundToFive(categorySpend * rate)), maxCut)
      : 0;

  const monthsNow =
    remaining <= 0 ? 0 : availableMonthly > 0 ? Math.ceil(remaining / availableMonthly) : null;
  const monthsWithCut =
    remaining <= 0
      ? 0
      : availableMonthly > 0
        ? Math.ceil(remaining / (availableMonthly + suggestedCut))
        : null;

  let status: GoalStatus;
  if (remaining <= 0) status = "complete";
  else if (availableMonthly <= 0) status = "paused";
  else if ((monthsNow ?? 0) <= 1) status = "comfortable";
  else if ((monthsWithCut ?? monthsNow ?? 999) <= 3) status = "close";
  else if ((monthsNow ?? 999) <= 12) status = "steady";
  else status = "stretch";

  const label = categoryConfig(goal.category).label;
  let verdict: string;

  if (status === "complete") {
    verdict = "Fully funded. Move the money out of your spending account so it stays that way.";
  } else if (status === "paused") {
    verdict = `Your month ends ${formatCurrency(Math.abs(stats.net), {
      decimals: 0,
    })} short. Coin would pause this goal until everyday spending is below income.`;
  } else if (status === "comfortable") {
    verdict = `Financially, yes. This goal's share of your monthly leftover (${formatCurrency(
      availableMonthly,
      { decimals: 0 },
    )}) covers the rest in about one month — fund it before the money gets spent.`;
  } else if (status === "close") {
    verdict =
      suggestedCut > 0 && (monthsWithCut ?? monthsNow ?? 99) < (monthsNow ?? 99)
        ? `Yes, with one trade-off: trim ${label} by ${formatCurrency(suggestedCut, {
            decimals: 0,
          })}/mo and you're there in about ${monthsWithCut} months instead of ${monthsNow}.`
        : `Within reach: about ${monthsNow} months at your current pace. Keep the transfer automatic and don't borrow to speed it up.`;
  } else if (status === "steady") {
    verdict =
      suggestedCut > 0
        ? `Reachable in about ${monthsNow} months. Trimming ${label} by ${formatCurrency(
            suggestedCut,
            { decimals: 0 },
          )}/mo would shorten the wait.`
        : `Reachable in about ${monthsNow} months at your current pace. A smaller target would get you there sooner.`;
  } else {
    verdict = `A stretch at today's pace — about ${monthsNow} months. Lower the target or make ${label} your main cut; ${formatCurrency(
      suggestedCut,
      { decimals: 0 },
    )}/mo would help.`;
  }

  return {
    remaining,
    progress,
    categorySpend,
    availableMonthly,
    suggestedCut,
    monthsNow,
    monthsWithCut,
    status,
    verdict,
  };
}

export interface MoneyMove {
  id: "cut" | "protect" | "increase";
  label: "Cut back" | "Protect" | "Increase";
  title: string;
  detail: string;
  amount: number;
  category?: Category;
}

function biggestFlexibleCategory(stats: MonthStats) {
  return (
    stats.categoryTotals
      .filter((item) => FLEXIBLE_CATEGORIES.includes(item.category) && item.total >= 10)
      .sort((a, b) => b.total - a.total)[0] ?? null
  );
}

export function buildMoneyMoves(
  stats: MonthStats,
  previous: MonthStats,
  monthKey: string,
  goals: Goal[],
): MoneyMove[] {
  const moves: MoneyMove[] = [];
  const month = monthLabel(monthKey);
  const activeGoals = goals.filter(
    (goal) => Math.max(0, goal.targetAmount - goal.savedAmount) > 0,
  );
  const focusGoal = activeGoals[0] ?? null;
  const goalAnalysis = focusGoal
    ? analyzeGoal(focusGoal, stats, { goalCount: activeGoals.length })
    : null;
  const focusCategoryTotal = focusGoal ? categoryTotal(stats, focusGoal.category) : 0;
  const cutTarget =
    focusGoal && focusCategoryTotal >= 10
      ? {
          category: focusGoal.category,
          total: focusCategoryTotal,
          cut:
            goalAnalysis?.suggestedCut ??
            Math.min(25, Math.max(5, roundToFive(focusCategoryTotal * 0.1))),
        }
      : (() => {
          const biggest = biggestFlexibleCategory(stats);
          return biggest
            ? {
                category: biggest.category,
                total: biggest.total,
                cut: Math.min(25, Math.max(5, roundToFive(biggest.total * 0.15))),
              }
            : null;
        })();

  if (cutTarget && cutTarget.cut > 0) {
    const label = categoryConfig(cutTarget.category).label;
    const previousTotal = categoryTotal(previous, cutTarget.category);
    const change =
      previousTotal > 0 ? ((cutTarget.total - previousTotal) / previousTotal) * 100 : null;
    const comparison =
      change !== null && Math.abs(change) >= 10
        ? ` That's ${Math.abs(Math.round(change))}% ${change > 0 ? "more" : "less"} than last month.`
        : "";
    moves.push({
      id: "cut",
      label: "Cut back",
      title: `Trim ${label} by ${formatCurrency(cutTarget.cut, { decimals: 0 })}/mo`,
      detail: `You spent ${formatCurrency(cutTarget.total, {
        decimals: 0,
      })} on ${label.toLowerCase()} in ${month}.${comparison}${
        focusGoal ? ` Send the difference to “${focusGoal.name}”.` : " Move it to savings instead."
      }`,
      amount: cutTarget.cut,
      category: cutTarget.category,
    });
  }

  const essential = stats.categoryTotals
    .filter((item) => ESSENTIAL_CATEGORIES.includes(item.category) && item.total >= 20)
    .sort((a, b) => {
      if (a.category === "Groceries") return -1;
      if (b.category === "Groceries") return 1;
      return b.total - a.total;
    })[0];

  if (essential) {
    const essentialTotal = stats.categoryTotals
      .filter((item) => ESSENTIAL_CATEGORIES.includes(item.category))
      .reduce((sum, item) => sum + item.total, 0);
    const share = stats.expenses > 0 ? Math.round((essentialTotal / stats.expenses) * 100) : 0;
    moves.push({
      id: "protect",
      label: "Protect",
      title: `Keep ${categoryConfig(essential.category).label} at ${formatCurrency(
        essential.total,
        { decimals: 0 },
      )}`,
      detail: `Essentials take ${share}% of ${month}'s spending. Cutting food, health or home costs usually costs more later — take the saving from flexible spending instead.`,
      amount: essential.total,
      category: essential.category,
    });
  }

  const monthSurplus = Math.max(0, stats.net);
  if (focusGoal && goalAnalysis && monthSurplus > 0) {
    const share = roundCurrency(monthSurplus / activeGoals.length);
    const amount = Math.min(
      focusGoal.targetAmount - focusGoal.savedAmount,
      roundToFive(share * 0.5),
    );
    if (amount > 0) {
      const finishing = amount >= focusGoal.targetAmount - focusGoal.savedAmount;
      moves.push({
        id: "increase",
        label: "Increase",
        title: finishing
          ? `Finish ${focusGoal.name} with ${formatCurrency(amount, { decimals: 0 })}`
          : `Put ${formatCurrency(amount, { decimals: 0 })} more into ${focusGoal.name}`,
        detail: `Your goals' share of this month's leftover is ${formatCurrency(share, {
          decimals: 0,
        })}. Move ${formatCurrency(amount, {
          decimals: 0,
        })} on payday${finishing ? " to close the gap" : " toward it"} and keep the rest as a buffer.`,
        amount,
        category: focusGoal.category,
      });
    }
  } else if (activeGoals.length === 0 && monthSurplus > 0) {
    moves.push({
      id: "increase",
      label: "Increase",
      title: "Increase your automatic savings",
      detail: `This month leaves ${formatCurrency(monthSurplus, {
        decimals: 0,
      })} after everything. Move a fixed amount on payday, before it disappears.`,
      amount: 0,
    });
  }

  return moves;
}
