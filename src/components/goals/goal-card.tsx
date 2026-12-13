import { Pencil } from "lucide-react";
import { CoinMark } from "@/components/brand/coin";
import { categoryConfig } from "@/lib/categories";
import type { GoalAnalysis, GoalStatus } from "@/lib/goals";
import type { Goal } from "@/lib/types";
import { cn, formatCurrency } from "@/lib/utils";

const STATUS: Record<GoalStatus, { label: string; className: string }> = {
  complete: {
    label: "Funded",
    className: "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  paused: {
    label: "Pause",
    className: "border-coral/20 bg-coral/10 text-coral",
  },
  comfortable: {
    label: "Comfortable",
    className: "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  close: {
    label: "Within reach",
    className: "border-gold/25 bg-gold/10 text-gold-deep dark:text-gold",
  },
  steady: {
    label: "Steady",
    className: "border-violet/20 bg-violet/10 text-violet-700 dark:text-violet-300",
  },
  stretch: {
    label: "A stretch",
    className: "border-coral/20 bg-coral/10 text-coral",
  },
};

export function GoalCard({
  goal,
  analysis,
  onEdit,
}: {
  goal: Goal;
  analysis: GoalAnalysis;
  onEdit: () => void;
}) {
  const config = categoryConfig(goal.category);
  const Icon = config.icon;
  const status = STATUS[analysis.status];
  const complete = analysis.status === "complete";
  const months = analysis.monthsNow;

  return (
    <article className="group relative flex min-h-[286px] flex-col overflow-hidden rounded-2xl border border-border/80 bg-card p-4 shadow-[0_18px_50px_-46px_rgba(0,0,0,0.55)] transition-colors hover:border-gold/35 sm:p-5">
      <div className="pointer-events-none absolute -right-12 -top-14 size-36 rounded-full bg-gold/[0.08]" />

      <div className="relative flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="grid size-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset ring-black/[0.03] dark:ring-white/[0.04]"
            style={{ backgroundColor: `${config.color}16`, color: config.color }}
          >
            <Icon className="size-[18px]" strokeWidth={1.9} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold tracking-[-0.02em]">{goal.name}</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">
              {formatCurrency(goal.targetAmount, { decimals: 0 })} target · from {config.label}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${goal.name}`}
          className="grid size-8 shrink-0 place-items-center rounded-lg border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          <Pencil className="size-3.5" />
        </button>
      </div>

      <div className="relative mt-4">
        <div className="flex items-end justify-between gap-3">
          <p className="number-tabular text-[24px] font-semibold leading-none tracking-[-0.045em]">
            {formatCurrency(goal.savedAmount, { decimals: 0 })}
            <span className="ml-1 text-[11px] font-normal tracking-normal text-muted-foreground">
              of {formatCurrency(goal.targetAmount, { decimals: 0 })}
            </span>
          </p>
          <span
            className={cn(
              "shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em]",
              status.className,
            )}
          >
            {status.label}
          </span>
        </div>
        <div
          className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label={`${goal.name} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(analysis.progress)}
        >
          <div
            className={cn(
              "h-full rounded-full transition-[width] duration-500",
              complete
                ? "bg-brand"
                : "bg-[linear-gradient(90deg,var(--gold-deep),var(--gold-bright))]",
            )}
            style={{ width: `${analysis.progress}%` }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[9.5px] text-muted-foreground">
          <span>{Math.round(analysis.progress)}% saved</span>
          <span>
            {complete
              ? "Ready to spend"
              : months === null
                ? "Needs a surplus"
                : `${months} ${months === 1 ? "month" : "months"} at this pace`}
          </span>
        </div>
      </div>

      <div className="relative mt-3 flex-1 rounded-xl border border-border/70 bg-muted/20 p-3">
        <div className="flex items-start gap-2">
          <CoinMark className="mt-0.5 size-5 shrink-0" />
          <p className="text-[10.5px] leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground">Coin says: </span>
            {analysis.verdict}
          </p>
        </div>
      </div>

      <div className="relative mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
        <span className="inline-flex items-center gap-1.5 text-[9.5px] text-muted-foreground">
          <Icon className="size-3" style={{ color: config.color }} />
          {analysis.suggestedCut > 0
            ? `Trim ${formatCurrency(analysis.suggestedCut, { decimals: 0 })}/mo`
            : "No cut suggested"}
        </span>
        <button
          type="button"
          onClick={onEdit}
          className="rounded-md px-1.5 py-0.5 text-[9.5px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          Adjust goal
        </button>
      </div>
    </article>
  );
}
