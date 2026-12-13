"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";
import { CoinMark } from "@/components/brand/coin";
import { useFinance } from "@/components/finance-provider";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton } from "@/components/page-skeleton";
import { MonthSwitcher } from "@/components/month-switcher";
import { ChatPanel } from "@/components/coach/chat-panel";
import { InsightList } from "@/components/coach/insight-list";
import { SubscriptionHunter } from "@/components/coach/subscription-hunter";
import { Button } from "@/components/ui/button";
import { buildInsights, getSubscriptions } from "@/lib/analytics";
import { monthLabel } from "@/lib/utils";

export default function CoachPage() {
  const { ready, transactions, selectedMonth, budget, connection } = useFinance();

  if (!ready) return <PageSkeleton />;

  const insights = buildInsights(transactions, selectedMonth, budget);
  const subscriptions = getSubscriptions(transactions);
  const monthTransactions = transactions.filter((transaction) =>
    transaction.date.startsWith(selectedMonth),
  );

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow={
          <>
            <CoinMark className="size-4" />
            Ask Coin · {monthLabel(selectedMonth)}
          </>
        }
        title={
          <>
            Ask <span className="brand-text-gradient">Coin.</span>
          </>
        }
        description="A second opinion on a goal, a spending decision, or where to find €100 before payday. Coin reads every transaction and answers from this month's real numbers."
        actions={
          <>
            <MonthSwitcher />
            <Button asChild size="sm" variant="outline" className="h-9 max-w-[210px] gap-1.5 px-3.5">
              <Link href="/setup">
                <Sparkles className="size-3.5 shrink-0 text-violet" />
                <span className="truncate">{connection.aiModel ?? "Gemini"}</span>
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)]">
        <div className="order-2 space-y-3 xl:order-1">
          <SubscriptionHunter subscriptions={subscriptions} />
          <InsightList
            insights={insights}
            month={monthLabel(selectedMonth)}
            transactionCount={monthTransactions.length}
          />
          <p className="px-1 text-[9.5px] leading-relaxed text-muted-foreground/75">
            Coin&apos;s estimates are based on your bank and imported transactions. Subscriptions
            are detected from repeating amounts and may include annual plans. This is general
            guidance, not regulated financial advice.
          </p>
        </div>

        <div className="order-1 xl:sticky xl:top-6 xl:order-2">
          <ChatPanel key={selectedMonth} aiModel={connection.aiModel ?? "Gemini"} />
        </div>
      </div>
    </div>
  );
}
