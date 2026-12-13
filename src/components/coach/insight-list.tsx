import { Info, Lightbulb, TriangleAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { FinancialInsight } from "@/lib/types";
import { cn, formatCurrency } from "@/lib/utils";

const TONES = {
  warning: {
    icon: TriangleAlert,
    label: "Needs a look",
    tile: "bg-orange-500/10 text-orange-700 ring-orange-500/15 dark:text-orange-300",
    chip: "bg-orange-500/10 text-orange-700 dark:text-orange-300",
  },
  opportunity: {
    icon: Lightbulb,
    label: "Opportunity",
    tile: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/15 dark:text-emerald-300",
    chip: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  info: {
    icon: Info,
    label: "Worth knowing",
    tile: "bg-violet/10 text-violet-700 ring-violet/15 dark:text-violet-300",
    chip: "bg-violet/10 text-violet-700 dark:text-violet-300",
  },
} as const;

export function InsightList({
  insights,
  month,
  transactionCount,
}: {
  insights: FinancialInsight[];
  month: string;
  transactionCount: number;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-3 pb-3">
        <div>
          <CardTitle>Coin&apos;s read</CardTitle>
          <p className="mt-1 text-[10.5px] text-muted-foreground">
            {month} · {transactionCount} transactions scanned
          </p>
        </div>
        <span className="rounded-full border border-border/70 px-2 py-0.5 text-[9.5px] font-medium text-muted-foreground">
          {insights.length} signals
        </span>
      </CardHeader>
      <CardContent className="space-y-2 pt-0">
        {insights.map((insight) => {
          const tone = TONES[insight.tone];
          const Icon = tone.icon;
          return (
            <div
              key={insight.id}
              className="rounded-xl border border-border/65 bg-muted/15 p-3.5 transition-colors hover:bg-muted/30"
            >
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-lg ring-1 ring-inset",
                    tone.tile,
                  )}
                >
                  <Icon className="size-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[12px] font-medium leading-snug tracking-[-0.01em]">
                      {insight.title}
                    </span>
                    {insight.amount ? (
                      <span
                        className={cn(
                          "number-tabular shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-semibold",
                          tone.chip,
                        )}
                      >
                        {formatCurrency(insight.amount, { decimals: 0 })}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-[10.5px] leading-relaxed text-muted-foreground">
                    {insight.description}
                  </p>
                  <p className="mt-1.5 text-[8.5px] font-medium uppercase tracking-[0.08em] text-muted-foreground/60">
                    {tone.label}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
