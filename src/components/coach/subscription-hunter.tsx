import { ArrowUpRight, Radar, ShieldCheck } from "lucide-react";
import { BankMark } from "@/components/brand/bank-mark";
import { Badge } from "@/components/ui/badge";
import type { Subscription } from "@/lib/types";
import { formatCurrency, formatDate } from "@/lib/utils";

const TILE_STYLES = [
  "bg-[#e50914] text-white",
  "bg-[#1db954] text-[#071a0e]",
  "bg-[#0b2b4b] text-white",
  "bg-[#0066ff] text-white",
  "bg-[#10a37f] text-white",
  "bg-[#ff3b30] text-white",
];

function tileFor(merchant: string) {
  const total = merchant.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return TILE_STYLES[total % TILE_STYLES.length];
}

export function SubscriptionHunter({ subscriptions }: { subscriptions: Subscription[] }) {
  const monthly = subscriptions.reduce((sum, subscription) => sum + subscription.amount, 0);
  const annual = monthly * 12;
  const cheapest = subscriptions.length
    ? subscriptions.reduce((smallest, subscription) =>
        subscription.amount < smallest.amount ? subscription : smallest,
      )
    : null;
  const priciest = subscriptions.length
    ? subscriptions.reduce((largest, subscription) =>
        subscription.amount > largest.amount ? subscription : largest,
      )
    : null;

  return (
    <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_0_rgba(255,255,255,0.03)_inset,0_24px_60px_-48px_rgba(0,0,0,0.5)]">
      <div className="relative overflow-hidden border-b border-border/60 p-5">
        <div className="pointer-events-none absolute -right-12 -top-16 size-40 rounded-full bg-violet/[0.08] blur-2xl" />
        <div className="relative flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-xl bg-violet/10 text-violet ring-1 ring-violet/20">
              <Radar className="size-4" />
            </span>
            <div>
              <p className="text-[13px] font-semibold tracking-[-0.01em]">Subscription hunter</p>
              <p className="text-[9.5px] text-muted-foreground">
                Found by matching repeating charges
              </p>
            </div>
          </div>
          <Badge variant="violet">{subscriptions.length} active</Badge>
        </div>

        <div className="relative mt-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-[9px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              Annual subscription load
            </p>
            <p className="number-tabular mt-1 text-[28px] font-semibold leading-none tracking-[-0.05em]">
              {formatCurrency(annual, { decimals: 0 })}
            </p>
          </div>
          <p className="text-right text-[10px] leading-relaxed text-muted-foreground">
            {formatCurrency(monthly, { decimals: 2 })}
            <br />
            per month
          </p>
        </div>
      </div>

      {subscriptions.length === 0 ? (
        <div className="px-5 py-8 text-center">
          <p className="text-[12px] font-medium">No recurring charges found yet</p>
          <p className="mx-auto mt-1 max-w-[260px] text-[10.5px] leading-relaxed text-muted-foreground">
            Import a statement covering two or more months and Coin will detect regular payments
            automatically.
          </p>
        </div>
      ) : (
        <>
          <div className="px-4 py-1.5">
            {subscriptions.map((subscription) => (
              <div
                key={subscription.id}
                className="flex items-center gap-2.5 border-b border-border/45 py-2.5 last:border-0"
              >
                <span
                  className={`grid size-7 shrink-0 place-items-center rounded-lg text-[10px] font-bold ${tileFor(subscription.merchant)}`}
                >
                  {subscription.merchant.slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11.5px] font-medium leading-tight">
                    {subscription.merchant}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-[9px] text-muted-foreground">
                    Est. next {formatDate(subscription.nextCharge)}
                    <span className="text-border">·</span>
                    <BankMark
                      bank={subscription.bank}
                      size="sm"
                      className="size-3.5 rounded-[4px] text-[5.5px]"
                    />
                    {subscription.bank}
                  </p>
                </div>
                <div className="text-right">
                  <p className="number-tabular text-[11.5px] font-medium">
                    {formatCurrency(subscription.amount, { decimals: 2 })}
                  </p>
                  <p className="mt-0.5 text-[8.5px] text-muted-foreground">
                    {formatCurrency(subscription.annualAmount, { decimals: 0 })}/yr
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-border/60 bg-muted/20 p-4">
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-brand" />
              <p className="text-[10px] leading-relaxed text-muted-foreground">
                {cheapest && priciest ? (
                  <>
                    Dropping any one of these frees its annual cost — from{" "}
                    <span className="font-medium text-foreground">
                      {formatCurrency(cheapest.annualAmount, { decimals: 0 })}
                    </span>{" "}
                    for {cheapest.merchant} to{" "}
                    <span className="font-medium text-foreground">
                      {formatCurrency(priciest.annualAmount, { decimals: 0 })}
                    </span>{" "}
                    for {priciest.merchant}. Start with the one you&apos;d miss least.
                  </>
                ) : null}
              </p>
            </div>
            <a
              href="#coin-chat"
              className="mt-2 inline-flex items-center gap-1 text-[10px] font-medium text-violet transition-opacity hover:opacity-75"
            >
              Jump to Coin chat
              <ArrowUpRight className="size-3" />
            </a>
          </div>
        </>
      )}
    </div>
  );
}
