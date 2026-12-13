import {
  detectDuplicates,
  getComparison,
  getCoffeeSpend,
  getMonthStats,
  getMonthTransactions,
  getPotentialSavings,
  getSubscriptions,
  isCoffeePurchase,
  isExpense,
  MONTHLY_BUDGET,
} from "./analytics";
import { analyzeGoal } from "./goals";
import { monthlyEquivalent, periodLabel, isRecurringActive } from "./recurring";
import type { Goal, RecurringEntry, Transaction } from "./types";
import {
  addMonthsToKey,
  daysInMonthKey,
  formatCurrency,
  formatDate,
  formatPercent,
  monthKeyOf,
  monthLabel,
  toISODate,
} from "./utils";

const money = (value: number, decimals = 0) =>
  formatCurrency(Math.abs(value), { decimals });

function listItems(items: string[]) {
  return items.map((item) => `• ${item}`).join("\n");
}

function coffeeTransactions(transactions: Transaction[], monthKey: string) {
  return getMonthTransactions(transactions, monthKey).filter(isCoffeePurchase);
}

export function buildFinancialContext(
  transactions: Transaction[],
  monthKey: string,
  budget = MONTHLY_BUDGET,
  goals: Goal[] = [],
  recurring: RecurringEntry[] = [],
) {
  const stats = getMonthStats(transactions, monthKey);
  const previous = getMonthStats(transactions, addMonthsToKey(monthKey, -1));
  const subscriptions = getSubscriptions(transactions);
  const duplicateGroups = detectDuplicates(transactions, monthKey);
  const savings = getPotentialSavings(transactions, monthKey);
  const recent = getMonthTransactions(transactions, monthKey)
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 35)
    .map((transaction) => ({
      id: transaction.id,
      date: transaction.date,
      merchant: transaction.merchant,
      amount: transaction.amount,
      currency: "EUR",
      category: transaction.category,
      bank: transaction.bank,
    }));
  const activeGoals = goals.filter((goal) => goal.savedAmount < goal.targetAmount);
  const goalContext = goals.map((goal) => {
    const analysis = analyzeGoal(goal, stats, { goalCount: Math.max(1, activeGoals.length) });
    return {
      name: goal.name,
      target: goal.targetAmount,
      saved: goal.savedAmount,
      remaining: analysis.remaining,
      categoryToTrim: goal.category,
      progressPercent: Math.round(analysis.progress),
      monthlyShare: analysis.availableMonthly,
      suggestedMonthlyCut: analysis.suggestedCut,
      estimatedMonths: analysis.monthsNow,
      status: analysis.status,
    };
  });

  const activeRecurring = recurring.filter((entry) => isRecurringActive(entry));
  const recurringIncome = activeRecurring
    .filter((entry) => entry.kind === "income")
    .reduce((sum, entry) => sum + monthlyEquivalent(entry), 0);
  const recurringExpenses = activeRecurring
    .filter((entry) => entry.kind === "expense")
    .reduce((sum, entry) => sum + monthlyEquivalent(entry), 0);

  return {
    today: toISODate(new Date()),
    month: monthLabel(monthKey),
    currency: "EUR",
    country: "Ireland",
    totalSpent: stats.expenses,
    income: stats.income,
    netBalance: stats.net,
    budget,
    previousMonthSpent: previous.expenses,
    topCategories: stats.categoryTotals.slice(0, 8).map((category) => ({
      category: category.category,
      total: category.total,
      sharePercent: Math.round(category.share),
    })),
    subscriptions: subscriptions.map((subscription) => ({
      merchant: subscription.merchant,
      monthly: subscription.amount,
      annual: subscription.annualAmount,
      nextCharge: subscription.nextCharge,
    })),
    potentialSavingsPerMonth: savings.total,
    recurringPlan: {
      monthlyIncome: recurringIncome,
      monthlyRequiredSpending: recurringExpenses,
      monthlyLeftAfterRequired: recurringIncome - recurringExpenses,
      entries: activeRecurring.map((entry) => ({
        name: entry.name,
        kind: entry.kind,
        amount: entry.amount,
        period: periodLabel(entry),
        monthlyEquivalent: monthlyEquivalent(entry),
        startDate: entry.startDate,
        endDate: entry.endDate,
        category: entry.category,
        transactionId: entry.transactionId,
      })),
    },
    goals: goalContext,
    duplicateCharges: duplicateGroups.map((group) => ({
      merchant: group.merchant,
      amount: group.amount,
      dates: group.dates,
      total: group.total,
    })),
    coffeeSpend: getCoffeeSpend(transactions, monthKey),
    recentTransactions: recent,
  };
}

export function greetingMessage(monthKey: string, transactionCount: number, firstName = "") {
  return `Hi${firstName ? ` ${firstName}` : ""} — I'm Coin, your money coach.\n\nI've read ${transactionCount} transactions across your Revolut and AIB accounts, and I'm currently looking at ${monthLabel(monthKey)}. Ask me anything, for example:\n\n${listItems([
    "How much did I spend on coffee this month?",
    "Where can I find €200 before payday?",
    "Which subscriptions should I review?",
    "What was my biggest expense?",
  ])}`;
}

export function generateLocalReply(
  question: string,
  transactions: Transaction[],
  monthKey: string,
  budget = MONTHLY_BUDGET,
  goals: Goal[] = [],
): string {
  const q = question.toLowerCase().trim();
  const label = monthLabel(monthKey);
  const stats = getMonthStats(transactions, monthKey);
  const monthTransactions = getMonthTransactions(transactions, monthKey);
  const comparison = getComparison(transactions, monthKey);
  const previous = getMonthStats(transactions, addMonthsToKey(monthKey, -1));
  const has = (pattern: RegExp) => pattern.test(q);
  const days = monthKey === monthKeyOf(new Date()) ? new Date().getDate() : daysInMonthKey(monthKey);
  const weeks = Math.max(1, days / 7);

  if (stats.transactionCount === 0) {
    return `There isn't any activity logged for ${label} yet.\n\nSwitch months at the top of the page or import a statement — then I can break down spending, subscriptions and savings for real.`;
  }

  if (has(/^(hi|hello|hey|good morning|good evening)\b/) || has(/what can you do|how can you help|who are you/)) {
    return `Hi! I'm Coin, your money coach. I'm looking at ${label} across your Revolut and AIB data — ${stats.transactionCount} transactions, ${money(stats.expenses)} of spending and ${money(stats.income)} coming in.\n\nTry asking:\n${listItems([
      "How much did I spend on coffee?",
      "How can I save €200 before payday?",
      "Which subscriptions should I review?",
      "Am I over budget this month?",
    ])}`;
  }

  if (has(/goal|saving for|afford|worth it|my plan|new phone|lisbon/)) {
    if (goals.length === 0) {
      return `You haven't set a goal yet. Add one on Home — a name, a target and the category where Coin should look for the money — and I'll test whether it's realistic.`;
    }
    const active = goals.filter((goal) => goal.savedAmount < goal.targetAmount);
    const matched =
      goals.find((goal) => q.includes(goal.name.toLowerCase())) ?? active[0] ?? goals[0];
    const analysis = analyzeGoal(matched, stats, { goalCount: Math.max(1, active.length) });
    const progress = Math.round(analysis.progress);
    const monthsLine =
      analysis.monthsNow === null
        ? "There is no monthly surplus to fund it yet."
        : analysis.monthsNow === 0
          ? "It's already fully funded."
          : `At your share of this month's leftover (${money(analysis.availableMonthly)} a month across ${Math.max(
              1,
              active.length,
            )} ${active.length === 1 ? "goal" : "goals"}), the rest takes about ${analysis.monthsNow} ${
              analysis.monthsNow === 1 ? "month" : "months"
            }.`;
    const lever =
      analysis.suggestedCut > 0
        ? `\n\nThe first lever is ${matched.category}: trimming ${money(analysis.suggestedCut)} a month would speed it up.`
        : "";

    return `“${matched.name}” is ${progress}% funded — ${money(matched.savedAmount)} of ${money(
      matched.targetAmount,
    )}, with ${money(analysis.remaining)} to go in ${label}.\n\n${monthsLine}\n\n${analysis.verdict}${lever}`;
  }

  if (has(/\bcoffee\b|\bcaf[eé]\b|\bflat white\b|\blatte\b/)) {
    const coffee = coffeeTransactions(transactions, monthKey);
    const total = coffee.reduce((sum, transaction) => sum + Math.abs(transaction.amount), 0);
    if (coffee.length === 0 || total === 0) {
      return `I can't find any coffee charges in ${label}. That's either impressive restraint or a month with no café spending.`;
    }
    const average = total / coffee.length;
    const weekly = total / weeks;
    const twoPerWeekSaving = average * 2 * 4.33;
    const topSpot = coffee
      .slice()
      .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))[0];

    return `You spent ${money(total, 2)} on coffee in ${label} across ${coffee.length} visits — about ${money(weekly)} a week and ${money(average, 2)} per cup.\n\nYour largest coffee charge was ${money(Math.abs(topSpot.amount), 2)} at ${topSpot.merchant} on ${formatDate(topSpot.date)}.\n\nIf you swapped two café coffees a week for one at home, you'd keep roughly ${money(twoPerWeekSaving)} a month. Small, repeatable changes beat one big clampdown.`;
  }

  if (has(/subscription|netflix|spotify|puregym|adobe|chatgpt|recurring|membership/)) {
    const subscriptions = getSubscriptions(transactions);
    if (subscriptions.length === 0) {
      return `I haven't detected any recurring subscriptions yet. Detection needs at least two matching charges over time — import a longer statement and I'll hunt them down.`;
    }
    const monthly = subscriptions.reduce((sum, subscription) => sum + subscription.amount, 0);
    const annual = monthly * 12;
    const rows = subscriptions
      .slice(0, 5)
      .map(
        (subscription) =>
          `${subscription.merchant} — ${money(subscription.amount, 2)}/mo · next ${formatDate(subscription.nextCharge)}`,
      );

    return `I found ${subscriptions.length} recurring subscriptions costing ${money(monthly, 2)} a month — that's ${money(annual, 2)} a year.\n\n${listItems(rows)}\n\n${subscriptions[0].merchant} is your biggest at ${money(subscriptions[0].annualAmount, 2)} a year. If you paused one mid-priced service and re-checked the others in a month, a realistic trim here is around ${money(monthly * 0.2, 2)} a month without losing much.`;
  }

  if (has(/duplicate|double charge|charged twice|recover/)) {
    const duplicates = detectDuplicates(transactions, monthKey);
    if (duplicates.length > 0) {
      const group = duplicates[0];
      return `Yes — I spotted ${duplicates.length === 1 ? "a likely duplicate" : "likely duplicates"} in ${label}.\n\n${listItems(
        duplicates.map(
          (duplicate) =>
            `${duplicate.merchant} — ${money(duplicate.amount, 2)} charged ${duplicate.dates.length} times (${duplicate.dates.map((date) => formatDate(date)).join(", ")}); ${money(duplicate.total, 2)} total`,
        ),
      )}\n\nStart with ${group.merchant}. If both charges are yours, no action needed; if not, ask the merchant for a refund and mention the dates above. I flag matching amounts within 72 hours, so a deliberate split payment can occasionally look like this.`;
    }

    const elsewhere = detectDuplicates(transactions);
    return elsewhere.length > 0
      ? `Nothing duplicate-shaped in ${label}. I did find ${elsewhere.length} matching charge${elsewhere.length === 1 ? "" : "s"} elsewhere in your history, the largest being ${elsewhere[0].merchant} at ${money(elsewhere[0].total, 2)}. Switch months and ask again for the detail.`
      : `I checked carefully — no matching amounts within 72 hours in ${label}. Nothing looks like a double charge right now.`;
  }

  if (has(/\bsave\b|\bsaving\b|\bsavings\b|payday|put aside/)) {
    const targetMatch = q.match(/(?:€|eur\s*)?(\d{2,5})/);
    const target = targetMatch ? Number(targetMatch[1]) : 200;
    const savings = getPotentialSavings(transactions, monthKey);
    const dining = stats.categoryTotals.find((category) => category.category === "Dining")?.total ?? 0;
    const subscriptions = getSubscriptions(transactions);
    const middleSubscription = [...subscriptions].sort((a, b) => a.amount - b.amount)[
      Math.floor(subscriptions.length / 2)
    ];
    const subscriptionCut = middleSubscription?.amount ?? 0;
    const coffee = getCoffeeSpend(transactions, monthKey);
    const coffeeCut = Math.min(coffee * 0.4, 35);
    const diningCut = dining * 0.2;
    const levers = [
      { label: "Recover the duplicate charge", amount: savings.duplicates },
      { label: `Trim dining by 20% (${money(dining, 2)} this month)`, amount: diningCut },
      {
        label: `Pause one subscription${middleSubscription ? ` (${middleSubscription.merchant})` : ""}`,
        amount: subscriptionCut,
      },
      { label: "Halve café coffee runs", amount: coffeeCut },
    ].filter((lever) => lever.amount > 0);
    const total = levers.reduce((sum, lever) => sum + lever.amount, 0);

    return `A target of ${money(target)} before payday is ${total >= target ? "within reach" : "tight but not impossible"} based on ${label}.\n\nHere's where I'd look first:\n${listItems(
      levers.map((lever) => `${lever.label} — ${money(lever.amount, 2)}`),
    )}\n\nThose levers add up to roughly ${money(total, 2)}. The duplicate refund is a one-off, while dining and coffee changes repeat every month. Pick the two you can live with rather than all four — the goal is a plan you'll still follow next month.`;
  }

  if (has(/restaurant|dining|eating out|dinner|takeaway|takeout|deliveroo|just eat/)) {
    const dining = stats.categoryTotals.find((category) => category.category === "Dining");
    const previousDining = previous.categoryTotals.find((category) => category.category === "Dining");
    if (!dining) {
      return `No dining or takeaway spending in ${label}. Your restaurants budget is untouched — maybe move the surplus to savings before it disappears.`;
    }
    const change =
      previousDining && previousDining.total > 0
        ? ((dining.total - previousDining.total) / previousDining.total) * 100
        : null;
    const topSpots = monthTransactions
      .filter(
        (transaction) => transaction.category === "Dining" && isExpense(transaction),
      )
      .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
      .slice(0, 3);

    return `You spent ${money(dining.total, 2)} across ${dining.count} dining transactions in ${label} — about ${money(dining.total / weeks, 2)} a week.${
      change !== null
        ? ` That's ${formatPercent(change)} versus ${monthLabel(addMonthsToKey(monthKey, -1), "short")}.`
        : ""
    }\n\nBiggest charges:\n${listItems(
      topSpots.map((transaction) => `${transaction.merchant} — ${money(Math.abs(transaction.amount), 2)}`),
    )}\n\nA 15% trim would keep ${money(dining.total * 0.15, 2)} in your pocket this month.`;
  }

  if (has(/grocer|supermarket|tesco|lidl|aldi|dunnes|food shop/)) {
    const groceries = stats.categoryTotals.find((category) => category.category === "Groceries");
    if (!groceries) {
      return `No grocery spend found in ${label}. If you did shop, it may be filed under another category — you can correct it on the Transactions page.`;
    }
    return `Groceries came to ${money(groceries.total, 2)} across ${groceries.count} shops in ${label} — roughly ${money(groceries.total / weeks, 2)} a week. They're ${Math.round(groceries.share)}% of your total spending.\n\nWeekly planning and one fewer top-up shop is usually the easiest lever. If you cut ${money(groceries.total * 0.1, 2)} a month here, it's ${money(groceries.total * 0.1 * 12, 2)} a year.`;
  }

  if (has(/transport|travel|taxi|bus|train|rail|uber|luas|leap/)) {
    const transport = stats.categoryTotals.find((category) => category.category === "Transport");
    if (!transport) return `No transport charges in ${label}.`;
    return `Transport cost ${money(transport.total, 2)} across ${transport.count} trips and top-ups in ${label}. That's ${Math.round(transport.share)}% of the month's spending.\n\nA Leap card top-up or a weekly commuter ticket often beats paying per trip. Check whether any taxi runs overlapped with a route you take regularly.`;
  }

  if (has(/rent|housing|landlord|mortgage/)) {
    const housing = stats.categoryTotals.find((category) => category.category === "Housing");
    if (!housing) return `No housing costs are recorded for ${label}.`;
    return `Housing is ${money(housing.total, 2)} in ${label} — ${Math.round(housing.share)}% of everything you spent. It's your largest fixed cost, so it's usually not the fastest place to trim. Focus on the flexible categories around it instead.`;
  }

  if (has(/biggest|largest|most expensive|single expense/)) {
    const biggest = stats.biggestExpense;
    if (!biggest) return `No expenses in ${label} to rank yet.`;
    return `Your biggest single expense in ${label} was ${money(Math.abs(biggest.amount), 2)} at ${biggest.merchant} on ${formatDate(biggest.date)} (${biggest.category}, ${biggest.bank}).\n\nYour top category overall is ${stats.topCategory?.category} at ${money(stats.topCategory?.total ?? 0, 2)}.`;
  }

  if (has(/\bincome\b|salary|earned|paycheck|paid in/)) {
    if (stats.income === 0) {
      return `No income has landed in ${label} yet. Your latest bank window may not include payday.`;
    }
    return `You brought in ${money(stats.income, 2)} during ${label}, and spent ${money(stats.expenses, 2)}. That leaves a net ${money(stats.net, 2)} — a savings rate of ${Math.round(stats.savingsRate)}%.\n\nA healthy target is often 20%+ of take-home pay. You're ${stats.savingsRate >= 20 ? "comfortably above" : "below"} that line, and the biggest flexible costs are dining and shopping.`;
  }

  if (has(/budget|over.?spend|on track|pace/)) {
    const over = stats.expenses > budget;
    const usage = Math.round((stats.expenses / budget) * 100);
    const isCurrentMonth = monthKey === monthKeyOf(new Date());
    const daysLeft = Math.max(0, daysInMonthKey(monthKey) - days);
    const dailySafe = daysLeft > 0 ? Math.max(0, (budget - stats.expenses) / daysLeft) : 0;
    const closingAdvice = over
      ? isCurrentMonth
        ? `You'd need to trim about ${money((stats.expenses - budget) / Math.max(1, daysLeft / 7), 2)} a week for the rest of the month to land on budget.`
        : `The month is closed, so this one is a lesson rather than a target — dining and shopping were the easiest places to intervene.`
      : isCurrentMonth
        ? `If you keep the remaining days near ${money(dailySafe, 2)} a day, you'll finish inside it.`
        : `You finished with ${money(budget - stats.expenses, 2)} of breathing room.`;
    return `${label} is at ${usage}% of your ${money(budget)} budget — ${over ? `${money(stats.expenses - budget, 2)} over` : `${money(budget - stats.expenses, 2)} under`}.\n\nYour daily average is ${money(stats.dailyAverage, 2)}. ${closingAdvice}\n\nDining and shopping are the two easiest flexible categories to watch.`;
  }

  if (has(/compare|last month|previous month|trend|more than usual/)) {
    if (!comparison.spendingChange) {
      return `I need a full previous month to compare. For ${label}, spending is ${money(stats.expenses, 2)} so far.`;
    }
    const direction = comparison.spendingChange > 0 ? "more" : "less";
    return `You spent ${money(stats.expenses, 2)} in ${label}, ${Math.abs(Math.round(comparison.spendingChange))}% ${direction} than ${monthLabel(addMonthsToKey(monthKey, -1))} (${money(previous.expenses, 2)}).\n\n${
      comparison.spendingChange > 0
        ? "The biggest movement is usually dining and occasional shopping. One extra dinner or a duplicate charge can move a single month noticeably."
        : "That's a useful improvement. If it came from fewer one-off purchases, consider moving the difference to savings before it gets absorbed."
    }`;
  }

  if (has(/top categor|where.*money|spending go|breakdown|category/)) {
    const rows = stats.categoryTotals
      .slice(0, 5)
      .map(
        (category) =>
          `${category.category} — ${money(category.total, 2)} (${Math.round(category.share)}%)`,
      );
    return `Here's where your ${money(stats.expenses, 2)} went in ${label}:\n\n${listItems(rows)}\n\nHousing is a fixed cost; dining, shopping and subscriptions are where choices show up fastest.`;
  }

  if (has(/how much.*spend|total spend|spent overall|summary|overview|my money/)) {
    const categories = stats.categoryTotals
      .slice(0, 3)
      .map((category) => `${category.category} (${money(category.total, 2)})`)
      .join(", ");
    return `In ${label} you spent ${money(stats.expenses, 2)} across ${stats.transactionCount} transactions. Income was ${money(stats.income, 2)}, leaving a net ${money(stats.net, 2)}.\n\nYour top categories were ${categories}. I estimate ${money(getPotentialSavings(transactions, monthKey).total, 2)} a month of realistic wriggle room if you act on duplicates and flexible spending.`;
  }

  const potential = getPotentialSavings(transactions, monthKey);
  return `I'm looking at ${label}: ${money(stats.expenses, 2)} spent, ${money(stats.income, 2)} in, ${money(stats.net, 2)} net. Your biggest category is ${stats.topCategory?.category ?? "not clear yet"}.\n\nA few things I can do right now:\n${listItems([
    `Find subscriptions (currently ${money(
      getSubscriptions(transactions).reduce((sum, subscription) => sum + subscription.amount, 0),
      2,
    )}/month)`,
    "Check for duplicate charges",
    `Build a goal plan from ${money(potential.total, 2)} of wriggle room`,
    "Break spending down by category or merchant",
  ])}\n\nTry asking about coffee, dining, groceries, your budget, or a savings target.`;
}
