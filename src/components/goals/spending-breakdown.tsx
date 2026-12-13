import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { categoryConfig } from "@/lib/categories";
import type { MoneyMove } from "@/lib/goals";
import type { MonthStats } from "@/lib/types";
import { formatCurrency, monthLabel } from "@/lib/utils";

export function SpendingBreakdown({
  stats,
  monthKey,
  moves,
  limit = 5,
}: {
  stats: MonthStats;
  monthKey: string;
  moves: MoneyMove[];
  limit?: number;
}) {
  const categories = stats.categoryTotals.slice(0, limit);
  const max = categories[0]?.total ?? 1;
  const cutCategory = moves.find((move) => move.id === "cut")?.category;
  const keepCategory = moves.find((move) => move.id === "protect")?.category;

  return (
    <section className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[13px] font-semibold tracking-[-0.015em]">Where it goes</h2>
          <p className="mt-0.5 text-[10px] text-muted-foreground">{monthLabel(monthKey)} by category</p>
        </div>
        <Link
          href="/transactions"
          className="group inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          All spending
          <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>

      {categories.length === 0 ? (
        <p className="mt-6 text-[10.5px] leading-relaxed text-muted-foreground">
          No spending logged for this month yet.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {categories.map((item) => {
            const config = categoryConfig(item.category);
            const Icon = config.icon;
            const action = item.category === cutCategory ? "Cut" : item.category === keepCategory ? "Keep" : null;
            return (
              <div key={item.category}>
                <div className="flex items-center gap-2">
                  <Icon className="size-3.5 shrink-0" style={{ color: config.color }} />
                  <span className="min-w-0 flex-1 truncate text-[10.5px] font-medium">
                    {config.label}
                  </span>
                  {action ? (
                    <span className="rounded border border-border/70 bg-muted/40 px-1 py-0.5 text-[7.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                      {action}
                    </span>
                  ) : null}
                  <span className="number-tabular shrink-0 text-[10px] text-muted-foreground">
                    {formatCurrency(item.total, { decimals: 0 })}
                  </span>
                </div>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(3, (item.total / max) * 100)}%`,
                      backgroundColor: config.color,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
