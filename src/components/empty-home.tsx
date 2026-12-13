"use client";

import Link from "next/link";
import { ArrowRight, Landmark, RefreshCw, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { useFinance } from "@/components/finance-provider";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function EmptyHome() {
  const { connection, syncing, syncBank } = useFinance();

  const handleSync = async () => {
    const ok = await syncBank();
    if (ok) {
      toast.success("Bank synced", {
        description: "If the account has activity, it will appear here.",
      });
    } else {
      toast.error("Could not sync the bank", {
        description: "Check the connection on the Bank screen.",
      });
    }
  };

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow={
          <>
            <Landmark className="size-3.5" />
            {connection.institution ?? "Your bank"} · connected
          </>
        }
        title="Waiting for your first transactions."
        description="Centuro is connected, but Enable Banking did not return any transactions for the last 12 months. Sync again, reconnect, or bring in a statement."
        actions={
          <Button size="sm" onClick={handleSync} disabled={syncing} className="h-9">
            <RefreshCw className={syncing ? "size-3.5 animate-spin" : "size-3.5"} />
            {syncing ? "Syncing…" : "Sync bank"}
          </Button>
        }
      />

      <Card className="relative overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-gold/[0.06]" />
        <div className="relative max-w-[560px]">
          <span className="grid size-11 place-items-center rounded-2xl bg-gold/10 text-gold-deep dark:text-gold">
            <Landmark className="size-5" />
          </span>
          <h2 className="mt-4 text-[20px] font-semibold tracking-[-0.03em]">
            Nothing is wrong with the plan.
          </h2>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
            A new account, a savings account, or a bank that is slow to publish activity can all
            return an empty statement. Centuro will not invent transactions to fill the gap.
          </p>

          <div className="mt-5 space-y-2.5">
            <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-card/60 p-3">
              <span className="number-tabular mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border border-border text-[8px] text-muted-foreground">
                1
              </span>
              <div>
                <p className="text-[11px] font-medium">Sync once more</p>
                <p className="mt-0.5 text-[10px] text-muted-foreground">
                  Some banks publish transactions with a short delay.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-card/60 p-3">
              <span className="number-tabular mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border border-border text-[8px] text-muted-foreground">
                2
              </span>
              <div>
                <p className="text-[11px] font-medium">Check the approved accounts</p>
                <p className="mt-0.5 text-[10px] text-muted-foreground">
                  Reconnect and make sure the current account is selected, not only a savings
                  account.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-border/70 bg-card/60 p-3">
              <span className="number-tabular mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border border-border text-[8px] text-muted-foreground">
                3
              </span>
              <div>
                <p className="text-[11px] font-medium">Import a statement as a fallback</p>
                <p className="mt-0.5 text-[10px] text-muted-foreground">
                  CSV and Excel exports are parsed locally and merged with bank data.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <Button asChild variant="secondary" size="sm" className="h-9">
              <Link href="/connect-bank">
                Manage connection
                <ArrowRight className="size-3.5" />
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm" className="h-9">
              <Link href="/import">
                <UploadCloud className="size-3.5" />
                Import a statement
              </Link>
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
