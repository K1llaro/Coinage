"use client";

import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Check,
  Loader2,
  ShieldCheck,
  Sparkles,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import { useFinance } from "@/components/finance-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function AiAnalyticsCard() {
  const {
    aiConfigured,
    aiModel,
    aiAutoAnalyze,
    aiAnalyzing,
    aiError,
    aiAnalyzedCount,
    aiPending,
    analyzeWithAi,
    setAiAutoAnalyze,
    transactions,
  } = useFinance();

  const tags = new Set(
    transactions.flatMap((transaction) => transaction.tags ?? []),
  );
  const customCategories = new Set(
    transactions
      .map((transaction) => transaction.category)
      .filter((category) => category && !["Groceries", "Dining", "Subscriptions", "Transport", "Utilities", "Shopping", "Health", "Entertainment", "Housing", "Other", "Income", "Transfers"].includes(category)),
  );

  const runNow = async () => {
    const count = await analyzeWithAi();
    if (count > 0) {
      toast.success(`AI filed ${count} ${count === 1 ? "transaction" : "transactions"}`, {
        description: "You can change any category on the Spending page.",
      });
    } else if (aiPending === 0) {
      toast.info("Everything is already categorised");
    }
  };

  return (
    <section className="mt-4 overflow-hidden rounded-2xl border border-violet/25 bg-card shadow-[0_20px_60px_-52px_rgba(0,0,0,0.55)]">
      <div className="relative border-b border-violet/15 bg-[radial-gradient(120%_180%_at_0%_0%,rgba(167,139,250,0.13),transparent_60%)] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-violet/12 text-violet ring-1 ring-violet/25">
              <Bot className="size-5" />
            </span>
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-violet">
                Gemini AI analytics
              </p>
              <h2 className="mt-1 text-[17px] font-semibold tracking-[-0.03em]">
                Coin sorts the noise.
              </h2>
              <p className="mt-1 max-w-[620px] text-[10.5px] leading-relaxed text-muted-foreground">
                Gemini can file new transactions, create useful categories and add tags.
                It only receives merchant, description, date and amount — never your IBAN,
                account holder name or bank credentials. Requests are capped at 5 at a
                time and 15 per minute.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-violet/25 bg-violet/[0.07] px-2.5 py-1.5 text-[9.5px] font-medium text-violet">
            <Sparkles className="size-3" />
            {aiConfigured ? aiModel ?? "Gemini" : "Gemini not connected"}
          </span>
        </div>
      </div>

      <div className="grid gap-3 p-4 sm:p-5 lg:grid-cols-[1fr_1fr_auto] lg:items-stretch">
        <button
          type="button"
          aria-pressed={aiAutoAnalyze}
          onClick={() => setAiAutoAnalyze(!aiAutoAnalyze)}
          className={cn(
            "group flex min-h-[76px] items-center gap-3 rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
            aiAutoAnalyze
              ? "border-violet/35 bg-violet/[0.08] hover:bg-violet/[0.11]"
              : "border-border/80 bg-muted/20 hover:border-violet/25 hover:bg-violet/[0.035]",
          )}
        >
          <span
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-xl ring-1",
              aiAutoAnalyze
                ? "bg-violet text-white ring-violet/30"
                : "bg-card text-muted-foreground ring-border/70",
            )}
          >
            {aiAutoAnalyze ? <Check className="size-5" /> : <Bot className="size-5" />}
          </span>
          <span className="min-w-0">
            <span className="block text-[12px] font-semibold">
              Automatic AI · {aiAutoAnalyze ? "On" : "Off"}
            </span>
            <span className="mt-0.5 block text-[10px] leading-relaxed text-muted-foreground">
              {aiAutoAnalyze
                ? "New transactions are filed as soon as they arrive."
                : "AI waits until you press the button on the right."}
            </span>
          </span>
        </button>

        <Button
          type="button"
          size="lg"
          onClick={() => void runNow()}
          disabled={!aiConfigured || aiAnalyzing || aiPending === 0}
          className="h-full min-h-[76px] justify-start gap-3 rounded-xl px-4 text-left"
        >
          {aiAnalyzing ? (
            <Loader2 className="size-5 shrink-0 animate-spin" />
          ) : (
            <Sparkles className="size-5 shrink-0" />
          )}
          <span>
            <span className="block text-[12px] font-semibold">
              {aiAnalyzing
                ? "Gemini is reading…"
                : aiPending > 0
                  ? `Analyse ${aiPending} new`
                  : "All caught up"}
            </span>
            <span className="mt-0.5 block text-[10px] font-normal opacity-75">
              One manual pass over everything not yet filed.
            </span>
          </span>
        </Button>

        <div className="flex min-h-[76px] flex-col justify-center rounded-xl border border-border/70 bg-muted/20 px-4 py-3">
          <p className="text-[9px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
            AI coverage
          </p>
          <p className="number-tabular mt-1 text-[22px] font-semibold leading-none">
            {aiAnalyzedCount}
            <span className="text-[12px] font-normal text-muted-foreground">
              /{transactions.length}
            </span>
          </p>
          <p className="mt-1 text-[9px] text-muted-foreground">
            {tags.size} tags · {customCategories.size} custom categories
          </p>
        </div>
      </div>

      {aiPending > 0 && !aiAutoAnalyze ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-border/60 px-4 py-2.5 text-[10px] text-muted-foreground sm:px-5">
          <Tag className="size-3 text-violet/70" />
          {aiPending} {aiPending === 1 ? "transaction is" : "transactions are"} waiting
          for a manual pass.
        </div>
      ) : null}

      {aiError ? (
        <div className="border-t border-coral/20 bg-coral/[0.055] px-4 py-2.5 text-[10px] leading-relaxed text-coral sm:px-5">
          {aiError}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 px-4 py-2.5 sm:px-5">
        <span className="inline-flex items-center gap-1.5 text-[9px] leading-relaxed text-muted-foreground">
          <ShieldCheck className="size-3 text-emerald-600 dark:text-emerald-300" />
          Gemini API · max 5 parallel · 15/min · direct from this PC
        </span>
        <Link
          href="/transactions"
          className="inline-flex items-center gap-1 text-[9.5px] font-medium text-foreground hover:opacity-70"
        >
          Review categories
          <ArrowRight className="size-3" />
        </Link>
      </div>
    </section>
  );
}
