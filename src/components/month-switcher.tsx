"use client";

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { monthLabel } from "@/lib/utils";
import { cn } from "@/lib/utils";

export function MonthSwitcher({ className }: { className?: string }) {
  const { months, selectedMonth, setSelectedMonth } = useFinance();
  const index = months.indexOf(selectedMonth);

  if (!selectedMonth || months.length === 0) return null;

  const olderMonth = index >= 0 ? months[index + 1] : undefined;
  const newerMonth = index > 0 ? months[index - 1] : undefined;

  return (
    <div
      className={cn(
        "inline-flex h-9 items-center gap-0.5 rounded-xl border border-border bg-card p-1 shadow-sm",
        className,
      )}
    >
      <button
        type="button"
        aria-label="Previous month"
        title={olderMonth ? `View ${monthLabel(olderMonth)}` : "No earlier data"}
        disabled={!olderMonth}
        onClick={() => olderMonth && setSelectedMonth(olderMonth)}
        className="grid size-7 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30"
      >
        <ChevronLeft className="size-3.5" />
      </button>
      <span className="flex min-w-[124px] items-center justify-center gap-1.5 px-1 text-[12px] font-medium">
        <CalendarDays className="hidden size-3.5 text-muted-foreground sm:block" />
        {monthLabel(selectedMonth, "short")}
      </span>
      <button
        type="button"
        aria-label="Next month"
        title={newerMonth ? `View ${monthLabel(newerMonth)}` : "No later data"}
        disabled={!newerMonth}
        onClick={() => newerMonth && setSelectedMonth(newerMonth)}
        className="grid size-7 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30"
      >
        <ChevronRight className="size-3.5" />
      </button>
    </div>
  );
}
