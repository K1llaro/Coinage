import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, ShieldCheck, Sparkles } from "lucide-react";
import { CoinMark } from "@/components/brand/coin";
import type { MoneyMove } from "@/lib/goals";
import { cn } from "@/lib/utils";

const MOVE_STYLE: Record<
  MoneyMove["id"],
  { icon: typeof ArrowDownRight; label: string; tile: string; chip: string }
> = {
  cut: {
    icon: ArrowDownRight,
    label: "Reduce",
    tile: "bg-coral/10 text-coral ring-coral/15",
    chip: "border-coral/20 bg-coral/[0.07] text-coral",
  },
  protect: {
    icon: ShieldCheck,
    label: "Protect",
    tile: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/15 dark:text-emerald-300",
    chip: "border-emerald-500/20 bg-emerald-500/[0.07] text-emerald-700 dark:text-emerald-300",
  },
  increase: {
    icon: ArrowUpRight,
    label: "Increase",
    tile: "bg-gold/10 text-gold-deep ring-gold/20 dark:text-gold",
    chip: "border-gold/25 bg-gold/[0.07] text-gold-deep dark:text-gold",
  },
};

export function CoinPlan({
  moves,
  summary,
  month,
  transactionCount,
}: {
  moves: MoneyMove[];
  summary: string;
  month: string;
  transactionCount: number;
}) {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-gold/25 bg-card shadow-[0_24px_70px_-58px_rgba(0,0,0,0.6)]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,var(--gold),transparent)] opacity-70" />
      <div className="pointer-events-none absolute -right-20 -top-24 size-56 rounded-full bg-gold/[0.07]" />

      <div className="relative border-b border-border/70 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CoinMark className="size-8" />
            <div>
              <p className="text-[13px] font-semibold tracking-[-0.015em]">Coin&apos;s plan</p>
              <p className="mt-0.5 text-[9.5px] uppercase tracking-[0.1em] text-muted-foreground">
                {month} · {transactionCount} transactions
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-violet/20 bg-violet/[0.07] px-2 py-0.5 text-[8.5px] font-semibold uppercase tracking-[0.1em] text-violet-700 dark:text-violet-300">
            <Sparkles className="size-2.5" />
            AI analysis
          </span>
        </div>

        <p className="relative mt-3 max-w-[620px] text-[14px] leading-relaxed tracking-[-0.012em] text-foreground">
          {summary}
        </p>
      </div>

      {moves.length === 0 ? (
        <div className="p-5 text-[11px] leading-relaxed text-muted-foreground">
          Import a statement or switch months to give Coin something to analyse.
        </div>
      ) : (
        <div className="divide-y divide-border/60">
          {moves.map((move, index) => {
            const style = MOVE_STYLE[move.id];
            const Icon = style.icon;
            return (
              <div key={move.id} className="flex items-start gap-3 p-4 sm:px-5">
                <span className="number-tabular mt-1 hidden w-4 shrink-0 text-[9px] font-semibold text-muted-foreground/60 sm:block">
                  0{index + 1}
                </span>
                <span
                  className={cn(
                    "mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl ring-1 ring-inset",
                    style.tile,
                  )}
                >
                  <Icon className="size-4" strokeWidth={2} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        "rounded-full border px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-[0.09em]",
                        style.chip,
                      )}
                    >
                      {style.label}
                    </span>
                    <p className="text-[12px] font-medium leading-snug">{move.title}</p>
                  </div>
                  <p className="mt-1 max-w-[560px] text-[10.5px] leading-relaxed text-muted-foreground">
                    {move.detail}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-muted/15 px-4 py-3 sm:px-5">
        <p className="text-[9px] leading-relaxed text-muted-foreground/80">
          Based on your imported spending. General guidance, not regulated financial advice.
        </p>
        <Link
          href="/coach"
          className="inline-flex items-center gap-1 text-[10px] font-medium text-violet transition-opacity hover:opacity-75"
        >
          Ask Coin why
          <ArrowUpRight className="size-3" />
        </Link>
      </div>
    </section>
  );
}
