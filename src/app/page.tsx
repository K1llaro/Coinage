"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useMemo, useState, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  PiggyBank,
  Plus,
  ReceiptText,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { CoinMark } from "@/components/brand/coin";
import { useFinance } from "@/components/finance-provider";
import { MonthSwitcher } from "@/components/month-switcher";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { CoinPlan } from "@/components/goals/coin-plan";
import { GoalCard } from "@/components/goals/goal-card";
import { SpendingBreakdown } from "@/components/goals/spending-breakdown";
import { EmptyHome } from "@/components/empty-home";
import { AiAnalyticsCard } from "@/components/ai/ai-analytics-card";

const GoalDialog = dynamic(
  () => import("@/components/goals/goal-dialog").then((module) => module.GoalDialog),
  { ssr: false },
);
import { Button } from "@/components/ui/button";
import { getComparison } from "@/lib/analytics";
import { analyzeGoal, buildMoneyMoves } from "@/lib/goals";
import type { Goal, GoalDraft } from "@/lib/types";
import { addMonthsToKey, cn, formatCurrency, monthLabel } from "@/lib/utils";

function TrendBadge({ change }: { change: number }) {
  const down = change <= 0;
  const Icon = down ? TrendingDown : TrendingUp;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold",
        down
          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          : "bg-coral/10 text-coral",
      )}
    >
      <Icon className="size-2.5" />
      {Math.abs(Math.round(change))}%
    </span>
  );
}

function SummaryTile({
  label,
  value,
  hint,
  icon: Icon,
  accent,
  children,
  className,
}: {
  label: string;
  value: string;
  hint: ReactNode;
  icon: typeof ReceiptText;
  accent: "coral" | "brand" | "gold";
  children?: ReactNode;
  className?: string;
}) {
  const tile = {
    coral: "bg-coral/10 text-coral",
    brand: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    gold: "bg-gold/10 text-gold-deep dark:text-gold",
  }[accent];

  return (
    <div
      className={cn(
        "rounded-2xl border border-border/80 bg-card p-4 shadow-[0_16px_50px_-48px_rgba(0,0,0,0.55)]",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[9.5px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
          {label}
        </p>
        <span className={cn("grid size-7 shrink-0 place-items-center rounded-lg", tile)}>
          <Icon className="size-3.5" strokeWidth={2} />
        </span>
      </div>
      <p className="number-tabular mt-2.5 text-[23px] font-semibold leading-none tracking-[-0.045em]">
        {value}
      </p>
      <div className="mt-2 text-[10px] leading-relaxed text-muted-foreground">{hint}</div>
      {children}
    </div>
  );
}

function monthSummary(
  expenses: number,
  net: number,
  change: number | null,
  monthKey: string,
  activeGoalCount: number,
) {
  const month = monthLabel(monthKey);
  const previous = monthLabel(addMonthsToKey(monthKey, -1), "short");
  const spendLine =
    change === null
      ? `You spent ${formatCurrency(expenses, { decimals: 0 })} in ${month}.`
      : `You spent ${formatCurrency(expenses, { decimals: 0 })} in ${month}, ${Math.abs(
          Math.round(change),
        )}% ${change > 0 ? "more" : "less"} than ${previous}.`;
  const leftover =
    net >= 0
      ? `After everything, ${formatCurrency(net, { decimals: 0 })} is left.`
      : `You are ${formatCurrency(Math.abs(net), { decimals: 0 })} short of your income.`;
  const goalLine =
    activeGoalCount > 0 && net > 0
      ? ` Split across ${activeGoalCount} ${activeGoalCount === 1 ? "goal" : "goals"}, that is ${formatCurrency(
          net / activeGoalCount,
          { decimals: 0 },
        )} each.`
      : "";
  return `${spendLine} ${leftover}${goalLine}`;
}

export default function HomePage() {
  const {
    ready,
    transactions,
    goals,
    selectedMonth,
    budget,
    connection,
    addGoal,
    updateGoal,
    deleteGoal,
  } = useFinance();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);

  const comparison = useMemo(
    () => (ready && selectedMonth ? getComparison(transactions, selectedMonth) : null),
    [ready, transactions, selectedMonth],
  );
  const stats = comparison?.current ?? null;
  const activeGoals = goals.filter((goal) => goal.savedAmount < goal.targetAmount);
  const activeGoalCount = Math.max(1, activeGoals.length);
  const analyses = useMemo(
    () =>
      stats
        ? goals.map((goal) => ({
            goal,
            analysis: analyzeGoal(goal, stats, { goalCount: activeGoalCount }),
          }))
        : [],
    [goals, stats, activeGoalCount],
  );
  const moves = useMemo(
    () =>
      stats && comparison && selectedMonth
        ? buildMoneyMoves(stats, comparison.previous, selectedMonth, goals)
        : [],
    [stats, comparison, selectedMonth, goals],
  );
  const summary = useMemo(
    () =>
      stats && comparison && selectedMonth
        ? monthSummary(
            stats.expenses,
            stats.net,
            comparison.spendingChange,
            selectedMonth,
            activeGoals.length,
          )
        : "",
    [stats, comparison, selectedMonth, activeGoals.length],
  );

  const totalSaved = goals.reduce((sum, goal) => sum + goal.savedAmount, 0);
  const totalTarget = goals.reduce((sum, goal) => sum + goal.targetAmount, 0);
  const goalProgress = totalTarget > 0 ? Math.min(100, (totalSaved / totalTarget) * 100) : 0;
  const budgetProgress = stats && budget > 0 ? Math.min(100, (stats.expenses / budget) * 100) : 0;
  const budgetLeft = stats ? budget - stats.expenses : budget;

  const openNewGoal = () => {
    setEditingGoal(null);
    setDialogOpen(true);
  };

  const openEditGoal = (goal: Goal) => {
    setEditingGoal(goal);
    setDialogOpen(true);
  };

  const handleSave = (draft: GoalDraft) => {
    if (editingGoal) {
      updateGoal(editingGoal.id, draft);
      toast.success("Goal updated", {
        description: `Coin has recalculated the plan for “${draft.name}”.`,
      });
    } else {
      addGoal(draft);
      toast.success("Goal added", {
        description: `Coin will now factor “${draft.name}” into this month's plan.`,
      });
    }
    setDialogOpen(false);
    setEditingGoal(null);
  };

  const handleDelete = () => {
    if (!editingGoal) return;
    deleteGoal(editingGoal.id);
    toast.info("Goal removed", {
      description: `“${editingGoal.name}” is off your list. Nothing else changed.`,
    });
    setDialogOpen(false);
    setEditingGoal(null);
  };

  if (!ready) return <PageSkeleton />;
  if (transactions.length === 0) return <EmptyHome />;
  if (!comparison || !stats) return <PageSkeleton />;

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow={
          <>
            <CoinMark className="size-4" />
            {monthLabel(selectedMonth)} · {connection.institution ?? "Local"}
          </>
        }
        title="What are you saving for?"
        description="Set a goal and pick where the money should come from. Coin reads every transaction, checks what is realistic, and turns it into three concrete moves."
        actions={
          <>
            <MonthSwitcher />
            <Button
              size="sm"
              onClick={openNewGoal}
              className="h-9 gap-1.5 bg-gold px-3.5 text-gold-foreground shadow-[0_12px_30px_-14px_rgba(234,179,8,0.75)] hover:brightness-105"
            >
              <Plus className="size-3.5" />
              Add goal
            </Button>
          </>
        }
      />

      <section className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3">
        <SummaryTile
          label="Spent"
          value={formatCurrency(stats.expenses, { decimals: 0 })}
          icon={ReceiptText}
          accent="coral"
          hint={`${stats.transactionCount} transactions · ${
            budget > 0 ? `${formatCurrency(budget, { decimals: 0 })} income` : "no income yet"
          }`}
        >
          <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-coral"
              style={{ width: `${Math.max(2, budgetProgress)}%` }}
            />
          </div>
          <p className="mt-1 text-[9px] text-muted-foreground">
            {budget > 0
              ? budgetLeft >= 0
                ? `${formatCurrency(budgetLeft, { decimals: 0 })} left after spending`
                : `${formatCurrency(Math.abs(budgetLeft), { decimals: 0 })} more than income`
              : "Income will appear here after the first sync"}
          </p>
        </SummaryTile>

        <SummaryTile
          label="Left after spending"
          value={formatCurrency(stats.net, { decimals: 0 })}
          icon={Wallet}
          accent="brand"
          hint={
            comparison.spendingChange === null ? (
              "Income minus everything you spent"
            ) : (
              <span className="flex flex-wrap items-center gap-1.5">
                <TrendBadge change={comparison.spendingChange} /> vs{" "}
                {monthLabel(addMonthsToKey(selectedMonth, -1), "short")}
              </span>
            )
          }
          className={stats.net < 0 ? "border-coral/30" : undefined}
        >
          <p
            className={cn(
              "mt-2 text-[9px]",
              stats.net < 0 ? "font-medium text-coral" : "text-muted-foreground",
            )}
          >
            {stats.income > 0
              ? `${formatCurrency(stats.income, { decimals: 0 })} income in this month`
              : "No income logged for this month"}
          </p>
        </SummaryTile>

        <SummaryTile
          label="Saved toward goals"
          value={formatCurrency(totalSaved, { decimals: 0 })}
          icon={PiggyBank}
          accent="gold"
          hint={
            goals.length > 0
              ? `${formatCurrency(totalTarget, { decimals: 0 })} across ${goals.length} ${
                  goals.length === 1 ? "goal" : "goals"
                }`
              : "Create a goal to start tracking"
          }
          className="col-span-2 md:col-span-1"
        >
          {goals.length > 0 ? (
            <>
              <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-[linear-gradient(90deg,var(--gold-deep),var(--gold-bright))]"
                  style={{ width: `${goalProgress}%` }}
                />
              </div>
              <p className="mt-1 text-[9px] text-muted-foreground">
                {Math.round(goalProgress)}% of the way there
              </p>
            </>
          ) : null}
        </SummaryTile>
      </section>

      <AiAnalyticsCard />

      <section className="mt-6">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold tracking-[-0.025em]">Your goals</h2>
            <p className="mt-0.5 text-[10.5px] text-muted-foreground">
              Coin splits your leftover evenly and recalculates whenever your spending changes.
            </p>
          </div>
          {goals.length > 0 ? (
            <span className="text-[9.5px] text-muted-foreground">
              {goals.length} {goals.length === 1 ? "goal" : "goals"} · {activeGoals.length} active · tap
              a card to edit
            </span>
          ) : null}
        </div>

        {goals.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/90 bg-card px-6 py-12 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-gold/10 text-gold-deep dark:text-gold">
              <CoinMark className="size-8" />
            </span>
            <p className="mt-3 text-[15px] font-semibold">Give your money a job</p>
            <p className="mt-1 max-w-[330px] text-[11px] leading-relaxed text-muted-foreground">
              Start with something concrete — a new phone, a weekend away, or a buffer. Coin will
              work out whether it is realistic and what to change.
            </p>
            <Button size="sm" onClick={openNewGoal} className="mt-4 h-9">
              <Plus className="size-3.5" />
              Create your first goal
            </Button>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {analyses.map(({ goal, analysis }) => (
              <GoalCard key={goal.id} goal={goal} analysis={analysis} onEdit={() => openEditGoal(goal)} />
            ))}
            {goals.length < 3 ? (
              <button
                type="button"
                onClick={openNewGoal}
                className="group flex min-h-[286px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border/90 bg-card/40 px-5 text-center transition-colors hover:border-gold/40 hover:bg-gold/[0.035] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                <span className="grid size-10 place-items-center rounded-xl border border-border bg-card text-muted-foreground transition-colors group-hover:border-gold/30 group-hover:text-gold-deep dark:group-hover:text-gold">
                  <Plus className="size-4" />
                </span>
                <span className="text-[12px] font-medium">Add another goal</span>
                <span className="max-w-[190px] text-[10px] leading-relaxed text-muted-foreground">
                  A trip, a course, a rainy-day buffer. Coin fits it into the same plan.
                </span>
              </button>
            ) : null}
          </div>
        )}
      </section>

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.65fr)]">
        <CoinPlan
          moves={moves}
          summary={summary}
          month={monthLabel(selectedMonth)}
          transactionCount={stats.transactionCount}
        />

        <aside className="space-y-4">
          <SpendingBreakdown stats={stats} monthKey={selectedMonth} moves={moves} />

          <Link
            href="/coach"
            className="group relative block overflow-hidden rounded-2xl border border-gold/20 bg-[linear-gradient(140deg,#111a14,#0a120d)] p-5 text-white shadow-[0_24px_70px_-52px_rgba(0,0,0,0.8)] transition-colors hover:border-gold/40"
          >
            <div className="pointer-events-none absolute -right-12 -top-16 size-44 rounded-full bg-gold/[0.09]" />
            <div className="relative flex items-center gap-2">
              <CoinMark className="size-8" />
              <p className="text-[13px] font-semibold tracking-[-0.015em]">Not sure it&apos;s worth it?</p>
            </div>
            <p className="relative mt-2 text-[10.5px] leading-relaxed text-white/55">
              Ask Coin to stress-test the goal, compare two options, or find an extra €100 before
              payday.
            </p>
            <span className="relative mt-3 inline-flex items-center gap-1 text-[10.5px] font-medium text-gold-bright">
              Talk it through
              <ArrowUpRight className="size-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </span>
          </Link>

          <div className="flex items-start gap-2 rounded-xl border border-border/70 bg-muted/20 p-3">
            <Sparkles className="mt-0.5 size-3.5 shrink-0 text-violet" />
            <p className="text-[9.5px] leading-relaxed text-muted-foreground">
              Coin uses the bank transactions stored on this device and the month you selected.
              Live answers are optional; they send the same context to the model you choose.
            </p>
          </div>
        </aside>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4 text-[9.5px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-1 rounded-full bg-gold" />
          Bank data is cached on this device. Goals and category changes stay in this browser.
        </span>
        <Link
          href="/import"
          className="inline-flex items-center gap-1 font-medium text-foreground transition-opacity hover:opacity-70"
        >
          Update this month&apos;s spending
          <ArrowRight className="size-3" />
        </Link>
      </div>

      <GoalDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditingGoal(null);
        }}
        goal={editingGoal}
        onSave={handleSave}
        onDelete={handleDelete}
      />
    </div>
  );
}
